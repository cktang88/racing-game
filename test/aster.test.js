import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { prepareBody } from '../client/car.js'
import { axles, radius } from '../client/car-curves.js'

const surface = new MeshBasicMaterial({ side: DoubleSide })
const down = new Vector3(0, -1, 0)
function height(mesh, x, z, from = 2) {
  const ray = new Raycaster(new Vector3(x, from, z), down)
  const hit = ray.intersectObject(mesh, false)[0]
  assert.ok(hit, 'Missing surface above ' + [x, z])
  return hit.point.y
}

for (const detailed of [false, true]) {
  const version = detailed ? 'player' : 'traffic'
  test('Aster ' + version + ' covers the inside shoulders of all four tyres', () => {
    const shell = new Mesh(prepareBody('prototype', false, detailed).body.get('paint'), surface)
    for (const side of [-1, 1])
      for (const axle of axles)
        for (const delta of [-0.305, -0.194, -0.055, 0, 0.109, 0.212, 0.311])
          for (const x of [axle < 0 ? 0.733 : 0.785, 0.847, 0.944, 1.026]) {
            const top = radius + Math.sqrt(radius ** 2 - delta ** 2)
            const y = height(shell, side * x, axle + delta)
            assert.ok(
              y > top + 0.016,
              'Exposed tyre at ' + [side * x, top, axle + delta] + ' with body at ' + y
            )
          }
  })

  test('Aster ' + version + ' hides the vinyl under its cockpit and bonnet extractors', () => {
    const { body } = prepareBody('prototype', false, detailed)
    const shell = new Mesh(body.get('paint'), surface)
    const tub = new Mesh(body.get('trim'), surface)
    for (const side of [-1, 1]) {
      for (const z of [-0.493, -0.259, 0.045, 0.26]) {
        const y = height(shell, side * 0.124, z, 0.716)
        assert.ok(height(tub, side * 0.124, z, 0.716) > y + 0.0025)
      }
      for (const z of [-1.87, -1.73, -1.645, -1.57, -1.421])
        for (const x of [0.256, 0.31, 0.357]) {
          assert.ok(
            height(tub, side * x, z) > height(shell, side * x, z) + 0.001,
            'Printed paint visible through the vent at ' + [side * x, z]
          )
        }
    }
  })
}
