import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raceLink } from '../client/race-link.js'
import { startRaceWorker } from '../client/race-worker.js'
import { compactFrame } from '../shared/snapshot.js'

// Run both sides of the real worker protocol. UI callbacks are drained
// explicitly so tests can suspend rendering without pausing the network.
function fixture(t, { protocol = 'https:', failConstruction = false } = {}) {
  let now = 1,
    timer,
    worker
  const sockets = [],
    packets = [],
    queue = []
  class Socket {
    constructor(url) {
      this.url = url
      this.readyState = 1
      this.bufferedAmount = 0
      this.sent = []
      sockets.push(this)
    }
    send(json) {
      this.sent.push(JSON.parse(json))
    }
    emit(type, data) {
      this.onmessage({ data: JSON.stringify({ type, ...data }) })
    }
    close() {
      this.readyState = 3
      this.onclose()
    }
  }
  const scope = {
    WebSocket: Socket,
    location: { protocol, host: 'localhost:8080' },
    setInterval(callback, period) {
      assert.equal(period, 200)
      timer = callback
      return callback
    },
    clearInterval(handle) {
      assert.equal(handle, timer)
      timer = undefined
    },
    postMessage(data) {
      queue.push(structuredClone(data))
    }
  }
  const original = globalThis.Worker
  t.after(() => {
    if (original) globalThis.Worker = original
    else delete globalThis.Worker
  })
  globalThis.Worker = class {
    constructor(url, options) {
      if (failConstruction) throw new Error('Worker unavailable')
      assert.ok(url.pathname.endsWith('/client/race-worker.js'))
      assert.equal(options.type, 'module')
      worker = this
      startRaceWorker(scope, () => now)
    }
    postMessage(data) {
      scope.onmessage({ data: structuredClone(data) })
    }
    terminate() {
      this.terminated = true
    }
  }
  const link = raceLink({
    open: () => new Socket('main'),
    receive: packet => packets.push(packet),
    offline: joined => packets.push({ type: 'offline', joined }),
    now: () => now
  })
  function drain() {
    while (queue.length) worker.onmessage({ data: queue.shift() })
  }
  function advance(ms) {
    while (ms >= 200) {
      now += 200
      timer?.()
      ms -= 200
    }
    now += ms
  }
  const socket = sockets[0]
  function join() {
    socket.emit('hello', { id: 'first', token: 'ticket1' })
    drain()
    assert.equal(link.send('quick'), true)
    assert.equal(link.send('quick'), false)
    socket.emit('lobby', { players: [{ id: 'first', entry: 1 }] })
    socket.emit('grid', { race: { id: 'race1' } })
    drain()
  }
  return { link, worker, socket, sockets, packets, queue, advance, drain, join }
}

test('network owns the socket, versioned snapshots, tickets, repeated polls and visibility', t => {
  const { link, socket, sockets, packets, advance, drain, join } = fixture(t)
  assert.equal(socket.url, 'wss://localhost:8080/race')
  assert.equal(link.ready, false)
  assert.equal(link.send('join'), false)
  join()
  assert.equal(link.ready, true)
  assert.equal(packets[0].token, undefined)
  assert.equal(link.send('ready', { race: 'race1' }), true)
  assert.deepEqual(socket.sent.at(-1), { type: 'ready', race: 'race1' })
  socket.emit('frame', compactFrame({ type: 'frame', ticks: 9, cars: [{ s: 50, boosting: true }] }))
  drain()
  assert.equal(packets.at(-1).cars[0].boosting, true)
  assert.equal(packets.at(-1).cars[0].s, 50)
  assert.equal(link.send('input', { boost: true }), true)
  assert.deepEqual(socket.sent.at(-1), { type: 'input', ticks: 9, boost: true })
  advance(1600)
  const ping = socket.sent.at(-1)
  assert.equal(ping.type, 'ping')
  advance(100)
  socket.emit('pong', { at: ping.at })
  advance(200)
  drain()
  assert.ok(link.roundTrip > 60 && link.roundTrip < 100)
  link.poll(false)
  advance(6000)
  assert.equal(socket.readyState, 1)
  link.poll(true)
  advance(400)
  const replacement = sockets.at(-1)
  assert.notEqual(replacement, socket)
  // No UI processing occurred during the handoff.
  replacement.emit('hello', { id: 'second', token: 'ticket2' })
  assert.deepEqual(replacement.sent.at(-1), { type: 'resume', token: 'ticket1' })
  replacement.emit('restored', { id: 'first', host: 'first', token: 'ticket2' })
  drain()
  assert.deepEqual(packets.slice(-2), [
    { type: 'offline', joined: true },
    { type: 'restored', id: 'first', host: 'first' }
  ])
  assert.equal(link.ready, true)
})

test('render backlog keeps one frame in flight, newest positions and recent unique effects', t => {
  const { socket, queue, packets, drain, join } = fixture(t, { protocol: 'http:' })
  assert.equal(socket.url, 'ws://localhost:8080/race')
  join()
  socket.emit('frame', { ticks: 0, time: 0, events: [] })
  socket.emit('frame', { ticks: 3, time: 0.05, events: [{ id: 1, type: 'hit', time: 0 }] })
  const power = { id: 2, type: 'power', time: 0.5 }
  for (let i = 2; i <= 20; i++) {
    socket.emit('frame', { ticks: i * 3, time: i / 20, events: i >= 10 && i < 16 ? [power] : [] })
  }
  const use = { id: 3, type: 'use', time: 1.05 }
  socket.emit('frame', { ticks: 63, time: 1.05, events: [use] })
  assert.equal(queue.length, 1)
  drain()
  assert.deepEqual(
    packets.filter(p => p.type === 'frame').map(p => p.ticks),
    [0, 63]
  )
  assert.deepEqual(packets.at(-1).events, [power, use])
})

test('results and rematch overtake buffered frames without losing the last power event', t => {
  const { socket, packets, drain, join } = fixture(t)
  join()
  const power = { id: 4, type: 'power', time: 50.1 }
  socket.emit('frame', { ticks: 3000, time: 50, events: [] })
  socket.emit('frame', { ticks: 3006, time: 50.1, events: [power] })
  socket.emit('host', { id: 'second' })
  socket.emit('results', { ticks: 3030, time: 50.5, events: [] })
  socket.emit('lobby')
  socket.emit('grid', { race: { id: 'race2' } })
  socket.emit('frame', { ticks: -180, time: 0, events: [] })
  drain()
  assert.deepEqual(
    packets.slice(3).map(p => p.type),
    ['frame', 'host', 'results', 'lobby', 'grid', 'frame']
  )
  assert.deepEqual(packets.at(-4).events, [power])
  assert.deepEqual(packets.at(-1).events, [])
  assert.equal(packets.at(-1).ticks, -180)
})

test('Back fences queued room callbacks and frees a stale frame slot for the next race', t => {
  const { link, socket, packets, drain, join } = fixture(t)
  join()
  socket.emit('frame', { ticks: 20 })
  socket.emit('frame', { ticks: 23 })
  socket.emit('lobby', { code: 'old' })
  link.send('leave')
  assert.equal(link.send('input', {}), false)
  assert.equal(link.send('create'), true)
  socket.emit('lobby', { code: 'new', players: [{ id: 'first', entry: 3 }] })
  socket.emit('grid', { race: { id: 'race2' } })
  socket.emit('frame', { ticks: -177 })
  drain()
  assert.equal(packets.at(-3).code, 'new')
  assert.equal(packets.at(-1).ticks, -177)
  assert.equal(packets.filter(p => p.type === 'frame').length, 1)
  assert.equal(
    packets.some(p => p.code === 'old'),
    false
  )
})

test('leaving during the first hello keeps a valid identity and no room membership', t => {
  const { link, socket, packets, drain } = fixture(t)
  socket.emit('hello', { id: 'first', token: 'private' })
  link.send('leave')
  drain()
  assert.equal(link.ready, true)
  assert.deepEqual(packets, [{ type: 'hello', id: 'first' }])
  assert.equal(link.send('join', { code: 'HELLO' }), true)
})

test('a snapshot queued before device sleep cannot replay a stale impact', t => {
  const { socket, packets, join, drain } = fixture(t)
  let clock = 1000
  t.mock.method(Date, 'now', () => clock)
  join()
  socket.emit('frame', { ticks: 3, events: [{ type: 'impact', time: 0.01, id: 1 }] })
  clock += 5000
  socket.emit('frame', { ticks: 303, events: [] })
  drain()
  assert.deepEqual(packets.slice(3), [{ type: 'frame', ticks: 303, events: [] }])
})

test('blocked worker creation uses the normal connection immediately', t => {
  const { socket, join, link } = fixture(t, { failConstruction: true })
  assert.equal(socket.url, 'main')
  join()
  assert.equal(link.ready, true)
  assert.equal(link.send('input', { steer: 1 }), true)
})

test('asynchronous worker loading failure starts a single main-thread connection', t => {
  const { link, worker, sockets, packets } = fixture(t)
  worker.onerror({ preventDefault() {} })
  assert.equal(worker.terminated, true)
  assert.equal(sockets.length, 2)
  const replacement = sockets[1]
  assert.equal(replacement.url, 'main')
  replacement.emit('hello', { id: 'fresh' })
  assert.equal(link.ready, true)
  assert.equal(packets.at(-1).id, 'fresh')
  assert.equal(link.send('quick'), true)
  assert.equal(replacement.sent.at(-1).type, 'quick')
})

test('a failed runtime reports a lost seat instead of leaving a frozen race', t => {
  const { link, worker, sockets, packets, join } = fixture(t)
  join()
  worker.onerror({ preventDefault() {} })
  assert.deepEqual(packets.at(-1), { type: 'offline', joined: true })
  assert.equal(link.ready, false)
  sockets.at(-1).emit('hello', { id: 'fresh' })
  assert.equal(packets.at(-1).lost, true)
  assert.equal(packets.at(-1).id, 'fresh')
  assert.equal(link.ready, true)
})

test('voluntary exit during worker failover suppresses a later lost-seat prompt', t => {
  const { link, worker, sockets, packets, join } = fixture(t)
  join()
  worker.onerror({ preventDefault() {} })
  link.send('leave')
  sockets.at(-1).emit('hello', { id: 'fresh' })
  assert.deepEqual(packets.at(-1), { type: 'hello', id: 'fresh' })
})

test('an interrupted join may resume on a live grid before the first lobby reaches the UI', t => {
  const { socket, sockets, link, packets, drain, advance } = fixture(t)
  socket.emit('hello', { id: 'first', token: 'private' })
  drain()
  assert.equal(link.send('join', { code: 'ABCDE' }), true)
  socket.close()
  advance(400)
  const replacement = sockets.at(-1)
  replacement.emit('hello', { id: 'other', token: 'next' })
  // A previous server version would ignore the admission number on Leave.
  assert.deepEqual(replacement.sent, [{ type: 'resume', token: 'private' }])
  replacement.emit('restored', { id: 'first', host: 'peer', token: 'next' })
  replacement.emit('grid', { race: { id: 'race1' }, code: 'ABCDE' })
  replacement.emit('frame', { ticks: 615 })
  drain()
  assert.deepEqual(
    packets.map(p => p.type),
    ['hello', 'offline', 'restored', 'grid', 'frame']
  )
  assert.equal(link.send('input', { gas: true }), true)
  assert.deepEqual(replacement.sent.at(-1), { type: 'input', gas: true, ticks: 615 })
  assert.equal(link.send('join', { code: 'ABCDE' }), false)
})

test('a late first lobby and error arriving over the socket cannot settle a second request', t => {
  const { socket, link, packets, drain } = fixture(t)
  socket.emit('hello', { id: 'first', token: 'ticket' })
  drain()
  link.send('join', { code: 'ABCDE' })
  const first = socket.sent.at(-1).entry
  link.send('leave')
  link.send('join', { code: 'ZZZZZ' })
  const second = socket.sent.at(-1).entry
  socket.emit('lobby', { players: [{ id: 'first', entry: first }], code: 'ABCDE' })
  socket.emit('error', { entry: first, message: 'old' })
  drain()
  assert.deepEqual(
    packets.map(p => p.type),
    ['hello']
  )
  assert.equal(link.send('quick'), false)
  socket.emit('error', { entry: second, message: 'Room not found' })
  drain()
  assert.equal(packets.at(-1).message, 'Room not found')
  assert.equal(link.send('quick'), true)
})

test('closing a worker drains leave and suppresses queued packets, fallback and reconnects', t => {
  const { link, worker, socket, sockets, packets, drain, join, advance } = fixture(t)
  join()
  socket.emit('frame', { ticks: 10 })
  link.send('leave')
  link.close()
  link.close()
  assert.equal(link.ready, false)
  assert.equal(link.send('quick'), false)
  assert.equal(socket.readyState, 3)
  assert.equal(socket.sent.filter(p => p.type === 'leave').length, 1)
  assert.equal(worker.terminated, undefined)
  drain()
  assert.equal(worker.terminated, true)
  assert.equal(packets.at(-1).type, 'grid')
  advance(12000)
  link.poll(false)
  assert.equal(sockets.length, 1)
})

test('the direct connection fallback closes cleanly even with a pending admission', t => {
  const { link, socket, sockets } = fixture(t, { failConstruction: true })
  socket.emit('hello', { id: 'first', token: 'private' })
  link.send('join', { code: 'ABCDE' })
  link.close()
  link.close()
  link.poll(true)
  assert.equal(link.ready, false)
  assert.equal(socket.sent.at(-1).type, 'leave')
  assert.equal(socket.readyState, 3)
  assert.equal(sockets.length, 1)
})

test('Back and a new join survive a radio switch before the outgoing writes are delivered', t => {
  const { socket, sockets, link, packets, drain, advance, join } = fixture(t)
  join()
  link.send('leave')
  assert.ok(link.send('join', { code: 'ABCDE', name: 'Mia' }))
  const request = socket.sent.at(-1)
  // A final old frame is not proof the server saw Back.
  socket.emit('frame', { ticks: 45 })
  socket.close()
  advance(400)
  const replacement = sockets.at(-1)
  replacement.emit('hello', { id: 'fresh', token: 'next', guardedLeave: true })
  assert.deepEqual(replacement.sent, [
    { type: 'leave', token: 'ticket1', before: request.entry },
    { type: 'resume', token: 'ticket1' }
  ])
  // Neither write landed. A retry should settle only the most recent request.
  replacement.emit('error', { message: 'Seat unavailable' })
  drain()
  assert.deepEqual(replacement.sent.at(-1), request)
  assert.deepEqual(packets.at(-1), { type: 'hello', id: 'fresh' })
  assert.equal(link.send('input', { gas: true }), false)
  assert.equal(link.send('create'), false)
  replacement.emit('error', { entry: request.entry, message: 'Room not found' })
  drain()
  assert.equal(packets.at(-1).message, 'Room not found')
  assert.ok(link.send('quick'))
})

test('Back sent over a silently broken socket survives a second loss before confirmation', t => {
  const { socket, sockets, link, packets, drain, advance, join } = fixture(t)
  join()
  link.send('leave')
  socket.close()
  advance(400)
  const second = sockets.at(-1)
  second.emit('hello', { id: 'second', token: 'next' })
  second.close()
  advance(400)
  const third = sockets.at(-1)
  third.emit('hello', { id: 'third', token: 'final' })
  drain()
  assert.deepEqual(second.sent, [{ type: 'leave', token: 'ticket1', before: 2 }])
  assert.deepEqual(third.sent, second.sent)
  assert.deepEqual(packets.at(-1), { type: 'hello', id: 'third' })
  assert.ok(link.send('create'))
})

test('a join accepted by the UI before the offline callback reaches the next socket exactly once', t => {
  const { socket, sockets, link, advance, drain } = fixture(t)
  socket.emit('hello', { id: 'first', token: 'old' })
  drain()
  socket.close()
  // The worker is offline. The UI still sees the previous greeting.
  assert.equal(link.ready, true)
  assert.ok(link.send('join', { code: 'ABCDE' }))
  drain()
  assert.equal(link.ready, false)
  advance(400)
  const next = sockets.at(-1)
  next.emit('hello', { id: 'new', token: 'fresh' })
  drain()
  assert.equal(link.send('create'), false)
  assert.equal(next.sent.length, 1)
  assert.equal(next.sent[0].type, 'join')
  assert.equal(next.sent[0].code, 'ABCDE')
  next.emit('lobby', { players: [{ id: 'new', entry: next.sent[0].entry }] })
  drain()
  assert.ok(link.send('input', { gas: true }))
})

test('Back cancels an admission made against stale UI readiness', t => {
  const { socket, sockets, link, advance, drain, join } = fixture(t)
  join()
  socket.close()
  link.send('leave')
  assert.ok(link.send('join', { code: 'ABCDE' }))
  link.send('leave')
  assert.ok(link.send('create', { name: 'Mia' }))
  advance(400)
  const next = sockets.at(-1)
  next.emit('hello', { id: 'new', token: 'fresh' })
  drain()
  assert.deepEqual(
    next.sent.map(p => p.type),
    ['leave', 'create']
  )
  assert.equal(next.sent[1].name, 'Mia')
})

test('a closing transport keeps an accepted click pending until retry', t => {
  const { socket, sockets, link, advance, drain } = fixture(t)
  socket.emit('hello', { id: 'first', token: 'old' })
  drain()
  socket.readyState = 2
  assert.ok(link.send('quick'))
  drain()
  assert.equal(link.ready, false)
  socket.onclose()
  advance(400)
  const next = sockets.at(-1)
  next.emit('hello', { id: 'new', token: 'fresh', guardedLeave: true })
  next.emit('error', { message: 'No seat to resume' })
  drain()
  assert.equal(link.send('quick'), false)
  assert.deepEqual(
    next.sent.map(p => p.type),
    ['leave', 'resume', 'quick']
  )
  next.emit('lobby', { players: [{ id: 'new', entry: next.sent.at(-1).entry }] })
  drain()
  assert.ok(link.send('input', { gas: true }))
})
