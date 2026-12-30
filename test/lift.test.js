import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createCar, rivalBody } from '../client/car.js'
import { raised } from '../client/lift-layout.js'
import { rearRubber } from '../client/impact-skids.js'
import { MODELS } from '../shared/models.js'
import { WHEELS } from '../shared/styles.js'
import { wheelMotion } from '../shared/vehicle.js'

// Record the actual shadow texture transforms instead of assuming the
// projection matches the visual wheel pivots.
globalThis.document = {
  createElement() {
    const calls = []
    const pen = new Proxy(
      {},
      {
        get:
          (_, method) =>
          (...args) => {
            if (method === 'translate' || method === 'scale') calls.push([method, ...args])
            return pen
          }
      }
    )
    return { getContext: () => pen, calls }
  }
}
globalThis.Path2D = class {}
function build(id, full, chassis = 'lift', wheelStyle = 'factory', livery = 'stock') {
  return createCar('#7f9382', full, id, chassis, 'sport', 'gloss', livery, 'seven', { wheelStyle })
}
const near = (a, b, t = 0.00001) => assert.ok(Math.abs(a - b) < t, Math.abs(a - b) + ' m error')

test('raised tyre lugs touch the floor without penetrating it on all wheel designs', () => {
  for (const wheel of Object.keys(WHEELS))
    for (const id of wheel === 'factory' ? MODELS : ['pack'])
      for (const full of [true, false]) {
        const car = build(id, full, 'lift', wheel)
        const { wheels, runningGear } = car.userData
        for (const scale of full ? [0] : [100, 16, 12]) {
          runningGear?.project(scale)
          const geometry = runningGear?.geometry ?? wheels[0].geometry
          const { position: p, uv1, uv, normal, color } = geometry.attributes
          for (const a of [uv1, uv, normal, color]) assert.equal(a.count, p.count)
          let radius = 0,
            minimum = Infinity,
            maximum = -Infinity
          for (let i = 0; i < p.count; i++) {
            minimum = Math.min(minimum, p.getX(i))
            maximum = Math.max(maximum, p.getX(i))
            radius = Math.max(radius, Math.hypot(p.getY(i), p.getZ(i)))
          }
          // Limits used by the continuous steering sweep.
          assert.ok(minimum >= -0.1571 && maximum <= 0.1681)
          for (const mesh of wheels) {
            near(mesh.scale.y * radius, mesh.position.y, 1e-6)
            near(mesh.position.y, raised.radius)
          }
          if (full) {
            // At least one lug rests within 1 mm of the floor throughout a turn.
            for (let k = 0; k < 48; k++) {
              const a = (2 * Math.PI * k) / 48
              let lowest = Infinity
              for (let i = 0; i < p.count; i++)
                lowest = Math.min(lowest, Math.cos(a) * p.getY(i) - Math.sin(a) * p.getZ(i))
              near(-lowest * wheels[0].scale.y, raised.radius, 0.001)
            }
          }
        }
        car.userData.dispose()
      }
})

test('raised shadows and skid centres lie on the actual contact patches', () => {
  const car = build('flow', true)
  const { shadow, wheels } = car.userData
  const texture = shadow.material.map.image
  const marks = rearRubber('lift')
  const rear = []
  assert.equal(texture.calls.length, 8)
  for (const [i, wheel] of wheels.entries()) {
    const { x, z } = wheel.position
    const [, u, v] = texture.calls[2 * i]
    const [, length, width] = texture.calls[2 * i + 1]
    near(x, (v / texture.height - 0.5) * shadow.scale.y)
    near(z, (0.5 - u / texture.width) * shadow.scale.x)
    near((width * shadow.scale.y) / texture.height, 0.796 * Math.abs(wheel.scale.x) * 0.31)
    assert.ok(length > 40)
    if (z > 0) {
      rear.push(x)
      near(z, marks.z)
      near(marks.width, 0.86 * Math.abs(wheel.scale.x) * 0.31)
    }
  }
  assert.deepEqual(marks.x, rear)
  car.userData.dispose()
})

test('deep arches keep factory panels immutable, including UVs, lamps and overlay placement', () => {
  for (const id of MODELS) {
    const stock = rivalBody(id, false)
    const before = stock.get('paint').attributes.position.array.slice()
    const car = build(id, false, 'lift', 'sabre', 'tide')
    const after = car.userData.shell.body
    assert.notEqual(after.get('paint'), stock.get('paint'))
    for (const [name, part] of stock) {
      const panel = after.get(name)
      assert.equal(part.index, panel.index)
      assert.equal(part.attributes.uv, panel.attributes.uv)
      assert.equal(part.attributes.color, panel.attributes.color)
      if (['lamp', 'light', 'canopy'].includes(name)) assert.equal(panel, part)
    }
    const original = build(id, false, 'street')
    const again = build(id, false)
    assert.equal(again.userData.shell.body, after)
    assert.equal(original.userData.shell.body, stock)
    assert.deepEqual(stock.get('paint').attributes.position.array, before)
    for (const body of [car, original, again]) body.userData.dispose()
  }
})

test('the four coil-overs follow sprung mounts and steering pivots independently of rim spin', () => {
  const matrix = new Matrix4()
  const point = new Vector3()
  const upper = new Vector3()
  for (const full of [true, false]) {
    const car = build('flow', full)
    const { wheels, cabin, updateLinkage } = car.userData
    const coils = car.getObjectByName('Coil-overs')
    const links = car.getObjectByName('Wishbones and shafts')
    assert.equal(coils.count, 4)
    if (full) assert.equal(links.count, 12)
    let disposed = 0
    for (const part of [coils, links]) part?.addEventListener('dispose', () => disposed++)
    const tops = wheels.map((w, i) => {
      coils.getMatrixAt(i, matrix)
      const point = new Vector3(0, 0.4, 0).applyMatrix4(matrix)
      return point.sub(cabin.position)
    })
    for (const steer of [-0.38, 0, 0.38])
      for (const travel of [-0.048, 0.032, 0]) {
        cabin.position.y = raised.rise + travel * 0.83
        cabin.rotation.set(0.021, 0, -0.047)
        for (const wheel of wheels) {
          const { x, z } = wheel.position
          wheel.rotation.y = -wheelMotion({ steer, turnSpeed: 0 }, { x: 0, v: 0, vx: 0 }, x, z, raised.radius)
            .steering
          wheel.position.y = raised.radius + travel
        }
        updateLinkage()
        const version = coils.instanceMatrix.version
        wheels[1].rotation.x += 0.491
        updateLinkage()
        assert.equal(coils.instanceMatrix.version, version)
        for (const [i, wheel] of wheels.entries()) {
          coils.getMatrixAt(i, matrix)
          upper.copy(tops[i]).applyQuaternion(cabin.quaternion).add(cabin.position)
          near(point.set(0, 0.4, 0).applyMatrix4(matrix).distanceTo(upper), 0)
          const side = Math.sign(wheel.position.x)
          const d = 0.155 * Math.abs(wheel.scale.x) + 0.054
          point.setFromMatrixPosition(matrix).sub(wheel.position)
          near(point.y, -0.046)
          near(point.x, -side * d * Math.cos(wheel.rotation.y))
          near(point.z, side * d * Math.sin(wheel.rotation.y))
        }
      }
    car.userData.dispose()
    car.userData.dispose()
    assert.equal(disposed, full ? 2 : 1)
  }
})
