import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCar } from '../client/car.js'
import { radius } from '../client/car-curves.js'

const brush = new Proxy({}, { get: () => () => brush })
globalThis.document = { createElement: () => ({ getContext: () => brush }) }

function build(t, detailed, style = 'factory', model = 'drag', chassis = 'street') {
  const car = createCar('#fb5122', detailed, model, chassis, 'sport', 'gloss', 'stock', 'none', {
    wheelStyle: style
  })
  t.after(() => car.userData.dispose())
  return car
}

function checkRim(g, inches) {
  const p = g.attributes.position
  const radial = i => Math.hypot(p.getY(i), p.getZ(i))
  let tread = 0,
    rim = 0
  for (let i = 0; i < p.count; i++) tread = Math.max(tread, radial(i))
  for (const [a, b] of g.userData.rimBands) {
    for (let i = a / 3; i < b / 3; i++) rim = Math.max(rim, radial(i))
  }
  assert.ok(Math.abs(tread - radius) < 1e-6)
  assert.ok(Math.abs(rim - inches * 0.0127) < 0.001)
  return rim
}

test('the 440 fits 18-inch fronts and 15-inch rears without changing the rolling radius or steering pivots', t => {
  const car = build(t, true)
  const other = build(t, true, 'wire')
  const { wheels } = car.userData
  const struts = car.children.find(o => o.mounts)
  const p = struts.geometry.attributes.position
  assert.equal(wheels.length, 4)
  assert.equal(car.children.length, other.children.length)
  for (const [i, wheel] of wheels.entries()) {
    assert.deepEqual(wheel.position, other.userData.wheels[i].position)
    const { start, end, x, z, r } = struts.mounts[i]
    const rear = z > 0
    const rim = checkRim(wheel.geometry, rear ? 15 : 18)
    const hub = wheel.geometry.attributes.position
    let lock = -Infinity
    // The centre nut and disc move inboard with the stepped face.
    for (let j = 0; j < hub.count; j++)
      if (Math.hypot(hub.getY(j), hub.getZ(j)) < 0.03) lock = Math.max(lock, hub.getX(j))
    assert.ok(lock < (rear ? -0.06 : -0.01))
    for (let j = start / 3; j < end / 3; j++) {
      const radial = Math.hypot(p.getY(j) - r, p.getZ(j) - z)
      assert.ok(radial < rim - 0.02)
      assert.ok((p.getX(j) - x) * Math.sign(x) < lock - 0.039)
    }
  }
  assert.equal(wheels[0].geometry, wheels[2].geometry)
  assert.equal(wheels[1].geometry, wheels[3].geometry)
  assert.notEqual(wheels[0].geometry, wheels[1].geometry)
})

test('traffic keeps one rotating assembly and the taller drag sidewall at every detail level', t => {
  const car = build(t, false)
  const { runningGear } = car.userData
  assert.equal(runningGear.count, 4)
  assert.equal(car.children.filter(o => o.isInstancedMesh).length, 1)
  for (const scale of [120, 36, 11]) {
    runningGear.project(scale)
    checkRim(runningGear.geometry, 15)
  }
})

test('a wheel swap leaves the shared parts and raised trail tyres alone', t => {
  const standard = build(t, true, 'wire', 'pack')
  const swapped = build(t, true, 'wire')
  const trail = build(t, true, 'factory', 'drag', 'lift')
  assert.equal(standard.userData.wheels[0].geometry, swapped.userData.wheels[0].geometry)
  assert.equal(standard.children.find(o => o.mounts).geometry, swapped.children.find(o => o.mounts).geometry)
  assert.equal(trail.userData.wheels[0].geometry, trail.userData.wheels[1].geometry)
})
