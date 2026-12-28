import test from 'node:test'
import { EventEmitter } from 'node:events'
import assert from 'node:assert/strict'
import { connectRaces } from '../server/rooms.js'

// Exercise the same deadlines as a real room, without depending on the
// host waking a timer in a particular millisecond.
function countdown(t) {
  let now = 0,
    pending
  const server = new EventEmitter()
  t.mock.method(performance, 'now', () => now)
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
    assert.equal(pending, undefined)
    assert.ok(Number.isInteger(delay) && delay > 0)
    return (pending = { callback, delay })
  })
  t.mock.method(globalThis, 'clearTimeout', handle => {
    assert.equal(handle, pending)
    pending = undefined
  })
  const rooms = connectRaces(server)
  t.after(() => {
    server.emit('close')
    assert.equal(pending, undefined)
  })
  const packets = []
  const client = {
    readyState: 1,
    OPEN: 1,
    bufferedAmount: 0,
    cost: 0,
    send(data) {
      packets.push({ at: now, ticks: JSON.parse(data).ticks })
      now += this.cost
    }
  }
  const room = {
    race: { time: 0, cars: [], obstacles: [], pickups: [], events: [] },
    phase: 'countdown',
    members: new Set([client]),
    ticks: -180,
    inputs: {}
  }
  rooms.set('TRACK', room)
  return {
    room,
    packets,
    client,
    run(at = now + pending.delay) {
      assert.ok(at >= now)
      now = at
      const { callback } = pending
      pending = undefined
      callback()
      return pending.delay
    }
  }
}

test('room deadlines account for send cost without drifting across the countdown', t => {
  const { client, packets, room, run } = countdown(t)
  client.cost = 5
  let callbacks = 0
  while (room.ticks < 0 && callbacks++ < 400) run()
  assert.equal(room.ticks, 0)
  assert.equal(packets.length, 60)
  assert.equal(callbacks, 180)
  for (const [index, { at, ticks }] of packets.entries()) {
    assert.equal(ticks, -177 + 3 * index)
    const late = at - ((index * 3 + 2) * 1000) / 60
    assert.ok(late >= -1e-6 && late <= 1.001, 'Missed deadline by ' + late)
  }
})

test('an early timer never runs a tick and a long pause has bounded catch-up', t => {
  const { client, packets, room, run } = countdown(t)
  run(8)
  assert.equal(room.ticks, -179)
  assert.equal(run(16.55), 1)
  assert.equal(room.ticks, -179)
  run(70)
  assert.equal(room.ticks, -175)
  assert.deepEqual(packets, [{ at: 70, ticks: -177 }])
  client.cost = 8
  const prior = room.ticks
  assert.equal(run(2400), 1)
  assert.ok(room.ticks - prior >= 9 && room.ticks - prior <= 10)
  for (let i = 1; i < packets.length; i++) assert.equal(packets[i].ticks, packets[i - 1].ticks + 3)
})
