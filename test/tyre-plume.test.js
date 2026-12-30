import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, PerspectiveCamera } from 'three'
import { tyrePlumes, looseSurface } from '../client/tyre-plume.js'
import { rearRubber } from '../client/impact-skids.js'
import { TRACKS } from '../shared/track.js'
import { surfaceAt } from '../client/districts.js'
import { tyreProfiles, roadProfile } from '../client/deck-audio.js'

function rig(chassis = 'street', n = 1, compact = false) {
  const scene = new Group()
  const smoke = tyrePlumes(scene, compact)
  const grit = scene.getObjectByName('Tyre grit')
  const mesh = scene.getObjectByName('Tyre plumes')
  const geom = mesh.geometry
  const camera = new PerspectiveCamera()
  const models = Array.from({ length: n }, (_, i) => {
    const model = new Group()
    model.position.x = i * 2.5
    model.userData.gap = 0
    model.userData.roadHeading = 0
    return model
  })
  const cars = models.map((_, id) => ({
    id,
    chassis,
    track: 'lido',
    drifting: true,
    s: 0,
    v: 72,
    vx: 0,
    yaw: 0.21,
    route: 0
  }))
  const count = () => (mesh.visible ? geom.drawRange.count / 12 : 0)
  function frame(dt = 1 / 60, emit = true, calm = false) {
    for (const [i, model] of models.entries()) {
      const c = cars[i]
      c.s += dt * c.v
      model.position.z = -c.s
      if (emit) smoke.trace(c, model, rearRubber(c.chassis), dt, calm)
    }
    camera.position.z = models[0].position.z + 10
    camera.position.y = 3
    smoke.render(dt, camera)
    return count()
  }
  return { models, cars, mesh, geom, smoke, frame, count, grit }
}

test('a dry slide follows the actual rear contact points at 20 to 144 Hz', () => {
  for (const hz of [20, 30, 60, 90, 120, 144]) {
    for (const chassis of ['street', 'trike', 'six', 'lift']) {
      const { frame, geom, cars } = rig(chassis)
      const tread = rearRubber(chassis)
      let n
      for (let i = 0; i < hz; i++) n = frame(1 / hz)
      assert.ok(n >= 5 * tread.x.length)
      const { position, color } = geom.attributes
      const vertices = position.updateRanges[0].count / 3
      const stride = vertices / tread.x.length
      for (const [i, x] of tread.x.entries()) {
        const k = stride * i
        assert.ok(Math.abs((position.getX(k) + position.getX(k + 1)) / 2 - x) < 0.001)
        assert.ok(Math.abs(position.getZ(k) + cars[0].s - tread.z) < 0.001)
        assert.ok(color.getW(k) > 0)
        const length = position.getZ(k + stride - 4) - position.getZ(k)
        assert.ok(length > 15 && length < 22)
      }
    }
  }
})

test('plumes release over a gap and never link a jump, teleport or detour to the last tyre pair', () => {
  const { frame, geom, cars, smoke, count } = rig('trike')
  assert.equal(frame(), 0)
  assert.equal(frame(), 1)
  assert.equal(frame(0), 1)
  assert.equal(frame(0), 1)
  assert.equal(frame(1 / 60, false), 1)
  assert.equal(frame(), 1)
  assert.equal(frame(), 2)
  cars[0].s += 18
  assert.equal(frame(), 2)
  assert.equal(frame(), 3)
  cars[0].route = 1
  assert.equal(frame(), 3)
  assert.equal(frame(), 4)
  assert.equal(geom.drawRange.count, 4 * 12)
  for (let i = 0; i < 27; i++) frame(1 / 60, false)
  assert.equal(count(), 0)
  frame()
  assert.equal(frame(), 1)
  smoke.reset()
  assert.equal(count(), 0)
  assert.equal(frame(), 0)
})

test('dust and smoke share a single bounded draw, with no distant plume or shared tyre history', () => {
  const { frame, models, mesh, grit, geom, cars } = rig('six', 8)
  const { position, uv, color } = geom.attributes
  const array = position.array
  models[7].userData.gap = 68
  for (const c of cars) {
    c.track = 'caldera'
    c.muddy = true
  }
  frame()
  assert.equal(frame(), 14)
  models[7].userData.gap = 4
  for (let i = 0; i < 150; i++) frame(1 / 120)
  assert.equal(mesh.material.forceSinglePass, true)
  // A clear texel skips blending, but a single alpha step survives
  // even at the thin edge of a fading cloud.
  assert.ok(mesh.material.alphaTest > 0 && mesh.material.alphaTest < 0.02 / 255)
  assert.equal(grit.material.alphaTest, mesh.material.alphaTest)
  assert.equal(position.array, array)
  const vertices = position.updateRanges[0].count / 3
  assert.ok(geom.drawRange.count <= geom.index.count)
  assert.ok(geom.index.array.slice(0, geom.drawRange.count).every(x => x < vertices))
  for (const a of [position, uv, color]) {
    assert.equal(a.updateRanges[0].count, vertices * a.itemSize)
    assert.ok(a.array.every(Number.isFinite))
  }
  assert.ok(color.getX(0) > color.getZ(0))
  const max = color.getW(0)
  frame(1 / 30, true, true)
  assert.ok(color.getW(0) < max * 0.6)
})

test('loose materials follow painted road transitions, shoulders, routes and the finish seam', () => {
  const at = (track, s, x = 0, muddy = false, route = 0) => looseSurface({ track, s, x, muddy, route })
  assert.equal(at('spire', 3590), 'shale')
  assert.equal(at('spire', 4040), 'shale')
  assert.equal(at('spire', 2110), null)
  assert.equal(at('caldera', 2510), 'shale')
  assert.equal(at('caldera', 1100, 0, false, 2), 'gravel')
  assert.equal(at('spire', 3600, 0, false, 1), null)
  assert.equal(at('delta', -3), 'arena')
  assert.equal(at('delta', 12), 'arena')
  assert.equal(at('delta', 316), null)
  assert.equal(at('vale', 660), 'arena')
  assert.equal(at('vale', 620, -7.5, true), 'earth')
  assert.equal(at('vale', 622, 2.4, true), 'mud')
  assert.equal(at('vale', 3620, 7.25, true), null)
  assert.equal(at('caldera', 1900, 5, true), 'sand')
  assert.equal(at('caldera', 1900), 'hardpan')
  assert.equal(at('spire', 3200), 'hardpan')
  assert.equal(at('spire', 3200, 0, false, 3), null)
  assert.equal(at('spire', 485, 7, true), 'earth')
  assert.equal(at('spire', 431, -2.6, true), 'earth')
  assert.equal(at('nami', 912, 0, true), null)
  for (const lap of [0, TRACKS.lido.length]) {
    assert.equal(at('lido', lap + 713.9), null)
    assert.equal(at('lido', lap + 700, -8, true), 'beach')
    assert.equal(at('lido', lap + 714), 'beach')
    assert.equal(at('lido', lap + 724, -8, true), 'beach')
    assert.equal(at('lido', lap + 857.9), 'beach')
    assert.equal(at('lido', lap + 858), null)
  }
})

test('the logging road and Fir Hollow have grit, distinct tyre beds and no slab joints', () => {
  const track = TRACKS.spire
  for (const lap of [0, 1, 2]) {
    for (const [station, route, material, spray] of [
      [197.9, 0, 'shale', 'shale'],
      [198, 0, 'gravel', 'gravel'],
      [484, 0, 'gravel', 'gravel'],
      [702, 1, 'forest', 'earth'],
      [704, 0, 'gravel', 'gravel'],
      [853.9, 0, 'gravel', 'gravel'],
      [854, 0, 'shale', 'shale'],
      [1525, 2, 'gravel', 'gravel']
    ]) {
      const car = { track: 'spire', s: station + track.length * lap, route }
      assert.equal(surfaceAt(track, car.s, route), material)
      assert.equal(looseSurface(car), spray)
      const profile = roadProfile(track, car)
      assert.equal(profile, tyreProfiles[material])
      assert.equal(profile.hit, 0)
      assert.equal(profile.grit > 0, !!spray)
    }
  }
})

test('fast loose tyres shed suspended fines while low speed, airborne and calm cases stay restrained', () => {
  function run(speed, extra = {}, calm = false) {
    const { frame, geom, cars, mesh } = rig()
    Object.assign(cars[0], { v: speed, muddy: true, drifting: false, ...extra })
    for (let i = 0; i < 24; i++) frame(1 / 60, true, calm)
    const { position, color, uv } = geom.attributes
    const n = position.updateRanges[0]?.count / 3 || 0
    let billows = 0,
      peak = 0
    for (let i = 0; i < n; i++) {
      if (uv.getY(i) > 0.5) billows++
      peak = Math.max(peak, color.getW(i))
    }
    return { billows, peak, visible: mesh.visible }
  }
  const fast = run(62)
  assert.ok(fast.billows > 0 && fast.peak > run(17).peak * 2)
  assert.equal(run(62, {}, true).billows, 0)
  for (const options of [{ air: 1 }, { lift: 0.04 }, { track: 'nami' }, { v: 0 }])
    assert.equal(run(62, options).visible, false)
})

test('leading wheels keep the contact jets but shed fewer suspended fines in traffic', () => {
  function sample(hz, gap, track, s, drifting = false) {
    const { cars, models, frame, geom } = rig('street', 2)
    Object.assign(cars[0], { v: 64, s: s - 8, air: 1 })
    Object.assign(cars[1], { v: 64, track, s, drifting, driftTime: drifting ? 1.4 : 0, yaw: 0 })
    models[1].userData.gap = gap
    for (let i = 0; i < hz * 0.5; i++) frame(1 / hz)
    const { color, uv } = geom.attributes
    let fines = 0
    for (let i = 0; i < geom.drawRange.count; i += 6) {
      const k = geom.index.getX(i)
      if (uv.getY(k) > 0.5) fines += color.getW(k)
    }
    return { head: color.getW(0), fines, count: geom.drawRange.count }
  }
  for (const hz of [20, 30, 60, 90, 144]) {
    for (const [track, s] of [
      ['spire', 445],
      ['lido', 754]
    ]) {
      const own = sample(hz, 0, track, s)
      const ahead = sample(hz, 8, track, s)
      assert.ok(own.head > 0)
      assert.equal(ahead.head, own.head)
      assert.ok(ahead.fines > 0 && ahead.fines < own.fines * 0.85)
      // Below 30 Hz a single step can span both shedding intervals.
      assert.ok(hz < 60 ? ahead.count <= own.count : ahead.count < own.count)
      assert.deepEqual(sample(hz, -4, track, s), own)
    }
    assert.deepEqual(sample(hz, 8, 'lido', 0, true), sample(hz, 0, 'lido', 0, true))
  }
})

test('charged slides break the dry wake into shaded billows in the same draw', () => {
  for (const hz of [20, 30, 60, 120, 144]) {
    const { frame, geom, cars, mesh } = rig()
    cars[0].driftTime = 1.6
    for (let i = 0; i < hz; i++) frame(1 / hz)
    const { position, color, uv } = geom.attributes
    const n = position.updateRanges[0].count / 3
    const clouds = []
    for (let i = 0; i < n; i++) if (uv.getY(i) > 0.5) clouds.push(color.getZ(i))
    assert.ok(clouds.length >= 8)
    assert.ok(Math.min(...clouds) < Math.max(...clouds) * 0.65)
    assert.ok(color.getW(0) < 0.18)
    assert.ok(color.getZ(0) < color.getZ(1))
    assert.ok(mesh.material.forceSinglePass)
    assert.ok(geom.index.array.slice(0, geom.drawRange.count).every(i => i < n))
    for (let i = 0; i < hz; i++) frame(1 / hz, true, true)
    assert.ok(uv.array.slice(0, uv.updateRanges[0].count).every((v, i) => !(i % 2) || v < 0.5))
  }
})

test('loose jets stay above the road as they fan into detached dust', () => {
  const { frame, geom, cars } = rig()
  const { position, uv } = geom.attributes
  Object.assign(cars[0], { s: 725, v: 57, vx: -6 })
  for (let j = 0; j < 50; j++) {
    frame()
    for (let i = 0; i < geom.drawRange.count; i++) {
      const k = geom.index.getX(i)
      if (uv.getY(k) < 0.5) assert.ok(position.getY(k) > 0)
    }
  }
  assert.ok(geom.drawRange.count > 0)
})

test('airborne grains leave the contact path at sub-frame times with repeatable gravity', () => {
  function flight(hz, compact) {
    const { cars, frame, grit, smoke } = rig('trike', 1, compact)
    Object.assign(cars[0], { s: 755 - 48 / hz, v: 48, yaw: 0 })
    for (let i = 0; i <= hz / 10; i++) frame(1 / hz)
    assert.ok(grit.visible)
    const {
      drawRange,
      attributes: { position, color }
    } = grit.geometry
    const n = drawRange.count
    assert.equal(position.updateRanges[0].count, n * 3)
    assert.equal(color.updateRanges[0].count, n * 4)
    const vertices = position.array.slice(0, n * 3)
    assert.ok(vertices.every(Number.isFinite))
    assert.ok(position.getY(0) > 0.1)
    assert.ok(position.getZ(n - 3) < position.getZ(0))
    smoke.reset()
    assert.equal(grit.visible, false)
    return vertices
  }
  const thirty = flight(30)
  const high = flight(120)
  assert.equal(high.length, thirty.length)
  assert.ok(thirty.every((x, i) => Math.abs(x - high[i]) < 0.0001))
  assert.ok(flight(60, true).length < thirty.length * 0.56)
})

test('sand spray is bounded for a pack, settles after lift and respects quiet surfaces', () => {
  const { cars, frame, grit, smoke } = rig('six', 8, true)
  for (const c of cars) Object.assign(c, { s: 750, v: 59, boosting: true })
  for (let i = 0; i < 18; i++) frame()
  assert.ok(grit.visible)
  assert.ok(grit.geometry.drawRange.count <= grit.geometry.attributes.position.count)
  assert.ok(grit.geometry.drawRange.count > 300)
  for (const c of cars) c.air = true
  for (let i = 0; i < 32; i++) frame()
  assert.equal(grit.visible, false)
  for (const changes of [{ track: 'nami' }, { chassis: 'hover' }, { lift: 1 }, { s: 38 }, { calm: true }]) {
    smoke.reset()
    for (const c of cars)
      Object.assign(c, { air: false, track: 'lido', chassis: 'street', lift: 0, s: 745, ...changes })
    for (let j = 0; j < 10; j++) frame(1 / 60, true, changes.calm)
    assert.equal(grit.visible, false)
  }
})

test('the mine, salt flats and bridge portals change spray and rolling sound at the same station', () => {
  for (const [track, s, bed] of [
    [TRACKS.caldera, 210, 'cinder'],
    [TRACKS.caldera, 940, 'cinder'],
    [TRACKS.caldera, 1251.9, 'cinder'],
    [TRACKS.caldera, 1252, 'saltpan'],
    [TRACKS.caldera, 2314, 'saltpan'],
    [TRACKS.caldera, 2553.9, 'shale'],
    [TRACKS.caldera, 2554, 'steel'],
    [TRACKS.spire, 2505, 'pier']
  ]) {
    for (const start of [0, track.length]) {
      const car = { track: track.id, s: s + start, route: 0 }
      const paved = bed === 'steel' || bed === 'pier'
      assert.equal(surfaceAt(track, car.s), bed)
      assert.equal(roadProfile(track, car), tyreProfiles[bed])
      assert.equal(roadProfile(track, car).hit > 0, paved)
      assert.equal(looseSurface(car), paved ? null : bed)
    }
  }
})
