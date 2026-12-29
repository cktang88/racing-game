import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { advanceItems, lockOn } from '../shared/items.js'
import { TRACKS } from '../shared/track.js'
import { TUNE } from '../shared/tuning.js'

const pairs = ['ab', 'ba']
const triples = ['abc', 'acb', 'bac', 'bca', 'cab', 'cba']

function grid(order, drivers) {
  const race = createRace([...order].map(id => ({ id, power: 'sting' })))
  race.cars.length = order.length
  const cars = {}
  for (const car of race.cars) {
    cars[car.id] = Object.assign(car, { x: 0, s: 50, v: 50, boost: 30 }, drivers[car.id])
  }
  return { race, ...cars }
}

function shot(owner, options = {}) {
  return { type: 'bolt', owner, s: 50, x: 0, route: 0, life: 1, v: 112, vx: 0, ...options }
}

test('point-blank Bolt and Mine trades grant both earned Bullseyes after damage', () => {
  for (const order of pairs) {
    const { race } = grid(order, {
      a: { v: 45, item: 'bolt' },
      b: { v: 45, s: 54.5, item: 'mine' }
    })
    stepRace(race, { a: { use: true }, b: { use: true } })
    assert.equal(race.projectiles.length, 0)
    for (const car of race.cars) {
      assert.equal(car.stats.struck, 1)
      assert.equal(car.stats.hits, 1)
      assert.equal(car.turbo, TUNE.sting.seconds)
      assert.ok(car.boost >= 30 + TUNE.sting.charge)
    }
  }
})

test('a shot between two cars selects first contact, then closest aim, then driver ID', () => {
  for (const order of triples) {
    const positions = [
      // Both inside at the previous sample, closest current aim wins.
      [{ x: -1.35 }, { x: 1.1 }, 'c'],
      [{ x: -1.1 }, { x: 1.1 }, 'b'],
      // B enters the hit box first despite a larger lateral miss.
      [{ x: -1.4, s: 51.6 }, { x: 0.7, s: 51.9 }, 'b'],
      // C cut in from the side during the last tick.
      [{ x: -1.55 }, { x: 1.4, vx: -21 }, 'b']
    ]
    for (const [left, right, expected] of positions) {
      const { race, a } = grid(order, { a: { s: 30 }, b: left, c: right })
      race.projectiles.push(shot(a.id))
      advanceItems(race, DT)
      assert.equal(a.stats.hits, 1)
      assert.equal(race.events.find(e => e.type === 'hit').car, expected)
    }
  }
})

test('simultaneous projectiles are consumed together, with one hit or parry on first contact', () => {
  for (const order of triples) {
    for (const reversed of [false, true]) {
      for (const shield of [0, 2]) {
        const { race, a, b, c } = grid(order, {
          a: { s: 12 },
          b: { s: 21 },
          c: { s: 52, shield }
        })
        race.projectiles.push(shot('a', { x: 0.3 }), shot('b', { s: 50.32, x: 1.24 }))
        if (reversed) race.projectiles.reverse()
        advanceItems(race, DT)
        assert.equal(race.projectiles.length, 0)
        assert.equal(c.stats.struck, shield ? 0 : 1)
        assert.equal(c.stats.blocks, shield ? 1 : 0)
        assert.equal(race.events[0].attacker, 'b')
        assert.equal(a.stats.hits, 0)
        assert.equal(b.stats.hits, shield ? 0 : 1)
        assert.equal(c.turbo, shield ? TUNE.parry : 0)
      }
    }
  }
})

test('two live converging Bolts credit the more accurate shooter even after a grid reversal', () => {
  for (const order of triples) {
    const { race, c } = grid(order, {
      a: { x: -1.35, item: 'bolt' },
      b: { x: 1.1, item: 'bolt' },
      c: { s: 55 }
    })
    stepRace(race, { a: { use: true }, b: { use: true } })
    stepRace(race)
    assert.equal(c.stats.struck, 1)
    assert.equal(race.projectiles.length, 0)
    assert.equal(race.events.find(e => e.type === 'hit').attacker, 'b')
  }
})

test('equal projectile contact times use distance and immutable owner ID, including across the line', () => {
  for (const order of triples) {
    for (const reversed of [false, true]) {
      for (const x of [1.1, 1.35]) {
        const { race } = grid(order, {
          a: { s: 35 },
          b: { s: 39 },
          c: { s: TRACKS.lido.length + 50 }
        })
        race.projectiles.push(shot('a', { x: -1.35 }), shot('b', { x }))
        if (reversed) race.projectiles.reverse()
        advanceItems(race, DT)
        assert.equal(race.events.find(e => e.type === 'hit').attacker, x === 1.1 ? 'b' : 'a')
      }
    }
  }
})

test('guidance keeps the first positive station and uses aim then ID for level targets', () => {
  for (const order of triples) {
    const { race, b, c } = grid(order, { a: {}, b: { s: 85, x: -1.35 }, c: { s: 85, x: 1.1 } })
    const target = () => lockOn(shot('a'), race.cars, TRACKS.lido)
    assert.equal(target(), c)
    c.x = 1.35
    assert.equal(target(), b)
    b.s += 0.001
    assert.equal(target(), c)
    b.s = c.s = 180
    assert.equal(target(), null)
  }
})

test('a respawning pickup goes to the closer driver at level progress, preserving a true lead', () => {
  for (const order of pairs) {
    const scenarios = [
      [1.1, 0, 'b'],
      [1.35, 0, 'a'],
      [1.1, 0.001, 'a']
    ]
    for (const [x, lead, expected] of scenarios) {
      const { race } = grid(order, {
        a: { x: -1.35, s: 50 + lead, v: 0 },
        b: { x, v: 0 }
      })
      race.pickups = [{ id: 0, x: 0, s: 50, type: 'bolt', cooldown: DT }]
      stepRace(race, { a: { brake: true }, b: { brake: true } })
      assert.equal(race.cars.find(car => car.item).id, expected)
      assert.equal(race.events.filter(e => e.type === 'pickup').length, 1)
    }
  }
})

test('a level Lodestone can still claim the second lane when a rival takes the first', () => {
  for (const order of pairs) {
    const { race, a, b } = grid(order, {
      a: { x: 2.56, v: 0, power: 'magnet' },
      b: { x: 0, v: 0 }
    })
    race.pickups = [
      { id: 0, x: 0, s: 50, type: 'bolt', cooldown: 0 },
      { id: 1, x: 5.25, s: 50, type: 'shield', cooldown: 0 }
    ]
    stepRace(race, { a: { brake: true }, b: { brake: true } })
    assert.equal(a.item, 'shield')
    assert.equal(b.item, 'bolt')
    assert.equal(a.stats.pickups, 1)
    assert.equal(b.stats.pickups, 1)
  }
})

test('a mine selects the earlier arrival and skips an airborne car and the other road', () => {
  for (const order of triples) {
    for (const state of [{}, { air: 0.4 }, { route: 1 }, { phase: 0.1 }, { finish: 1 }]) {
      const { race } = grid(order, {
        a: { s: 35 },
        b: { s: 47.7, x: -0.9 },
        c: { s: 48.1, x: 1.5, ...state }
      })
      race.projectiles.push(shot('a', { v: 0, type: 'mine' }))
      advanceItems(race, DT)
      const expected = Object.keys(state).length ? 'b' : 'c'
      assert.equal(race.events.find(e => e.type === 'hit').car, expected)
    }
  }
})

test('an immune car still screens an overlapping driver without awarding hit credit', () => {
  for (const order of triples) {
    const { race, a } = grid(order, {
      a: { s: 30 },
      b: { x: -1.4 },
      c: { x: 1.1, immunity: 1 }
    })
    race.projectiles.push(shot('a'))
    advanceItems(race, DT)
    assert.equal(race.projectiles.length, 0)
    assert.equal(a.stats.hits, 0)
    assert.equal(a.turbo, 0)
    assert.equal(race.events.length, 0)
  }
})

test('Bolt tracks across lanes and interrupts a moving rival’s Turbo', () => {
  const { race, a, b } = grid('ab', { a: { x: -4 }, b: { s: 155, x: 4, turbo: 3, boosting: true } })
  race.projectiles = [shot(a.id, { x: a.x, life: 2.5 })]
  for (let i = 0; i < 150 && !b.hit; i++) {
    b.s += b.v * DT
    advanceItems(race, DT)
  }
  assert.equal(b.v, 30)
  assert.equal(b.hit, 1)
  assert.equal(b.turbo, 0)
  assert.equal(b.boosting, false)
  assert.equal(a.stats.hits, 1)
})
