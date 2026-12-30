import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
import { championship, soloRace } from '../client/solo.js'
import { inPlay, onCourse } from '../client/run-out.js'
import { readRecords } from '../client/records.js'
import { crossingNumber } from '../client/timing-board.js'

const counts = { lido: 4, caldera: 4, nami: 4, spire: 3, delta: 2, vale: 3 }
test('lap count follows the circuit in both the room and the renderer', () => {
  for (const [id, laps] of Object.entries(counts)) {
    assert.equal(lapsFor(id), laps)
    assert.equal(lapsFor({ id }), laps)
  }
})

for (const track of Object.values(TRACKS)) {
  test(track.name + ' announces each split and only finishes at the last crossing', () => {
    const race = createRace([{ id: 'driver' }], track.id, 'tour', 0, false)
    const [car] = race.cars
    const laps = counts[track.id]
    assert.equal(readRecords(null)[track.id].layout, track.length + 'x' + laps)
    for (let n = 1; n <= laps; n++) {
      race.time = n * 60
      Object.assign(car, { s: track.length * n - 0.1, x: 0, v: 42 })
      assert.equal(crossingNumber(5000, car, track.length, laps), n)
      stepRace(race, { driver: { gas: true } })
      assert.equal(car.stats.laps.length, n)
      assert.equal(car.finish != null, n === laps)
      const crossing = race.events.filter(e => e.type === 'finish' || e.type === 'lap')
      assert.equal(crossing.length, 1)
      assert.equal(crossing[0].type, n === laps ? 'finish' : 'lap')
      if (n < laps) assert.equal(crossing[0].lap, n + 1)
    }
  })
}

for (const track of Object.values(TRACKS)) {
  test(track.name + ' scores the first crossing for every car in a one-lap solo field', () => {
    const solo = soloRace({ track: track.id }, 'tour', null, null, null, true)
    const { race, me } = solo
    assert.equal(lapsFor(track, race), 1)
    assert.ok(race.cars.every(car => lapsFor(track, car) === 1))
    const pages = counts[track.id]
    assert.equal(crossingNumber(0, me, track.length, pages), 0)
    for (let n = 0; n < 12; n++) solo.advance(0.25, {})
    race.time = 65
    for (const [i, car] of race.cars.entries()) {
      Object.assign(car, { s: track.length - 0.2 - 18 * i, v: 41, x: 0 })
    }
    assert.equal(crossingNumber(3900, me, track.length, pages), pages)
    assert.equal(inPlay(me, track, 12), false)
    solo.advance(1 / 60, { gas: true })
    assert.ok(me.finish > 65 && me.finish < 65 + 1 / 60)
    assert.deepEqual(me.stats.laps, [me.finish])
    assert.equal(race.events.filter(e => e.type === 'finish').length, 1)
    assert.ok(!race.events.some(e => e.type === 'lap'))
    solo.skipFinish()
    assert.ok(solo.complete)
    assert.ok(race.cars.every(car => car.finish && car.stats.laps.length === 1))
    assert.equal(onCourse({ ...me, id: 'other', s: track.length + 151 }, me, track), false)
    assert.equal(lapsFor(track), pages)
  })
}

test('the sprint format cannot leak from driver options into a full race, online room or series', () => {
  const entry = { id: 'local', track: 'lido', oneLap: true }
  const cup = championship('lido', 'tour')
  for (const race of [
    createRace([entry]),
    soloRace(entry, 'tour').race,
    soloRace(entry, 'tour', cup, null, null, true).race
  ]) {
    assert.equal(lapsFor('lido', race), 4)
    assert.ok(race.cars.every(car => lapsFor('lido', car) === 4))
  }
})
