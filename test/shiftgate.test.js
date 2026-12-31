import test from 'node:test'
import assert from 'node:assert/strict'
import { DT, LAPS, createRace, stepRace } from '../shared/sim.js'
import { GATE, gateTarget, incomingGate, stepGates } from '../shared/shiftgate.js'
import { TRACKS } from '../shared/track.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'
import { soloRace } from '../client/solo.js'

const track = TRACKS.lido
function duel(players = 2) {
  const race = createRace(
    Array.from({ length: players }, (_, i) => ({ id: 'p' + i, model: 'pack', power: 'swap' }))
  )
  race.cars.length = players
  race.cars.forEach((car, i) => Object.assign(car, { x: 0, s: 17 + 18 * i, v: 50, boost: 40 + 10 * i }))
  return race
}
const ticks = Math.round(GATE.cast / DT)
function run(r, steps = 1, input = {}) {
  for (let i = 0; i < steps; i++) stepRace(r, input)
}
function lock(r) {
  const [a, b] = r.cars
  assert.equal(gateTarget(r, a, track), b)
  run(r, 1, { p0: { swap: true } })
  assert.equal(incomingGate(r, b), a)
  assert.ok(a.gate && a.powerTimer > 0)
  assert.equal(r.events.at(-1).type, 'gateLock')
}
test('a warned swap exchanges poses, preserves speed, tank and item and requires a fresh activation', () => {
  const race = duel()
  const [a, b] = race.cars
  a.item = 'bolt'
  b.item = 'mine'
  lock(race)
  const row = readFrame(compactFrame({ type: 'frame', cars: race.cars })).cars[0]
  assert.equal(row.gate, 2)
  assert.equal(row.powerTimer, a.powerTimer)
  run(race, ticks - 1)
  assert.ok(a.s < b.s)
  const before = b.s - a.s
  const aTank = a.boost,
    bTank = b.boost
  run(race, 1, { p0: { gas: true, swap: true }, p1: { gas: true } })
  assert.ok(a.s > b.s && Math.abs(a.s - b.s - before) < 0.05)
  assert.equal(a.rank, 1)
  assert.equal(a.item, 'bolt')
  assert.equal(b.item, 'mine')
  assert.ok(a.v > b.v && a.v - b.v < 1 && a.turbo > 0)
  // Tucking behind the target earned tow charge during the warning.
  assert.ok(Math.abs(a.boost - aTank - GATE.charge) < 1e-6)
  assert.ok(b.boost >= bTank && b.boost - bTank < 0.1)
  assert.equal(race.events.filter(e => e.type === 'gateCross').length, 1)
  assert.ok(b.gateGuard && a.powerCooldown > 11.95)
  run(race, 6, { p1: { swap: true } })
  assert.equal(b.gate, 0)
  assert.equal(a.stats.passes, 1)
  assert.equal(b.stats.passes, 0)
  assert.equal(a.stats.hits, 0)
})

test('a swap preserves the strip progress at each position', () => {
  const race = duel()
  const [a, b] = race.cars
  const pad = track.pads[0]
  Object.assign(a, { gate: 2, s: pad.s - 18, x: pad.x, onPad: false, padCharge: 0 })
  Object.assign(b, { s: pad.s, x: pad.x, onPad: true, padCharge: 0.375 })
  stepGates(race, [{}, {}], track, () => {})
  assert.deepEqual([a.s, a.onPad, a.padCharge], [pad.s, true, 0.375])
  assert.deepEqual([b.s, b.onPad, b.padCharge], [pad.s - 18, false, 0])
})

test('Shiftgate cannot steal a lap, cross a fork, reach a distant driver or skip a screened car', () => {
  for (const change of [
    { s: 22 },
    { s: 48 },
    { x: 4 },
    { route: 1 },
    { air: 0.5 },
    { lift: 0.5 },
    { shield: 2 },
    { finish: 2 },
    { phase: 0.25 },
    { s: track.length + 35 },
    { immunity: 0.5 },
    { crash: 0.3 },
    { gateGuard: 0.5 },
    { v: 20 }
  ]) {
    const r = duel()
    const [a, b] = r.cars
    Object.assign(b, change)
    assert.equal(gateTarget(r, a, track), null, JSON.stringify(change))
  }
  for (const [from, to] of [
    [track.length - 11, track.length + 7],
    [track.length * LAPS - 35, track.length * LAPS - 16],
    [284, 302]
  ]) {
    const r = duel()
    r.cars[0].s = from
    r.cars[1].s = to
    assert.equal(gateTarget(r, r.cars[0], track), null)
  }
  const r = duel(3)
  r.cars[2].s = 40
  r.cars[1].x = 5.6
  assert.equal(gateTarget(r, r.cars[0], track), null)
})

test('the target gets the full tell and can shield, jump or steer clear', () => {
  for (const choice of ['shield', 'hop', 'evade']) {
    const r = duel()
    const [a, b] = r.cars
    lock(r)
    run(r, choice === 'evade' ? 9 : ticks - 1)
    if (choice === 'evade') run(r, ticks, { p1: { steer: 1 } })
    else {
      b.item = choice
      run(r, 1, { p1: { use: true } })
    }
    assert.equal(a.gate, 0, choice)
    assert.equal(r.events.find(e => e.type === 'gateMiss').reason, choice === 'shield' ? 'shield' : 'evade')
    assert.equal(
      r.events.some(e => e.type === 'gateCross'),
      false
    )
    if (choice === 'shield') assert.ok(b.shield === 0 && b.stats.blocks === 1 && b.turbo > 1)
    assert.ok(a.powerCooldown < GATE.cooldown)
  }
})

test('a landing hazard detected after lock cancels both ends of a swap', () => {
  for (const kind of ['mine', 'barrel', 'rival', 'ramp', 'rail', 'split']) {
    const r = duel()
    const [a, b] = r.cars
    lock(r)
    run(r, ticks - 1)
    const p = { x: b.x, s: b.s + 9, route: 0 }
    if (kind === 'mine') r.projectiles.push({ ...p, id: 3, owner: b.id, type: 'mine', life: 2, v: 0 })
    if (kind === 'barrel') r.obstacles.push({ ...p, type: 'barrel', radius: 0.5, height: 1, cooldown: 0 })
    if (kind === 'rival') r.cars.push({ ...duel(3).cars[2], s: b.s + 5, x: b.x + 2.5 })
    if (kind === 'ramp') {
      b.s = track.ramps[0].s - 19
      a.s = b.s - 18
      b.x = a.x = track.ramps[0].x
    }
    if (kind === 'rail') b.x = a.x = 7.92
    if (kind === 'split') {
      b.s = track.cuts[0].start - 6
      a.s = b.s - 18
    }
    run(r)
    assert.equal(a.gate, 0, kind)
    assert.ok(a.s < b.s, kind)
    assert.equal(
      r.events.some(e => e.type === 'gateCross'),
      false,
      kind
    )
    assert.equal(r.events.find(e => e.type === 'gateMiss').reason, 'blocked')
  }
})

test('three simultaneous requests share no target, and no caller can chain out of a lock', () => {
  const r = duel(4)
  const control = Object.fromEntries(r.cars.map(c => [c.id, { swap: true }]))
  run(r, 1, control)
  assert.deepEqual(
    r.cars.map(c => c.gate),
    [2, 0, 4, 0]
  )
  run(r, ticks + 1, control)
  assert.deepEqual(
    r.cars.map(c => c.rank),
    [3, 4, 1, 2]
  )
  assert.equal(r.events.filter(e => e.type === 'gateCross').length, 2)
})

test('a short solo press survives until one tick and pausing clears a pending press', () => {
  const solo = soloRace({ track: 'lido', power: 'swap' }, 'sport')
  solo.swap()
  for (let i = 0; i < 12; i++) solo.advance(0.25, {})
  solo.race.cars.length = 2
  Object.assign(solo.me, { v: 50, s: 16, x: 0 })
  Object.assign(solo.race.cars[1], { v: 50, s: 34, x: 0, bot: false })
  solo.swap()
  solo.pause(true)
  solo.pause(false)
  solo.advance(DT, {})
  assert.equal(solo.me.gate, 0)
  solo.swap()
  solo.advance(0.5 * DT, {})
  assert.equal(solo.me.gate, 0)
  solo.advance(0.5 * DT, {})
  assert.equal(solo.me.gate, 2)
})

test('a lock cannot farm charge on immediate jumps, shields or brakes, and sustained tracking pays only what fits', () => {
  for (const mode of ['jump', 'shield', 'braking', 'full', 'escape']) {
    const r = duel()
    lock(r)
    const [a, b] = r.cars
    if (mode !== 'jump') run(r, 17)
    if (mode === 'full') a.boost = 99
    if (mode === 'jump') a.item = 'hop'
    else if (mode === 'shield') b.item = 'shield'
    else b.x = 5
    if (mode === 'braking') a.braking = true
    run(r, 1, { p0: { brake: mode === 'braking', use: true }, p1: { use: true } })
    const miss = r.events.find(e => e.type === 'gateMiss')
    assert.ok(miss)
    assert.equal(miss.gain, mode === 'escape' ? 15 : mode === 'full' ? 1 : 0, mode)
  }
})

test('steering out of your own lock earns nothing from either side of the circuit', () => {
  for (const side of [1, -1]) {
    const r = duel()
    const [a, b] = r.cars
    a.x = b.x = 2.5 * side
    lock(r)
    assert.equal(a.meter, 2.5 * side)
    run(r, ticks, { p0: { steer: -side } })
    assert.equal(r.events.find(e => e.type === 'gateMiss')?.gain, 0)
    assert.equal(a.meter, 0)
  }
})

test('there is room to fight back before the finish even when a target accelerates during a lock', () => {
  const r = duel()
  const [a, b] = r.cars
  a.stats.laps = Array(LAPS - 1).fill(42)
  b.stats.laps = Array(LAPS - 1).fill(42)
  r.time = LAPS * 42 - 3
  a.s = LAPS * track.length - 146
  b.s = a.s + 16
  lock(r)
  run(r, ticks - 1)
  b.s = LAPS * track.length - 53
  a.s = b.s - 16
  run(r)
  assert.equal(r.events.at(-1).type, 'gateMiss')
  assert.equal(a.rank, 2)
  assert.equal(a.finish, null)
})

test('live locks and aftermath reuse the light field and do not send a burst through reduced motion', async () => {
  const { shiftLights } = await import('../client/shift-lights.js')
  const { lightField } = await import('../client/weapon-light.js')
  const { Group } = await import('three')
  const group = new Group()
  const batch = lightField(group)
  const fx = shiftLights(track, batch)
  const r = duel()
  const [a, b] = r.cars
  const draw = (me, calm) => {
    batch.begin()
    fx.update(DT, r, me, calm)
    batch.end()
    const active = group.children.filter(o => o.visible)
    if (!active.length) return 0
    assert.equal(active.length, 1)
    const g = active[0].geometry
    const count = g.drawRange.count
    assert.ok(count > 0 && count < g.index.count)
    assert.ok(g.attributes.position.array.subarray(0, count * 2).every(Number.isFinite))
    return count
  }
  const ready = draw(a, false)
  assert.ok(ready)
  lock(r)
  assert.ok(draw(b, false) > ready)
  assert.ok(draw(b, true) < draw(b, false))
  run(r, ticks)
  fx.event(
    r.events.find(e => e.type === 'gateCross'),
    a
  )
  assert.ok(draw(b, false) > 0)
  assert.equal(draw(b, true), 0)
  for (let i = 0; i < 28; i++) draw(a, false)
  assert.equal(draw(b, false), 0)
  batch.dispose()
})

test('a one-lap race protects its finish from a late Shiftgate on the first approach', () => {
  const race = duel()
  const [a, b] = race.cars
  b.s = track.length - (b.v * GATE.cast + 45)
  a.s = b.s - 18
  assert.equal(gateTarget(race, a, track), b)
  race.oneLap = true
  assert.equal(gateTarget(race, a, track), null)
})
