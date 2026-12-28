// A repeatable local transport check. No production server or existing rooms.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { WIRE_VERSION } from '../shared/snapshot.js'
import { GRID } from '../shared/sim.js'
import assert from 'node:assert/strict'

const sample = 200
const isolated = process.argv.includes('--isolated')
const server = isMainThread && createServer()
const sent = []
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
        send(socket, { type: 'quick', name: 'Driver ' + i, wire: process.env.LEGACY ? '' : WIRE_VERSION })
      }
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
      if (intervals.length === sample) resolve({ id, intervals, arrivals, bytes, skipped })
    })
  })
}

function report({ stats, maxDelay }) {
  const times = stats.flatMap(x => x.intervals).sort((a, b) => a - b)
  assert.equal(times.length, GRID * sample)
  const total = times.reduce((a, b) => a + b)
  const kb = stats.reduce((sum, s) => sum + s.bytes, 0) / total
  const quantile = (q, rows = times) => rows[Math.ceil(rows.length * q) - 1].toFixed(1)
  console.log(GRID, 'clients', times.length, 'intervals')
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
    worker = new Worker(new URL(import.meta.url), { workerData: port })
    const result = await new Promise((resolve, reject) => {
      worker.once('message', resolve)
      worker.once('error', reject)
      worker.once('exit', code => reject(Error('Client worker exited early with code ' + code)))
    })
    report(result)
  } else {
    const stats = await Promise.all(Array.from({ length: GRID }, (_, i) => probe(i)))
    const result = { stats, maxDelay: loop.max / 1e6 }
    if (isMainThread) report(result)
    else parentPort.postMessage(result)
  }
} finally {
  loop.disable()
  for (const socket of sockets) socket.terminate()
  if (worker) await worker.terminate()
  if (server) server.close()
}
