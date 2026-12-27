// A repeatable local transport check. No production server or existing rooms.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { WIRE_VERSION } from '../shared/snapshot.js'
import { GRID } from '../shared/sim.js'
import assert from 'node:assert/strict'

const server = createServer()
connectRaces(server)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const loop = monitorEventLoopDelay({ resolution: 10 })
loop.enable()
const sockets = []
const send = (socket, message) => socket.send(JSON.stringify(message))
const deadline = AbortSignal.timeout(25000)
async function probe(i) {
  const socket = new WebSocket('ws://127.0.0.1:' + server.address().port + '/race')
  sockets.push(socket)
  let lastTime,
    lastTick,
    bytes = 0,
    skipped = 0
  const intervals = []
  return new Promise((resolve, reject) => {
    deadline.addEventListener('abort', () => reject(deadline.reason), { once: true })
    socket.on('error', reject)
    socket.on('message', data => {
      // A single read can contain several frames during a server catch-up.
      if (intervals.length >= 200) return
      const m = JSON.parse(data)
      if (m.type === 'hello')
        send(socket, { type: 'quick', name: 'Driver ' + i, wire: process.env.LEGACY ? '' : WIRE_VERSION })
      if (m.type === 'error') reject(Error(m.message))
      if (m.type !== 'frame' || m.ticks < 0) return
      if (m.ticks % 12 === 0)
        send(socket, {
          type: 'input',
          gas: true,
          steer: Math.sin(i + m.time),
          boost: i % 2 === 0,
          use: m.ticks % 60 === 0
        })
      const now = performance.now()
      if (lastTime !== undefined) {
        intervals.push(now - lastTime)
        skipped += (m.ticks - lastTick) / 3 - 1
        bytes += data.length
      }
      lastTime = now
      lastTick = m.ticks
      if (intervals.length === 200) resolve({ intervals, bytes, skipped })
    })
  })
}
try {
  const stats = await Promise.all(Array.from({ length: GRID }, (_, i) => probe(i)))
  const times = stats.flatMap(x => x.intervals).sort((a, b) => a - b)
  assert.equal(times.length, GRID * 200)
  const total = times.reduce((a, b) => a + b)
  const kb = stats.reduce((sum, s) => sum + s.bytes, 0) / total
  const quantile = q => times[Math.ceil(times.length * q) - 1].toFixed(1)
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
  console.log('Longest gap', quantile(1), 'ms, max event loop delay', (loop.max / 1e6).toFixed(1), 'ms')
  console.log(kb.toFixed(1), 'kB/s of JSON per driver')
  assert.equal(
    stats.reduce((sum, s) => sum + s.skipped, 0),
    0,
    'Server frame skipped'
  )
} finally {
  loop.disable()
  for (const socket of sockets) socket.terminate()
  server.close()
}
