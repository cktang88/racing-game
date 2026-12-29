import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { trackFor, TRACKS } from '../shared/track.js'
import { DT, createRace, predictCar, MODELS } from '../shared/sim.js'
import { advanceItems, predictProjectiles, rearThreatTime } from '../shared/items.js'
import { closestThreat, threatCue } from '../client/threat.js'
import { animatePickup } from '../client/collectible-models.js'

const track = trackFor('lido')
function shot(type, gap, extra = {}) {
  return {
    type,
    id: 1,
    owner: 'rival',
    s: 16 - gap,
    x: 0,
    route: 0,
    v: type === 'siphon' ? 120 : 102,
    vx: 0,
    life: 1.5,
    ...extra
  }
}
function setup(model = 'pack') {
  const race = createRace([{ id: 'player', model }])
  race.cars.length = 1
  const [me] = race.cars
  Object.assign(me, { s: 16, x: 0, v: 55 })
  return { race, me }
}

for (const type of ['bolt', 'siphon']) {
  test(type + ' converges at range, then leaves room for a late sidestep', () => {
    const { race, me } = setup()
    for (const distance of [43, 7]) {
      const p = shot(type, distance, { x: 1.7 })
      race.projectiles = [p]
      advanceItems(race, DT)
      if (distance > 7) assert.ok(p.x < 1.7)
      else assert.equal(p.x, 1.7)
    }
    for (const model of ['pack', 'pursuit', 'flow'])
      for (const dir of [-1, 0, 1]) {
        const { race, me } = setup(model)
        const p = shot(type, 24)
        race.projectiles = [p]
        for (let t = 0; t < 55 && p.s <= me.s + 2.5 && !me.hit; t++) {
          me.previousS = me.s
          predictCar(me, { gas: true, steer: dir }, DT, { obstacles: [] })
          advanceItems(race, DT)
        }
        assert.equal(!!me.hit, dir === 0, model + ' steering ' + dir)
        if (dir) assert.ok(p.s > me.s + 2.5)
      }
  })
  test(type + ' cannot see through a closer rival to turn during final approach', () => {
    const { race, me } = setup()
    const first = { ...me, id: 'front', s: me.s - 24, x: 2.3 }
    race.cars.push(first)
    const p = shot(type, 30, { x: 1 })
    race.projectiles = [p]
    assert.equal(closestThreat(race, me), null)
    advanceItems(race, DT)
    assert.equal(p.x, 1)
  })
}

test('rear alert selects the first credible collision and excludes covered or unrelated shots', () => {
  const { race, me } = setup()
  const time = (props = {}, car = {}) => {
    const target = { ...me, ...car }
    return rearThreatTime(shot('bolt', 35, props), target, [target], track)
  }
  assert.equal(time(), 32.5 / 47)
  for (const invalid of [
    { owner: me.id },
    { route: 1 },
    { v: 0 },
    { v: 55 },
    { v: -40 },
    { x: 6 },
    { s: 47 },
    { s: -90 },
    { life: 0.3 }
  ])
    assert.equal(time(invalid), Infinity)
  for (const state of [{ shield: 3 }, { phase: 1 }, { air: 0.8 }, { immunity: 1.55 }, { finish: 13 }])
    assert.equal(time({}, state), Infinity)
  assert.equal(time({ s: 16 - 35 + track.length }), time())
  assert.equal(time({ s: 8, x: 2.3 }), Infinity)
  assert.equal(time({ type: 'volley', vx: 5.5 }), Infinity)
  assert.ok(Number.isFinite(time({ type: 'volley', x: 3.8, vx: -5.5 })))
  const urgent = shot('siphon', 27, { id: 2 })
  race.projectiles = [shot('bolt', 44), urgent, shot('bolt', 10, { id: 3, route: 1 })]
  assert.equal(closestThreat(race, me).shot, urgent)
})

test('point-blank launches do not flash a new alert and existing alerts persist to impact', () => {
  const { race, me } = setup()
  race.projectiles = [shot('bolt', 7)]
  assert.equal(closestThreat(race, me), null)
  assert.equal(closestThreat(race, me, 1).shot.id, 1)
})

test('warning audio plays once per projectile with a shared cooldown across a volley', () => {
  const cue = threatCue()
  assert.equal(cue.update(1, 0), true)
  assert.equal(cue.update(2, 32), false)
  assert.equal(cue.update(1, 1200), false)
  assert.equal(cue.update(2, 1220), false)
  assert.equal(cue.update(3, 1260), true)
  cue.reset()
  assert.equal(cue.update(1, 1290), true)
})

test('projectile prediction follows authoritative flight on all six exits and divergent volley lanes', () => {
  for (const track of Object.values(TRACKS))
    for (const cut of track.cuts) {
      const race = {
        track: track.id,
        cars: [],
        projectiles: [
          shot('wave', 0, { s: cut.start + 1, v: -40, route: cut.route }),
          shot('volley', 0, { s: cut.end - 2, vx: 5.5, route: cut.route }),
          shot('volley', 0, { s: cut.end - 2, vx: -5.5, route: cut.route }),
          shot('mine', 0, { s: 0, v: 0, life: 0.04 })
        ]
      }
      const initial = structuredClone(race)
      const predicted = predictProjectiles(race, [], 0.1, track)
      assert.deepEqual(race, initial)
      for (let t = 0; t < 6; t++) advanceItems(race, DT)
      assert.equal(predicted.length, race.projectiles.length)
      assert.equal(predicted.length, 3)
      for (const [i, p] of predicted.entries()) {
        assert.equal(p.route, 0)
        for (const key of ['s', 'x', 'life']) assert.ok(Math.abs(p[key] - race.projectiles[i][key]) < 1e-8)
      }
    }
})

test('homing prediction follows interpolated targets without mutating the frame or dealing damage', () => {
  const { race, me } = setup()
  race.projectiles = [shot('siphon', 48), shot('bolt', 1)]
  const before = structuredClone(race)
  const expected = structuredClone(race)
  expected.projectiles.length = 1
  for (let i = 1; i <= 6; i++) {
    const c = expected.cars[0]
    c.s = me.s + i * DT * me.v
    c.x = i * 0.05
    advanceItems(expected, DT)
  }
  const projected = predictProjectiles(race, expected.cars, 0.1, track)
  const [p] = projected
  assert.ok(p.x > 0)
  for (const key of ['s', 'x', 'life']) assert.ok(Math.abs(p[key] - expected.projectiles[0][key]) < 1e-8)
  assert.equal(expected.cars[0].hit, 0)
  assert.deepEqual(race, before)
  assert.equal(projected.length, 2)
})

test('mine spin keeps the lit upper face tilted toward the rear camera throughout the cycle', () => {
  const mine = new T.Group()
  mine.add(new T.Group())
  const up = new T.Vector3()
  for (let i = 0; i < 240; i++) {
    animatePickup(mine, 'mine', i / 24, 7)
    up.set(0, 1, 0).applyQuaternion(mine.quaternion)
    assert.ok(up.z > 0.38)
  }
})

test('an incoming Bolt at speed permits either dodge after a 350 ms reaction', () => {
  for (const model of MODELS)
    for (const steer of [-1, 0, 1]) {
      const { race, me } = setup(model)
      const p = shot('bolt', 43, { v: 105, life: 2.5 })
      race.projectiles = [p]
      assert.ok(closestThreat(race, me))
      for (let t = 0; t < 80 && p.s <= me.s + 2.5 && !me.hit; t++) {
        me.previousS = me.s
        predictCar(me, { gas: true, steer: t >= 21 ? steer : 0 }, DT, { obstacles: [] })
        advanceItems(race, DT)
      }
      assert.equal(!!me.hit, steer === 0, model + ' steering ' + steer)
    }
})
