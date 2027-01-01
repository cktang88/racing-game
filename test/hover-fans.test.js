import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { bayPose } from '../client/bay-camera.js'
import { WHEELS } from '../shared/styles.js'
import { axles } from '../client/car-curves.js'

const ctx = new Proxy({}, { get: () => () => ctx })
globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
const build = (id, full = true) =>
  createCar('#3388ee', full, 'pack', 'hover', 'sport', 'gloss', 'stock', 'none', { wheelStyle: id })

test('each hover casting puts all four horizontal fans in one independently rotating batch', () => {
  for (const id of Object.keys(WHEELS)) {
    const car = build(id)
    assert.equal(car.userData.wheels.length, 0)
    const fans = car.getObjectByName('Lift fans')
    assert.equal(fans.parent, car.userData.cabin)
    assert.ok(fans.isInstancedMesh && fans.count === 4)
    const vertices = fans.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      assert.ok(Math.hypot(vertices.getX(i), vertices.getZ(i)) <= 0.346)
      assert.ok(vertices.getY(i) > 0.39 && vertices.getY(i) < 0.5)
    }
    const first = fans.instanceMatrix.array.slice()
    car.userData.update(1 / 60, 40, 1, true, false)
    assert.notDeepEqual(first, fans.instanceMatrix.array)
    const matrix = new Matrix4()
    for (let i = 0; i < 4; i++) {
      fans.getMatrixAt(i, matrix)
      const { x, z } = new Vector3().setFromMatrixPosition(matrix)
      assert.ok(Math.abs(x - (i % 2 ? 1.15 : -1.15)) < 1e-5)
      assert.ok(Math.abs(z - axles[i >> 1]) < 1e-5)
      assert.deepEqual(new Vector3(0, 1, 0).applyMatrix4(matrix), new Vector3(x, 1, z))
      assert.equal(Math.sign(matrix.elements[8]), Math.sign(x * z))
    }
    const stopped = fans.instanceMatrix.array.slice()
    car.userData.update(0, 40, 0, true, false)
    assert.deepEqual(stopped, fans.instanceMatrix.array)
    let freed = 0
    fans.addEventListener('dispose', () => freed++)
    car.userData.dispose()
    car.userData.dispose()
    assert.equal(freed, 1)
    const rival = build(id, false)
    assert.equal(rival.getObjectByName('Lift fans'), undefined)
    assert.equal(rival.userData.wheels.length, 0)
    rival.userData.dispose()
  }
})

test('the inspection lens looks into the outboard rotor from above in both orientations', () => {
  for (const [w, h] of [[390, 844], [1280, 720]]) {
    const lens = bayPose({ view: 'wheel' }, w, h, true)
    assert.ok(lens.height - lens.y > lens.distance)
    assert.ok(Math.abs(lens.x - 1.15) < 0.02 && lens.z === axles[1])
    const wheel = bayPose({ view: 'wheel' }, w, h)
    assert.ok(wheel.height - wheel.y < 0.3 && wheel.x < 1)
  }
})
