import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TUNE } from '../shared/tuning.js'

function grid(order, drivers) {
  const race = createRace([...order].map(id => ({ id, model: 'flow', power: 'mimic' })))
  race.cars.length = order.length
  const cars = {}
  for (const car of race.cars) {
    cars[car.id] = Object.assign(car, { x: 0, s: 50, v: 45, boost: 30 }, drivers[car.id])
  }
  return { race, ...cars }
}

function fire(race, ids) {
  stepRace(race, Object.fromEntries([...ids].map(id => [id, { use: true }])))
}

const pairs = ['ab', 'ba']
const triples = ['abc', 'acb', 'bac', 'bca', 'cab', 'cba']

test('two Copycats can trade original Turbos on one tick, then spend both copies without a chain', () => {
  for (const order of pairs) {
    const { race } = grid(order, { a: { x: -2, item: 'turbo' }, b: { x: 2, item: 'turbo' } })
    fire(race, 'ab')
    for (const car of race.cars) {
      assert.equal(car.item, 'turbo')
      assert.equal(car.borrowed, true)
      assert.equal(car.boost, 30 + TUNE.mimic.charge)
    }
    stepRace(race)
    for (const car of race.cars) car.powerCooldown = 0
    fire(race, 'ab')
    for (const car of race.cars) {
      assert.ok(Math.abs(car.turbo - (TUNE.bank - DT)) < 1e-9)
      assert.equal(car.item, null)
      assert.equal(car.borrowed, false)
    }
    assert.equal(race.events.filter(e => e.type === 'power').length, 2)
    assert.equal(race.events.filter(e => e.type === 'pickup').length, 2)
  }
})

test('parry resolves before copying, even for a borrowed Shield against an original Pulse', () => {
  for (const order of pairs) {
    for (const borrowed of [false, true]) {
      const { race, a, b } = grid(order, {
        a: { x: -2, item: 'shield', borrowed },
        b: { x: 2, item: 'pulse' }
      })
      fire(race, 'ab')
      assert.equal(a.stats.blocks, 1)
      assert.equal(a.stats.struck, 0)
      assert.equal(a.shield, 0)
      assert.equal(a.turbo, TUNE.parry - DT)
      assert.equal(a.item, 'pulse')
      assert.equal(a.borrowed, true)
      assert.equal(b.item, borrowed ? null : 'shield')
      assert.equal(b.borrowed, !borrowed)
      const block = race.events.find(e => e.type === 'block')
      assert.ok(race.events.find(e => e.type === 'pickup').id > block.id)
    }
  }
})

test('nearest eligible original wins, breaking equal distance by driver ID in every slot order', () => {
  const cases = [
    [12, 'turbo'],
    [10, 'shield'],
    [8, 'shield']
  ]
  for (const order of triples) {
    for (const [distance, expected] of cases) {
      const { race, c } = grid(order, {
        a: { power: 'pack', s: 50 + distance, item: 'shield' },
        b: { power: 'pack', s: 40, item: 'turbo' },
        c: { boost: 96 }
      })
      fire(race, 'ab')
      assert.equal(c.item, expected, order)
      assert.equal(c.borrowed, true)
      assert.equal(c.boost, 100)
      assert.deepEqual(
        race.events.filter(e => e.type === 'power').map(e => e.gain),
        [4]
      )
      assert.equal(race.events.filter(e => e.type === 'pickup').length, 1)
    }
  }
})

test('a closer borrowed item cannot mask an original and a spender cannot copy its own original', () => {
  for (const order of triples) {
    const { race, a, b, c } = grid(order, {
      a: { s: 70, item: 'turbo' },
      b: { s: 58, item: 'shield', borrowed: true, powerCooldown: 1 },
      c: {}
    })
    fire(race, 'ab')
    assert.equal(a.item, null)
    assert.equal(b.item, null)
    assert.equal(b.borrowed, false)
    assert.equal(c.item, 'turbo')
    assert.equal(c.borrowed, true)
  }
})

test('simultaneous spends still respect held items, distance, separate routes and finished drivers', () => {
  for (const state of [{ item: 'mine' }, { s: 380.01 }, { route: 1 }, { finish: 1 }]) {
    const { race, c } = grid('abc', {
      a: { power: 'pack', s: 360, item: 'turbo' },
      b: { power: 'pack', s: 340, item: 'shield' },
      c: { s: 350, ...state }
    })
    fire(race, 'ab')
    assert.equal(c.item, state.item ?? null)
    assert.equal(c.borrowed, false)
    assert.ok(!race.events.some(e => e.type === 'power'))
  }
})
