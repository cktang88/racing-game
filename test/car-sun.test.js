import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, DirectionalLight, HemisphereLight, Object3D } from 'three'
import { carSun } from '../client/car-sun.js'
import { localProbe } from '../client/road-light.js'
import { alignToRoad } from '../client/road-pose.js'
import { CUT_WIDTH, TRACKS } from '../shared/track.js'
import { JUMP } from '../shared/surfaces.js'
import { MODELS } from '../shared/models.js'

function rig() {
  const scene = new Scene()
  const sky = new HemisphereLight()
  const sun = new DirectionalLight(0xffffff, 4)
  const render = carSun(scene, sun, sky)
  const mesh = scene.children[0]
  const { position, color } = mesh.geometry.attributes
  const model = new Object3D()
  model.userData.shadow = new Object3D()
  const c = { s: 0, x: 0, lift: 0, yaw: 0, tilt: 0 }
  const track = {
    sample: (s, x = 0) => ({ x, y: 0, z: -s, heading: 0, pitch: 0, curvature: 0 }),
    edge: () => 10,
    ramps: [],
    pads: []
  }
  const cast = (mapped = false, gain) => render(track, [model], [c], mapped, gain)
  return { model, c, track, mesh, sky, sun, position, color, cast, render }
}

test('road silhouette tracks the sun relative to its target without disturbing tyre contacts', () => {
  const { sun, sky, model, mesh, position, color, cast, c } = rig()
  const bounds = () => Array.from({ length: 100 }, (_, i) => position.getX(i))
  sun.target.position.set(200, 100, 30)
  sun.position.set(197, 101, 30)
  cast()
  assert.ok(mesh.visible)
  assert.ok(Math.max(...bounds()) > 4 && Math.min(...bounds()) > -1.2)
  const original = color.getW(49)
  sky.intensity *= 4
  cast()
  assert.ok(original > color.getW(49))
  cast(false, () => 0)
  assert.equal(mesh.visible, false)
  sun.position.x = 203
  cast()
  assert.ok(Math.min(...bounds()) < -4 && Math.max(...bounds()) < 1.2)
  c.air = 1
  c.lift = 1.25
  cast()
  assert.ok(Math.max(...bounds()) < -2)
  cast(true)
  assert.equal(mesh.visible, false)
  assert.equal(model.userData.shadow.visible, true)
  model.visible = false
  cast()
  assert.equal(mesh.visible, false)
})

test('one draw follows eight vehicles on a grade and clips at both shortcut edges', () => {
  const { sun, sky, render, track, mesh, position, color } = rig()
  const vehicles = Array.from({ length: 8 }, () => new Object3D())
  const cars = vehicles.map((m, i) => ({
    s: 20 + i * 8,
    route: 1,
    x: i % 2 ? 2 : -2,
    model: MODELS[i % 5],
    chassis: i % 3 ? 'street' : 'trike'
  }))
  track.sample = (s, x = 0) => ({ x, z: -s, y: s * 0.1, heading: 0, pitch: Math.atan(0.1), curvature: 0 })
  sun.position.set(4, 3, -3)
  for (const x of [-3, 0, 3]) {
    sun.position.x = x
    render(track, vehicles, cars, false)
    assert.ok(mesh.visible)
    assert.equal(mesh.geometry.drawRange.count, 8 * 144 * 3)
    for (let i = 0; i < position.count; i++) {
      assert.ok(Math.abs(position.getX(i)) <= CUT_WIDTH)
      assert.ok(Math.abs(position.getY(i) + 0.1 * position.getZ(i) - 0.044) < 1e-4)
    }
    assert.ok(color.array.some(x => x > 10))
  }
  sun.position.set(0, 1, -12)
  render(track, vehicles, cars, false)
  assert.equal(mesh.visible, false)
})

test('projections stop at jump lips on all six circuits and survive drifting at sunset', () => {
  const { model, c, render, sun, mesh, position } = rig()
  sun.position.set(-54.9, 6, -24.24)
  for (const track of Object.values(TRACKS))
    for (const f of track.ramps) {
      c.s = f.s - 1
      c.x = f.x
      c.yaw = 0.26
      c.lift = JUMP.height * (1 - 1 / JUMP.run)
      alignToRoad(model, c, track.sample(c.s, c.x), track)
      render(track, [model], [c], false)
      if (!mesh.visible) continue
      const p = track.sample(f.s, 0)
      for (let i = 0; i < 100; i++) {
        const beyond =
          (position.getX(i) - p.x) * Math.sin(p.heading) - (position.getZ(i) - p.z) * Math.cos(p.heading)
        assert.ok(beyond < 0.001)
        assert.ok(Number.isFinite(position.getY(i)))
      }
    }
})

test('sky exposure samples the last GGX mip and interpolates between lit and covered road', () => {
  const bytes = 384 * 128 * 4
  const data = new Uint8Array(bytes * 2)
  for (let y = 112; y < 120; y++) {
    const k = (384 * y + 16) * 4
    data.fill(255, k, k + 32)
    data.fill(255, bytes + k + 32, bytes + k + 64)
  }
  const probe = localProbe(data, 200)
  assert.equal(probe.exposure(0), 1)
  assert.equal(probe.exposure(100), 0)
  assert.ok(probe.exposure(50) > 0 && probe.exposure(50) < 1)
  assert.equal(probe.exposure(50), probe.exposure(-50))
})

test('changing heading and sun direction leaves no history in the projected outline', () => {
  const { sun, model, position, color, cast } = rig()
  function sample(turn) {
    sun.position.set(Math.cos(turn) * 8, 3, Math.sin(turn) * 9)
    model.rotation.set(0.04 * turn, -turn, 0.027 * turn)
    cast()
  }
  sample(0)
  const points = position.array.slice()
  const ink = color.array.slice()
  for (const angle of [0.1, 0.2, 1.43, Math.PI, -Math.PI, -0.5]) sample(angle)
  assert.notDeepEqual(position.array, points)
  sample(0)
  assert.deepEqual(position.array, points)
  assert.deepEqual(color.array, ink)
})

test('road shadows upload only the visible cars and share each edge lookup across the road', () => {
  const { render, track, position, color } = rig()
  const models = Array.from({ length: 8 }, () => new Object3D())
  const cars = models.map((model, i) => {
    model.userData.sample = track.sample(i * 9)
    return { s: i * 9, x: 0 }
  })
  const fork = { side: 1 }
  let lookups = 0
  track.branch = () => {
    lookups++
    return fork
  }
  track.edge = (s, side, cut) => {
    assert.equal(cut, fork)
    return 9
  }
  let previous
  for (const visible of [8, 1, 3]) {
    for (let i = 0; i < models.length; i++) models[i].visible = i < visible
    lookups = 0
    render(track, models, cars, false)
    assert.equal(lookups, visible * 25)
    for (const a of [position, color]) {
      assert.deepEqual(a.updateRanges, [{ start: 0, count: visible * 100 * a.itemSize }])
    }
    if (previous) assert.equal(position.updateRanges[0], previous)
    previous = position.updateRanges[0]
    position.clearUpdateRanges()
    color.clearUpdateRanges()
  }
})
