import { test } from 'node:test'
import { sails } from '../client/festival.js'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { looseSurface } from '../client/loose-surface.js'
import { ribbons } from '../client/ribbons.js'
import { roadVisibility } from '../client/road-culling.js'
import { breachEffects } from '../client/breach.js'

test('Vale shares one compact geometry for ruts and loose scatter, including on a cut', () => {
  const group = new T.Group(),
    track = TRACKS.vale
  ribbons(group, track)
  looseSurface(group, track, true, { load: () => new T.Texture() }, () => {})
  const [rut, lip] = group.children
  const g = rut.geometry
  assert.equal(lip.geometry, g)
  const full = g.index.array.slice()
  const n = full.length / track.dirt.length
  const camera = new T.PerspectiveCamera(55, 1.8, 0.12, 260)
  for (const [i, patch] of track.dirt.entries()) {
    camera.position.copy(track.sample(patch.s - 36, patch.x))
    camera.position.y += 4
    camera.lookAt(new T.Vector3().copy(track.sample(patch.s, patch.x)))
    group.userData.cullRoad(camera, false, 0.69)
    assert.ok(rut.visible && lip.visible)
    assert.ok(g.drawRange.count < full.length)
    const visible = g.index.array.subarray(0, g.drawRange.count)
    const start = visible.indexOf(full[i * n])
    assert.ok(start >= 0)
    assert.deepEqual(visible.subarray(start, start + n), full.subarray(i * n, (i + 1) * n))
  }
  // At a distance Speed retains all four corners of each patch in
  // both draws. A return to the full profile restores the exact indices.
  const p = track.dirt[0]
  const centre = new T.Vector3().copy(track.sample(p.s, p.x))
  camera.position.copy(centre).add(new T.Vector3(0, 162, 0))
  camera.lookAt(centre)
  group.userData.cullRoad(camera, true, 1)
  const fine = g.index.array.slice(0, g.drawRange.count)
  for (const scale of [0.69, 1, 0.75, 1]) {
    group.userData.cullRoad(camera, true, scale)
    assert.ok(rut.visible && lip.visible)
    if (scale === 1) {
      assert.deepEqual(g.index.array.subarray(0, g.drawRange.count), fine)
      continue
    }
    assert.equal(g.drawRange.count, fine.length / 4)
    const coarse = g.index.array.subarray(0, g.drawRange.count)
    for (let offset = 0; offset < fine.length; offset += n) {
      const start = offset / 4
      const corners = new Set()
      for (const vertex of coarse.subarray(start, start + n / 4)) {
        assert.ok(vertex >= fine[offset] && vertex <= fine[offset + n - 1])
        const u = g.attributes.uv.getX(vertex)
        const v = g.attributes.uv.getY(vertex)
        if (Number.isInteger(u) && Number.isInteger(v)) corners.add(2 * u + v)
      }
      assert.equal(corners.size, 4)
    }
    const version = g.index.version
    group.userData.cullRoad(camera, false, scale)
    assert.equal(g.index.version, version)
  }
  camera.position.set(0, 10000, 0)
  camera.lookAt(0, 20000, 0)
  group.userData.cullRoad(camera)
  assert.ok(!rut.visible && !lip.visible)
  group.userData.cullRoad(null)
  assert.ok(rut.visible && lip.visible)
  assert.deepEqual(g.index.array, full)
})

test('unindexed rail faces keep their order, nearby shadows and wind margin', () => {
  const positions = [],
    ends = []
  for (const z of [20, 120, -40, -110]) {
    for (let i = 0; i < 100; i++) positions.push(0, 0, z, 1, 0, z, 0, 1, z)
    ends.push(positions.length / 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const m = new T.Mesh(g)
  m.castShadow = true
  const vis = roadVisibility()
  vis.register(m, ends, 0.25)
  const camera = new T.PerspectiveCamera(60, 2, 0.12, 109.85)
  vis.update(camera)
  assert.equal(g.drawRange.count, 900)
  assert.deepEqual(
    [0, 300, 600].map(i => g.index.getX(i)),
    [0, 600, 900]
  )
  vis.update(camera, false)
  assert.equal(g.drawRange.count, 600)
  assert.deepEqual([0, 300].map(i => g.index.getX(i)), [600, 900])
  vis.update(camera, true)
  assert.equal(g.drawRange.count, 900)
  const revision = g.index.version
  vis.update(camera)
  assert.equal(g.index.version, revision)
  camera.lookAt(0, 0, 1)
  vis.update(camera)
  assert.equal(g.drawRange.count, 600)
  assert.deepEqual(
    [0, 300].map(i => g.index.getX(i)),
    [0, 600]
  )
  vis.update(null)
  assert.equal(g.drawRange.count, 1200)
})

test('the siege shares terrain visibility, restores after turning and only uploads active instances', () => {
  const g = new T.Group(),
    t = TRACKS.vale
  const render = breachEffects(g, t, new T.MeshLambertMaterial(), null, true)
  const camera = new T.PerspectiveCamera(55, 1.8, 0.12, 720)
  const vis = roadVisibility()
  const me = { s: 1100, v: 55, id: 'viewer' }
  camera.position.copy(t.sample(me.s))
  camera.position.y += 3
  const aim = p => {
    camera.lookAt(p)
    render(1, camera, true, me, vis.update(camera))
    return g.children[0].count
  }
  const road = new T.Vector3().copy(t.sample(me.s + 45))
  const count = aim(road)
  assert.ok(count > 0 && count < 280)
  for (const mesh of g.children)
    if (mesh.visible) {
      for (const attr of [mesh.instanceColor, mesh.instanceMatrix]) {
        assert.equal(attr.updateRanges[0].count, mesh.count * attr.itemSize)
      }
    }
  assert.equal(aim(camera.position.clone().add(new T.Vector3(0, 1000, 0))), 0)
  assert.equal(aim(road), count)
})

test('the start flags resume movement after leaving the view and only upload the animated rows', t => {
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  for (const track of Object.values(TRACKS)) {
    const group = new T.Group()
    ribbons(group, track)
    const tick = sails(group, track)
    const m = group.getObjectByName('Course flags')
    const p = m.geometry.attributes.position
    const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 200)
    camera.position.set(0, 10000, 0)
    camera.lookAt(0, 20000, 0)
    group.userData.cullRoad(camera)
    tick(1, camera)
    assert.equal(m.visible, false)
    assert.equal(p.version, 0)
    camera.position.copy(track.sample(0))
    camera.position.y += 3
    camera.lookAt(new T.Vector3().copy(track.sample(20)))
    group.userData.cullRoad(camera)
    tick(2, camera)
    assert.ok(m.visible)
    assert.ok(group.getObjectByName('Flagpoles').visible)
    assert.equal(p.usage, T.StreamDrawUsage)
    assert.equal(p.version, 1)
    tick(2, camera)
    assert.equal(p.version, 1)
    const ranges = p.updateRanges.slice()
    for (let step = 0; step < 20; step++) tick(3 + step / 60, camera)
    assert.deepEqual(p.updateRanges, ranges)
    const uploaded = p.updateRanges.reduce((n, r) => n + r.count, 0)
    if (track.id === 'lido') {
      // All eight jumps are on the coast. Only five pairs of sails remain,
      // all at the start, with every row free to move on the flexible stay.
      assert.equal(m.geometry.index.count, 10 * 6 * 16 * 6)
      assert.equal(uploaded, p.array.length)
      assert.equal(m.geometry.drawRange.count, m.geometry.index.count)
      continue
    }
    assert.ok(uploaded < p.array.length)
    if (track.id === 'spire' || track.id === 'caldera') {
      // Only three pairs remain beside these grids, with anchored hems.
      assert.equal(m.geometry.index.count, 6 * 6 * 16 * 6)
      assert.equal(m.geometry.drawRange.count, m.geometry.index.count)
    } else assert.ok(m.geometry.drawRange.count < m.geometry.index.count)
  }
})
