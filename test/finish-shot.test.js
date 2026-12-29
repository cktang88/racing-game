import assert from 'node:assert/strict'
import test from 'node:test'
import { lapsFor } from '../shared/tuning.js'
import { createRace, stepRace, DT } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { finishCaption, finalRoll } from '../client/finish-shot.js'

test('the final human gets a moving run-out on every circuit without changing official poses or a DNF', () => {
  for (const course of Object.values(TRACKS)) {
    const race = createRace([{ name: 'Finn', id: 'f', power: 'trail' }], course.id)
    const me = race.cars[0],
      other = race.cars[1],
      end = course.length * lapsFor(course)
    Object.assign(me, { finish: 203.41, v: 61, s: end + 1, x: 1.8, rank: 3 })
    Object.assign(other, { finish: null, v: 60, s: end - 1, x: -1.8, rank: 4 })
    race.time = 203.422
    race.projectiles = [{ type: 'bolt' }]
    const before = structuredClone(race)
    const cut = finalRoll(race, me, 31500)
    assert.equal(cut.advance(31500), true)
    assert.equal(cut.advance(32300), true)
    assert.ok(cut.driver.s > me.s + 38)
    assert.equal(cut.driver.finish, me.finish)
    assert.equal(cut.view.cars[1].finish, null)
    assert.deepEqual(cut.view.projectiles, [])
    assert.ok(Math.abs(cut.view.time - race.time - 0.8) < DT + 1e-6)
    const still = structuredClone(cut.view)
    cut.advance(32300)
    assert.deepEqual(cut.view, still)
    assert.equal(cut.advance(32939), false)
    assert.deepEqual(race, before)
  }
})
test('a late finisher gets only the remaining time and an earlier finisher never plays the shot twice', () => {
  const race = createRace()
  const me = race.cars[0]
  assert.equal(finalRoll(race, me, 0), null)
  race.time = 202
  me.finish = 201
  const cut = finalRoll(race, me, 0)
  assert.equal(cut.advance(200), true)
  assert.equal(cut.advance(451), false)
  me.finish = 200
  assert.equal(finalRoll(race, me, 0), null)
})
test('the strip waits for the official time and never labels a tied millisecond as a new personal best', () => {
  assert.equal(finishCaption({ finish: null }), null)
  const me = { finish: 237.9596, rank: 1 }
  assert.deepEqual(finishCaption(me, 238.01), {
    position: 'P1',
    title: 'Victory',
    time: '3:57.960',
    clock: 'Personal best'
  })
  assert.equal(finishCaption(me, 237.9601).clock, 'Race time')
  assert.equal(finishCaption({ ...me, rank: 3 }, null).title, 'Podium')
  assert.equal(finishCaption({ ...me, rank: 8 }, null).title, 'Finish')
})

test('AI relay keeps the official place and never advertises a personal win', () => {
  assert.deepEqual(finishCaption({ finish: 201, rank: 1, assisted: true }, 210), {
    position: 'P1',
    title: 'Finish',
    time: '3:21.000',
    clock: 'AI relay'
  })
})

test('a 33 ms Lido win stays side by side as the second car carries its turbo past the line', () => {
  // Approximate poses from the two frames after a final-lap finish.
  const race = createRace([
    { id: 'red', model: 'volt', power: 'pack' },
    { id: 'blue', model: 'pack', power: 'magnet' }
  ])
  race.cars.length = 2
  race.time = 195.3
  const [a, b] = race.cars
  const end = TRACKS.lido.length * lapsFor(TRACKS.lido)
  Object.assign(a, {
    finish: 195.259,
    rank: 1,
    s: end + 2.952,
    v: 72,
    x: -1.44,
    vx: -3.5,
    steer: -0.21,
    turbo: 0.25
  })
  Object.assign(b, {
    finish: 195.293,
    rank: 2,
    s: end + 0.486,
    v: 68.4,
    x: -4.03,
    vx: -6.3,
    steer: -0.5,
    turbo: 0.9
  })
  const roll = finalRoll(race, a, 0)
  for (let i = 1; i <= 81; i++) {
    stepRace(race)
    assert.ok(roll.advance((i + 0.01) * 1000 * DT))
    for (const {
      cars: [winner, runner]
    } of [race, roll.view]) {
      if (Math.abs(winner.s - runner.s) < 3.75) assert.ok(winner.x - runner.x > 2)
      assert.equal(winner.rank, 1)
      assert.equal(winner.finish, 195.259)
      assert.equal(runner.finish, 195.293)
    }
  }
  assert.ok(a.s < b.s)
  assert.equal(race.events.length, 0)
})
