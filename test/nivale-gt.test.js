import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(full, options = {}) {
  const car = createCar('#94b3e4', full, 'volt', 'street', 'sport', 'pearl', 'stock', 'none', options)
  car.updateMatrixWorld()
  const data = car.userData
  const { cabin } = data
  const body = (data.coachwork || data.shell).body
  const part = name => cabin.children.find(o => o.geometry === body.get(name))
  const panels = cabin.children.filter(o => o.isMesh && !o.material.transparent)
  return { data, panels, part }
}

test('Nivale daylight blades sit in two separate apertures beneath the curved covers', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const full of [true, false]) {
    const { data, panels, part } = build(full)
    for (const side of [-1, 1]) {
      // Follow a longitudinal cut through both light guides. There
      // must be real cavity depth and a ribbon of paint in between.
      const sample = z => ray.ray.origin.set(side * 0.612, 1.1, z)
      for (const z of [-2.197, -2.064]) {
        sample(z)
        const [guide, base] = ray.intersectObjects(panels, false)
        assert.ok(guide?.object === part('light'))
        assert.ok(base?.object === part('stock'))
        assert.ok(base.distance - guide.distance > 0.014)
        assert.ok(!ray.intersectObject(part('paint'))[0])
        if (full) {
          const cover = ray.intersectObject(part('canopy'))[0]
          const depth = guide.distance - cover?.distance
          assert.ok(depth > 0.003 && depth < 0.015)
        }
      }
      sample(-2.108)
      assert.ok(ray.intersectObjects(panels, false)[0]?.object === part('paint'))
    }
    data.dispose()
  }
})

test('the upper guides and lower projector cups clear both front fenders at road height', () => {
  const point = new Vector3()
  const direction = new Vector3()
  const ray = new Raycaster(undefined, undefined, 0, 0.2096)
  for (const full of [true, false]) {
    const { data, part } = build(full)
    const { position } = part('light').geometry.attributes
    const groups = [0, 0, 0, 0]
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i)
      if (point.z > -1.46) continue
      const high = point.y > 0.58
      direction.set(Math.sign(point.x) * 0.17, 0.205, -1).normalize()
      ray.set(point.addScaledVector(direction, 0.21), direction.negate())
      const blocked = ray.intersectObject(part('paint'))[0]
      assert.ok(!blocked, [full, i, blocked?.distance].join(' '))
      if (full && !high) {
        const cover = ray.intersectObject(part('canopy'))[0]
        const d = 0.21 - cover?.distance
        assert.ok(d > 0.006 && d < 0.018, [full, i, d].join(' '))
      }
      groups[(high ? 2 : 0) + (point.x > 0 ? 1 : 0)]++
    }
    assert.ok(Math.min(groups[0], groups[1]) >= (full ? 100 : 10))
    assert.ok(Math.min(groups[2], groups[3]) >= (full ? 108 : 56))
    data.dispose()
  }
})

test('the bright edges of all eight lower projectors also sit behind the cover', () => {
  const { data, part, panels } = build(true)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, 1))
  for (const side of [-1, 1]) {
    for (const [x, y] of [[0.541, 0.495], [0.622, 0.505], [0.704, 0.515], [0.785, 0.526]]) {
      for (const offset of [-0.0225, 0, 0.0225]) {
        ray.ray.origin.set(side * x, y + offset, -3)
        const [first] = ray.intersectObjects(panels, false)
        const [cover] = ray.intersectObject(part('canopy'))
        const gap = first?.distance - cover?.distance
        assert.ok(first?.object === part(offset ? 'trim' : 'light'))
        assert.ok(gap > 0.006 && gap < 0.018, [side, x, offset, gap].join(' '))
      }
    }
  }
  data.dispose()
})

test('the rear screen shows the two back seats and the stop guides clear the fascia', () => {
  const ray = new Raycaster()
  const eye = new Vector3(0, 2.72, 7.31)
  const point = new Vector3()
  for (const full of [true, false]) {
    const { data, part, panels } = build(full)
    for (const side of [-1, 1]) {
      ray.far = Infinity
      ray.set(eye, point.set(side * 0.372, 1.05, 0.752).sub(eye).normalize())
      const glass = ray.intersectObject(part('canopy'))[0]
      const seat = ray.intersectObjects(panels, false)[0]
      assert.ok(glass?.distance < seat?.distance && seat.object === part('trim'))
      assert.ok(seat.point.z > 0.78 && seat.point.z < 0.86)
    }
    const { position } = part('lamp').geometry.attributes
    const direction = new Vector3()
    ray.far = 0.2096
    let guides = 0
    for (let i = 0; i < position.count; i += full ? 11 : 3) {
      point.fromBufferAttribute(position, i)
      direction.set(Math.sign(point.x) * 0.17, point.z < 1 ? 0.38 : 0.205, 1).normalize()
      ray.set(point.addScaledVector(direction, 0.21), direction.negate())
      const hidden = ray.intersectObjects([part('paint'), part('trim'), part('stock')], false)
      assert.ok(!hidden.length, [full, i, hidden[0]?.distance].join(' '))
      if (point.y > 0.72) guides++
    }
    assert.ok(guides > 34)
    data.dispose()
  }
})

test('both leaves of the Nivale Sport wing have a clear slot above the mounts', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const full of [true, false]) {
    const { data } = build(full)
    const wing = data.cabin.children[0]
    for (const side of [-1, 1]) {
      for (const [x, z] of [[0.047, 2.183], [0.437, 2.143], [0.752, 2.078]]) {
        ray.ray.origin.set(side * x, 1.67, z)
        const hits = ray.intersectObject(wing, true)
        assert.equal(hits.length, 4)
        const gap = hits[2].distance - hits[1].distance
        assert.ok(gap > 0.024 && gap < 0.049)
        assert.ok(hits[2].object.material === data.polished[0])
      }
      // Both pin plates should overlap the underside but stay below
      // the painted skin. Their feet are checked on the trike as well.
      for (const [x, z] of [[0.455, 2.031], [0.544, 2.082]]) {
        ray.ray.origin.set(side * x, 1.67, z)
        const [skin, link, bottom] = ray.intersectObject(wing, true)
        assert.ok(skin.object.material === data.polished[0])
        assert.ok(link.object.geometry.attributes.color)
        assert.ok(skin.distance + 0.01 < link.distance && link.distance + 0.004 < bottom.distance)
      }
    }
    data.dispose()
  }
})

test('four flush door handles keep a visible painted face between their dark lips', () => {
  const ray = new Raycaster()
  for (const full of [true, false]) {
    const { data, panels, part } = build(full)
    for (const side of [-1, 1]) {
      ray.ray.direction.set(-side, 0, 0)
      for (const [z, h] of [[-0.067, 0.786], [0.729, 0.843]]) {
        const at = y => {
          ray.ray.origin.set(side * 1.27, h + y, z)
          return ray.intersectObjects(panels, false)
        }
        const [face, recess, door] = at(0.004)
        assert.ok(face.object === part('paint') && door.object === face.object)
        assert.ok(recess.object === part('trim'))
        const offset = door.distance - face.distance
        assert.ok(offset > 0.01 && offset < 0.024)
        for (const y of [-0.016, 0.024]) assert.ok(at(y)[0].object === recess.object)
      }
    }
    data.dispose()
  }
})

test('the eight turbine openings reveal the rotor and repainting preserves the polished metal', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(-1, 0, 0))
  for (const full of [true, false]) {
    const { data } = build(full, { rims: '#ff8a17' })
    const source = full ? data.wheels[0] : data.runningGear
    const wheel = new Mesh(source.geometry, source.material)
    const openings = new Uint8Array(8)
    let alloy = 0,
      lips = 0
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48
      ray.ray.origin.set(0.2, 0.211 * Math.sin(a), 0.211 * Math.cos(a))
      const hit = ray.intersectObject(wheel, false)[0]
      if (hit.point.x < -0.03) {
        assert.ok(Math.abs(hit.point.x + 0.069) < 0.001)
        openings[Math.floor(i / 12)]++
        continue
      }
      const { color, uv } = wheel.geometry.attributes
      const v = hit.face.a
      if (uv.getX(v) > 0.5) {
        assert.ok(color.getX(v) > color.getZ(v) * 10)
        alloy++
      } else {
        // The full-size rim has narrow black lips on both sides of
        // every intake, outside the dyeable bands of the turbine.
        assert.ok(full && color.getX(v) < 0.004 && color.getZ(v) < 0.004)
        lips++
      }
    }
    assert.ok(openings.every(n => n >= 2 && n <= 4))
    assert.ok(alloy >= 56)
    if (full) assert.ok(lips >= 8)
    data.dispose()
  }
})
