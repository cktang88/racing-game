import { EDGE, CAR_WIDTH } from '../shared/contacts.js'
import { RACE_ITEMS } from '../shared/items.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, stepRace, DT, POWERS, MODELS } from '../shared/sim.js'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS, CUT_CENTER, CUT_WIDTH } from '../shared/track.js'
import { advanceAlong, limitsAt } from '../shared/course.js'
import { drivingTrait, surroundings, onPickup, onLanding, onAttack } from '../shared/powers.js'

function grid(powers, track = 'lido') {
  const race = createRace(
    powers.map((power, i) => ({ power, id: 'p' + i, model: 'pursuit' })),
    track
  )
  race.cars.length = powers.length
  race.cars.forEach((c, i) => Object.assign(c, { x: 0, s: i * 12, v: 45 }))
  return race
}
const play = (race, count, inputs = {}) => {
  for (let i = 0; i < count; i++) stepRace(race, inputs)
}

test('factory profiles still work and every car can equip every trait', () => {
  assert.equal(Object.keys(POWERS).length, 16)
  for (const model of MODELS) {
    const factory = createRace([{ id: 'a', power: model }]).cars[0]
    assert.equal(factory.model, model)
    const trait = model === 'estate' ? 'clean' : model === 'volt' ? 'relay' : model
    assert.equal(factory.power, trait)
    assert.equal(createRace([{ id: 'a', model, power: 'factory' }]).cars[0].power, trait)
    for (const power of Object.keys(POWERS)) {
      const c = createRace([{ id: 'a', model, power }]).cars[0]
      assert.equal(c.model, model)
      assert.equal(c.power, power)
    }
  }
})

for (const track of Object.values(TRACKS)) {
  test(track.name + ' offers six weapons in evenly stocked rows, clear of the split roads', () => {
    const race = grid(['pack'], track.id)
    assert.equal(RACE_ITEMS.length, 6)
    const count = track.id === 'delta' ? 16 : ['spire', 'vale'].includes(track.id) ? 10 : 8
    assert.equal(race.pickups.length, count * 3)
    assert.deepEqual(new Set(race.pickups.map(p => p.type)), new Set(RACE_ITEMS))
    const rows = [...new Set(race.pickups.map(p => p.s))]
    assert.equal(rows.length, count)
    for (const type of RACE_ITEMS) assert.equal(race.pickups.filter(p => p.type === type).length, count / 2)
    for (const s of rows) {
      const choices = race.pickups.filter(p => p.s === s).map(p => p.type)
      assert.equal(new Set(choices).size, 3)
      assert.ok(choices.some(type => ['turbo', 'shield', 'hop'].includes(type)))
      assert.ok(choices.some(type => ['bolt', 'mine', 'pulse'].includes(type)))
      for (const other of rows) if (s !== other) assert.ok(Math.abs(track.gap(other - s)) >= 210)
    }
    assert.ok(race.obstacles.length <= 53)
    for (const p of race.pickups) assert.equal(track.branch(p.s), undefined)
    for (const o of race.obstacles) {
      assert.ok(o.s > 0 && o.s < track.length)
      if (o.route) assert.equal(track.branch(o.s)?.route, o.route)
      const bounds = limitsAt({ ...o, track: track.id }, track)
      assert.ok(o.x - o.radius >= (bounds?.left ?? -EDGE) - CAR_WIDTH / 2)
      assert.ok(o.x + o.radius <= (bounds?.right ?? EDGE) + CAR_WIDTH / 2)
    }
  })
  for (const cut of track.cuts)
    test(track.name + ' / ' + cut.name + ' drives continuously through both splits and merges', () => {
      for (const lap of [0, 1, lapsFor(track) - 1]) {
        const s = lap * track.length + cut.start
        const car = { route: 0, x: cut.side * CUT_CENTER, s: s - 0.15 }
        const start = track.sample(car.s, car.x)
        assert.equal(advanceAlong(car, 0.16, track), 'split')
        assert.equal(car.route, cut.route)
        assert.ok(Math.abs(car.x) < 1e-6)
        const here = track.sample(car.s, car.x, car.route)
        assert.ok(Math.hypot(here.x - start.x, here.z - start.z) < 0.2)
        let travelled = 0
        while (car.route && travelled < 300) {
          advanceAlong(car, 0.2, track)
          travelled += 0.2
        }
        assert.equal(car.route, 0)
        assert.equal(car.x, cut.side * CUT_CENTER)
        assert.ok(Math.abs(travelled - cut.length) < 0.42)
        const stay = { route: 0, x: 0, s: s - 0.15 }
        advanceAlong(stay, 0.16, track)
        assert.equal(stay.route, 0)
      }
    })
  test(track.name + ' finishes a full field and records exact lap splits', () => {
    const race = createRace([], track.id)
    for (let i = 0; i < 360 / DT && race.cars.some(c => !c.finish); i++) {
      stepRace(race)
      for (const c of race.cars) {
        assert.ok(c.s >= c.previousS)
        if (c.route) {
          assert.ok(Math.abs(c.x) <= CUT_WIDTH - 1.04)
          assert.equal(track.branch(c.s)?.route, c.route)
        }
        assert.ok(c.v >= 0 && c.v < 120)
      }
    }
    assert.equal(new Set(race.cars.map(c => c.rank)).size, 8)
    for (const c of race.cars) {
      assert.ok(c.finish > 0)
      assert.equal(c.stats.laps.length, lapsFor(track))
      assert.ok(Math.abs(c.stats.laps.reduce((acc, lap) => acc + lap, 0) - c.finish) < 1e-6)
    }
    assert.ok(race.cars.some(c => c.stats.cuts > 0))
  })
}
test('three copycats cannot duplicate a borrowed item, retain one slot and respect range', () => {
  const race = grid(['mimic', 'mimic', 'mimic'])
  const [a, b, c] = race.cars
  a.item = 'mine'
  stepRace(race, { p0: { use: true } })
  assert.equal(b.item, 'mine')
  assert.ok(b.borrowed)
  assert.equal(c.item, null)
  stepRace(race, { p1: { use: true } })
  assert.equal(a.item, null)
  assert.equal(c.item, null)
  assert.equal(b.borrowed, false)
  assert.equal(race.events.filter(e => e.type === 'power').length, 1)
})

test('Leapfrog requires full clearance and pays only once per rival per lap', () => {
  const race = grid(['pass', 'pack'])
  const [a, b] = race.cars
  function sense() {
    surroundings(a, race.cars, b.s, TRACKS.lido, DT)
  }
  a.s = 100
  b.s = 104
  sense()
  a.s = 105
  sense()
  assert.equal(a.turbo, 0)
  a.s = 109
  sense()
  assert.ok(a.turbo > 1)
  a.turbo = 0
  a.powerCooldown = 0
  b.s = 116
  sense()
  a.s = 122
  sense()
  assert.equal(a.turbo, 0)
  a.s = TRACKS.lido.length + 110
  b.s = TRACKS.lido.length + 121
  sense()
  a.s = TRACKS.lido.length + 125
  sense()
  assert.ok(a.turbo > 0)
})

test('Slipstream, Slingshot and Live Wire work across lap seams but never through cut walls', () => {
  const { length } = TRACKS.lido
  const race = grid(['sling', 'relay', 'pack'])
  const [a, b, c] = race.cars
  Object.assign(a, { s: length - 14 })
  Object.assign(b, { s: 3 })
  Object.assign(c, { s: 15, boosting: true })
  for (let i = 0; i < 62; i++) surroundings(a, race.cars, c.s, TRACKS.lido, DT)
  surroundings(b, race.cars, c.s, TRACKS.lido, DT)
  assert.equal(a.meter, 1)
  assert.ok(b.active)
  a.x = -5
  surroundings(a, race.cars, c.s, TRACKS.lido, DT)
  assert.ok(a.turbo > 1)
  Object.assign(c, { s: 362, route: 1 })
  b.s = 351
  surroundings(b, race.cars, c.s, TRACKS.lido, DT)
  assert.ok(!b.active && !b.drafting)
})

test('Skyhook pays only for a ramp landing, Mudlark drives through a patch', () => {
  const race = grid(['vault'])
  const [car] = race.cars
  onLanding(car)
  assert.equal(car.turbo, 0)
  const ramp = TRACKS.lido.ramps[0]
  Object.assign(car, { s: ramp.s - 5, x: ramp.x, v: 52 })
  play(race, 10)
  assert.ok(car.rampFlight)
  while (car.air) stepRace(race)
  assert.ok(car.turbo >= 1.3 && car.active && !car.rampFlight)
  const through = power => {
    const r = grid([power])
    const [c] = r.cars
    Object.assign(c, { s: 450, x: 4.5, v: 50 })
    play(r, 30)
    return c
  }
  const normal = through('pack'),
    rough = through('trail')
  assert.ok(rough.turbo > 0 && rough.v > normal.v + 6)
})

test('Apex and Tempo reward sustained clean driving and cut out on contact', () => {
  for (const power of ['apex', 'clean']) {
    const [c] = grid([power]).cars
    c.x = 4
    for (let i = 0; i < 250; i++) drivingTrait(c, 0.011, DT)
    assert.ok(c.active)
    c.crash = 0.2
    assert.equal(drivingTrait(c, 0.011, DT), 0)
    assert.ok(!c.active)
  }
})

test('Tempo rewards holding the inside or steering into a bend, even with a light touch', () => {
  const [c] = grid(['clean']).cars
  c.x = -3
  c.steer = 0
  for (let i = 0; i < 300; i++) drivingTrait(c, 0.011, DT)
  assert.ok(!c.active)
  c.steer = 0.1
  for (let i = 0; i < 250; i++) drivingTrait(c, 0.011, DT)
  assert.ok(c.active)
  c.steer = -0.5
  drivingTrait(c, 0.011, DT)
  assert.ok(!c.active)
})

test('Ricochet, Sentinel, Bullseye and Lodestone give distinct and bounded rewards', () => {
  const [bounce, guard, shot, magnet] = grid(['rebound', 'aegis', 'sting', 'magnet']).cars
  bounce.hit = 0.2
  drivingTrait(bounce, 0, DT)
  assert.equal(bounce.turbo, 0)
  bounce.hit = 0
  drivingTrait(bounce, 0, DT)
  assert.ok(bounce.turbo > 0)
  onPickup(guard)
  assert.equal(guard.shield, 0)
  onPickup(guard)
  assert.equal(guard.shield, 4)
  onAttack(shot)
  assert.ok(shot.boost > 60 && shot.turbo)
  onPickup(magnet)
  assert.equal(magnet.boost, 74)
  const race = grid(['magnet'])
  Object.assign(race.cars[0], { x: -2.91, s: 107 })
  stepRace(race)
  assert.equal(race.cars[0].item, 'bolt')
})
test('defensive actions on the same tick take precedence over a pulse from any grid slot', () => {
  for (const reverse of [false, true]) {
    const race = grid(['pack', 'pack'])
    const [a, b] = race.cars
    a.item = 'pulse'
    b.item = 'shield'
    race.projectiles.push({ id: 141, type: 'mine', s: 5, x: 2, owner: b.id, v: 0, life: 5, route: 0 })
    if (reverse) race.cars.reverse()
    stepRace(race, { p0: { use: true }, p1: { use: true } })
    assert.equal(b.hit, 0)
    assert.equal(b.shield, 0)
    assert.equal(b.stats.blocks, 1)
    assert.equal(race.projectiles.length, 0)
  }
})

for (const item of ['volley', 'wave', 'siphon', 'slick', 'pulse']) {
  test(item + ' has a visible owner and one registered strike', () => {
    const race = grid(['pack', 'pack'])
    const [a, b] = race.cars
    a.item = item
    if (item === 'wave' || item === 'slick') {
      a.s = 16
      b.s = 0
    }
    stepRace(race, { p0: { use: true } })
    if (item === 'volley') assert.equal(race.projectiles.length, 3)
    play(race, 21)
    assert.equal(a.stats.hits, 1)
    assert.equal(b.stats.struck, 1)
    assert.ok(b.immunity > 0)
    const hit = race.events.find(e => e.type === 'hit')
    assert.equal(hit.item, item)
    assert.equal(hit.attacker, a.id)
    if (item === 'siphon') assert.ok(a.boost >= 84 && b.boost < 45)
    if (item === 'slick') assert.ok(b.oil)
  })
}
test('Phase lets a driver pass through traffic and a breakable prop, still respecting rails', () => {
  const race = grid(['pack', 'pack'])
  const [a, b] = race.cars
  const prop = race.obstacles.find(p => p.type === 'break' && !p.route)
  Object.assign(a, { s: prop.s - 7, x: prop.x, v: 72, item: 'phase' })
  Object.assign(b, { s: prop.s + 2, x: prop.x, v: 0 })
  play(race, 16, { p0: { use: true }, p1: { brake: true } })
  assert.ok(a.s > b.s + 3)
  assert.ok(a.phase > 0)
  assert.equal(a.stats.struck, 0)
  assert.equal(race.events.filter(e => e.car === a.id && e.source).length, 0)
  play(race, 95, { p0: { steer: 1 } })
  assert.ok(Math.abs(a.x) < 8)
})
test('jump clears a trap and pays on landing, battery stores a bounded charge', () => {
  const race = grid(['pack'])
  const [a] = race.cars
  a.item = 'hop'
  race.projectiles.push({ id: 23, owner: 'other', type: 'mine', x: 0, s: 22, route: 0, v: 0, life: 2 })
  stepRace(race, { p0: { use: true } })
  assert.ok(a.air > 0 && a.hopFlight)
  play(race, 35)
  assert.ok(a.lift > 2 && !a.hit)
  play(race, 35)
  assert.ok(a.air === 0 && a.turbo > 0)
  a.item = 'cell'
  stepRace(race, { p0: { use: true } })
  assert.equal(a.boost, 100)
})

test('a driver can break a gate and the authority restores it after nine seconds', () => {
  const race = grid(['pack'])
  const gate = race.obstacles.find(p => p.type === 'break' && !p.route)
  const [a] = race.cars
  Object.assign(a, { x: gate.x, s: gate.s - 5, v: 56 })
  play(race, 6)
  assert.ok(gate.cooldown > 8.8)
  const hits = race.events.filter(e => e.source === 'break')
  assert.equal(hits.length, 1)
  assert.equal(hits[0].other, gate.id)
  play(race, 550)
  assert.equal(gate.cooldown, 0)
})

test('shots and area attacks cannot reach traffic on another road at the same station', () => {
  const race = grid(['pack', 'pack'])
  const [a, b] = race.cars
  Object.assign(a, { s: 338, item: 'pulse' })
  Object.assign(b, { s: 343, route: 1 })
  race.projectiles.push({ id: 13, type: 'bolt', route: 0, x: 0, s: b.s, owner: a.id, v: 102, life: 1 })
  play(race, 3, { p0: { use: true } })
  assert.equal(b.hit, 0)
  assert.equal(b.stats.struck, 0)
  assert.equal(race.projectiles.length, 1)
})

test('a narrow slipstream rewards alignment without stacking or crossing lanes or dividers', () => {
  const { cars } = grid(['sling', 'pack', 'relay'])
  const [follower, target, other] = cars
  const measure = () => surroundings(follower, cars, 100, TRACKS.lido, DT)
  target.s = other.s = 60
  measure()
  const far = follower.wake
  assert.ok(far > 1 && far < 2)
  assert.equal(follower.drafting, false)
  assert.equal(follower.meter, 0)
  follower.x = 1.5
  follower.bot = true
  follower.rank = 1
  measure()
  assert.ok(follower.wake > 0 && follower.wake < far)
  follower.x = 2.2
  measure()
  assert.equal(follower.wake, 0)
  follower.x = 0
  target.route = 1
  other.finish = 24
  measure()
  assert.equal(follower.wake, 0)
  target.route = 0
  target.s = 17
  measure()
  assert.ok(follower.drafting)
  assert.equal(follower.wake, 10)
  assert.ok(follower.meter > 0)
  target.s = 89
  measure()
  assert.equal(follower.wake, 0)
  assert.equal(follower.drafting, false)
  target.s = -18
  measure()
  assert.equal(follower.wake, 0)
})

test('pickup and power cues carry only charge that actually fits', () => {
  const race = grid(['magnet', 'relay'])
  const [a, b] = race.cars
  a.boost = 88
  a.item = 'cell'
  stepRace(race, { p0: { use: true } })
  assert.equal(race.events.find(e => e.type === 'use').gain, 12)
  a.boost = 95
  let event
  onPickup(a, (_, e) => (event = e))
  assert.equal(event.gain, 5)
  assert.equal(a.boost, 100)
  a.item = 'siphon'
  b.boost = 42
  stepRace(race)
  stepRace(race, { p0: { use: true } })
  play(race, 20)
  const hit = race.events.find(e => e.type === 'hit')
  assert.equal(hit.gain, 0)
  assert.equal(hit.cost, 24)
  assert.equal(a.boost, 100)
  assert.ok(b.boost < 20)
})

test('parrying a shot earns a free burn once and keeps the manual reserve', () => {
  const race = grid(['pack', 'flow'])
  const [attacker, guard] = race.cars
  attacker.item = 'bolt'
  Object.assign(guard, { item: 'shield', boost: 70 })
  play(race, 22, { p0: { use: true }, p1: { use: true, gas: true } })
  assert.equal(guard.stats.blocks, 1)
  assert.ok(guard.turbo > 1 && guard.boosting && guard.boost >= 70)
  assert.equal(guard.shield, 0)
  assert.equal(attacker.stats.hits, 0)
})

test('Bolt can be evaded after tracking stops and a close escape gives no hit credit', () => {
  const race = grid(['pack', 'flow'])
  const [attacker, other] = race.cars
  // The victim has begun a lane change as the bolt clears its tracking radius.
  Object.assign(other, { s: 20, x: 1.27, vx: 8, v: 55 })
  race.projectiles.push({ id: 1, owner: attacker.id, route: 0, x: 0, s: 10.5, v: 112, life: 2, type: 'bolt' })
  play(race, 20, { p1: { steer: 1 } })
  assert.equal(other.stats.struck, 0)
  assert.equal(attacker.stats.hits, 0)
})

test('a Pulse clears hostile mines in a 36 m disc on the same road and leaves remote lanes alone', () => {
  const race = grid(['pack', 'pack', 'pack'])
  const [driver, inRange, outside] = race.cars
  Object.assign(driver, { s: 80, item: 'pulse' })
  inRange.s = 115
  outside.s = 118
  for (const s of [44.1, 42])
    race.projectiles.push({
      id: ++race.sequence,
      type: 'mine',
      route: 0,
      x: 0,
      s,
      owner: outside.id,
      v: 0,
      life: 5
    })
  play(race, 1, { p0: { use: true } })
  assert.equal(race.events.find(e => e.type === 'use').cleared, 1)
  assert.equal(inRange.stats.struck, 1)
  assert.equal(outside.stats.struck, 0)
  assert.deepEqual(
    race.projectiles.map(p => p.s),
    [42]
  )
})
