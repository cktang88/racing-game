import assert from 'node:assert/strict'
import test from 'node:test'
import { CAR_WIDTH, EDGE, HEIGHT, carContact } from '../shared/contacts.js'
import { createRace, stepRace } from '../shared/sim.js'

function drop(positions, route = 0) {
  const players = positions.map((x, i) => ({ id: 'p' + i, model: 'estate', power: 'trail' }))
  const race = createRace(players)
  race.cars.length = players.length
  const [upper] = race.cars
  const brake = Object.fromEntries(race.cars.map(c => [c.id, { brake: true }]))
  for (let i = 0; i < players.length; i++)
    Object.assign(race.cars[i], { s: route ? 344 : 40, x: positions[i], route })
  const lift = HEIGHT + 0.07
  const vy = -8
  Object.assign(upper, { lift, vy, air: (vy + Math.sqrt(vy * vy + 44 * lift)) / 22 })
  return { race, upper, brake }
}

test('an overtake clears the bonnet before the cabin and keeps the same height with either entry order', () => {
  const { race, upper } = drop([0, 0])
  const lower = race.cars[1]
  upper.lift = 0.5
  function check(offset) {
    upper.s = lower.s + offset
    const hit = carContact(upper, lower)
    assert.equal(hit.height, carContact(lower, upper).height)
    return hit.height
  }
  assert.equal(check(0), HEIGHT)
  assert.ok(check(4.2) < check(-4.2) && check(-4.2) < check(-3))
  upper.lift = HEIGHT - 0.2
  upper.s = lower.s + 4.2
  assert.equal(carContact(upper, lower), null)
  upper.s = lower.s
  assert.ok(carContact(upper, lower))
})

test('a roof landing sheds a stopped car on both sides of the road and on the narrow shortcut', () => {
  for (const route of [0, 1]) {
    for (const side of [-1, 1]) {
      const x = side * (route ? 2 : EDGE - 0.6)
      for (const positions of [
        [x, x],
        [x, x - side],
        [0, 0]
      ]) {
        const { race, upper, brake } = drop(positions, route)
        const lower = race.cars[1]
        const s = lower.s
        for (let i = 0; i < 72 && upper.air; i++) stepRace(race, brake)
        assert.equal(upper.lift, 0, [route, ...positions].join(' '))
        assert.equal(upper.s, s)
        assert.equal(lower.s, s)
        assert.ok(Math.abs(upper.x - lower.x) >= CAR_WIDTH - 0.001)
        if (!route) assert.equal(lower.x, positions[1])
        assert.equal(race.events.filter(e => e.type === 'impact' && e.source === 'car').length, 2)
      }
    }
  }
})

test('a landing across two roofs takes the shorter exit even when the grid order changes', () => {
  for (const side of [-1, 1]) {
    for (const reverse of [false, true]) {
      const { race, upper, brake } = drop([side * 0.25, -1.16, 1.16])
      if (reverse) race.cars.reverse()
      for (let i = 0; i < 72 && upper.air; i++) stepRace(race, brake)
      assert.equal(upper.lift, 0)
      assert.ok(upper.x * side >= CAR_WIDTH + 1.16)
    }
  }
})

test('a blocked third car settles over a two-wide jam and falls once there is space', () => {
  const { race, upper, brake } = drop([0, -1.16, 1.16], 1)
  for (let i = 0; i < 45; i++) stepRace(race, brake)
  assert.ok(upper.lift >= HEIGHT - 1e-4)
  assert.equal(upper.vx, 0)
  brake.p2 = { gas: true }
  for (let i = 0; i < 100 && upper.air; i++) stepRace(race, brake)
  assert.equal(upper.lift, 0)
  assert.ok(upper.x > 1)
})
