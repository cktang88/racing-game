import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceAlong, makeObstacles, pickupRows, routeGuide } from '../shared/course.js'
import { createRace, DT, GRID, predictCar, stepRace } from '../shared/sim.js'
import { JUMP, LOOSE, PAD, padSpan, onShoulder } from '../shared/surfaces.js'
import { CUT_CENTER, FORK_X, TRACKS } from '../shared/track.js'

test('the entire boost strip fits between the rails with room for the car', () => {
  // Check both edges along each entire strip. The Tideway rail
  // narrows toward the merge and used to cut across the painted strip.
  for (const track of Object.values(TRACKS)) {
    for (const pad of track.pads) {
      const span = padSpan(pad)
      assert.ok(span > 4, track.id + ' at ' + pad.s)
      for (let s = pad.s - span; s <= pad.s + span; s += 0.5) {
        for (const side of [-1, 1]) {
          const margin = track.edge(s, side) - side * pad.x - PAD.half
          assert.ok(margin >= 1.05, `${track.name} strip at ${pad.s} m has ${margin} m at ${s} m`)
          assert.ok(!onShoulder(track, s, pad.x + side * PAD.half), track.id + ' at ' + s)
        }
      }
    }
  }
})

test('boost runs vary by circuit section and stay clear of other road features', () => {
  for (const track of Object.values(TRACKS)) {
    const props = makeObstacles(track).filter(p => !p.route)
    assert.ok(new Set(track.pads.map(padSpan)).size > 1)
    for (const pad of track.pads) {
      const distance = s => Math.abs(track.gap(s - pad.s)) - padSpan(pad)
      const sameLane = (p, half) => Math.abs(p.x - pad.x) < PAD.half + half
      const at = track.id + ' strip at ' + pad.s
      for (const s of pickupRows[track.id]) assert.ok(distance(s) >= 3, at)
      for (const prop of props)
        if (prop.period || sameLane(prop, prop.radius)) assert.ok(distance(prop.s) >= prop.radius + 3, at)
      for (const dirt of track.dirt)
        if (sameLane(dirt, LOOSE.half)) assert.ok(distance(dirt.s) >= LOOSE.span, at)
      for (const ramp of track.ramps) {
        if (!sameLane(ramp, ramp.width ?? JUMP.half)) continue
        const approach = track.gap(ramp.s - pad.s) > 0 ? JUMP.run + JUMP.guide : 0
        assert.ok(distance(ramp.s) >= approach, at)
      }
    }
  }
})

test('fork guidance anticipates a slide but the crossing position still chooses the route', () => {
  for (const track of Object.values(TRACKS)) {
    for (const cut of track.cuts) {
      for (const intent of [-1, 1]) {
        const car = {
          s: track.length + cut.start - 10,
          x: cut.side * (FORK_X - intent * 0.4),
          v: 50,
          vx: cut.side * intent * 5,
          route: 0
        }
        assert.equal(Math.sign(routeGuide(car, track)), intent * cut.side)
        assert.equal(car.route, 0)
        // Countersteer and hold the original lateral position up to the line.
        car.vx = 0
        car.s += 9.8
        advanceAlong(car, 0.5, track)
        assert.equal(car.route, intent > 0 ? 0 : cut.route)
      }
    }
  }
})

test('boosting through either Nami divider approach avoids a one-tick sideways jump', () => {
  const track = TRACKS.nami
  for (const cut of track.cuts) {
    const [car] = createRace([{ id: 'probe', power: 'flow' }], track.id).cars
    Object.assign(car, { s: cut.start - 32, x: 4 * cut.side, v: 68, boost: 85 })
    let previous = car.x
    for (let tick = 0; tick < 60 && car.s < cut.start + 2; tick++) {
      predictCar(car, { gas: true, boost: true })
      const lateral = car.x + (car.route ? CUT_CENTER * cut.side : 0)
      assert.ok(Math.abs(lateral - previous) < 0.45, cut.name)
      previous = lateral
    }
    assert.ok(car.s >= cut.start + 2)
  }
})

test('Nami leaves a passing lane for a boosted middle-row launch', () => {
  const race = createRace([{ id: 'player', power: 'pack' }], 'nami')
  const [driver] = race.cars
  for (const rival of race.cars) {
    if (rival.s > driver.s) assert.ok(Math.abs(rival.x - driver.x) > 2.1)
  }
  for (let tick = 0; tick < 1 / DT; tick++) stepRace(race, { player: { boost: true } })
  const hits = race.events.filter(e => e.car === driver.id && e.type === 'impact' && e.source === 'car')
  assert.ok(hits.every(e => e.speed < 7), 'hard contact in the first second')
  assert.ok(driver.s > 0)
})

test('Nami bot launch inputs never apply to human drivers occupying the same slots', () => {
  const players = Array.from({ length: GRID }, (_, i) => ({ id: 'p' + i, power: 'flow' }))
  const race = createRace(players, 'nami')
  stepRace(race)
  for (const car of race.cars) {
    assert.equal(car.boosting, false)
    assert.equal(car.steer, 0)
  }
})
