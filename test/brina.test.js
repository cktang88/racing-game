import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(detail, rims) {
  const car = createCar('#d5a520', detail, 'estate', 'street', 'sport', 'gloss', 'stock', 'none', { rims })
  car.updateMatrixWorld()
  return car.userData
}

test('all four Brina jets clear their shrouds and have a metal lip on both axes', () => {
  const { banks, y, z } = exhaustFor('estate')
  assert.equal(banks.length, 2)
  for (const detail of [true, false]) {
    const { cabin, dispose } = build(detail)
    const shell = cabin.children.filter(o => o.geometry && !o.material.transparent)
    const ray = new Raycaster()
    const depth = (x, y) => {
      ray.set(new Vector3(x, y, z + 0.16), new Vector3(0, 0, -1))
      return z - ray.intersectObjects(shell, false)[0]?.point.z
    }
    for (const x of banks)
      for (const s of [-1, 1]) {
        const bore = depth(x * s, y)
        assert.ok(bore > 0.045 && bore < 0.115)
        for (const d of [-0.077, 0.077]) {
          assert.ok(Math.abs(depth(x * s + d, y)) < 0.025)
          assert.ok(Math.abs(depth(x * s, y + d)) < 0.025)
        }
      }
    dispose()
  }
})

test('the sport roof has two open slots with solid bridges on both sides of each slot', () => {
  for (const detail of [true, false]) {
    const { cabin, dispose } = build(detail)
    const [wing] = cabin.children
    const ray = new Raycaster()
    const solid = (x, y) => {
      ray.set(new Vector3(x, y, 2.25), new Vector3(0, 0, -1))
      return ray.intersectObject(wing, true).length > 0
    }
    for (const s of [-1, 1]) {
      const y = 1.445
      for (const x of [0.45, 0.52, 0.58]) {
        assert.ok(solid(s * x, y - 0.03))
        assert.ok(!solid(s * x, y))
        assert.ok(solid(s * x, y + 0.025))
      }
      assert.ok(solid(s * 0.31, y))
      assert.ok(solid(s * 0.745, y))
    }
    dispose()
  }
})

test('colouring the graphite wheels preserves the fasteners and machined spoke contrast', () => {
  const stock = build(true)
  const tinted = build(true, '#2181cf')
  const original = stock.wheels[0].geometry
  const custom = tinted.wheels[0].geometry
  assert.deepEqual(custom.attributes.position.array, original.attributes.position.array)
  const a = original.attributes.color,
    b = custom.attributes.color
  const coloured = new Set()
  let fasteners = 0
  const p = original.attributes.position
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getY(i), p.getZ(i))
    if (r > 0.045 && r < 0.066 && p.getX(i) > 0.007 && a.getX(i) > a.getY(i) && a.getY(i) > a.getZ(i)) {
      for (let k = 0; k < 3; k++) assert.equal(a.array[i * 3 + k], b.array[i * 3 + k])
      fasteners++
    }
    if (r > 0.12 && r < 0.26 && p.getX(i) > 0 && b.getZ(i) > b.getX(i) && a.getX(i) !== b.getX(i))
      coloured.add(b.getZ(i))
  }
  assert.ok(fasteners > 0)
  assert.ok(coloured.size >= 2)
  tinted.dispose()
  stock.dispose()
})
