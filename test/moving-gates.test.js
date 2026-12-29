import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, stepRace, DT } from '../shared/sim.js'
import { moveGates } from '../shared/course.js'
import { raceFilm } from '../client/race-film.js'
import { TRACKS } from '../shared/track.js'

for (const id of ['nami', 'delta', 'vale']) {
  test(id + ' gates leave an open lane, break on contact and rewind with the film', () => {
    const race = createRace([{ id: 'a' }], id, 'tour', 0, false)
    const gates = race.obstacles.filter(p => p.period)
    assert.ok(gates.length)
    const film = raceFilm(race)
    for (const p of gates) {
      assert.ok(!TRACKS[id].branch(p.s))
      for (let i = 0; i < 120; i++) {
        moveGates(gates, i * p.period / 120)
        assert.ok(p.side * p.x >= 0.59 && p.side * p.x < 7.31)
      }
      moveGates(gates, 0)
      const car = race.cars[0]
      for (const miss of [true, false]) {
        race.time = p.period / 2 - DT
        Object.assign(car, { s: p.s - 2, x: miss ? -5 * p.side : 0, v: 44, vx: 0, yaw: 0 })
        stepRace(race, { a: { gas: true } })
        assert.equal(p.cooldown > 0, !miss)
      }
    }
    race.time = 0
    for (let i = 0; i < 20; i++) {
      stepRace(race)
      film.record(race)
    }
    for (const tick of [16, 5, 12]) {
      const gate = film.read(tick * DT).obstacles[gates[0].id]
      moveGates(gates, tick * DT)
      assert.ok(Math.abs(gate.x - gates[0].x) < 0.001)
    }
  })
}
