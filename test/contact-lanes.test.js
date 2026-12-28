import assert from 'node:assert/strict'
import test from 'node:test'
import { carContact, carOverlap, CAR_LENGTH, CAR_WIDTH } from '../shared/contacts.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { LAPS, createRace, stepRace } from '../shared/sim.js'

function duel(track) {
  const race = createRace(
    ['lead', 'follow'].map(id => ({ id, model: 'pack', power: 'trail' })),
    track.id
  )
  race.cars.length = 2
  return race
}

test('bumper clearance uses lane radius and actual heading on both sides of every circuit', () => {
  for (const [track, s, x] of [
    [TRACKS.nami, 577.5, -7.2],
    [TRACKS.caldera, 2407, 7.2],
    [TRACKS.lido, 2413.5, -7.2]
  ]) {
    const [a, b] = duel(track).cars
    Object.assign(a, { s: s - 2.33, x })
    Object.assign(b, { s: s + 2.33, x })
    const hit = carContact(a, b, track.length)
    assert.ok(hit.depth > 0.7 && hit.scaleA < 0.9)
    assert.ok(hit.ds < CAR_LENGTH - 0.8)
    assert.ok(Math.abs(hit.ds + carContact(b, a, track.length).ds) < 1e-6)
    a.x = b.x = -x
    a.s = s - 2.2
    b.s = s + 2.2
    assert.equal(carContact(a, b, track.length), null)
  }
  const [a, b] = duel(TRACKS.nami).cars
  Object.assign(a, { s: 575.1, x: -7, yaw: 0.36 })
  Object.assign(b, { s: 579.9, x: -4.9 })
  assert.ok(carOverlap(a, b) > 0.25)
})

for (const track of Object.values(TRACKS)) {
  for (const cut of track.cuts) {
    for (const merge of [false, true]) {
      test(
        track.name +
          ' / ' +
          cut.name +
          (merge ? ' merge' : ' split') +
          ' keeps a bumper solid across the seam',
        () => {
          const race = duel(track)
          const [a, b] = race.cars
          const at = (merge ? cut.end : cut.start) + track.length
          const lane = { x: merge ? 0 : cut.side * CUT_CENTER, route: merge ? cut.route : 0 }
          Object.assign(a, lane, { s: at - 0.35, v: 23 })
          Object.assign(b, lane, { s: at - 6.5, v: 75 })
          let hit = false
          for (let i = 0; i < 16; i++) {
            stepRace(race, { lead: { gas: true }, follow: { gas: true } })
            if (a.route !== b.route && race.events.some(e => e.source === 'car' && e.type === 'impact'))
              hit = true
            assert.ok(a.s > b.s)
            assert.ok(a.s >= a.previousS && b.s >= b.previousS)
            assert.ok(carOverlap(a, b, track.length) < 0.001)
          }
          assert.ok(hit)
          assert.equal(a.route, merge ? 0 : cut.route)
          assert.equal(b.route, a.route)
        }
      )
    }
  }
}

test('a divider pushing a sliding car into another lane cannot push its neighbour through it', () => {
  const track = TRACKS.nami
  const race = duel(track)
  const [lead, follow] = race.cars
  Object.assign(lead, { s: 1602.84, x: 1.09, v: 56.36, vx: 0.06, yaw: 0.04 })
  Object.assign(follow, { s: 1601.29, x: -1.92, v: 55.75, vx: 1.07, yaw: 0.38 })
  for (let i = 0; i < 10; i++) {
    stepRace(race, { lead: { gas: true }, follow: { gas: true } })
    assert.ok(lead.x - follow.x > CAR_WIDTH - 0.1)
    assert.ok(carOverlap(lead, follow, track.length) < 0.001)
  }
})

test('a car pinned at the start of a cut shares its remaining clearance sideways', () => {
  const track = TRACKS.nami
  const race = duel(track)
  const [a, b] = race.cars
  Object.assign(a, { s: 330.475, x: 0.657, v: 60, vx: -1.419, yaw: 0.245 })
  Object.assign(b, { s: 325.972, x: 1.783, v: 70.2, vx: -0.3, yaw: 0.31 })
  stepRace(race, { lead: { gas: true }, follow: { gas: true } })
  assert.ok(b.s >= 326)
  assert.ok(carOverlap(a, b, track.length) < 0.001)
})

test('contact can keep the rear car short of the line on a split and the final lap', () => {
  const track = TRACKS.lido
  for (const lap of [1, LAPS]) {
    const race = duel(track)
    const [ahead, behind] = race.cars
    const line = track.length * lap
    // The front driver is on the preceding lap, crossing the same strip.
    Object.assign(ahead, { s: line - track.length + 4.5, x: 0, v: 0 })
    Object.assign(behind, { s: line - 0.46, x: 0, v: 67 })
    behind.stats.laps = Array(lap - 1).fill(52)
    race.time = lap * 52
    stepRace(race, { lead: { brake: true }, follow: { gas: true } })
    assert.ok(behind.s < line && behind.s >= behind.previousS)
    assert.equal(behind.finish, null)
    assert.equal(behind.stats.laps.length, lap - 1)
    assert.ok(!race.events.some(e => e.car === 'follow' && (e.type === 'lap' || e.type === 'finish')))
    assert.ok(race.events.some(e => e.car === 'follow' && e.source === 'car'))
  }
})

test('a driver joins the run-out on the same tick as a photo finish', () => {
  const track = TRACKS.nami
  const race = duel(track)
  const [winner, second] = race.cars
  const end = track.length * LAPS
  race.time = 216.316
  Object.assign(winner, { s: end + 3.54, x: -2.059, v: 64.86, vx: 1.11, yaw: -0.166, finish: 216.264 })
  Object.assign(second, { s: end - 0.985, x: 0.066, v: 71.43, vx: 5.74, yaw: 0.042 })
  second.stats.laps = [42, 42, 42, 42]
  stepRace(race, { follow: { gas: true, boost: true } })
  assert.ok(second.finish > 216.316 && second.finish < 216.333)
  assert.equal(winner.finish, 216.264)
  assert.ok(winner.s >= end && second.s >= end)
  assert.ok(carOverlap(winner, second, track.length) < 0.001)
  assert.equal(second.rank, 2)
  assert.equal(race.events.filter(e => e.source === 'car').length, 0)
})
