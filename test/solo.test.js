import test from 'node:test'
import assert from 'node:assert/strict'
import { GRID, DT, createRace, stepRace } from '../shared/sim.js'
import { trackFor } from '../shared/track.js'
import { RACE_LIMIT, LAPS } from '../shared/tuning.js'
import { LEVELS } from '../shared/rivals.js'
import {
  championship,
  championshipOrder,
  nextCircuit,
  readCup,
  finishRound,
  soloProfile,
  soloRace,
  SOLO_ID,
  POINTS
} from '../client/solo.js'

const driver = { track: 'nami', name: 'Cora', power: 'sting', model: 'flow' }

test('a slow solo grid can spend two lights preparing effects, but cannot launch while loading', () => {
  const solo = soloRace(driver, 'tour')
  const s = solo.me.s
  assert.equal(solo.ticks, -180)
  solo.warmLights()
  assert.equal(solo.ticks, -300)
  for (let i = 0; i < 60; i++) solo.warmLights(DT)
  assert.equal(solo.ticks, -240)
  solo.pause(true)
  solo.warmLights(0.15)
  assert.equal(solo.ticks, -240)
  solo.pause(false)
  for (let i = 0; i < 100; i++) solo.warmLights(0.25)
  assert.equal(solo.ticks, -180)
  assert.equal(solo.me.s, s)
  assert.equal(solo.race.time, 0)
  for (let i = 0; i < 12; i++) solo.advance(0.25, { gas: true })
  assert.equal(solo.ticks, 0)
  assert.equal(solo.race.time, 0)
  solo.warmLights()
  assert.equal(solo.ticks, 0)
  solo.advance(DT, { gas: true })
  assert.ok(solo.race.time > 0)
})

test('a stalled page cannot skip a start signal or spend a racing tick behind the countdown', () => {
  const solo = soloRace(driver, 'tour')
  const s = solo.me.s
  for (const shown of [4, 3, 2, 1]) {
    // A software renderer may block page paints for well over a second.
    for (let i = 0; i < 210; i++) solo.advance(DT, { gas: true }, 0, shown)
    assert.equal(solo.ticks, (1 - shown) * 60)
    assert.equal(solo.me.s, s)
    assert.equal(solo.race.time, 0)
  }
  solo.advance(DT, { gas: true }, 0, 0)
  assert.equal(solo.ticks, 1)
  assert.ok(solo.race.time > 0)
})

test('a quick second picture hands the remaining countdown to the solo clock without repeating a light', () => {
  const solo = soloRace(driver, 'tour')
  solo.warmLights()
  solo.warmLights(0.25)
  assert.equal(solo.ticks, -285)
  solo.advance(0.25, { gas: true })
  assert.equal(solo.ticks, -270)
  assert.equal(solo.race.time, 0)
})

test('standalone races can cycle through each circuit once before returning to the first', () => {
  const { order } = championship(driver.track, 'tour')
  for (const [i, id] of order.entries()) {
    assert.equal(nextCircuit(id).id, order[(i + 1) % order.length])
  }
})

const heat = (ranks, time = 60) => ranks.map(rank => ({ rank, time: time + rank }))
function garage() {
  const data = new Map()
  return () =>
    soloProfile(
      k => data.get(k),
      (k, v) => data.set(k, v),
      LEVELS
    )
}

test('local event uses the exact same start, fixed-step inputs and collisions as the server', () => {
  const solo = soloRace(driver, 'pro')
  const server = createRace([{ ...driver, id: SOLO_ID }], driver.track, 'pro')
  const control = { gas: true, boost: true, steer: 0.1, drift: true }
  for (let i = 0; i < 30; i++) solo.advance(0.1, control)
  assert.equal(solo.ticks, 0)
  assert.equal(solo.me.s, -12)
  for (let i = 0; i < 6; i++) {
    solo.advance(0.05, control)
    for (let n = 0; n < 3; n++) stepRace(server, { [SOLO_ID]: control })
    assert.deepEqual(solo.race.cars, server.cars)
  }
  solo.pause(true)
  solo.advance(300, control)
  assert.deepEqual(solo.race.cars, server.cars)
  solo.pause(false)
  solo.advance(DT, control)
  stepRace(server, { [SOLO_ID]: control })
  assert.deepEqual(solo.race.cars, server.cars)
})

test('a stalled renderer gets one shared movement allowance across timer and paint', () => {
  const solo = soloRace(driver, 'tour')
  const gas = { gas: true }
  for (let i = 0; i < 12; i++) solo.advance(0.25, gas, -180)
  assert.equal(solo.ticks, 0)
  for (let i = 0; i < 300; i++) solo.advance(i % 2 ? DT * 0.92 : DT * 0.43, gas, -15)
  assert.equal(solo.ticks, 12)
  assert.ok(Math.abs(solo.race.time - 0.2) < 1e-8)
  solo.me.item = 'turbo'
  solo.fire()
  solo.advance(0.1, gas, 0)
  assert.equal(solo.me.item, 'turbo')
  solo.advance(DT, gas, 12)
  assert.equal(solo.ticks, 13, 'no catch-up burst')
  assert.equal(solo.me.item, null)
  solo.advance(2, gas, 12)
  assert.equal(solo.ticks, 24)
})

test('normal render cadence preserves every tick and car through the lights and launch', () => {
  const a = soloRace(driver, 'tour')
  const b = soloRace(driver, 'tour')
  const controls = { gas: true, steer: 0.11, boost: true }
  for (let i = 0; i < 95; i++) {
    const elapsed = DT * ((i % 7) + 1)
    a.advance(elapsed, controls, a.ticks)
    b.advance(elapsed, controls)
  }
  assert.equal(a.ticks, b.ticks)
  assert.deepEqual(a.race.cars, b.race.cars)
})

test('a solo item tap persists through a render without a simulation tick and clears on pause', () => {
  const solo = soloRace(driver, 'sport')
  for (let i = 0; i < 12; i++) solo.advance(0.25, {})
  solo.me.item = 'turbo'
  solo.fire()
  solo.advance(DT / 3, {})
  assert.equal(solo.me.item, 'turbo')
  solo.advance((DT * 2) / 3, {})
  assert.ok(solo.me.turbo)
  assert.equal(solo.me.item, null)
  solo.me.item = 'cell'
  solo.fire()
  solo.pause(true)
  solo.pause(false)
  solo.advance(0.1, {})
  assert.equal(solo.me.item, 'cell')
})

test('points, places and time break championship ties fairly', () => {
  const cup = championship('caldera', 'legend')
  cup.rounds.push(heat([1, 2, 3, 4, 5, 6, 7, 8]), heat([2, 1, 3, 4, 5, 6, 7, 8]))
  const leaders = () =>
    championshipOrder(cup)
      .slice(0, 2)
      .map(s => s.slot)
  assert.deepEqual(leaders(), [1, 0])
  cup.rounds[0][0].time -= 0.05
  assert.deepEqual(leaders(), [0, 1])
  cup.rounds = [heat([1, 2, 3, 4, 5, 6, 7, 8]), heat([5, 4, 3, 2, 1, 6, 7, 8])]
  // Scoring a DNF does not award the points of the driver's road position.
  cup.rounds[1][4].time = null
  assert.equal(championshipOrder(cup).find(s => s.slot === 4).points, POINTS[4])
  assert.equal(championshipOrder(cup)[0].slot, 0)
})

test('changing circuits, pausing and releasing the controls never advance a cup twice', () => {
  const load = garage()
  const start = load()
  start.choose('tour')
  let cup = start.replace('caldera')
  assert.deepEqual(cup.order, ['caldera', 'nami', 'spire', 'delta', 'vale', 'lido'])
  for (let i = 0; i < cup.order.length; i++) {
    const profile = load()
    const session = soloRace(driver, profile.level, cup)
    assert.equal(session.race.track, cup.order[i])
    assert.equal(session.race.difficulty, 'tour')
    assert.equal(session.race.cars.length, GRID)
    assert.equal(finishRound(cup, session.race), false)
    const track = trackFor(session.race.track)
    for (let k = 0; k < 3650 && !session.complete; k++) {
      const car = session.me
      const steer = track.bend(car.s + 12) * 47 - car.x * 0.19
      session.advance(0.1, { steer, gas: true, boost: true, use: false })
    }
    assert.ok(session.complete)
    assert.ok(session.race.cars.every(c => c.finish > 0))
    session.advance(0.1, {})
    assert.equal(finishRound(cup, session.race), false)
    assert.equal(cup.rounds.length, i + 1)
    profile.save(session)
    profile.save(session)
    if (i + 1 < cup.order.length) {
      cup = load().saved
      assert.equal(cup.rounds.length, i + 1)
    } else {
      assert.equal(load().saved, null)
      assert.equal(load().honours.tour, Number(championshipOrder(cup)[0].slot === 0))
    }
  }
})

test('a three-circuit championship resumes the original order and awards its title after three rounds', () => {
  const previous = {
    order: ['caldera', 'nami', 'lido'],
    difficulty: 'tour',
    rounds: [heat([1, 2, 3, 4, 5, 6, 7, 8]), heat([1, 2, 3, 4, 5, 6, 7, 8])]
  }
  const cup = readCup(JSON.stringify(previous), LEVELS)
  assert.deepEqual(cup, previous)
  const profile = garage()()
  const session = soloRace(driver, 'tour', cup)
  assert.equal(session.race.track, 'lido')
  for (let i = 0; i < 12; i++) session.advance(0.25, {})
  session.race.time = RACE_LIMIT - DT
  session.advance(0.25, {})
  assert.equal(session.complete, true)
  assert.equal(cup.rounds.length, 3)
  profile.save(session)
  assert.equal(profile.saved, null)
  assert.equal(profile.honours.tour, 1)
})

test('a corrupt saved series is never used for results or difficulty', () => {
  const cup = championship('lido', 'pro')
  cup.rounds.push(heat([1, 2, 3, 4, 5, 6, 7, 8]))
  const read = value => readCup(JSON.stringify(value), LEVELS)
  assert.deepEqual(read(cup), cup)
  for (const bad of [
    null,
    {},
    { ...cup, difficulty: 'constructor' },
    { ...cup, order: ['lido', 'lido', 'lido'] },
    { ...cup, rounds: [heat([1, 1, 3, 4, 5, 6, 7, 8])] },
    { ...cup, rounds: [Array(8).fill(null)] }
  ])
    assert.equal(read(bad), null)
  cup.rounds[0][4].time = '<b>1</b>'
  assert.equal(read(cup), null)
})

test('a stopped driver times out once, keeps splits and can continue a series with zero points', () => {
  const load = garage()
  const profile = load()
  const cup = profile.replace('lido')
  const solo = soloRace(driver, profile.level, cup)
  for (let i = 0; i < 12; i++) solo.advance(0.25, {})
  // Arrive two ticks short of the time limit, then pause.
  solo.race.time = RACE_LIMIT - 2 * DT
  solo.me.stats.laps.push(53.12)
  solo.pause(true)
  solo.advance(1, {})
  solo.pause(false)
  solo.advance(DT, { brake: true })
  assert.equal(solo.complete, false)
  assert.equal(finishRound(cup, solo.race), false)
  solo.advance(0.25, { brake: true })
  assert.equal(solo.complete, true)
  assert.equal(solo.me.finish, null)
  assert.equal(solo.race.time, RACE_LIMIT)
  assert.deepEqual(solo.me.stats.laps, [53.12])
  solo.advance(0.25, { gas: true })
  assert.equal(cup.rounds.length, 1)
  assert.equal(championshipOrder(cup).find(row => row.slot === 0).points, 0)
  profile.save(solo)
  const next = soloRace(driver, profile.level, load().saved)
  assert.equal(next.race.track, 'caldera')
  assert.equal(next.race.time, 0)
})

test('new solo profiles start on Tour, keep difficulty choices and rotate per circuit only after a result', () => {
  const profile = garage()
  assert.equal(profile().level, 'tour')
  profile().choose('pro')
  assert.equal(profile().level, 'pro')
  const records = { nami: { races: 0 }, lido: { races: 13 } }
  const fresh = () => soloRace(driver, 'pro', null, null, records)
  assert.equal(fresh().race.plan, 0)
  const restart = fresh()
  assert.equal(restart.race.plan, 0)
  records.nami.races++
  assert.equal(restart.race.plan, 0)
  assert.equal(fresh().race.plan, 1)
  const cup = championship('lido', 'legend')
  assert.equal(soloRace(driver, 'tour', cup, null, records).race.plan, 5)
})

test('a solo finish at the limit scores once and closes the clock without a frozen 1.45 second wait', () => {
  for (const ticks of [1, 23, 79]) {
    const cup = championship(driver.track, 'tour')
    const samples = []
    const solo = soloRace(driver, 'tour', cup, (race, last) => {
      if (last) samples.push(race.time)
    })
    for (let i = 0; i < 12; i++) solo.advance(0.25, {})
    solo.race.time = RACE_LIMIT - ticks * DT
    Object.assign(solo.me, { s: trackFor(driver.track).length * LAPS - 0.4, v: 55, x: 0 })
    solo.me.stats.laps = Array(LAPS - 1).fill(60)
    for (let i = 0; i < ticks; i++) solo.advance(DT, { gas: true })
    assert.equal(solo.complete, true)
    assert.equal(solo.race.time, RACE_LIMIT)
    assert.ok(solo.me.finish < RACE_LIMIT && solo.me.finish > RACE_LIMIT - ticks * DT)
    assert.equal(cup.rounds[0][0].time, solo.me.finish)
    assert.ok(solo.race.cars.slice(1).every(r => r.finish == null))
    assert.ok(samples.length === 1 && Math.abs(samples[0] - RACE_LIMIT) < 1e-6)
    solo.advance(0.25, { gas: true })
    assert.equal(cup.rounds.length, 1)
    assert.equal(samples.length, 1)
  }
})

test('skipping the victory shot settles the same rivals, series, and final film sample exactly once', () => {
  function run(skip) {
    const cup = championship(driver.track, 'tour')
    let final = 0
    const session = soloRace(driver, 'tour', cup, (_, end) => {
      if (end) final++
    })
    session.skipFinish()
    assert.equal(session.complete, false)
    for (let i = 0; i < 12; i++) session.advance(0.25, {})
    session.race.time = 231
    for (const [j, c] of session.race.cars.entries()) {
      Object.assign(c, { s: finishDistance - 0.42 - 93 * j, v: 54, x: j % 2 ? 2 : -2 })
      c.stats.laps = Array(LAPS - 1).fill(46)
    }
    session.advance(DT, { gas: true })
    assert.ok(session.me.finish)
    session.pause(true)
    assert.equal(session.paused, false)
    assert.equal(session.complete, false)
    if (skip) session.skipFinish()
    else for (let i = 0; i < 500 && !session.complete; i++) session.advance(DT, {})
    assert.equal(session.complete, true)
    session.skipFinish()
    session.advance(0.25, {})
    session.pause(true)
    assert.equal(session.paused, false)
    assert.equal(final, 1)
    assert.equal(cup.rounds.length, 1)
    assert.ok(cup.rounds[0].every(row => row.time > 0))
    return cup
  }
  const finishDistance = trackFor(driver.track).length * LAPS
  assert.deepEqual(run(true), run(false))
})
