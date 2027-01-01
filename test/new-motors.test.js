import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, DT, MODELS, predictCar } from '../shared/sim.js'

// Same unused power and normal starting charge for each car. Repeat a
// flat stretch of Via Imperia to keep bends and track bonuses out of it.
function straight(model, input, speed = 0) {
  const [car] = createRace([{ id: 'A', model, power: 'aegis' }], 'delta', 'sport', 0, false).cars
  Object.assign(car, { x: 0, v: speed })
  let distance = 0
  for (let tick = 1; tick <= 15 / DT; tick++) {
    car.s = 8
    predictCar(car, input)
    distance += car.s - 8
    if (input.brake ? car.v === 0 : distance >= 402.336)
      return { seconds: tick * DT, distance }
  }
  assert.fail(model + ' did not complete the straight-line test')
}

test('Ruggito wins the quarter mile with or without spending the starting charge', () => {
  for (const boost of [false, true]) {
    const input = { gas: true, boost }
    const drag = straight('drag', input)
    for (const model of MODELS)
      if (model !== 'drag') assert.ok(drag.seconds + 0.1 < straight(model, input).seconds, model)
  }
})

test('Corsa stops shortest from 100 km/h while the drag build has to brake first', () => {
  const stop = model => straight(model, { brake: true }, 100 / 3.6).distance
  const touring = stop('touring'), drag = stop('drag')
  for (const model of MODELS) {
    if (model === 'drag' || model === 'touring') continue
    const distance = stop(model)
    assert.ok(touring < distance && distance < drag, model)
  }
})

test('Aster carries speed through the Via Imperia sweeper while Falco wins on the straight', () => {
  function exit(model, s, steer) {
    const [car] = createRace([{ id: 'A', model, power: 'aegis' }], 'delta', 'sport', 0, false).cars
    Object.assign(car, { s, x: 0, v: 190 / 3.6 })
    for (let tick = 0; tick < 24; tick++) predictCar(car, { gas: true, steer })
    assert.ok(!car.boosting && !car.air && !car.railTime)
    return car.v * 3.6
  }
  assert.ok(exit('pursuit', 30, 0) > exit('prototype', 30, 0))
  const corner = model => exit(model, 4133, -0.55)
  assert.ok(corner('prototype') > 190)
  assert.ok(corner('prototype') > corner('pursuit') + 10)
})
