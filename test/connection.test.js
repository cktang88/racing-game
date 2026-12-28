import { test } from 'node:test'
import assert from 'node:assert/strict'
import { raceConnection } from '../client/connection.js'

function fixture() {
  let t = 1
  const sockets = [],
    messages = []
  const connection = raceConnection({
    now: () => t,
    open() {
      const ws = {
        readyState: 1,
        sent: [],
        bufferedAmount: 0,
        send(json) {
          this.sent.push(JSON.parse(json))
        },
        close() {
          this.readyState = 3
          this.onclose()
        },
        emit(type, params) {
          this.onmessage({ data: JSON.stringify({ ...params, type }) })
        }
      }
      sockets.push(ws)
      return ws
    },
    receive: data => messages.push(data),
    offline: joined => messages.push({ type: 'offline', joined })
  })
  function advance(ms, visible = true) {
    t += ms
    connection.poll(visible)
    return sockets.at(-1)
  }
  const a = sockets[0]
  a.emit('hello', { token: 'A', id: 'first' })
  return { connection, send: connection.send, a, messages, advance }
}

test('input clock belongs to the current grid and stale socket callbacks are ignored', () => {
  const { send, a, advance, messages } = fixture()
  send('quick')
  a.emit('lobby')
  a.emit('grid')
  a.emit('frame', { ticks: 312 })
  send('input', { brake: true })
  assert.deepEqual(a.sent.at(-1), { type: 'input', ticks: 312, brake: true })
  a.emit('lobby')
  a.emit('grid')
  send('input', { gas: true })
  assert.deepEqual(a.sent.at(-1), { type: 'input', gas: true })
  for (let i = 0; i < 20; i++) advance(200)
  assert.equal(messages.at(-1).type, 'offline')
  const b = advance(350)
  assert.notEqual(a, b)
  b.emit('hello', { token: 'B' })
  assert.deepEqual(b.sent.at(-1), { type: 'resume', token: 'A' })
  b.emit('restored', { token: 'B', id: 'first' })
  a.emit('lobby', { code: 'OLD' })
  a.close()
  assert.equal(messages.at(-1).type, 'restored')
})

test('disconnect between accepting and confirming a resume tries both possible tickets', () => {
  const { connection, a, advance, messages } = fixture()
  connection.send('create')
  a.emit('lobby')
  a.close()
  const b = advance(400)
  b.emit('hello', { token: 'B' })
  b.close()
  const c = advance(400)
  c.emit('hello', { token: 'C' })
  assert.equal(c.sent.at(-1).token, 'A')
  assert.equal(connection.send('input', {}), false)
  c.emit('error')
  assert.equal(c.sent.at(-1).token, 'B')
  c.emit('restored', { token: 'C', id: 'first' })
  assert.equal(connection.ready, true)
  assert.equal(messages.at(-1).id, 'first')
  c.close()
  const d = advance(400)
  d.emit('hello', { id: 'fourth', token: 'D' })
  assert.equal(d.sent.at(-1).token, 'C')
  d.emit('error')
  assert.equal(messages.at(-1).lost, true)
  assert.equal(messages.at(-1).id, 'fourth')
  assert.equal(connection.send('create'), true)
})

test('leaving before the host reply cannot put the driver back into a room', () => {
  const { a, send, messages } = fixture()
  send('join', { code: 'ABCDE' })
  assert.equal(send('join', { code: 'ABCDE' }), false)
  send('leave')
  a.emit('lobby')
  a.emit('grid')
  assert.deepEqual(
    messages.map(m => m.type),
    ['hello']
  )
  assert.equal(send('create'), true)
  a.emit('lobby')
  assert.equal(messages.at(-1).type, 'lobby')
})

test('heartbeat includes quiet screens and measures a bounded round trip', () => {
  const { a, advance, connection } = fixture()
  advance(1800)
  const ping = a.sent.at(-1)
  assert.equal(ping.type, 'ping')
  advance(98)
  a.emit('pong', { at: ping.at })
  assert.ok(connection.roundTrip > 60 && connection.roundTrip < 98)
  advance(3200)
  assert.ok(connection.ready)
  advance(8200, false)
  assert.ok(connection.ready)
})

test('a stalled UI thread does not discard a queued server greeting or a race frame', () => {
  const { a, send, connection, advance, messages } = fixture()
  send('create')
  a.emit('lobby')
  a.emit('grid')
  const socket = advance(19000)
  assert.equal(a, socket)
  a.emit('frame', { ticks: 1040 })
  assert.equal(messages.at(-1).type, 'frame')
  assert.ok(connection.ready)
})

test('a join interrupted before the first lobby message resumes the original seat', () => {
  const { a, send, advance, messages } = fixture()
  send('join', { code: 'ABCDE' })
  a.close()
  const b = advance(310)
  b.emit('hello', { token: 'B', id: 'fresh' })
  assert.deepEqual(b.sent.at(-1), { type: 'resume', token: 'A' })
  b.emit('restored', { token: 'B', id: 'first' })
  b.emit('grid', { race: { id: 'already-running' } })
  assert.equal(messages.at(-1).type, 'grid')
  assert.equal(send('quick'), false)
})
test('a cancelled reply cannot satisfy the next join request or display a stale error', () => {
  const { a, send, messages } = fixture()
  send('join', { code: 'ABCDE' })
  const first = a.sent.at(-1).entry
  send('leave')
  send('join', { code: 'TTTTT' })
  const second = a.sent.at(-1).entry
  assert.notEqual(first, second)
  a.emit('lobby', { players: [{ id: 'first', entry: first }] })
  a.emit('error', { entry: first })
  assert.deepEqual(
    messages.map(m => m.type),
    ['hello']
  )
  a.emit('error', { entry: second, message: 'Room not found' })
  assert.equal(messages.at(-1).message, 'Room not found')
  assert.ok(send('create'))
})

test('late heartbeats still measure high latency after the next probe has been sent', () => {
  const { connection, a, advance } = fixture()
  advance(1600)
  const first = a.sent.at(-1)
  advance(1600)
  const second = a.sent.at(-1)
  advance(250)
  a.emit('pong', { at: first.at })
  assert.ok(connection.roundTrip > 500)
  advance(1350)
  advance(250)
  a.emit('pong', { at: second.at })
  const high = connection.roundTrip
  assert.ok(high > 750)
  a.emit('pong', { at: first.at })
  a.emit('pong', { at: second.at })
  a.emit('pong', { at: 99999 })
  assert.equal(connection.roundTrip, high)
  // A new socket must not inherit outstanding probes from its predecessor.
  const third = a.sent.at(-1)
  a.close()
  const fresh = advance(350)
  fresh.emit('hello', { token: 'B', id: 'next' })
  fresh.emit('pong', { at: third.at })
  assert.equal(connection.roundTrip, high)
  for (let i = 0; i < 5; i++) {
    advance(1600)
    const ping = fresh.sent.at(-1)
    advance(65)
    fresh.emit('pong', { at: ping.at })
  }
  assert.ok(connection.roundTrip < 300)
})

test('Back while offline releases all candidate reservations before entering a new room', () => {
  const { send, a, advance } = fixture()
  send('join', { code: 'ABCDE' })
  a.emit('lobby')
  a.close()
  const b = advance(400)
  b.emit('hello', { id: 'second', token: 'B' })
  assert.deepEqual(b.sent.at(-1), { type: 'resume', token: 'A' })
  b.close()
  send('leave')
  const c = advance(400)
  c.emit('hello', { id: 'third', token: 'C' })
  assert.deepEqual(c.sent, [
    { type: 'leave', token: 'A', before: 2 },
    { type: 'leave', token: 'B', before: 2 }
  ])
  // One more handoff before the cancellation reaches the server.
  c.close()
  const d = advance(400)
  d.emit('hello', { id: 'fourth', token: 'D' })
  assert.deepEqual(d.sent, c.sent)
  assert.equal(send('join', { code: 'ABCDE' }), true)
  d.emit('lobby')
  d.close()
  const e = advance(400)
  e.emit('hello', { id: 'fifth', token: 'E' })
  assert.deepEqual(e.sent, [{ type: 'resume', token: 'D' }])
})
