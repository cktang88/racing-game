import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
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
