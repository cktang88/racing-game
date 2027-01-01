import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { CHASSIS } from '../shared/styles.js'
import { MODELS } from '../shared/models.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(model, chassis, detailed) {
  const car = createCar('#aa1144', detailed, model, chassis, 'wing')
  car.userData.update(1 / 60, 50, 0, true, true)
  car.updateMatrixWorld()
  return car
}

test('both Sky wing shoes enter the actual deck after chassis transforms and share only matching shapes', () => {
  const cache = new Map()
  const ray = new Raycaster()
  for (const model of MODELS)
    for (const detailed of [true, false])
      for (const chassis of Object.keys(CHASSIS)) {
        const car = build(model, chassis, detailed)
        const { cabin } = car.userData
        const wing = cabin.children[0]
        const shell = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
        assert.ok(shell)
        const geometry = wing.children[0].geometry
        if (cache.has(shell.geometry)) assert.equal(geometry, cache.get(shell.geometry))
        else {
          assert.ok(!Array.from(cache.values()).includes(geometry))
          cache.set(shell.geometry, geometry)
          for (const side of [-1, 1])
            for (const [z, width] of [
              [1.799, 0.043],
              [1.842, 0.062],
              [2.114, 0.062],
              [2.155, 0.048]
            ])
              for (const dir of [-1, 1]) {
                // The corners of the lower gasket are 13 mm below the skin
                // in wing space. Sample the final triangles independently.
                const pos = geometry.attributes.position
                const x = side * (0.571 + width * dir)
                let base = Infinity
                for (let i = 0; i < pos.count; i++) {
                  if (Math.abs(pos.getX(i) - x) < 1e-5 && Math.abs(pos.getZ(i) - z) < 1e-5)
                    base = Math.min(base, pos.getY(i))
                }
                assert.ok(Number.isFinite(base))
                ray.set(wing.localToWorld(new Vector3(x, 2, z)), new Vector3(0, -1, 0))
                const hit = ray.intersectObject(shell)[0]
                assert.ok(hit)
                const depth = wing.worldToLocal(hit.point).y - base
                assert.ok(Math.abs(depth - 0.013) < 0.0001, [model, chassis, x, z, depth].join(' '))
              }
        }
        car.userData.dispose()
      }
  // Street, trike and deep-arch bodies each have a player and traffic deck.
  // Street, trike and lifted shells, plus the two lowered Circuit roofs.
  assert.equal(cache.size, (MODELS.length * 3 + 2) * 2)
})

test('each Sky wing yoke spans both foils within the geometry budget', () => {
  const ray = new Raycaster()
  for (const detailed of [true, false]) {
    const car = build('pack', 'street', detailed)
    const wing = car.userData.cabin.children[0]
    const surfaces = (x, z) => {
      ray.set(new Vector3(x, 2.5, z), new Vector3(0, -1, 0))
      return ray.intersectObjects(wing.children).map(h => h.point.y)
    }
    for (const side of [-1, 1]) {
      const low = surfaces(0.781 * side, 1.94)
      const high = surfaces(0.781 * side, 2.094)
      assert.ok(low[0] > 1.64 && low[1] > 1.55 && low[2] < 1.54 && low[3] < 1.48)
      assert.ok(
        high[0] > 1.73 &&
          high[1] > 1.72 &&
          high[2] < 1.69 &&
          high[3] > 1.6 &&
          high[4] < 1.59 &&
          high[5] < 1.515
      )
      if (detailed) {
        // Probe each socket just inside the plate or cheek. Both walls
        // of the shank should sit inside the corresponding foil.
        for (const [x, y, z] of [
          [0.78, 1.537, 1.924],
          [0.78, 1.707, 2.111],
          [1.226, 1.603, 1.875],
          [1.226, 1.812, 2.115]
        ]) {
          ray.set(new Vector3(x * side, 2.5, z), new Vector3(0, -1, 0))
          const [top, pinTop, pinBottom, bottom] = ray
            .intersectObjects(wing.children)
            .sort((a, b) => Math.abs(a.point.y - y) - Math.abs(b.point.y - y))
            .slice(0, 4)
            .sort((a, b) => b.point.y - a.point.y)
          const hardware = wing.children[0]
          assert.equal(pinTop.object, hardware)
          assert.equal(pinBottom.object, hardware)
          assert.notEqual(top.object, hardware)
          assert.equal(top.object, bottom.object)
          assert.ok(pinTop.point.y > y && y > pinBottom.point.y)
        }
      }
      const slot = surfaces(0.35 * side, 2.097)
      assert.ok(slot.length === 4 && slot[1] - slot[2] > 0.035)
    }
    let tris = 0
    for (const { geometry } of wing.children) {
      const { position } = geometry.attributes
      const index = geometry.index.array
      tris += index.length / 3
      assert.ok(position.array.every(Number.isFinite))
      assert.ok(index.every(i => i < position.count))
    }
    assert.ok(tris <= (detailed ? 4100 : 800))
    assert.ok(wing.children.length <= (detailed ? 4 : 3))
    car.userData.dispose()
  }
})

test('the painted bands on Sport and Sky endplates retain two-dimensional UVs', () => {
  for (const model of MODELS)
    for (const aero of ['sport', 'wing']) {
      const car = createCar('#aa1144', true, model, 'street', aero)
      const wing = car.userData.cabin.children[0]
      const { geometry } = wing.children.find(child => child.material.normalMap)
      const { uv } = geometry.attributes
      const index = geometry.index.array
      for (let n = 0; n < index.length; n += 3) {
        const a = index[n],
          b = index[n + 1],
          c = index[n + 2]
        const area =
          (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
          (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a))
        assert.ok(Math.abs(area) > 1e-10)
      }
      car.userData.dispose()
    }
})
