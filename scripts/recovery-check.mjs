// Isolate one lap at a fixed leader deficit. The real motion, boost pads,
// ramps, drift, walls and shoulders run without traffic or random weapons.
import assert from 'node:assert/strict'
import { createRace, predictCar, DT, MODELS } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { driver } from './drive-inputs.mjs'

console.log('track,model,seed,recovery,seconds,slipSeconds,railSeconds')
for (const track of Object.values(TRACKS)) {
  for (const model of MODELS) {
    for (let seed = 1; seed <= 5; seed++) {
      for (const recovery of [0, 1]) {
        const race = createRace([{ id: 'p', model, power: 'factory' }], track.id, 'sport', 0, false)
        const car = race.cars[0]
        const control = driver('novice', track, seed * 101)
        const context = { obstacles: [], recovery }
        let slip = 0, rail = 0
        for (let t = 0; t < 240 / DT && car.s < track.length; t++) {
          predictCar(car, control(t, car, race), DT, context)
          race.time += DT
          if (car.understeer > 0.1) slip++
          if (car.scrape) rail++
        }
        assert.ok(car.s >= track.length)
        console.log([track.id, model, seed, recovery, ...[race.time, slip * DT, rail * DT].map(n => n.toFixed(3))].join(','))
      }
    }
  }
}
