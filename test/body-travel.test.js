import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Vector3 } from 'three'
import { bumpStops } from '../client/body-travel.js'
import { createCar } from '../client/car.js'
import { MODELS } from '../shared/models.js'
import { wheelMotion } from '../shared/vehicle.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

// Lido. Compress the outside front at a kerb, trail brake
// into a bend, then countersteer in a high-speed drift.
const poses = [
  [7.406, -0.038, -0.014, 0, -0.355],
  [-1.427, 0.028, -0.031, -0.022, 0.201],
  [-2.342, -0.042, -0.034, 0.001, 0.242]
]
test('the painted lips clear the turning front tyre shoulders under combined compression and roll', () => {
  const point = new Vector3()
  const matrix = new Matrix4()
  for (const model of MODELS)
    for (const full of [true, false]) {
      const car = createCar('#f59524', full, model, 'street', 'sport')
      const { cabin, wheels, coachwork, shell } = car.userData
      const p = (coachwork ?? shell).body.get('paint').attributes.position
      for (const [x, roll, pitch, heave, steer] of poses) {
        const driver = { model, chassis: 'street', x, v: 50, vx: 0 }
        const state = { roll, pitch, heave, steer, turnSpeed: 0 }
        bumpStops(state, driver)
        cabin.rotation.set(state.pitch, 0, state.roll)
        cabin.position.y = state.heave
        cabin.updateMatrix()
        for (const wheel of wheels) {
          const { x, z } = wheel.position
          if (z > 0) continue
          const { steering, travel } = wheelMotion(state, driver, x, z, 0.366)
          wheel.rotation.y = -steering
          wheel.position.y = 0.366 + travel
          wheel.updateMatrix()
          matrix.copy(wheel.matrix).invert().multiply(cabin.matrix)
          for (let i = 0; i < p.count; i++) {
            if (p.getY(i) > 0.92 || Math.abs(p.getZ(i) - z) > 0.47) continue
            point.fromBufferAttribute(p, i).applyMatrix4(matrix)
            if (point.x < -0.045 || point.x > -0.011) continue
            const radius = point.x < -0.029 ? 0.363 : 0.353
            assert.ok(Math.hypot(point.y, point.z) >= radius, [model, full, x, i].join(' '))
          }
        }
      }
      car.userData.dispose()
    }
})

test('body stops preserve hub motion including the trike and six-wheel axle', () => {
  for (const chassis of ['street', 'trike', 'six', 'lift', 'hover']) {
    const driver = { x: 7.5, v: 42, vx: 2, model: 'pack', chassis }
    const state = { roll: -0.038, pitch: -0.014, heave: 0, steer: -0.355, turnSpeed: 0.1 }
    const hubs = () =>
      [
        [1.038, -1.405],
        [1.09, 1.41],
        [0.219, 2.05],
        [1.23, 0.702]
      ].map(([x, z]) => wheelMotion(state, driver, x, z, 0.366))
    const contacts = hubs()
    const original = { ...state }
    bumpStops(state, driver)
    assert.deepEqual(hubs(), contacts)
    if (chassis === 'hover' || chassis === 'lift') assert.deepEqual(state, original)
    else {
      assert.ok(state.heave > 0 && state.heave < 0.045)
      assert.ok(state.roll < 0 && state.roll > original.roll)
      assert.ok(state.pitch < 0 && state.pitch > original.pitch)
    }
  }
})
