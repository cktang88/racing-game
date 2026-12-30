import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, stepRace } from '../shared/sim.js'
import { frame } from '../server/rooms.js'
import { WIRE_VERSION, applySnapshot, compactFrame, readFrame, carFlags, carValues } from '../shared/snapshot.js'

const send = packet => JSON.parse(JSON.stringify(packet))
test('each flag and sparse value occupies its original wire bit by itself', () => {
  const row = car => compactFrame({ type: 'frame', cars: [car] }).cars[0]
  for (const [i, key] of carFlags.entries()) {
    const bits = row({ [key]: true })
    assert.equal(bits[0], 1 << i, key)
    assert.equal(bits[1], 0)
  }
  const sparse = [...carValues.slice(12), 'item', 'finish', 'tireS']
  for (const [i, key] of sparse.entries()) {
    const value = key === 'item' ? 'turbo' : key === 'finish' || key === 'tireS' ? 0 : -0.125
    const bits = row({ [key]: value })
    assert.equal(bits[0], 0)
    assert.equal(bits[1], 1 << i, key)
    assert.deepEqual(bits.slice(12), [value], key)
  }
})

test('strip charge is an optional v3 tail with no idle bytes or stale prediction', () => {
  const race = createRace([{ id: 'me' }], 'lido', 'tour', 0, false)
  const [car] = race.cars
  Object.assign(car, { item: 'turbo', tireS: 0, finish: 12.5, onPad: true })
  const packet = () => send(compactFrame(frame({ race, ticks: 200, phase: 'race', deadline: 360 })))
  const legacy = packet()
  const [old] = legacy.cars
  assert.deepEqual(old.slice(-3), ['turbo', 12.5, 0])
  car.padCharge = 0.123456789
  const active = packet()
  const [row] = active.cars
  assert.equal(row[1], old[1] | (1 << 29))
  assert.deepEqual(row.slice(2), [...old.slice(2), car.padCharge])
  const predicted = {}
  applySnapshot(predicted, readFrame(active).cars[0])
  assert.equal(predicted.padCharge, car.padCharge)
  applySnapshot(predicted, readFrame(legacy).cars[0])
  assert.equal(predicted.padCharge, 0)
  car.padCharge = 0
  assert.deepEqual(packet(), legacy)
})

test('compact packets restore each live effect and every precise finish independently', () => {
  const race = createRace([], 'nami')
  const room = { race, ticks: 200, phase: 'race', deadline: 360 }
  assert.equal(WIRE_VERSION, 3)
  assert.ok(carFlags.length + 6 < 32 && carValues.length - 12 + 3 < 32)
  for (let i = 0; i < 48; i++) {
    for (const [n, c] of race.cars.entries()) {
      c.route = (i + n) % 4
      c.rough = (i + n) % 2 === 1
      c.grind = ((i + n) % 3) - 1
      c.rank = n + 1
      c.s = 10967.33333 + n
      for (const [k, key] of carFlags.entries()) c[key] = (i + n + k) % 3 === 0
      for (const [k, key] of carValues.slice(12).entries()) c[key] = (i + n + k) % 4 === 0 ? -k - 0.126 : 0
      c.tireS = (i + n) % 2 === 0 ? 1031.345678901 : null
      c.padCharge = (i + n) % 5 === 0 ? 1 / 3 : 0
      c.item = (i + n) % 3 === 0 ? 'hop' : null
      c.finish = (i + n) % 5 === 0 ? 189.329956771 + 0.00001 * n : null
    }
    const expected = send(frame(room))
    const actual = readFrame(send(compactFrame(expected)))
    assert.deepEqual(actual, expected)
  }
})

test('ordinary packets, repeated contacts and future event fields round trip without a previous frame', () => {
  const race = createRace([])
  const room = { race, ticks: 0, phase: 'race', deadline: 360 }
  let bytes = 0,
    raw = 0
  for (let n = 0; n < 720; n++) {
    stepRace(race)
    room.ticks++
    if (n % 9 !== 0) continue
    const original = frame(room)
    const packed = compactFrame(original)
    assert.deepEqual(readFrame(send(packed)), send(original))
    raw += JSON.stringify(original).length
    bytes += JSON.stringify(packed).length
  }
  assert.ok(bytes < 0.42 * raw)
  const message = frame(room)
  message.events = [
    { id: 20, type: 'gateCross', car: '9', target: '3', from: 152.23, fromX: -4.58, gain: 26.88, burst: 0 },
    {
      id: 21,
      type: 'impact',
      source: 'rail',
      car: '3',
      time: 6.071,
      strength: 0.3333333333,
      side: 0,
      other: null
    },
    { id: 22, type: 'pass', target: '1', time: 6.071, rank: 2 },
    { id: 23, type: 'new', futureField: 0, time: 6.1 }
  ]
  message.projectiles = [
    { id: 0, type: 'bolt', owner: '2', x: 0, s: 2.123456789, route: 0, v: 112, vx: 0, life: 0.000000018 }
  ]
  const packed = send(compactFrame(message))
  assert.ok(Array.isArray(packed.events[1]))
  assert.ok(!Array.isArray(packed.events.at(-1)))
  assert.deepEqual(readFrame(packed), send(message))
  const results = frame({ ...room, phase: 'done' })
  assert.equal(compactFrame(results), results)
  assert.equal(readFrame(message), message)
})
