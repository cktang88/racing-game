import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { coachwork } from '../client/coachwork.js'
import { MODELS } from '../shared/models.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }
globalThis.Path2D = class {}

test('both race numbers clear the handles, side blades and Circuit sills at both detail levels', () => {
  for (const model of MODELS)
    for (const full of [true, false]) {
      const car = createCar('#f1f3f5', full, model, 'circuit', 'sport', 'gloss', 'blossom')
      car.updateMatrixWorld()
      const {
        cabin,
        doorMarks: [sticker]
      } = car.userData
      const {
        printHeight: y = 0.398,
        printCenter: z = -0.307,
        printWidth: width = 0.866,
        printDepth: height = 0.309
      } = coachwork[model]
      for (const side of [-1, 1]) {
        const ray = new Raycaster(new Vector3(), new Vector3(-side, 0, 0))
        // Sample the bottom and top of the number panel and the full span
        // of a wide badge. A hit on the decal alone misses occluding trim.
        for (const [u, v] of [
          [0.31, 0.06],
          [0.5, 0.06],
          [0.69, 0.06],
          [0.5, 0.94],
          [0.08, 0.84],
          [0.92, 0.84]
        ]) {
          ray.ray.origin.set(2 * side, y + (v - 0.5) * height, z + side * (0.5 - u) * width)
          const hit = ray.intersectObjects(cabin.children, false)[0]
          const label = [model, full ? 'player' : 'traffic', side, u, v].join(' ')
          assert.ok(hit?.object === sticker, label)
          assert.ok(Math.abs(hit.uv.x - u) < 0.001 && Math.abs(hit.uv.y - v) < 0.001, label)
        }
      }
      car.userData.dispose()
    }
})
