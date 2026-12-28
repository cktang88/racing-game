// A repeatable local transport check. No production server or existing rooms.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { monitorEventLoopDelay, PerformanceObserver } from 'node:perf_hooks'
import { crc32 } from 'node:zlib'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { WIRE_VERSION } from '../shared/snapshot.js'
import { GRID } from '../shared/sim.js'
import assert from 'node:assert/strict'

const sample = 200
const isolated = process.argv.includes('--isolated')
const probes = process.argv.includes('--probes')
const roomFlag = process.argv.indexOf('--rooms')
const rooms = roomFlag < 0 ? 1 : Number(process.argv[roomFlag + 1])
assert(Number.isInteger(rooms) && rooms >= 1 && rooms <= 8, '--rooms needs a count from 1 to 8')
assert(!probes || isolated, '--probes needs --isolated')
const tracks = ['lido', 'nami', 'caldera']
const server = isMainThread && createServer()
const sent = []
// A fixed amount of independent native work helps distinguish a slow
// host from a costly frame. The probes add timer work on both loops.
const checks = [],
  gc = []
let witness, observer
if (probes) {
  const bytes = Buffer.alloc(128 * 1024, 0x51)
  const expected = crc32(bytes)
  witness = setInterval(() => {
    const at = performance.now()
    const value = crc32(bytes)
    checks.push([at, performance.now() - at])
    assert.equal(value, expected)
  }, 17).unref()
  if (isMainThread) {
    observer = new PerformanceObserver(batch => {
      for (const entry of batch.getEntries()) gc.push([entry.startTime, entry.duration])
    })
    observer.observe({ entryTypes: ['gc'] })
  }
}

let observed
// Time one socket at both ends using the process-wide monotonic clock.
// Keep this tap out of the default benchmark. Parsing the first socket's
// outgoing JSON adds a little extra work to the isolated run.
function observe(socket) {
  if (observed) return
  observed = socket
  const write = socket.send.bind(socket)
  socket.send = (data, ...args) => {
    // Match the counters to the start of the write, so an expensive
    // send or parse cannot be charged to the preceding interval.
    const loop = performance.eventLoopUtilization()
    const cpu = process.threadCpuUsage?.()
    const at = performance.now()
    const result = write(data, ...args)
    const { type, ticks } = JSON.parse(data)
    if (type === 'frame' && ticks >= 0 && sent.length <= sample) {
      sent.push({
        ticks,
        at,
        cpu: cpu && (cpu.user + cpu.system) / 1000,
        loop
      })
    }
    return result
  }
}
if (server) {
  connectRaces(server, { onSocket: isolated ? observe : undefined })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
}
const port = server ? server.address().port : workerData
const loop = monitorEventLoopDelay({ resolution: 10 })
loop.enable()
const sockets = []
const send = (socket, message) => socket.send(JSON.stringify(message))
const deadline = AbortSignal.timeout(25000)
async function probe(i) {
  const socket = new WebSocket('ws://127.0.0.1:' + port + '/race')
  sockets.push(socket)
  let id,
    room,
    lastTime,
    lastTick,
    bytes = 0,
    skipped = 0
  const intervals = [],
    arrivals = []
  return new Promise((resolve, reject) => {
    deadline.addEventListener('abort', () => reject(deadline.reason), { once: true })
    socket.on('error', reject)
    socket.on('message', data => {
      // A single read can contain several frames during a server catch-up.
      if (intervals.length >= sample) return
      const at = !isMainThread && performance.now()
      const m = JSON.parse(data)
      if (m.type === 'hello') {
        id = m.id
        const track = rooms > 1 ? tracks[Math.floor(i / GRID) % tracks.length] : undefined
        send(socket, {
          type: 'quick',
          name: 'Driver ' + i,
          track,
          wire: process.env.LEGACY ? '' : WIRE_VERSION
        })
      }
      if (m.type === 'grid') room = m.code
      if (m.type === 'error') reject(Error(m.message))
      if (m.type !== 'frame' || m.ticks < 0) return
      if (!isMainThread) arrivals.push({ ticks: m.ticks, at })
      if (m.ticks % 12 === 0)
        send(socket, {
          type: 'input',
          gas: true,
          steer: Math.sin(i + m.time),
          boost: i % 2 === 0,
          use: m.ticks % 60 === 0
        })
      const now = performance.now()
      if (lastTime === undefined) {
        if (m.ticks !== 0) skipped++
      } else {
        intervals.push(now - lastTime)
        if (m.ticks !== lastTick + 3) skipped++
        bytes += data.length
      }
      lastTime = now
      lastTick = m.ticks
      if (intervals.length === sample) resolve({ id, room, intervals, arrivals, bytes, skipped })
    })
  })
}

function report({ stats, maxDelay, checks: client }) {
  const times = stats.flatMap(x => x.intervals).sort((a, b) => a - b)
  assert.equal(times.length, rooms * GRID * sample)
  assert.equal(new Set(stats.map(s => s.room).filter(Boolean)).size, rooms)
  const total = times.reduce((a, b) => a + b)
  const kb = stats.reduce((sum, s) => sum + s.bytes, 0) / total
  const quantile = (q, rows = times) => rows[Math.ceil(rows.length * q) - 1].toFixed(1)
  console.log(stats.length, 'clients', times.length, 'intervals')
  if (rooms > 1) console.log(rooms, 'rooms')
  console.log(
    'Mean',
    (total / times.length).toFixed(1),
    'ms, p95',
    quantile(0.95),
    'ms, p99',
    quantile(0.99),
    'ms'
  )
  console.log('Longest gap', quantile(1), 'ms, max event loop delay', maxDelay.toFixed(1), 'ms')
  console.log(kb.toFixed(1), 'kB/s of JSON per driver')
  assert.equal(
    stats.reduce((sum, s) => sum + s.skipped, 0),
    0,
    'Server frame skipped'
  )
  if (!isolated) return
  const { arrivals } = stats.find(driver => observed.id === driver.id)
  assert.equal(sent.length, sample + 1)
  assert.equal(arrivals.length, sent.length)
  const delivery = arrivals.map(({ ticks, at }, i) => {
    assert.equal(ticks, sent[i].ticks)
    return at - sent[i].at
  })
  const cadence = sent.slice(1).map(({ at }, i) => at - sent[i].at)
  console.log('Separate client loop, max server event loop delay', (loop.max / 1e6).toFixed(1), 'ms')
  // Pair a client gap with the exact two server sends that produced it.
  // Independent maxima usually refer to different moments of the race.
  let worst = -Infinity,
    index = 0
  for (let i = 1; i < arrivals.length; i++) {
    const gap = arrivals[i].at - arrivals[i - 1].at
    if (gap > worst) {
      worst = gap
      index = i
    }
  }
  console.log(
    'First socket at tick',
    sent[index].ticks,
    'gap',
    worst.toFixed(1),
    'ms,',
    'sender interval',
    cadence[index - 1].toFixed(1),
    'ms,',
    'callback delay',
    delivery[index - 1].toFixed(1),
    'to',
    delivery[index].toFixed(1),
    'ms'
  )
  if (probes) {
    const i = 1 + cadence.indexOf(Math.max(...cadence))
    const start = sent[i - 1].at,
      end = sent[i].at
    const overlap = ([at, ms]) => Math.max(0, Math.min(end, at + ms) - Math.max(start, at))
    const busy = gc.reduce((sum, event) => sum + overlap(event), 0)
    console.log('Server GC overlapping longest sender interval', busy.toFixed(2), 'ms')
    for (const [name, rows] of [
      ['Server', checks],
      ['Client', client]
    ]) {
      const all = rows
        .filter(([at]) => at >= sent[0].at && at < sent.at(-1).at)
        .map(([, ms]) => ms)
        .sort((a, b) => a - b)
      const during = rows.filter(overlap).map(([, ms]) => ms)
      const median = all[Math.floor(all.length / 2)]?.toFixed(3) ?? 'no sample'
      const peak = during.length ? Math.max(...during).toFixed(3) : 'no sample'
      console.log(name, '128 KiB CRC in ms, race median', median, 'max during longest sender gap', peak)
    }
  }
  // A long wall interval need not be a long simulation step. On Node 22.19+
  // compare elapsed time with the CPU charged to the authority thread. The
  // rest includes polling, descheduling and any blocking calls.
  if (sent[index].cpu !== undefined) {
    const i = 1 + cadence.indexOf(Math.max(...cadence))
    const cpu = sent.slice(1).map((row, j) => row.cpu - sent[j].cpu)
    const { idle } = performance.eventLoopUtilization(sent[i].loop, sent[i - 1].loop)
    console.log(
      'Longest sender interval at tick',
      sent[i].ticks,
      cadence[i - 1].toFixed(1),
      'ms, of which main thread CPU',
      cpu[i - 1].toFixed(2),
      'ms, event loop idle',
      idle.toFixed(1),
      'ms, peak CPU in any interval',
      Math.max(...cpu).toFixed(2),
      'ms'
    )
  }
  for (const [label, rows] of [
    ['Sender intervals', cadence],
    ['Send to client callback', delivery]
  ]) {
    rows.sort((a, b) => a - b)
    const [p95, p99, max] = [0.95, 0.99, 1].map(q => quantile(q, rows))
    console.log(label, 'p95', p95, 'ms, p99', p99, 'ms, max', max, 'ms')
  }
}

let worker
try {
  if (isolated && server) {
    worker = new Worker(new URL(import.meta.url), { workerData: port, argv: process.argv.slice(2) })
    const result = await new Promise((resolve, reject) => {
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', code => reject(Error('Client worker exited early with code ' + code)))
    })
    report(result)
  } else {
    const stats = await Promise.all(Array.from({ length: rooms * GRID }, (_, i) => probe(i)))
    const result = { stats, maxDelay: loop.max / 1e6, checks }
    if (isMainThread) report(result)
    else parentPort.postMessage(result)
  }
} finally {
  clearInterval(witness)
  observer?.disconnect()
  loop.disable()
  for (const socket of sockets) socket.terminate()
  if (worker) await worker.terminate()
  if (server) server.close()
}
