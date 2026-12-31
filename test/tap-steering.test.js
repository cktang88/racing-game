import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, predictCar, DT, MODELS } from '../shared/sim.js'
import { CARS } from '../shared/models.js'
import { cornerLimit } from '../shared/vehicle.js'
import { TRACKS } from '../shared/track.js'

function moved(model, ticks, steer) {
  const [car] = createRace([{ id: 'p', model }], 'spire', 'sport', 0, false).cars
  Object.assign(car, { s: 30, v: 55 })
  for (let i = 0; i < 72; i++) {
    predictCar(car, { gas: true, steer: i < ticks ? steer : 0 }, DT)
    Object.assign(car, { s: 30, v: 55 })
  }
  return car.x
}

test('a quick tap makes a small correction while holding the key still changes lane', () => {
  for (const model of MODELS) {
    const shift = ticks => (moved(model, ticks, 1) - moved(model, ticks, -1)) / 2
    assert.ok(shift(3) > 0.15 && shift(3) < 0.42, model + ' 50 ms ' + shift(3))
    assert.ok(shift(6) < 0.9, model + ' 100 ms ' + shift(6))
    assert.ok(shift(30) > 4.3, model + ' 500 ms ' + shift(30))
  }
})

test('grip buys real corner speed', () => {
  const speed = model => Math.sqrt(cornerLimit(TRACKS.lido, CARS[model], 0))
  assert.ok(speed('estate') / speed('pack') > 1.06)
  assert.ok(speed('pursuit') < speed('pack'))
})
