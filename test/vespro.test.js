import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { createCar } from '../client/car.js'
import { coachwork, exhaustFor } from '../client/coachwork.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(full) {
  const car = createCar('#f59524', full, 'pack', 'street', 'sport')
  car.userData.update(1 / 60, 0, 0, false, false)
  car.updateMatrixWorld()
  const { cabin, polished } = car.userData
  const part = m => cabin.children.find(o => o.material === m)
  const { body } = car.userData.coachwork ?? car.userData.shell
  const panel = key => cabin.children.find(o => o.geometry === body.get(key))
  return { car, body: part(polished[0]), rear: part(polished[3]), trim: panel('trim'), stock: panel('stock') }
}

test('Vespro connects the swept rear window to the engine cover on both sides of the grille', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const height = (mesh, x, z) => {
    ray.ray.origin.set(x, 2, z)
    return ray.intersectObject(mesh)[0]?.point.y
  }
  for (const full of [true, false]) {
    const { car, body, rear } = build(full)
    const { wheels, runningGear } = car.userData
    const rim = full ? wheels[0].geometry : runningGear.geometry
    assert.ok(rim.userData.rimBands.length > 5)
    for (const s of [-1, 1]) {
      assert.ok(height(rear, s * 0.3, 1.45) > 1.04)
      assert.ok(height(body, s * 0.87, -1.41) - height(body, 0, -1.41) > 0.21)
      for (const dx of [0.531, 0.556, 0.58, 0.601, 0.626, 0.655]) {
        let last
        for (let i = 0; i <= 24; i++) {
          const z = 1.64 + i * 0.01
          const h = height(body, s * dx, z)
          assert.ok(h > 0.909 && h < 1.05, [full, s, dx, z, h].join(' '))
          if (last != null) assert.ok(Math.abs(h - last) < 0.012, [full, s, dx, z, h, last].join(' '))
          last = h
        }
      }
      // Low rear three-quarter camera. Looking through the old triangular
      // opening reached the dash more than a metre behind the rear clip.
      const eye = new Vector3(s * 3.4, 1.19, 5.5)
      for (const x of [0.582, 0.597, 0.605, 0.613, 0.621]) {
        const target = new Vector3(s * x, 0.951, 1.77)
        ray.set(eye, target.sub(eye).normalize())
        assert.ok(ray.intersectObject(body)[0]?.point.z > 1.7)
      }
      ray.ray.direction.set(0, -1, 0)
    }
    car.userData.dispose()
  }
})

test('Vespro stop strip lies just under the rear glass and shares the main lamp circuit', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const full of [true, false]) {
    const { car, rear } = build(full)
    const lamp = car.userData.cabin.children.find(
      o => o.material?.isMeshBasicMaterial && o.material.vertexColors && !o.material.transparent
    )
    const p = lamp.geometry.attributes.position
    let checked = 0
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) > 1 || Math.abs(p.getX(i)) < 0.001) continue
      ray.ray.origin.set(p.getX(i), 2, p.getZ(i))
      const d = ray.intersectObject(rear)[0]?.point.y - p.getY(i)
      assert.ok(d > 0.0005 && d < 0.011, [full, i, d].join(' '))
      checked++
    }
    assert.ok(checked >= 40)
    const before = lamp.material.color.g
    car.userData.update(1 / 60, 32, 0, false, true)
    assert.ok(lamp.material.color.g > before)
    car.userData.dispose()
  }
})

test('the Vespro boot seam and six raised letters follow the painted rear panel', () => {
  const { car, body, trim } = build(true)
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  function gap(x, y) {
    ray.ray.origin.set(x, y, 3)
    return ray.intersectObject(body)[0].distance - ray.intersectObject(trim)[0].distance
  }
  // Trace both edges of a roughly one-pixel seam at chase distance.
  for (const [x, y] of [[0.02, 0.646], [0.28, 0.646], [0.56, 0.65], [0.69, 0.654]]) {
    for (const side of [-1, 1]) for (const offset of [0, 0.009]) {
      const d = gap(side * x, y + offset)
      assert.ok(d > 0.0005 && d < 0.003)
    }
  }
  const letters = [
    [-0.302, 0.713], [-0.168, 0.67], [-0.05, 0.715],
    [0.051, 0.715], [0.16, 0.715], [0.302, 0.696]
  ]
  for (const [x, y] of letters) {
    const d = gap(x, y)
    assert.ok(d > 0.003 && d < 0.007)
  }
  car.userData.dispose()
})

test('both Vespro fenders share their reflection normals with the painted bumper', () => {
  const v = new Vector3(),
    n = new Vector3()
  for (const full of [true, false]) {
    const { car, body } = build(full)
    const { position, normal } = body.geometry.attributes
    const seam = new Map()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      if (Math.abs(v.x) < 0.55 || v.y < 0.46 || v.z > -2.116) continue
      const key = v.toArray().join(',')
      if (!seam.has(key)) seam.set(key, [])
      seam.get(key).push(i)
    }
    const matches = [0, 0]
    for (const indices of seam.values()) {
      if (indices.length < 2) continue
      const i = indices[0]
      // Left and right panels wind independently. The material is double sided.
      n.fromBufferAttribute(normal, i)
      for (const j of indices.slice(1)) {
        assert.ok(Math.abs(n.dot(v.fromBufferAttribute(normal, j))) > 0.9998, [full, i, j].join(' '))
        matches[+(position.getX(j) > 0)]++
      }
    }
    assert.ok(Math.min(...matches) > 7, matches.join(' '))
    car.userData.dispose()
  }
})

test('Vespro keeps its roll hoop under the roof and its pinstripes above the bonnet', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  const height = (mesh, x, z) => {
    ray.ray.origin.set(x, 2, z)
    return ray.intersectObject(mesh)[0]?.point.y
  }
  for (const full of [true, false]) {
    const { car, body, trim, stock } = build(full)
    for (const s of [-1, 1]) {
      // Just ahead of the high stop light, the roll bar used to poke through the roof.
      const clearance = height(body, s * 0.003, 0.601) - height(trim, s * 0.003, 0.601)
      assert.ok(clearance > 0.003 && clearance < 0.031, [full, s, clearance].join(' '))
      // Sample the outer part of each stripe between the bonnet duct stations.
      for (const [a, b] of coachwork.pack.stripes) {
        const x = s * (a + 0.72 * (b - a))
        for (const z of [-2.041, -2.021, -1.839, -1.663]) {
          const gap = height(stock, x, z) - height(body, x, z)
          assert.ok(gap > 0.0005 && gap < 0.006, [full, x, z, gap].join(' '))
        }
      }
      // The panel gap sweeps outwards where the bonnet meets the windscreen.
      if (full)
        for (const [x, z] of [
          [0.466, -1.405],
          [0.482, -1.369],
          [0.4995, -1.3336]
        ]) {
          const gap = height(trim, s * x, z) - height(body, s * x, z)
          assert.ok(gap > 0.0005 && gap < 0.008, [s, x, z, gap].join(' '))
        }
    }
    car.userData.dispose()
  }
})

test('the rear screen reveals both bucket seats above a recessed parcel shelf', () => {
  const ray = new Raycaster()
  const eye = new Vector3(0, 2.437, 6)
  for (const full of [true, false]) {
    const { car, rear, body } = build(full)
    const opaque = car.userData.cabin.children.filter(o => o.isMesh && !o.material.transparent)
    for (const s of [-1, 1]) {
      // From the chase camera there must be a clear band between the
      // harness rail and the stop strip, even on the rival shell.
      let visible = 0
      for (let i = 0; i < 6; i++) {
        const target = new Vector3(s * 0.303, 1.09 + i * 0.02, 0.314)
        ray.set(eye, target.sub(eye).normalize())
        const glass = ray.intersectObject(rear)[0]
        const seat = ray.intersectObjects(opaque, false)[0]
        if (glass && seat && glass.distance < seat.distance && seat.point.z > 0.26 && seat.point.z < 0.36)
          visible++
      }
      // A defroster filament may cross a sample.
      assert.ok(visible >= 4, [full, s, visible].join(' '))
      ray.set(new Vector3(s * 0.331, 2, 1.224), new Vector3(0, -1, 0))
      const depth = ray.intersectObjects(opaque, false)[0].distance - ray.intersectObject(rear)[0].distance
      assert.ok(depth > 0.15 && depth < 0.26, [full, s, depth].join(' '))
      // From a low rear quarter, the inner sill must stay inside the paint.
      const quarter = new Vector3(s * 2.47, 1.87, 4.53)
      const target = new Vector3(s * 0.702, 0.993, 1.508)
      ray.set(quarter, target.sub(quarter).normalize())
      assert.ok(ray.intersectObjects(opaque, false)[0]?.object === body)
    }
    car.userData.dispose()
  }
})

test('both rows of front optics clear the paint and central projector trim at both detail levels', () => {
  for (const full of [false, true]) {
    const { car, body, trim } = build(full)
    const light = car.userData.cabin.children.find(
      o => o.material?.isMeshBasicMaterial && !o.material.transparent && !o.material.vertexColors
    )
    const p = light.geometry.attributes.position
    const ray = new Raycaster(undefined, undefined, 0, 0.24995)
    const point = new Vector3()
    const count = [0, 0]
    let emitters = 0
    const cover = car.userData.cabin.children.find(o => o.material === car.userData.polished[1])
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i)
      if (point.z > -1.79) continue
      const lamp = point.y > 0.55
      const projector =
        lamp && Math.abs(Math.abs(point.x) - 0.744) < 0.045 && point.y > 0.73 && point.y < 0.792
      const forward = new Vector3(Math.sign(point.x) * 0.12, lamp ? 0.34 : 0.06, -1).normalize()
      ray.set(point.addScaledVector(forward, 0.25), forward.negate())
      const blocked = ray.intersectObject(body)[0]
      assert.ok(!blocked, [full, i, blocked?.distance, point.toArray()].join(' '))
      // The brushed strip below the central projector must not cross the emitter.
      if (projector) {
        assert.ok(!ray.intersectObject(trim).length, [full, i].join(' '))
        emitters++
      }
      if (full && lamp) {
        const hit = ray.intersectObject(cover)[0]
        const gap = 0.25 - hit?.distance
        assert.ok(gap > 0.002 && gap < 0.048, [i, gap, point.toArray()].join(' '))
      }
      count[+lamp]++
    }
    assert.ok(emitters >= 60)
    assert.ok(count[0] >= 24 && count[1] >= 100, count.join(' '))
    car.userData.dispose()
  }
})

test('a pair of recessed ducts flank the unbroken bonnet spine', () => {
  const down = new Vector3(0, -1, 0)
  const ray = new Raycaster(undefined, down)
  for (const full of [false, true]) {
    const { car, body } = build(full)
    const opaque = car.userData.cabin.children.filter(o => o.isMesh && !o.material.transparent)
    for (const z of [-1.88, -1.78, -1.676]) {
      ray.ray.origin.set(0, 2, z)
      const hood = ray.intersectObject(body)[0].point.y
      for (const s of [-1, 1]) {
        ray.ray.origin.set(s * 0.268, 2, z)
        const top = ray.intersectObjects(opaque, false)[0]
        assert.ok(
          top.object !== body && top.point.y > hood - 0.17 && top.point.y < hood - 0.006,
          [full, z, hood, top.point.y].join(' ')
        )
      }
    }
    car.userData.dispose()
  }
})

test('both centre pipes have open throats and the two brake guides stay in front of the boot', () => {
  for (const full of [true, false]) {
    const { car, body } = build(full)
    const rear = car.userData.cabin.children.filter(o => o.isMesh && !o.material.transparent)
    const lamp = rear.find(o => o.material.isMeshBasicMaterial && o.material.vertexColors)
    const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
    for (const s of [-1, 1]) {
      const depth = (x, y) => {
        ray.ray.origin.set(s * x, y, 3)
        return ray.intersectObjects(rear, false)[0]?.point.z
      }
      for (const x of [0.845, 0.863, 0.882])
        for (const y of [0.207, 0.251, 0.3]) {
          ray.ray.origin.set(s * x, y, 3)
          const beam = ray.intersectObjects(rear, false)[0]
          assert.ok(
            beam?.object && beam.object !== body && beam.point.z > 2.06,
            [full, s, x, y, beam?.point.z].join(' ')
          )
        }
      const lip = depth(0.112, 0.325)
      assert.ok(Math.abs(lip - exhaustFor('pack').z) < 0.011, [full, s, lip].join(' '))
      for (const x of [0.094, 0.121, 0.139]) {
        const inner = depth(x, 0.252)
        assert.ok(lip - inner > 0.068, [s, x, lip, inner].join(' '))
      }
      for (const [x, y] of [
        [0.18, 0.818],
        [0.412, 0.818],
        [0.632, 0.811],
        [0.764, 0.807],
        [0.831, 0.799],
        [0.632, 0.765],
        [0.764, 0.756]
      ]) {
        ray.ray.origin.set(s * x, y, 3)
        const led = ray.intersectObject(lamp)[0]?.point.z
        const cover = ray.intersectObject(body)[0]?.point.z
        assert.ok(led > cover, [full, x, y, led, cover].join(' '))
      }
    }
    car.userData.dispose()
  }
})

test('both side scoops reveal the intercooler guide, with continuous paint on each lip', () => {
  const ray = new Raycaster()
  for (const full of [true, false]) {
    const { car, body } = build(full)
    const opaque = car.userData.cabin.children.filter(o => o.isMesh && !o.material.transparent)
    for (const s of [-1, 1]) {
      ray.ray.direction.set(-s, 0, 0)
      for (const h of [0.516, 0.587, 0.661]) {
        const z = 0.821 + 0.339 * (h - 0.587)
        const sample = offset => {
          ray.ray.origin.set(2 * s, h, z + offset)
          return ray.intersectObjects(opaque, false)[0]
        }
        const ahead = sample(-0.104),
          behind = sample(0.103)
        assert.ok(ahead?.object === body && behind?.object === body, [full, h, z, s, 'perimeter'].join(' '))
        for (const offset of [-0.025, 0, 0.018]) {
          const scoop = sample(offset)
          const dx = scoop?.distance - (ahead.distance + behind.distance) * 0.5
          assert.ok(scoop?.object !== body && dx > 0.003 && dx < 0.235, [full, s, h, z, offset, dx].join(' '))
        }
      }
    }
    car.userData.dispose()
  }
})
