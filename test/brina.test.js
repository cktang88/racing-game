import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(detail, rims, chassis = 'street') {
  const car = createCar('#d5a520', detail, 'estate', chassis, 'sport', 'gloss', 'stock', 'none', { rims })
  car.updateMatrixWorld()
  return car.userData
}

test('both banks of Brina projectors and daylight guides sit behind the swept lenses', () => {
  const ray = new Raycaster()
  const point = new Vector3()
  const direction = new Vector3()
  for (const detail of [true, false]) {
    const { cabin, polished, coachwork, shell, dispose } = build(detail)
    const { body } = coachwork ?? shell
    const lens = cabin.children.find(o => o.material === polished[1])
    const lights = body.get('light').attributes.position
    let left = 0,
      right = 0
    for (let i = 0; i < lights.count; i++) {
      point.fromBufferAttribute(lights, i)
      if (point.z > -1.8) continue
      // Sight along the forward and outboard directions of the lens.
      const side = Math.sign(point.x)
      direction.set(-side * 0.45, -0.2, 1).normalize()
      ray.set(point.addScaledVector(direction, -0.25), direction)
      const depth = 0.25 - ray.intersectObject(lens)[0]?.distance
      assert.ok(depth > 0.005 && depth < 0.055, [detail, i, depth].join(' '))
      if (side < 0) left++
      else right++
    }
    assert.ok(left >= 40)
    assert.equal(left, right)
    dispose()
  }
})

test('Brina shoulder highlights flow across the leading deck and fender seam', () => {
  const a = new Vector3(),
    b = new Vector3()
  for (const detail of [true, false]) {
    const { coachwork, shell, dispose } = build(detail)
    const shellPaint = (coachwork ?? shell).body.get('paint')
    const { position: p, normal: n } = shellPaint.attributes
    const { lofts } = shellPaint.userData
    for (const side of [-1, 1]) {
      const door = lofts.find(l => l.door === side)
      const deck = lofts.find(l => l.deck === side)
      let count = 0
      for (let j = 0; j < door.height; j++) {
        const u = door.offset + j * door.width
        if (p.getZ(u) > -1.84) break
        const v = deck.offset + (j + 1) * deck.width - 1
        assert.ok(a.fromBufferAttribute(p, u).distanceTo(b.fromBufferAttribute(p, v)) < 0.00001)
        assert.ok(Math.abs(a.fromBufferAttribute(n, u).dot(b.fromBufferAttribute(n, v))) > 0.998)
        count++
      }
      assert.ok(count >= 2)
    }
    dispose()
  }
})

test('all Brina jets clear their paired sleeves on the long and shortened tails', () => {
  const { banks, width, height } = exhaustFor('estate')
  assert.equal(banks.length, 2)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const detail of [true, false])
    for (const chassis of ['street', 'trike']) {
      const { cabin, dispose } = build(detail, undefined, chassis)
      const shell = cabin.children.filter(o => o.geometry && !o.material.transparent)
      const jet = cabin.getObjectByName('Afterburner')
      // Measure in nozzle coordinates. The trike scales the tail
      // differently in each direction, including the boost assembly.
      const depth = (x, h) => {
        ray.ray.origin.copy(jet.localToWorld(new Vector3(x, h, 0.16)))
        const hit = ray.intersectObjects(shell, false)[0]
        assert.ok(hit)
        return -jet.worldToLocal(hit.point).z
      }
      for (const s of [-1, 1]) {
        const between = depth((s * (banks[0] + banks[1])) / 2, 0)
        assert.ok(between > 0.045)
        for (const x of banks) {
          const bore = depth(x * s, 0)
          assert.ok(bore > 0.045 && bore < 0.115)
          for (const sign of [-1, 1]) {
            // Check the outermost ribbons and the rolled metal rim.
            assert.ok(depth(x * s + sign * 0.056 * width, 0) > 0.01)
            assert.ok(depth(x * s, sign * 0.056 * height) > 0.01)
            assert.ok(Math.abs(depth(x * s + sign * 0.077, 0)) < 0.025)
            assert.ok(Math.abs(depth(x * s, sign * 0.077)) < 0.025)
          }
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
