import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, predictCar } from '../shared/sim.js'
import { CARS, MODELS } from '../shared/models.js'
import { TRACKS } from '../shared/track.js'

function compare(input, ticks = 1, params = {}) {
  return Object.fromEntries(
    MODELS.map(model => {
      const [car] = createRace([{ id: 'A', model, power: 'magnet' }]).cars
      Object.assign(car, { s: 12, x: 0, ...params })
      for (let i = 0; i < ticks; i++) predictCar(car, input)
      return [model, car]
    })
  )
}

test('Vespro launches and recovers faster, Falco wins a long run with the same power', () => {
  const launch = compare({ gas: true }, 45)
  assert.ok(launch.pack.v > launch.flow.v && launch.flow.v > launch.pursuit.v)
  const sprint = compare({ gas: true }, 20, { v: 51.5 })
  assert.ok(sprint.pursuit.v > sprint.flow.v && sprint.pursuit.v > sprint.pack.v)
  const boosted = compare({ boost: true }, 10, { v: 42, boost: 80 })
  assert.ok(boosted.pack.v > boosted.pursuit.v)
})
test('Sirena turns in earlier and charges more through the same drift', () => {
  let s = 0
  while (s < TRACKS.lido.length && Math.abs(TRACKS.lido.sample(s).curvature) < 0.01) s++
  const steer = Math.sign(TRACKS.lido.sample(s).curvature)
  const drift = compare({ steer, drift: true }, 3, { s, v: 47 })
  assert.ok(drift.flow.drifting)
  assert.ok(Math.abs(drift.flow.steer) > Math.abs(drift.pack.steer))
  assert.ok(drift.flow.boost > drift.pursuit.boost && drift.flow.boost > drift.pack.boost)
})
test('chassis and paint are cosmetic on every model', () => {
  for (const model of MODELS) {
    assert.ok(CARS[model].advantage.length > 0)
    const cars = ['street', 'trike', 'six', 'lift', 'hover'].map(
      chassis => createRace([{ id: 'A', model, power: 'pack', chassis }]).cars[0]
    )
    for (const c of cars)
      for (let i = 0; i < 440; i++)
        predictCar(c, { gas: true, steer: Math.sin(i / 20) * 0.55, drift: true, boost: i < 110 })
    for (const c of cars)
      for (const key of ['x', 's', 'v', 'vx', 'yaw', 'boost', 'air', 'route'])
        assert.equal(c[key], cars[0][key])
  }
})

test('measured launches from rest match every garage sprint time', () => {
  const times = {
    pack: [1.5, 1.05],
    pursuit: [3, 1.55],
    flow: [2.4, 1.3],
    estate: [2.1, 1.4],
    volt: [1.8, 1.5],
    drag: [1.2, 0.9],
    touring: [2.3, 1.25],
    prototype: [2.7, 1.65]
  }
  for (const boost of [false, true]) {
    for (const model of MODELS) {
      const [car] = createRace([{ id: 'p', model, power: 'aegis' }], 'delta').cars
      Object.assign(car, { s: 8, x: 0, boost: 100 })
      let tick = 0
      while (car.v * 3.6 < 100 - 1e-8 && tick < 240) {
        predictCar(car, { gas: true, boost })
        tick++
      }
      assert.equal(tick / 60, times[model][Number(boost)], model)
    }
  }
})
