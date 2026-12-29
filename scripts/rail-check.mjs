// Re-sample a level straight so each setup faces the same surface and bend.
import { createRace, DT, MODELS, predictCar } from '../shared/sim.js'
import { CARS } from '../shared/models.js'
import { EDGE } from '../shared/contacts.js'
import { TUNE } from '../shared/tuning.js'

function run(model, side, boost, seconds = 2) {
  const [car] = createRace([{ id: 'driver', model, power: 'aegis' }]).cars
  const setup = CARS[model]
  Object.assign(car, { x: side * EDGE, boost: 100, v: setup.cruise + TUNE.push + (boost ? setup.pull : 0) })
  let distance = 0
  for (let tick = 0; tick < Math.round(seconds / DT); tick++) {
    car.s = 30
    predictCar(car, { gas: true, steer: side, boost }, DT, { obstacles: [] })
    distance += car.s - 30
  }
  return { distance, speed: car.v }
}

for (const boost of [false, true]) {
  for (const model of MODELS) {
    const clean = run(model, 0, boost)
    const left = run(model, -1, boost)
    const right = run(model, 1, boost)
    const lost = clean.distance - (left.distance + right.distance) / 2
    console.log(model, boost ? 'boost' : 'gas', lost.toFixed(2), 'm lost,',
      ((left.speed + right.speed) * 1.8).toFixed(1), 'km/h exit')
  }
}
