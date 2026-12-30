import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(detailed, chassis = 'street', aero = 'clean', decal = 'auto') {
  const car = createCar('#16523e', detailed, 'flow', chassis, aero, 'gloss', 'stock', decal)
  car.updateMatrixWorld()
  return car
}

test('Sirena reflector cups stay inside the curved headlamp cover', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const full of [true, false]) {
    const car = build(full)
    const { cabin, polished } = car.userData
    const parts = cabin.children.filter(o => o.isMesh)
    const lens = parts.find(o => o.material === polished[1])
    // The silver rings around the optical cores can cross the cover
    // near the back of each lamp while the white emitter stays inside.
    for (const sign of [-1, 1]) {
      for (const [x, z] of [
        [0.695, -2.05],
        [0.712, -2.051],
        [0.682, -2.055],
        [0.735, -1.954],
        [0.762, -1.952],
        [0.701, -2.094]
      ]) {
        ray.ray.origin.set(sign * x, 1.5, z)
        const hits = ray.intersectObjects(parts, false)
        assert.equal(hits[0]?.object === lens, true, [full, x, z].join(' '))
        const interior = hits.find(h => h.object !== lens)
        const gap = interior.distance - hits[0].distance
        assert.ok(gap > 0.001 && gap < 0.086, [full, x, z, gap].join(' '))
      }
    }
    car.userData.dispose()
  }
})

test('Sirena carries a continuous arched stop guide above two outer exhaust pairs', () => {
  const { banks } = exhaustFor('flow')
  assert.equal(banks.length, 2)
  assert.ok(banks[0] > 0.5 && banks[1] - banks[0] > 0.15)
  for (const full of [true, false]) {
    const car = build(full)
    const lamp = car.userData.cabin.children.find(
      o => o.material?.isMeshBasicMaterial && o.material.vertexColors
    )
    const { position } = lamp.geometry.attributes
    // Follow a vertical slice through the red triangles from centre to
    // shoulder. Sampling only their vertices would miss a broken strip.
    const index = lamp.geometry.index.array
    const high = x => {
      let result = 0
      for (let k = 0; k < index.length; k += 3)
        for (let j = 0; j < 3; j++) {
          const a = index[k + j],
            b = index[k + ((j + 1) % 3)]
          if (position.getZ(a) < 1.9 || position.getZ(b) < 1.9) continue
          const u = position.getX(a),
            v = position.getX(b)
          if (u >= v || x < u || x > v) continue
          const t = (x - u) / (v - u)
          result = Math.max(result, (1 - t) * position.getY(a) + t * position.getY(b))
        }
      return result
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 45; i++) assert.ok(high(sign * i * 0.02) > 0.824)
      assert.ok(high(0) - high(sign * 0.68) > 0.075)
    }
    car.userData.dispose()
  }
})

test('both Sirena aero saddles pierce the deck even when narrowed to a trike', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const full of [true, false])
    for (const chassis of ['street', 'trike'])
      for (const aero of ['sport', 'fin']) {
        const car = build(full, chassis, aero)
        const { cabin } = car.userData
        const wing = cabin.children[0]
        const deck = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
        // Check both front and rear corners of the mounting pads. Measure
        // the real positions on the delivered wing, not its bounding box.
        const feet = new Map()
        for (const obj of wing.children) {
          const p = obj.geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            const h = p.getY(i),
              x = p.getX(i),
              z = p.getZ(i)
            if (h >= 0.96) continue
            const centre = aero === 'fin' ? 0.85 : Math.abs(x) > 0.626 ? 0.782 : 0.337
            for (const sign of [-1, 1]) {
              const id = [Math.sign(x), centre, sign, Math.abs(x) > centre].join(',')
              const score = sign * z + Math.abs(Math.abs(x) - centre) * 0.08
              if (!feet.has(id) || feet.get(id).score < score) feet.set(id, { x, h, z, score })
            }
          }
        }
        assert.equal(feet.size, aero === 'sport' ? 16 : 8)
        for (const { x, h, z } of feet.values()) {
          ray.ray.origin.copy(wing.localToWorld(new Vector3(x, 2, z)))
          const hit = ray.intersectObject(deck)[0]
          assert.ok(hit && wing.worldToLocal(hit.point).y > h + 0.004, [full, chassis, aero, x, z].join(' '))
        }
        car.userData.dispose()
      }
})

test('factory Sirena has a clean door and accepts the optional Flow decal on both sides', () => {
  for (const full of [true, false])
    for (const decal of ['auto', 'flow']) {
      const car = build(full, 'street', 'clean', decal)
      const labels = car.userData.cabin.children.filter(o => o.material?.name?.startsWith('Sticker'))
      assert.equal(labels.length, decal === 'auto' ? 0 : 1)
      if (decal !== 'auto') {
        const { position } = labels[0].geometry.attributes
        const sides = new Set()
        for (let i = 0; i < position.count; i++) sides.add(Math.sign(position.getX(i)))
        assert.deepEqual(sides, new Set([-1, 1]))
      }
      car.userData.dispose()
    }
})
