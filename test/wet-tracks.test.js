import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera } from 'three'
import { rearRubber } from '../client/impact-skids.js'
import { wetWeather } from '../client/wet-weather.js'
import { trackFor } from '../shared/track.js'
import { LAPS } from '../shared/tuning.js'

const track = trackFor('nami')
function rig({ chassis = 'street', software = false, fleet = 1 } = {}) {
  const group = new Group()
  const rain = wetWeather(group, track, software)
  const mesh = group.getObjectByName('Nami · Tyre wakes')
  const spray = group.getObjectByName('Nami · Rain and spray')
  const camera = new PerspectiveCamera(55, 1.8, 0.1, 320)
  const { position, uv, color } = mesh.geometry.attributes
  const cars = Array.from({ length: fleet }, (_, i) => ({
    id: i,
    s: 1900 + i * 3,
    x: -1,
    v: 62,
    chassis,
    route: 0,
    yaw: 0
  }))
  const me = cars[0]
  // Frame the whole trail for the contact and buffer-capacity checks,
  // including sections that lie behind the world origin.
  function aim() {
    const p = track.sample(me.s, me.x, me.route)
    camera.position.set(p.x - 28 * Math.sin(p.heading), p.y + 6, p.z + 28 * Math.cos(p.heading))
    camera.lookAt(p.x, p.y, p.z)
  }
  aim()
  const count = () => (mesh.visible ? mesh.geometry.drawRange.count / 6 : 0)
  function move(frame, ds = 1, scale = 1) {
    for (const c of cars) c.s += ds
    aim()
    rain.update(frame / 60, camera, { cars }, me, scale)
    return count()
  }
  return { me, cars, mesh, spray, camera, position, uv, color, move, count, rain }
}
const close = (x, y) => assert.ok(Math.abs(x - y) < 0.0001, x + ' versus ' + y)

test('hidden wet tyres still lay a trail for the next shot without uploading spray or wake vertices', () => {
  const { rain, me, cars, camera, mesh, spray, position, move } = rig()
  camera.rotateY(Math.PI)
  for (let frame = 0; frame < 8; frame++) {
    me.s++
    rain.update(frame / 60, camera, { cars }, me, 1, true)
    assert.ok(!mesh.visible && !spray.visible)
  }
  assert.equal(position.version, 0)
  assert.equal(spray.geometry.attributes.position.version, 0)
  assert.equal(move(8), 16)
  assert.ok(spray.visible)
})

test('water clears under the correct rear contact patches on a sloped shortcut including a drift', () => {
  for (const chassis of ['street', 'lift', 'six', 'trike', 'hover']) {
    const { me, move, position, uv, color } = rig({ chassis })
    Object.assign(me, { s: 1690, route: 3, x: -0.4, yaw: 0.25 })
    assert.equal(move(0), 0)
    const n = move(1)
    if (chassis === 'hover') {
      assert.equal(n, 0)
      continue
    }
    const axle = rearRubber(chassis)
    assert.equal(n, axle.x.length)
    const p = track.sample(me.s, me.x, 3),
      angle = p.heading + me.yaw
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const slope = Math.sin(p.pitch) / (Math.cos(p.pitch) - p.curvature * me.x)
    for (const [i, x] of axle.x.entries()) {
      const k = i * 4
      close((position.getX(k) + position.getX(k + 1)) * 0.5, p.x + u * x - v * axle.z)
      close((position.getZ(k) + position.getZ(k + 1)) * 0.5, p.z + v * x + u * axle.z)
      close(
        (position.getY(k) + position.getY(k + 1)) * 0.5,
        p.y + 0.025 - slope * (axle.z * Math.cos(me.yaw) + x * Math.sin(me.yaw))
      )
      close(uv.getX(k), uv.getX(k + 3))
      close(uv.getX(k + 1), uv.getX(k + 2))
      assert.ok(color.getW(k) > color.getW(k + 2))
    }
  }
})

test('traces follow frames through the finish seam, never bridging teleports, a seek or missing contacts', () => {
  const { me, move, rain, camera, mesh } = rig()
  me.s = track.length - 1.5
  assert.equal(move(0), 0)
  assert.ok(move(1) > 0)
  for (const [key, value, restore] of [
    ['air', 0.28, 0],
    ['lift', 0.4, 0],
    ['chassis', 'hover', 'street'],
    ['v', 4, 60]
  ]) {
    me[key] = value
    assert.equal(move(2), 0)
    me[key] = restore
    assert.equal(move(3), 0)
    assert.ok(move(4) > 0)
  }
  assert.equal(move(5, 15), 0)
  assert.equal(move(6, 1), 2)
  assert.equal(move(20), 0)
  assert.equal(move(21), 2)
  assert.equal(move(12), 0)
  assert.equal(move(13), 2)
  me.id = 'replacement'
  assert.equal(move(14), 0)
  assert.equal(move(15), 2)
  rain.update(16 / 60, camera, null, null, 1)
  assert.ok(!mesh.visible)
  assert.equal(move(17), 0)
})

test('retiring a finisher immediately removes its wakes and starting again leaves no stale streak', () => {
  const { cars, me, move } = rig({ fleet: 2 })
  const other = cars[1]
  me.s = track.length * (LAPS - 1) + 33
  me.chassis = 'hover'
  other.s = me.s + track.length + 8
  assert.equal(move(0), 0)
  assert.equal(move(1), 2)
  other.finish = 265
  assert.equal(move(2), 0)
  other.finish = null
  assert.equal(move(3), 0)
  assert.equal(move(4), 2)
})

test('standing water clears more strongly, with a fixed draw and upload budget for eight active cars', () => {
  for (const [software, scale] of [
    [true, 1],
    [false, 0.71],
    [false, 1]
  ]) {
    const { cars, me, move, mesh, color, spray } = rig({ software, fleet: 8 })
    for (let i = 0; i < 18; i++) move(i, 1.2, scale)
    const damp = color.getW(0)
    for (const c of cars) c.muddy = true
    const n = move(18, 1.2, scale)
    const limit = software || scale < 0.82 ? 96 : 160
    assert.equal(n, limit)
    assert.ok(color.getW(0) > damp)
    for (const a of Object.values(mesh.geometry.attributes)) {
      assert.equal(a.updateRanges.length, 1)
      assert.equal(a.updateRanges[0].count, n * 4 * a.itemSize)
      assert.ok(a.updateRanges[0].count <= a.array.length)
    }
    assert.ok(spray.geometry.drawRange.count <= spray.geometry.index.count)
    assert.ok(me.s > 1900)
  }
})

test('calm weather keeps tyre displacement without falling rain, splashes or airborne contact', () => {
  const { rain, me, cars, spray, camera } = rig()
  function frames(calm) {
    rain.update(1, camera, { cars }, me, 1, calm)
    return spray.visible ? spray.geometry.drawRange.count / 6 : 0
  }
  me.muddy = true
  const full = frames(false),
    low = frames(true)
  assert.ok(low > 0 && low < full * 0.3)
  me.lift = 0.02
  assert.equal(frames(true), 0)
  me.lift = me.v = 0
  assert.equal(frames(true), 0)
})
