import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(full, chassis = 'street') {
  const car = createCar('#c16125', full, 'flow', chassis, 'sport', 'gloss', 'stock', 'none')
  car.userData.update(1 / 60, 0, 0, false, false)
  car.updateMatrixWorld()
  return car
}

test('Sirena keeps its raised shoulders, glass and split spokes in both detail tiers', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const height = (mesh, x, z) => {
    ray.ray.origin.set(x, 2, z)
    return ray.intersectObject(mesh)[0]?.point.y
  }
  for (const full of [true, false]) {
    const car = build(full)
    const { cabin, wheels, runningGear, polished } = car.userData
    const body = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
    const glass = cabin.children.find(o => o.material === polished[1])
    for (const side of [-1, 1]) {
      assert.ok(height(body, side * 0.833, -1.4) - height(body, 0, -1.4) > 0.08)
      assert.ok(height(body, side * 0.851, 1.406) > 1.02)
      assert.ok(height(body, side * 0.32, 0.175) > 1.32)
      assert.ok(height(glass, side * 0.315, -0.576) > 0.98)
      assert.ok(height(glass, side * 0.316, 1.31) > 1.14)
    }
    const rim = full ? wheels[0].geometry : runningGear.geometry
    assert.ok(rim.userData.rimBands.length >= 10)
    car.userData.dispose()
  }
})

test('Sirena projector beams and red guides sit inside the fender and tail lenses', () => {
  const origin = new Vector3()
  const direction = new Vector3()
  const ray = new Raycaster()
  for (const full of [true, false]) {
    const car = build(full)
    const { cabin, polished } = car.userData
    const meshes = cabin.children.filter(o => o.isMesh)
    const glass = meshes.find(o => o.material === polished[1])
    const body = meshes.find(o => o.geometry.userData.lofts?.some(l => l.deck))
    const light = brake =>
      meshes.find(({ material: m }) => m.isMeshBasicMaterial && !m.transparent && !!m.vertexColors === brake)
    for (const rear of [false, true]) {
      direction.set(0, rear ? 0 : -1, rear ? -1 : 0)
      const p = light(rear).geometry.attributes.position
      let checked = 0
      for (let i = 0; i < p.count; i++) {
        // Skip the mirrors and the high stop lamp.
        if (Math.abs(p.getZ(i)) < 1.5) continue
        ray.set(origin.fromBufferAttribute(p, i).addScaledVector(direction, -0.2), direction)
        const d = ray.intersectObject(glass)[0]?.distance
        assert.ok(d > 0.15 && d < 0.2, [full, rear, i, d].join(' '))
        checked++
      }
      assert.ok(checked >= 100)
    }
    // Both optical centres need an actual aperture in the painted shell.
    direction.set(0, -1, 0)
    for (const sign of [-1, 1])
      for (const [x, z] of [
        [0.702, -2.078],
        [0.749, -1.98]
      ]) {
        ray.set(origin.set(sign * x, 1.5, z), direction)
        assert.equal(ray.intersectObject(body).length, 0)
        const hits = ray.intersectObjects(meshes, false)
        assert.equal(hits[0].object, glass)
        assert.equal(hits[1].object, light(false))
      }
    const brake = light(true).material
    const green = brake.color.g
    car.userData.update(1 / 60, 39, 0, false, true)
    assert.ok(brake.color.g > green)
    car.userData.dispose()
  }
})

test('all four Sirena boost jets exit inside rolled metal lips on standard and raised tails', () => {
  const { banks, y, z } = exhaustFor('flow')
  assert.equal(banks.length, 2)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const full of [true, false])
    for (const chassis of ['street', 'trike']) {
      const car = build(full, chassis)
      const tail = car.getObjectByName('Afterburner').parent
      const shell = car.userData.cabin.children.filter(o => o.isMesh && !o.material.transparent)
      const depth = (x, h) => {
        ray.ray.origin.copy(tail.localToWorld(new Vector3(x, h, 3)))
        const hit = ray.intersectObjects(shell, false)[0]
        assert.ok(hit)
        return tail.worldToLocal(hit.point).z
      }
      for (const side of [-1, 1])
        for (const bank of banks) {
          const x = side * bank
          const bore = depth(x, y)
          assert.ok(bore < z - 0.085 && bore > z - 0.132)
          for (const d of [-0.07, 0.07]) {
            assert.ok(Math.abs(depth(x, y + d) - z) < 0.019)
            assert.ok(Math.abs(depth(x + d, y) - z) < 0.019)
          }
        }
      car.userData.dispose()
    }
})
