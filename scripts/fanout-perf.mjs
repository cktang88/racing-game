// Node 22.19+. Measure one UTF-8 conversion per message vs one per socket.
// Time only the sender. Drain and check each burst on a second event loop.
import assert from 'node:assert/strict'
import { threadCpuUsage } from 'node:process'
import { once } from 'node:events'
import { Worker, workerData, parentPort } from 'node:worker_threads'
import { WebSocket, WebSocketServer } from 'ws'
import { compactFrame } from '../shared/snapshot.js'
import { createRace, stepRace, GRID } from '../shared/sim.js'
import { frame } from '../server/rooms.js'

const size = workerData?.size ?? Number(process.argv[2] ?? GRID)
assert(Number.isInteger(size) && size > 0 && size <= GRID, 'Choose 1 through 8 sockets')
const repeats = 16
const race = createRace([], 'nami')
for (let i = 0; i < race.cars.length; i++) race.cars[i].id = '78abf8b23f-' + i
const room = { race, phase: 'racing', deadline: 360 }
const packets = []
for (let tick = 1; tick <= 5400; tick++) {
  stepRace(race)
  if (tick % 9 === 0) packets.push(JSON.stringify(compactFrame(frame({ ...room, ticks: tick }))))
}

if (parentPort) {
  const sockets = Array.from({ length: size }, () => new WebSocket('ws://127.0.0.1:' + workerData.port))
  await Promise.all(sockets.map(ws => once(ws, 'open')))
  let complete = 0
  for (const ws of sockets) {
    let index = 0
    ws.on('message', (bytes, binary) => {
      assert.equal(binary, false)
      assert.equal(bytes.toString(), packets[index++])
      if (index !== packets.length) return
      index = 0
      if (++complete !== size) return
      complete = 0
      parentPort.postMessage('done')
    })
  }
  parentPort.postMessage('ready')
} else {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
  await once(server, 'listening')
  const worker = new Worker(new URL(import.meta.url), { workerData: { port: server.address().port, size } })
  const times = [[], []]
  try {
    await once(worker, 'message')
    assert.equal(server.clients.size, size)
    const textFrame = { binary: false }
    for (let r = -4; r < repeats; r++) {
      for (const shared of r % 2 ? [true, false] : [false, true]) {
        const start = threadCpuUsage()
        for (const packet of packets) {
          const data = shared ? Buffer.from(packet) : packet
          for (const ws of server.clients) ws.send(data, textFrame)
        }
        const { user, system } = threadCpuUsage(start)
        if (r >= 0) times[+shared].push((user + system) / packets.length)
        await once(worker, 'message')
      }
    }
  } finally {
    await worker.terminate()
    for (const ws of server.clients) ws.terminate()
    server.close()
  }
  function median(sample) {
    const sorted = sample.toSorted((a, b) => a - b)
    return +((sorted[repeats / 2 - 1] + sorted[repeats / 2]) * 0.5).toFixed(2)
  }
  const faster = times[1].filter((v, i) => v < times[0][i]).length
  console.log(
    JSON.stringify({
      size,
      packets: packets.length,
      repeats,
      stringUs: median(times[0]),
      bufferUs: median(times[1]),
      faster
    })
  )
}
