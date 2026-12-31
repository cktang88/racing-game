import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, DT, predictCar, stepRace } from '../shared/sim.js'
import { PAD, padSpan } from '../shared/surfaces.js'
import { TRACKS } from '../shared/track.js'
import { TUNE, topSpeed } from '../shared/tuning.js'
import { CARS } from '../shared/models.js'

// Spire starts with a straight, so these runs need no steering correction.
const pad = TRACKS.spire.pads[0]
const end = pad.s + padSpan(pad)
const gas = { gas: true }

// Vespro speeds: on the gas, on manual boost and on Turbo.
const rolling = CARS.pack.cruise + TUNE.push
const boosted = rolling + CARS.pack.pull
const flat = topSpeed(CARS.pack)

function run(metres, v = rolling, turbo = 0, dt = DT, boost = false) {
  const race = createRace([{ id: 'me', model: 'pack' }], 'spire', 'tour', 0, false)
  const [car] = race.cars
  Object.assign(car, { s: end - metres, v, turbo, x: pad.x, boost: 100 })
  const copy = { ...car }
  const input = { ...gas, boost }
  for (let i = 0; car.s < end; i++) {
    assert.ok(i < 150)
    predictCar(copy, input, dt)
    stepRace(race, { me: input }, dt)
    for (const key of ['v', 's', 'padCharge', 'onPad', 'turbo']) assert.equal(copy[key], car[key])
  }
  assert.equal(car.padCharge, 0)
  assert.equal(car.onPad, false)
  assert.equal(race.events.filter(e => e.type === 'pad').length, 1)
  const events = race.events.filter(e => e.type === 'padEnd')
  assert.equal(events.length, 1)
  return { car, event: events[0] }
}

test('late entries only earn the blue metres driven, including the final fraction of a step', () => {
  for (const dt of [1 / 30, DT, 1 / 120]) {
    for (const metres of [0.3, 5, 20, 32, 40, 45]) {
      const { car, event } = run(metres, rolling, 0, dt)
      const gain = Math.min(metres, 40)
      assert.ok(Math.abs((car.v - rolling) * 3.6 - gain) < 0.001)
      assert.ok(Math.abs(event.gain * 3.6 - gain) < 0.002)
      assert.ok(Math.abs(car.turbo - gain * 3 / 40) < 0.0001)
      assert.ok(Math.abs(event.burst - car.turbo) <= 0.00051)
    }
  }
})

test('full runs add up to 40 km/h, stop at Turbo speed and always leave three seconds', () => {
  for (const [v, turbo, boost, gain] of [[rolling, 0, false, 40], [boosted, 0, true, 15], [flat, 2.3, false, 0]]) {
    const { car, event } = run(pad.length + 0.1, v, turbo, DT, boost)
    assert.equal(Math.round((car.v - v) * 3.6), gain)
    assert.equal(Math.round(event.gain * 3.6), gain)
    assert.equal(event.burst, 3)
    assert.equal(car.turbo, 3)
    assert.ok(car.boost > 99)
    const tank = car.boost
    predictCar(car, gas)
    assert.equal(car.boost, tank)
    assert.equal(car.turbo, 3 - DT)
  }
})

test('a high speed skim preserves a longer existing burst', () => {
  const { car, event } = run(10, 60, 3.7)
  assert.ok(event.gain * 3.6 < 10.01 && event.gain > 0)
  assert.ok(car.turbo > TUNE.pad)
})

test('a diagonal exit stops charging and crossing back cannot restart the reward', () => {
  const race = createRace([{ id: 'me' }], 'spire', 'tour', 0, false)
  const [car] = race.cars
  Object.assign(car, { s: pad.s - 6, x: pad.x + PAD.half - 0.03, vx: 6, v: 55 })
  stepRace(race, { me: gas })
  const skim = car.padCharge
  assert.ok(skim > 0 && skim < 0.015)
  stepRace(race, { me: gas })
  assert.equal(car.padCharge, skim)
  Object.assign(car, { x: pad.x, vx: 0 })
  stepRace(race, { me: gas })
  assert.ok(car.padCharge > skim && car.padCharge < 0.05)
  assert.equal(race.events.filter(e => e.type === 'pad').length, 1)
})

test('strips, Turbo and catch-up together never pass the top speed, and faster cars bleed down to it', () => {
  for (const [model, setup] of Object.entries(CARS)) {
    const top = topSpeed(setup)
    const [car] = createRace([{ id: 'me', model }], 'spire', 'tour', 0, false).cars
    Object.assign(car, { s: pad.s - padSpan(pad), x: pad.x, v: top - 1, turbo: 4, boost: 100 })
    for (let i = 0; i < 90; i++) {
      predictCar(car, { gas: true, boost: true }, DT, { obstacles: [], recovery: 1 })
      assert.ok(car.v <= top + 1e-9, model)
    }
    Object.assign(car, { s: pad.s - padSpan(pad), x: pad.x, vx: 0, v: top + 5, turbo: 4 })
    predictCar(car, { gas: true })
    assert.ok(car.v < top + 5 && car.v > top + 4, model)
  }
})
