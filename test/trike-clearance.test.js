import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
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
  const support = angle => new Vector3(0, Math.cos(angle), -Math.sin(angle))
  const body = support(0.6)
  // The pivot bearing is much farther forward and lower than the tail.
  // Use the same cylinder with a tangent facing the pivot assembly.
  const bearing = support(1.1)
  const state = suspension()
  const car = { s: 0, x: 0, v: 0, vx: 0, yaw: 0, yawRate: 0, steer: 0, lat: 0, long: 0, air: 0 }
  for (const id of MODELS)
    for (const detailed of [true, false]) {
      const model = createCar('#db7916', detailed, id, 'trike', 'sport')
      const { cabin, wheels } = model.userData
      const hub = wheels.at(-1).position
      assert.equal(hub.z, 2.05)
      for (let mask = 0; mask <= 16; mask++) {
        state.corners.forEach((c, i) => {
          c.height = mask === 16 ? 0 : mask & (1 << i) ? 0.089 : -0.083
        })
        solveChassis(state, car, 0, 0)
        cabin.rotation.set(state.pitch, 0, state.roll)
        cabin.position.y = state.heave
        model.userData.updateLinkage()
        model.updateMatrixWorld()
        let gap = Infinity
        const point = new Vector3()
        for (const part of cabin.children) {
          if (!part.isMesh || part.material.transparent) continue
          const normal = part.name === 'Rear crossmember' ? bearing : body
          const target = hub.dot(normal) + 0.46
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

test('rear shocks follow both pivots through roll, landing and droop without moving the hub', () => {
  for (const detailed of [true, false]) {
    const car = createCar('#c4d4ba', detailed, 'estate', 'trike', 'wing')
    const { cabin, wheels, updateLinkage } = car.userData
    const hub = wheels.at(-1)
    const arm = car.getObjectByName('Swingarm')
    const shocks = car.getObjectByName('Rear dampers')
    const cross = car.getObjectByName('Rear crossmember')
    const point = new Vector3(),
      matrix = new Matrix4()
    const length = Math.hypot(0.898 - 0.41, 1.447 - 1.804)
    const profile = []
    for (const [heave, pitch, roll, droop] of [
      [0, 0, 0, 0],
      [0.034, 0, 0, -0.048],
      [-0.083, 0.014, 0.037, 0],
      [-0.016, -0.048, -0.05, 0],
      [0, 0, 0, 0]
    ]) {
      cabin.position.y = heave
      cabin.rotation.set(pitch, 0, roll)
      hub.position.y = 0.399 + droop
      updateLinkage()
      car.updateMatrixWorld()
      const version = shocks.instanceMatrix.version
      updateLinkage()
      assert.equal(shocks.instanceMatrix.version, version)
      const axle = arm.localToWorld(point.set(0, 0.399, 2.05))
      assert.ok(axle.distanceTo(new Vector3(0, hub.position.y, hub.position.z)) < 1e-6)
      const links = []
      for (const i of [0, 1]) {
        const x = i ? 0.291 : -0.291
        const start = arm.localToWorld(new Vector3(x, 0.41, 1.804))
        const end = cross.localToWorld(new Vector3(x, 0.898, 1.447))
        shocks.getMatrixAt(i, matrix)
        assert.ok(point.set(0, 0, 0).applyMatrix4(matrix).distanceTo(start) < 1e-6)
        assert.ok(point.set(0, length, 0).applyMatrix4(matrix).distanceTo(end) < 1e-6)
        links.push(start.distanceTo(end))
      }
      profile.push(links)
    }
    assert.equal(profile[0][0], profile[0][1])
    assert.ok(profile[1].every(v => v > profile[0][0] + 0.045))
    // A left-loaded landing compresses both springs, more on the left.
    assert.ok(profile[2][0] < profile[0][0] - 0.07)
    assert.ok(profile[2][1] < profile[0][1] - 0.05)
    assert.ok(profile[2][1] - profile[2][0] > 0.01)
    assert.ok(Math.abs(profile[3][0] - profile[3][1]) > 0.01)
    assert.deepEqual(profile[4], profile[0])
    let disposed = 0
    shocks.addEventListener('dispose', () => disposed++)
    car.userData.dispose()
    car.userData.dispose()
    assert.equal(disposed, 1)
  }
})
