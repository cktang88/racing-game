import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TUNE } from '../shared/tuning.js'

const pairs = ['ab', 'ba']
const triples = ['abc', 'acb', 'bac', 'bca', 'cab', 'cba']

function grid(order, drivers) {
  const race = createRace([...order].map(id => ({ id, power: 'sting' })))
  race.cars.length = order.length
  const cars = {}
  for (const car of race.cars) {
    cars[car.id] = Object.assign(car, { x: 0, s: 50, v: 50, boost: 30, item: 'pulse' }, drivers[car.id])
  }
  return { race, ...cars }
}

function fire(race, ids) {
  stepRace(race, Object.fromEntries([...ids].map(id => [id, { use: true }])))
}

test('trading Pulses pays both Bullseyes after damage, regardless of who joined first', () => {
  for (const order of pairs) {
    for (const power of ['sting', 'vault']) {
      const { race, a, b } = grid(order, { a: { x: -2.2 }, b: { x: 2.2, power } })
      fire(race, 'ab')
      for (const car of race.cars) {
        assert.equal(car.stats.struck, 1)
        assert.equal(car.stats.hits, 1)
        assert.equal(car.turbo, car.power === 'sting' ? TUNE.sting.seconds - DT : 0)
      }
      assert.equal(a.boost, 30 + TUNE.sting.charge)
      assert.ok(a.vx < 0 && b.vx > 0)
    }
  }
})

test('overlapping Pulses use the closest caster for hit credit, push and projectile clears', () => {
  for (const order of triples) {
    for (const left of [-5, -3]) {
      const { race, a, b, c } = grid(order, {
        a: { x: left },
        b: { x: 3 },
        c: { s: 55, item: null }
      })
      // Equal distances go to the lower immutable driver ID.
      const source = left === -5 ? b : a
      const other = source === a ? b : a
      const mine = { route: 0, s: 55, x: 0, type: 'mine', v: 0, life: 1 }
      race.projectiles.push({ ...mine, owner: c.id }, { ...mine, owner: source.id })
      fire(race, 'ab')
      assert.equal(c.stats.struck, 1)
      assert.equal(race.events.find(e => e.type === 'hit' && e.car === c.id).attacker, source.id)
      assert.equal(Math.sign(c.vx), -Math.sign(source.x))
      assert.equal(source.stats.hits, 2)
      assert.equal(other.stats.hits, 1)
      assert.equal(source.boost, 30 + TUNE.sting.charge)
      assert.equal(race.events.filter(e => e.type === 'power' && e.car === source.id).length, 1)
      assert.equal(race.projectiles.length, 0)
      for (const id of ['a', 'b']) {
        assert.equal(race.events.find(e => e.type === 'use' && e.car === id).cleared, 1)
      }
    }
  }
})

test('a same-tick Shield blocks the nearest Pulse once without awarding hit credit', () => {
  for (const order of triples) {
    const { race, a, b, c } = grid(order, {
      a: { x: -2, s: 22 },
      b: { x: 3, s: 62 },
      c: { item: 'shield' }
    })
    fire(race, 'abc')
    assert.equal(c.stats.blocks, 1)
    assert.equal(c.stats.struck, 0)
    assert.equal(c.shield, 0)
    assert.equal(c.turbo, TUNE.parry - DT)
    assert.equal(race.events.find(e => e.type === 'block').attacker, b.id)
    for (const caster of [a, b]) {
      assert.equal(caster.stats.hits, 0)
      assert.equal(caster.turbo, TUNE.pulseBurst - DT)
    }
  }
})

test('a borrowed Pulse still strikes, but never supplies a second generation of copies', () => {
  for (const order of triples) {
    const { race, a, b, c } = grid(order, {
      a: { x: -4, power: 'mimic', borrowed: true },
      b: { x: 4 },
      c: { x: -1, s: 56, power: 'mimic', item: null }
    })
    fire(race, 'ab')
    assert.equal(a.stats.hits, 2)
    assert.equal(b.stats.hits, 1)
    assert.equal(a.item, 'pulse')
    assert.equal(c.item, 'pulse')
    assert.equal(a.borrowed, true)
    assert.equal(c.borrowed, true)
    stepRace(race)
    a.powerCooldown = c.powerCooldown = 0
    fire(race, 'ac')
    for (const car of race.cars) {
      assert.equal(car.item, null)
      assert.equal(car.borrowed, false)
    }
    assert.equal(race.events.filter(e => e.type === 'pickup').length, 2)
  }
})

test('Pulse isolation still respects radius, road, immunity and the caster’s own shots', () => {
  const { race, a, b, c, d, e } = grid('abcde', {
    a: { s: 350 },
    b: { s: 350 + TUNE.pulse, item: null },
    c: { s: 357, route: 1, item: null },
    d: { s: 340, immunity: 0.6, item: null },
    e: { s: 350 - TUNE.pulse + 0.01, item: null }
  })
  const mine = { type: 'mine', life: 1, v: 0, route: 0, s: 366, x: 0 }
  race.projectiles.push(
    { ...mine, id: 1, owner: a.id },
    { ...mine, id: 2, owner: b.id, route: 1 },
    { ...mine, id: 3, owner: c.id }
  )
  fire(race, 'a')
  assert.equal(a.stats.hits, 1)
  assert.equal(e.stats.struck, 1)
  for (const car of [a, b, c, d]) assert.equal(car.stats.struck, 0)
  assert.equal(race.events.find(event => event.type === 'use').cleared, 1)
  assert.deepEqual(race.projectiles.map(shot => shot.id), [1, 2])
})

test('Pulse gives thrust on an empty road and disrupts a rival beyond the old radius', () => {
  for (const distance of [32, 40]) {
    const { race, a, b } = grid('ab', {
      a: { power: 'pack' },
      b: { s: 50 + distance, x: 1, item: null, turbo: 2 }
    })
    stepRace(race, { a: { gas: true, use: true }, b: { gas: true } })
    assert.equal(a.turbo, TUNE.pulseBurst - DT)
    assert.ok(a.boosting)
    if (distance === 32) {
      assert.ok(b.v < 29 && b.vx > 5 && b.hit > 1.15)
      assert.equal(b.turbo, 0)
    } else assert.ok(b.boosting && !b.hit)
  }
})

test('Pulse holds a driver below normal speed for one second and then releases boost', () => {
  const { race, a, b } = grid('ab', {
    a: { power: 'pack' },
    b: { s: 75, item: null, model: 'pack', boost: 100 }
  })
  for (let tick = 0; tick < 75; tick++) {
    b.s = 30
    b.x = 0
    a.s = 5
    stepRace(race, { a: { use: tick === 0 }, b: { gas: true, boost: true } })
    if (tick < 60) assert.ok(b.v < 38.7 && b.hit && !b.boosting)
  }
  assert.ok(!b.hit && b.boosting && b.v > 38.7)
})
