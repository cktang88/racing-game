import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { trackFor } from '../shared/track.js'
import { alignToRoad } from '../client/road-pose.js'
import { tyreRuts } from '../client/tyre-ruts.js'
import { rearRubber } from '../client/impact-skids.js'

const dt = 1 / 30
const row = 10
const indices = (row - 1) * 6
function rig(compact = false) {
  const model = new T.Group(),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera()
  const batch = tyreRuts(scene, compact)
  const mesh = scene.getObjectByName('Tyre impressions')
  const g = mesh.geometry
  function tick(s, extra = {}) {
    const car = {
      track: 'lido',
      id: 'one',
      chassis: 'street',
      x: 0,
      v: 48,
      vx: 0,
      yaw: 0,
      air: 0,
      lift: 0,
      tilt: 0,
      route: 0,
      s,
      ...extra
    }
    const road = trackFor(car.track)
    const p = road.sample(car.s, car.x, car.route)
    alignToRoad(model, car, p, road, dt)
    model.userData.sample = p
    model.userData.gap = car.gap ?? 0
    camera.position.copy(road.sample(car.s - 11, 0, car.route))
    camera.position.y += 3
    camera.lookAt(p.x, p.y, p.z)
    batch.tick(car, model, dt)
  }
  function draw(seconds = dt) {
    batch.render(seconds, camera)
    assert.equal(mesh.visible, g.drawRange.count > 0)
    return g.drawRange.count / indices
  }
  function step(s, extra) {
    tick(s, extra)
    return draw()
  }
  return { mesh, scene, g, model, camera, step, tick, draw, reset: batch.reset }
}

test('treads share edges along a curve, with opposite walls lit above the wheel contact', () => {
  const { g, model, step, mesh } = rig()
  assert.equal(step(790), 0)
  assert.equal(step(791.6), 2)
  assert.equal(step(793.2), 4)
  const { position, normal, color, uv } = g.attributes
  const at = i => new T.Vector3().fromBufferAttribute(position, i)
  const axle = rearRubber('street')
  for (let i = 0; i < 2; i++) {
    const base = (4 + i) * row
    const contact = new T.Vector3(axle.x[i], 0, axle.z).applyQuaternion(model.quaternion).add(model.position)
    const centre = at(base + 4).lerp(at(base + 5), 0.5)
    assert.ok(centre.distanceTo(contact) < 0.033)
    assert.ok(at(base + 2).y - centre.y > 0.024)
    assert.ok(at(base + 7).y - centre.y > 0.024)
    assert.ok(normal.getY(base + 3) > 0.3)
    assert.ok(
      new T.Vector3()
        .fromBufferAttribute(normal, base + 3)
        .dot(new T.Vector3().fromBufferAttribute(normal, base + 6)) < 0.45
    )
    assert.ok(color.getX(base + 4) < color.getX(base + 2))
    assert.ok(color.getW(base + 4) > 0.5 && color.getW(base) === 0)
    assert.ok(uv.getY(base) - uv.getY(base - 2 * row) > 0.95)
    assert.equal(g.index.getX(i * indices + 2), g.index.getX((i + 2) * indices))
  }
  assert.ok(mesh.receiveShadow)
  // Three hasn't consumed the first two rows yet. Don't leave GPU buffers stale.
  assert.deepEqual(position.updateRanges, [{ start: 0, count: 6 * row * 3 }])
  position.clearUpdateRanges()
  step(794.8)
  assert.deepEqual(position.updateRanges, [{ start: 6 * row * 3, count: 2 * row * 3 }])
})

test('each wheel tests its own ground, skipping boost plates, launchers, cuts, walls and water', () => {
  const { step, reset } = rig()
  for (const [track, s, n, extra] of [
    ['lido', 720, 2],
    ['lido', 522, 1, { x: 3.3 }],
    ['lido', 450, 0],
    ['lido', 819, 0, { x: -1.2 }],
    ['lido', 760, 0, { x: 11 }],
    ['spire', 484, 2],
    ['spire', 522, 0, { x: -3.5 }],
    ['spire', 704, 2, { route: 1 }],
    ['spire', 3600, 2],
    ['spire', 3200, 2],
    ['delta', 12, 2],
    ['vale', 660, 2],
    ['caldera', 550, 2, { x: 4 }],
    ['nami', 550, 0, { muddy: true }]
  ]) {
    reset()
    step(s, { track, ...extra })
    assert.equal(step(s + 1.6, { track, ...extra }), n, track + ' at ' + s)
  }
})

test('rear tyres follow their chassis, separating the front and tandem tracks in a slide', () => {
  const { step, reset } = rig()
  for (const [chassis, yaw, n] of [
    ['street', 0, 2],
    ['street', 0.26, 4],
    ['trike', 0, 3],
    ['lift', 0, 2],
    ['six', 0, 4],
    ['six', 0.26, 6],
    ['hover', 0, 0]
  ]) {
    reset()
    step(790, { chassis, yaw })
    assert.equal(step(791.6, { chassis, yaw }), n, chassis + ' with yaw ' + yaw)
  }
})

test('no ribbons across hops, detours, teleports, pauses or missing network poses', () => {
  const { step, reset, draw } = rig()
  for (const extra of [
    { air: true },
    { lift: 0.02 },
    { gap: 99 },
    { v: 0 },
    { route: 1 },
    { s: 804 },
    { id: 'other' },
    null
  ]) {
    reset()
    step(790)
    if (extra) step(791.6, extra)
    else draw()
    assert.equal(step(793.2), 0)
    assert.equal(step(794.8), 2)
  }
  assert.equal(draw(0), 2)
  assert.equal(draw(17), 0)
  reset()
  assert.equal(draw(), 0)
})

test('eight nearby cars wrap one compact draw without dangling or crossed impressions', () => {
  const { tick, g, draw, camera, mesh, scene } = rig(true)
  const pos = g.attributes.position
  assert.equal(mesh.receiveShadow, false)
  for (let i = 0; i < 95; i++) {
    for (let j = 0; j < 8; j++) tick(262 + 1.7 * i, { track: 'spire', id: j, x: j - 3.5, yaw: 0.22 })
    draw()
  }
  assert.equal(scene.children.length, 1)
  assert.ok(g.drawRange.count > indices * 40)
  assert.equal(
    pos.updateRanges.reduce((n, r) => n + r.count, 0),
    pos.array.length
  )
  for (let i = 0; i < g.drawRange.count; i += indices) {
    const a = new T.Vector3().fromBufferAttribute(pos, g.index.getX(i))
    const b = new T.Vector3().fromBufferAttribute(pos, g.index.getX(i + 2))
    assert.ok(a.distanceTo(b) < 2.3)
  }
  camera.position.y += 100
  assert.equal(draw(), 0)
})
