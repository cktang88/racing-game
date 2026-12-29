// Three real input streams on identical cars. No direct pose or speed edits.
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { driver } from './drive-inputs.mjs'

console.log('circuit,start,hunter_s,novice_s,sloppy_s,winner,assisted_drift_s')
for (const track of Object.values(TRACKS)) {
  for (const reverse of [false, true]) {
    const players = ['hunter', 'novice', 'sloppy'].map((id, i) => ({
      id,
      model: 'pack',
      power: 'factory',
      input: driver(id, track, 101 + i)
    }))
    if (reverse) players.reverse()
    const race = createRace(players, track.id, 'sport', 0, false)
    let assisted = 0
    const inputs = {}
    for (let tick = 0; tick < RACE_LIMIT / DT && !race.cars.every(c => c.finish != null); tick++) {
      for (const [i, p] of players.entries()) inputs[p.id] = p.input(tick, race.cars[i], race)
      stepRace(race, inputs)
      if (race.cars.some(c => c.autoDrift)) assisted++
    }
    const order = reverse ? race.cars.toReversed() : race.cars
    console.log(
      [
        track.id,
        reverse ? 'reverse' : 'normal',
        ...order.map(c => c.finish?.toFixed(2) ?? 'DNF'),
        order.find(c => c.rank === 1 && c.finish != null)?.id ?? 'DNF',
        (assisted * DT).toFixed(2)
      ].join(',')
    )
  }
}
