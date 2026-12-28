import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

test('both Nivale aero mounts enter the painted deck after narrowing for the single wheel', () => {
  const ray = new Raycaster()
  for (const detailed of [true, false])
    for (const chassis of ['street', 'trike'])
      for (const aero of ['sport', 'fin']) {
        const car = createCar('#768bca', detailed, 'volt', chassis, aero)
        car.updateMatrixWorld()
        const { cabin } = car.userData
        const spoiler = cabin.children[0]
        const deck = cabin.children.find(o => o.geometry?.userData.lofts?.some(l => l.deck))
        const geometry = spoiler.children.find(o => o.material === car.userData.polished[0]).geometry
        // Pick the mounting vertices off the real hardware mesh, not
        // bounding boxes. A YZ sweep can hide a floating leading corner.
        const supports =
          aero === 'fin'
            ? geometry
            : spoiler.children.find(o => o.geometry !== geometry && o.geometry.attributes.color).geometry
        const points = supports.attributes.position
        const pin = aero === 'fin' ? 0.919 : 0.931
        const ends = new Set()
        for (let i = 0; i < points.count; i++) {
          if (Math.abs(points.getY(i) - pin) > 1e-5) continue
          const x = points.getX(i),
            z = points.getZ(i)
          ray.set(spoiler.localToWorld(new Vector3(x, 2, z)), new Vector3(0, -1, 0))
          const hit = ray.intersectObject(deck)[0]
          assert.ok(hit)
          assert.ok(spoiler.worldToLocal(hit.point).y - pin > 0.004, [aero, chassis, x, z].join(' '))
          ends.add(Math.sign(x) + '/' + (z < 1.99 ? 'front' : 'rear'))
        }
        assert.equal(ends.size, 4)
        const { uv } = geometry.attributes
        for (let i = 0; i < geometry.index.count; i += 3) {
          const [a, b, c] = geometry.index.array.slice(i, i + 3)
          const area =
            (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
            (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a))
          assert.ok(Math.abs(area) > 1e-10)
        }
        car.userData.dispose()
      }
})

test('Nivale traffic keeps the brake comb, high stop light, independent turbine rims and glass centre', () => {
  for (const detailed of [true, false]) {
    const car = createCar('#768bca', detailed, 'volt', 'street', 'clean')
    const coupe = createCar('#768bca', detailed, 'pack', 'street', 'clean')
    const { cabin, polished, wheels, runningGear } = car.userData
    const rim = detailed ? wheels[0] : runningGear
    assert.notEqual(
      rim.geometry,
      detailed ? coupe.userData.wheels[0].geometry : coupe.userData.runningGear.geometry
    )
    const panel = cabin.children.find(o => o.material === polished[1]).geometry.attributes
    let seam = 0
    for (let i = 0; i < panel.position.count; i++) {
      if (
        Math.abs(panel.position.getX(i)) > 1e-5 ||
        panel.position.getZ(i) < 0.7 ||
        panel.position.getY(i) < 1
      )
        continue
      assert.equal(panel.normal.getX(i), 0)
      seam++
    }
    assert.ok(seam > 4)
    const lamps = cabin.children.find(o => o.material?.isMeshBasicMaterial && o.material.vertexColors)
    const positions = lamps.geometry.attributes.position
    let highStop = 0,
      prism = 0
    for (let i = 0; i < positions.count; i++) {
      const x = Math.abs(positions.getX(i)),
        y = positions.getY(i)
      if (y > 1.29 && x < 0.065) highStop++
      if (x > 0.53 && x < 0.916 && y > 0.74 && y < 0.87) prism++
    }
    assert.ok(highStop >= 6)
    assert.ok(prism >= 36)
    car.userData.update(0.016, 44, 0.4, true, false)
    const cruise = lamps.material.color.clone()
    car.userData.update(0.016, 35, 0.3, false, true)
    assert.ok(lamps.material.color.g > cruise.g)
    car.userData.dispose()
    coupe.userData.dispose()
  }
})
