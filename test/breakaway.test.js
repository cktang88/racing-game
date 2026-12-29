import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { leaderClock } from '../client/breakaway.js'
import { winningMargin } from '../client/race-highlights.js'

const { lido, nami } = TRACKS

function run(clock, from, through, position, track = lido) {
  for (let i = from * 60; i <= through * 60; i++) clock.sample(i / 60, position(i / 60), track)
}

test('the leader sees time at equal progress, including past the lap seam and on another lap', () => {
  const clock = leaderClock()
  run(clock, 0, 60, t => (t < 20 ? 40 * t : 800 + 80 * (t - 20)))
  // At 80 m/s the current gap is 45 s of travel, but P1 was slower back then.
  assert.equal(clock.lead(400, 'Sol'), 50)
  assert.equal(clock.lead(3800, 'Jett'), 2.5)
  assert.equal(clock.lead(3880, 'Jett'), 2.5)
  assert.equal(clock.lead(3900, 'Jett'), undefined)
  assert.equal(clock.lead(3860, 'Jett'), undefined)
  assert.equal(clock.lead(3840, 'Jett'), 2)
})

test('server repeats hold time and a different P2 or an invalid clock cannot inherit a lead', () => {
  const clock = leaderClock()
  run(clock, 0, 6, t => 60 * t)
  for (let i = 0; i < 100; i++) clock.sample(6, 360, lido)
  assert.equal(clock.lead(120, 'A'), 4)
  assert.equal(clock.lead(60, 'B'), 5)
  clock.sample(6.6, 396, lido)
  assert.equal(clock.lead(60, 'B'), undefined)
  for (const [time, s, track, guard] of [
    [0, 0, lido, 0],
    [6.05, 363, nami, 0],
    [6.05, 355, lido, 0],
    [6.05, 500, lido, 0],
    [6.05, 371, lido, 2.5]
  ]) {
    run(clock, 0, 6, t => 60 * t)
    assert.equal(clock.lead(120, 'A'), 4)
    clock.sample(time, s, track, guard)
    assert.equal(clock.lead(60, 'A'), undefined)
  }
  clock.reset()
  assert.equal(clock.lead(0, 'A'), undefined)
})

test('compare the same section on consecutive laps, skipping the standing start', () => {
  const marks = { vale: [1370, 2690], spire: [1430, 2810], delta: [2040, 4060], lido: [930, 1680], caldera: [860, 1665], nami: [795, 1970] }
  for (const [id, track] of Object.entries(TRACKS)) {
    const clock = leaderClock(),
      [a, b] = marks[id]
    assert.equal(track.branch(a), undefined)
    assert.equal(track.branch(b), undefined)
    const me = {},
      race = { cars: [me] }
    const found = new Set()
    for (let t = 0; t < 300 * 20; t++) {
      // First lap at 60 m/s, second at 50, third at 75.
      const u = t / 20 - track.length / 60
      const v = u - track.length / 50
      me.s = u < 0 ? t * 3 : v < 0 ? track.length + 50 * u : 2 * track.length + 75 * v
      if (me.s > 3 * track.length) break
      clock.sample(t / 20, me.s, track)
      const split = clock.sector(race, me, true)
      if (split) found.add(split)
    }
    const sections = [...found]
    assert.deepEqual(
      sections.map(x => [x.lap, x.sector]),
      [
        [1, 2],
        [2, 1],
        [2, 2]
      ]
    )
    const expected = [(b - a) / 300, -a / 150, -(b - a) / 150]
    sections.forEach((section, i) => assert.ok(Math.abs(section.delta - expected[i]) < 0.01))
    assert.equal(clock.sector(race, me, true), undefined)
  }
})

test('nearby traffic on any lap or a threat wins the row and a dismissed split stays dismissed', () => {
  const clock = leaderClock(),
    me = { s: 4500 },
    rival = { s: 2200 }
  const race = { cars: [me, rival] }
  for (const threat of [true, false]) {
    run(clock, 0, 75, t => t * 60)
    assert.equal(clock.sector(race, me, true).sector, 2)
    if (!threat) rival.s = me.s - lido.length + 12
    assert.equal(clock.sector(race, me, !threat), undefined)
    rival.s = 2200
    assert.equal(clock.sector(race, me, true), undefined)
  }
})

test('victory margin matches official clock rounding even across minute boundaries', () => {
  const winner = { finish: 179.99965, rank: 1 }
  const other = finish => ({ finish, rank: 2 })
  assert.equal(winningMargin(winner, [other(202.3144), winner]), '22.314 s')
  assert.equal(winningMargin(winner, [other(180), winner]), null)
  assert.equal(winningMargin(winner, [other(180.4), winner]), null)
  assert.equal(winningMargin(winner, [other(null)]), null)
  assert.equal(winningMargin(winner, []), null)
  assert.equal(winningMargin(other(201), [winner]), null)
})
