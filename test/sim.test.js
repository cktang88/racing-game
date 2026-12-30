import assert from 'node:assert/strict'
import { RACE_ITEMS } from '../shared/items.js'
import test from 'node:test'
import { COLORS, DT, GRID, LAPS, MUD, PADS, RAMPS, createRace, predictCar, stepRace } from '../shared/sim.js'
import { HALF_WIDTH, LENGTH, TRACKS } from '../shared/track.js'

// Trim the rest of the grid to isolate specific interactions.
function raceWith(...powers) {
  const race = createRace(powers.map((power, i) => ({ power, id: 'p' + i, name: 'Player ' + i })))
  race.cars.length = powers.length
  return race
}

function advance(race, ticks, inputs) {
  for (let i = 0; i < ticks; i++) stepRace(race, inputs)
}

test('bots fill unused slots and paints, pickup choices stay visible and repeatable', () => {
  const race = createRace([{ id: 'human', name: 'Alex', color: COLORS[3], power: 'flow' }])
  assert.equal(race.cars.length, GRID)
  assert.equal(race.cars.filter(c => c.bot).length, GRID - 1)
  assert.equal(new Set(race.cars.map(c => c.color)).size, GRID)
  assert.deepEqual(race.pickups, createRace().pickups)
  assert.deepEqual(new Set(race.pickups.map(p => p.type)), new Set(RACE_ITEMS))
  for (const s of new Set(race.pickups.map(p => p.s))) {
    const row = race.pickups.filter(p => p.s === s)
    assert.equal(new Set(row.map(p => p.type)).size, 3)
    assert.equal(new Set(row.map(p => p.x)).size, 3)
  }
})

test('manual throttle, bounded steering, braking and prediction use the same physics', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  const copy = { ...car }
  // The outer tire stack meets this line. Forecast contact against an
  // independent set of props, as the client does on a snapshot.
  const context = { obstacles: structuredClone(race.obstacles), removed: 0 }
  for (let i = 0; i < 240; i++) {
    const input = { gas: true, steer: i > 120 && i < 180 ? 10 : 0 }
    stepRace(race, { p0: input })
    predictCar(copy, input, DT, context)
    for (const key of ['x', 's', 'v', 'vx', 'boost']) assert.equal(copy[key], car[key])
    assert.ok(Math.abs(car.x) <= HALF_WIDTH - 1)
  }
  assert.ok(car.v > 35)
  advance(race, 120, { p0: { brake: true } })
  assert.equal(car.v, 0)
})

test('draft across the lap seam, gain pack speed and refill charge in pursuit', () => {
  const race = raceWith('pack', 'pursuit')
  const [a, b] = race.cars
  Object.assign(a, { s: LENGTH - 4, x: 0, v: 50 })
  Object.assign(b, { s: LENGTH + 6, x: 0, v: 50 })
  stepRace(race, { p0: { gas: true } })
  assert.ok(a.drafting && a.active && a.v > 50)
  assert.ok(!b.drafting && !b.active)
  a.s = b.s + 16
  b.x = -5
  const before = b.boost
  stepRace(race)
  assert.ok(!a.active && !b.drafting && b.active)
  assert.ok(b.boost - before > 6 * DT)
})

test('holding a drift into a bend earns a release boost, amplified by Flow', () => {
  const run = power => {
    const race = raceWith(power)
    const [car] = race.cars
    Object.assign(car, { s: 158, x: 0, v: 48 })
    advance(race, 32, { p0: { steer: 1, drift: true } })
    assert.ok(car.drifting)
    stepRace(race, { p0: { gas: true } })
    assert.ok(car.turbo > 0 && car.boosting)
    const event = race.events.at(-1)
    assert.equal(event.type, 'drift')
    assert.equal(event.side, 1)
    assert.ok(Math.abs(event.burst - car.turbo - DT) < 0.00051)
    return car
  }
  const normal = run('pack')
  const flow = run('flow')
  assert.ok(flow.turbo > normal.turbo && flow.boost > normal.boost)
})

test('releases report only the time gained over an existing free burn', () => {
  for (const [bank, previous, gained] of [
    [0.35, 0, 0.467],
    [1, 0.5, 0.61],
    [3, 2.65, 0],
    [3, 0, 1.65]
  ]) {
    const race = raceWith('pack')
    Object.assign(race.cars[0], { s: 85, v: 55, driftTime: bank, turbo: previous, steer: -1 })
    stepRace(race, { p0: { gas: true } })
    const e = race.events.at(-1)
    assert.equal(e.type, 'drift')
    assert.equal(e.burst, gained)
    assert.equal(e.side, -1)
  }
})

test('a strip boosts once per crossing, including the next lap', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  const pad = PADS[0]
  Object.assign(car, { s: LENGTH + pad.s - 5, x: pad.x, v: 40 })
  advance(race, 14, { p0: { gas: true } })
  assert.equal(race.events.filter(e => e.type === 'pad').length, 1)
  assert.ok(car.v >= 60 && car.boosting && car.turbo > 0)
})

test('strip feedback reports only the speed gained on contact, including slow launches', () => {
  for (const [v, turbo] of [[35, 0], [70, 2.3]]) {
    const race = raceWith('pack')
    const [car] = race.cars
    Object.assign(car, { s: PADS[0].s - 4.1, x: PADS[0].x, v, turbo })
    const control = { ...car, onPad: true }
    const predicted = { ...car }
    const input = { gas: true }
    predictCar(control, input)
    predictCar(predicted, input)
    stepRace(race, { p0: input })
    const event = race.events.find(e => e.type === 'pad')
    assert.equal(car.v, predicted.v)
    assert.equal(event.gain, Math.round((car.v - control.v) * 1000) / 1000)
    assert.ok(Math.round(event.gain * 3.6) >= 30)
  }
})

test('a strip waits for throttle and never kicks again while the car is still on it', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  Object.assign(car, { s: PADS[0].s - 4.1, x: PADS[0].x, v: 40 })
  stepRace(race)
  stepRace(race, { p0: { gas: true, brake: true } })
  assert.ok(car.v < 40 && !car.boosting && !car.turbo)
  stepRace(race, { p0: { gas: true } })
  assert.equal(car.v, 60)
  stepRace(race)
  stepRace(race, { p0: { gas: true } })
  assert.equal(race.events.filter(e => e.type === 'pad').length, 1)
})

test('a ramp launches cars over mud and mines, then lands them back on the road', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  const ramp = RAMPS[0]
  Object.assign(car, { s: ramp.s - 13, x: ramp.x, v: 50 })
  advance(race, 8)
  assert.ok(car.lift > 0 && car.tilt > 0 && car.air === 0)
  advance(race, 10)
  assert.ok(car.air && car.turbo && car.lift > 1.7)
  race.projectiles.push({ id: 84, owner: 'enemy', type: 'mine', s: car.s, x: car.x, v: 0, life: 3 })
  for (let i = 0; i < 85; i++) {
    stepRace(race)
    assert.ok(!car.muddy && !car.hit)
  }
  assert.equal(car.lift, 0)
  assert.equal(car.tilt, 0)
  assert.equal(car.air, 0)
  assert.equal(race.events.filter(e => e.type === 'jump').length, 1)
})

test('grounded cars bog down briefly on the muddy racing line', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  Object.assign(car, { s: MUD[1].s - 7, x: MUD[1].x, v: 50 })
  advance(race, 12)
  assert.ok(car.muddy && car.v < 45)
  advance(race, 38, { p0: { gas: true } })
  assert.ok(!car.muddy && car.v >= 49 * 0.9)
})

test('lane choice awards the advertised item, holding use cannot consume a new one', () => {
  const race = raceWith('pack')
  const [car] = race.cars
  const pickup = race.pickups.find(p => p.type === 'turbo')
  Object.assign(car, { s: pickup.s, x: pickup.x })
  advance(race, 5, { p0: { use: true } })
  assert.equal(car.item, 'turbo')
  assert.ok(pickup.cooldown > 0)
  stepRace(race)
  stepRace(race, { p0: { use: true, gas: true } })
  assert.ok(car.turbo > 1 && car.boosting)
  assert.equal(car.item, null)
})

test('forward shot hits an opponent, or the shield if activated before impact', () => {
  for (const shield of [false, true]) {
    const race = raceWith('pack', 'pack')
    const [shooter, target] = race.cars
    Object.assign(shooter, { s: -10, x: 0, v: 45, item: 'bolt' })
    Object.assign(target, { s: 10, x: 2.3, v: 45, item: shield ? 'shield' : null })
    advance(race, 25, { p0: { use: true }, p1: { use: true } })
    assert.equal(race.projectiles.length, 0)
    assert.equal(target.shield, 0)
    assert.equal(target.hit > 0, !shield)
    const impact = race.events.at(-1)
    assert.equal(impact.type, shield ? 'block' : 'hit')
    assert.equal(impact.car, target.id)
    assert.equal(impact.attacker, shooter.id)
  }
})

test('mines drop behind the car and a second attack cannot chain-stun', () => {
  const race = raceWith('pack', 'pack')
  const [dropper, target] = race.cars
  Object.assign(dropper, { s: 15, x: 0, v: 45, item: 'mine' })
  Object.assign(target, { s: 2, x: 0, v: 45 })
  stepRace(race, { p0: { use: true } })
  const [mine] = race.projectiles
  assert.ok(mine.s < dropper.s && mine.v === 0)
  race.projectiles.push({ ...mine, id: ++race.sequence, s: mine.s + 4 })
  advance(race, 20)
  assert.equal(race.projectiles.length, 0)
  assert.equal(race.events.filter(e => e.type === 'hit').length, 1)
  assert.ok(target.hit && target.v > 0)
})

test('soft body contact separates cars without stopping either one', () => {
  const race = raceWith('pack', 'pack')
  const [a, b] = race.cars
  Object.assign(a, { s: 12, x: 0, v: 50 })
  Object.assign(b, { s: 14, x: 0, v: 45 })
  advance(race, 15)
  assert.ok(Math.abs(a.x - b.x) >= 2)
  assert.ok(a.v > 40 && b.v > 40)
})

test('finish times resolve sub-tick margins and post-race driving cannot reorder the result', () => {
  const race = raceWith('pack', 'pack')
  const [fast, slow] = race.cars
  race.time = 60
  Object.assign(fast, { s: LENGTH * LAPS - 0.7, v: 60 })
  Object.assign(slow, { s: LENGTH * LAPS - 0.2, v: 20 })
  stepRace(race)
  assert.ok(fast.s > slow.s && fast.finish > slow.finish)
  assert.equal(slow.rank, 1)
  const result = slow.finish
  advance(race, 120)
  assert.equal(slow.finish, result)
  assert.equal(slow.rank, 1)
})

test('an exact finish tie holds its order while a phased car rolls past on turbo', () => {
  const race = raceWith('magnet', 'magnet', 'magnet')
  const [a, b] = race.cars
  race.time = 53
  for (const car of [a, b]) {
    Object.assign(car, { s: LENGTH * LAPS - 0.05, x: 0, v: 79, phase: 1.7 })
    car.stats.laps = [26]
  }
  // Deliberately put the previous leader second in the input array.
  a.rank = 2
  b.rank = 1
  // Both cars are coasting down from above the boosted maximum on
  // the exact tick of the tie. Only one continues burning afterwards.
  a.turbo = 1
  stepRace(race)
  assert.ok(a.finish)
  assert.equal(a.finish, b.finish)
  assert.equal(b.rank, 1)
  advance(race, 120)
  assert.ok(a.s > b.s + 5)
  assert.equal(b.rank, 1)
  assert.equal(a.rank, 2)
})

test('a full AI field completes the race deterministically with passes and item use', () => {
  const race = createRace()
  const replay = createRace()
  const seen = new Set()
  let passes = 0
  for (let i = 0; i < 360 / DT; i++) {
    const ranks = race.cars.map(c => c.rank)
    stepRace(race)
    stepRace(replay)
    for (const event of race.events) seen.add(event.type)
    for (const [j, c] of race.cars.entries()) {
      if (c.rank < ranks[j]) passes++
      assert.ok(Math.abs(c.x) <= HALF_WIDTH - 1)
      assert.ok(c.boost >= 0 && c.boost <= 100)
    }
    if (race.cars.every(c => c.finish !== null)) break
  }
  assert.ok(race.cars.every(c => c.finish > 0 && c.stats.laps.length === LAPS))
  assert.ok(passes > GRID && seen.has('use') && seen.has('hit'))
  assert.deepEqual(race, replay)
})

test('steering through turns beats holding gas alone on every Tour circuit', () => {
  for (const track of Object.values(TRACKS)) {
    const times = []
    for (const manual of [false, true]) {
      const race = createRace([{ id: 'human', power: 'pack' }], track.id, 'tour')
      const [player] = race.cars
      let nearby = 0, ticks = 0
      while (!player.finish && ticks < 360 / DT) {
        const steer = manual ? track.bend(player.s + 12) * 47 - player.x * 0.19 : 0
        stepRace(race, { human: { gas: true, steer } })
        ticks++
        if (race.cars.some(c => c.bot && !c.finish && Math.abs(c.s - player.s) <= 25)) nearby++
      }
      if (manual) {
        assert.ok(player.finish > 0 && player.stats.passes > 0)
        assert.ok(nearby / ticks > 0.1, track.name)
      } else assert.equal(player.rank, GRID)
      times.push(player.finish ?? 360)
    }
    // Wall riding still finishes last with full long-gap penalty relief.
    assert.ok(times[0] - times[1] >= 25, track.name + ' ' + times.join(' vs '))
  }
})
