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

test('sand collapses on either side without pinching the print or sliding off the wheel', () => {
  const { step, g, reset } = rig()
  const { position, color } = g.attributes
  const at = i => new T.Vector3().fromBufferAttribute(position, i)
  const start = 757
  let left = 0,
    right = 0
  const cover = new Set()
  for (let j = 0; j < 18; j++) {
    step(start + 1.6 * j)
    const base = j * 2 * row
    const across = at(base + 5).sub(at(base + 4))
    assert.ok(Math.abs(across.length() - 0.84 * rearRubber('street').width) < 0.0001)
    for (let k = base + 1; k < base + row; k++)
      assert.ok(
        at(k)
          .sub(at(k - 1))
          .dot(across) > 0
      )
    const diff = at(base + 2).y - at(base + 7).y
    if (diff > 0.004) left++
    if (diff < -0.004) right++
    cover.add(color.getW(base + 4))
  }
  assert.ok(left && right && cover.size > 6)
  // A new pass from a different starting point finds the same lips.
  const end = 17 * 2 * row * 3
  const last = position.array.slice(end, end + 6 * row)
  reset()
  step(start + 1.6 * 17)
  assert.deepEqual(position.array.slice(0, 6 * row), last)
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

test('a narrow camera keeps a crossing tread and culls only strips wholly outside a plane', () => {
  const { step, draw, camera, g } = rig()
  step(790)
  assert.equal(step(793.7), 2)
  const at = i => new T.Vector3().fromBufferAttribute(g.attributes.position, i)
  const a = at(4)
  const b = at(2 * row + 4)
  const target = a.clone().lerp(b, 0.5)
  const side = at(5).sub(a).normalize()
  camera.position.copy(target).add(new T.Vector3(0, 7, 0))
  camera.up.copy(side)
  camera.lookAt(target)
  camera.fov = 8
  camera.aspect = 0.42
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const u = a.project(camera).x,
    v = b.project(camera).x
  assert.ok(u * v < -1 && Math.min(Math.abs(u), Math.abs(v)) > 1)
  assert.equal(draw(0), 1)
  assert.equal(g.index.getX(0), 0)
  camera.position.addScaledVector(side, -6)
  assert.equal(draw(0), 0)
  camera.position.addScaledVector(side, 6)
  assert.equal(draw(0), 1)
})

test('close and distant rows share every edge as the driver looks forward or back', () => {
  const { g, step, draw, camera } = rig()
  for (const s of [790, 791.6, 793.2]) step(s)
  const { position, uv } = g.attributes
  const at = i => new T.Vector3().fromBufferAttribute(position, i)
  const mid = at(2 * row + 4).lerp(at(2 * row + 5), 0.5)
  camera.fov = 60
  camera.updateProjectionMatrix()
  const range = 15 * camera.projectionMatrix.elements[5]
  for (const side of [-1, 1]) {
    const axis = at(4 * row + 4)
      .sub(at(4))
      .normalize()
      .multiplyScalar(side)
    for (const delta of [-0.7, 0.7]) {
      camera.position.copy(mid).addScaledVector(axis, range + delta)
      camera.lookAt(mid)
      draw(0)
      const edges = new Map()
      const count = g.drawRange.count
      // One transition per tyre, joined to either a near or far segment.
      assert.equal(count, 2 * 3 * (14 + (delta < 0 ? 18 : 10)))
      for (let i = 0; i < count; i += 3) {
        const tri = g.index.array.subarray(i, i + 3)
        const [a, b, c] = Array.from(tri, k => new T.Vector2().fromBufferAttribute(uv, k))
        assert.ok(b.sub(a).cross(c.sub(a)) > 0)
        for (let j = 0; j < 3; j++) {
          const from = tri[j],
            to = tri[(j + 1) % 3]
          if (Math.floor(from / row) !== 2 || Math.floor(to / row) !== 2) continue
          const key = [Math.min(from, to), Math.max(from, to)].join('-')
          edges.set(key, (edges.get(key) || 0) + 1)
        }
      }
      assert.equal(edges.size, delta < 0 ? 9 : 5)
      assert.ok([...edges.values()].every(n => n === 2))
    }
  }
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
