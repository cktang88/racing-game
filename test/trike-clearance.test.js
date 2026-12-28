import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { MODELS } from '../shared/models.js'
import { solveChassis, suspension } from '../shared/vehicle.js'
import { createCar } from '../client/car.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

// The fender is a 460 mm arc concentric with the exposed wheel. A plane
// tangent to the whole cylinder separates it from the tail. The signed
// distance is affine over each triangle, so this covers triangle interiors,
// even on broad flat undertrays with every corner outside the tyre width.
test('the shortened tail clears the rear fender at every combination of suspension stops', () => {
  const normal = new Vector3(0, Math.cos(0.6), -Math.sin(0.6))
  const state = suspension()
  const car = { s: 0, x: 0, v: 0, vx: 0, yaw: 0, yawRate: 0, steer: 0, lat: 0, long: 0, air: 0 }
  for (const id of MODELS)
    for (const detailed of [true, false]) {
      const model = createCar('#db7916', detailed, id, 'trike', 'sport')
      const { cabin, wheels } = model.userData
      const hub = wheels.at(-1).position
      assert.equal(hub.z, 2.05)
      const target = hub.dot(normal) + 0.46
      for (let mask = 0; mask <= 16; mask++) {
        state.corners.forEach((c, i) => {
          c.height = mask === 16 ? 0 : mask & (1 << i) ? 0.089 : -0.083
        })
        solveChassis(state, car, 0, 0)
        cabin.rotation.set(state.pitch, 0, state.roll)
        cabin.position.y = state.heave
        model.updateMatrixWorld()
        let gap = Infinity
        const point = new Vector3()
        for (const part of cabin.children) {
          if (!part.isMesh || part.material.transparent) continue
          const pos = part.geometry.attributes.position
          for (let i = 0; i < pos.count; i++) {
            point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld)
            gap = Math.min(gap, point.dot(normal) - target)
          }
        }
        assert.ok(gap > 0.01 && Number.isFinite(gap), [id, detailed, mask, gap].join(' '))
      }
      model.userData.dispose()
    }
})
