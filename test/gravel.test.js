import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { nearbyInstances } from '../client/instances.js'
import { footprint, rutMesh, looseSurfaceSteps } from '../client/loose-surface.js'
import { gravel } from '../client/gravel.js'
import { rearRubber } from '../client/impact-skids.js'

test('a second road reuses the completed rut stencil without borrowing GPU resources or changing the seed', () => {
  function build() {
    const group = new T.Group()
    const loader = { load: () => new T.Texture() }
    const passes = [...looseSurfaceSteps(group, TRACKS.lido, false, loader, () => {})].length
    const [bed, lip] = group.children
    return { passes, bed, lip }
  }
  const first = build()
  first.bed.material.alphaMap.dispose()
  const next = build()
  assert.ok(first.passes > next.passes)
  for (const name of ['bed', 'lip']) {
    const a = first[name], b = next[name]
    assert.notEqual(a.material.alphaMap, b.material.alphaMap)
    assert.equal(a.material.alphaMap.image.data, b.material.alphaMap.image.data)
    assert.deepEqual(a.geometry.attributes.position.array, b.geometry.attributes.position.array)
  }
})

test('wheel ruts conform to the road on both dry circuits', () => {
  for (const track of [TRACKS.lido, TRACKS.caldera]) {
    const mesh = rutMesh(track, () => 0.5)
    const p = mesh.attributes.position
    const uv = mesh.attributes.uv
    const per = p.count / track.dirt.length
    for (const [n, patch] of track.dirt.entries()) {
      const centre = track.sample(patch.s, patch.x)
      const k = per * n + (per - 1) / 2
      assert.ok(Math.abs(p.getX(k) - centre.x) < 1e-4)
      assert.ok(Math.abs(p.getZ(k) - centre.z) < 1e-4)
      const height = p.getY(k) - centre.y
      assert.ok(height > 0.02 && height < 0.12)
      assert.equal(uv.getX(k), 0.5)
      assert.equal(uv.getY(k), 0.5)
    }
  }
  const { coverage, scatter } = footprint(() => 0.5)
  for (const tex of [coverage, scatter]) {
    const { data, width, height } = tex.image
    const value = (x, y) => data[(x + y * width) * 4 + 1]
    assert.equal(value(0, 0), 0)
    assert.equal(value(width / 2, 0), 0)
    assert.ok(value(width / 2, height / 2) > 140)
  }
})

test('mud clods leave the contact patches and expire on trike, six-wheel and hover kits', () => {
  const scene = new T.Scene(),
    fx = gravel(scene, () => 0.65),
    model = new T.Object3D()
  model.rotation.set(0.04, 0.12, 0, 'YXZ')
  const particles = scene.getObjectByName('Gravel spray')
  const point = new T.Vector3(),
    position = new T.Matrix4()
  for (const kit of ['trike', 'six', 'hover', 'lift', 'street']) {
    const layout = rearRubber(kit)
    const car = { track: 'lido', muddy: true, v: 48 }
    for (const x of layout.x) {
      point.set(x, 0.14, layout.z)
      fx.emit(point, model, car, x)
    }
    fx.render(0.016)
    assert.equal(particles.count, layout.x.length * 3)
    for (let i = 0; i < particles.count; i++) {
      particles.getMatrixAt(i, position)
      assert.ok(Math.abs(position.elements[12] - layout.x[Math.floor(i / 3)]) < 0.001)
    }
    fx.render(0.033)
    particles.getMatrixAt(0, position)
    assert.ok(position.elements[13] > 0.14)
    assert.ok(position.elements[14] < layout.z)
    for (let i = 0; i < 44; i++) fx.render(0.016)
    assert.equal(particles.visible, false)
  }
  for (const conditions of [{ muddy: false }, { air: 1 }, { lift: 0.4 }, { track: 'nami' }]) {
    fx.emit(point, model, { track: 'caldera', muddy: true, v: 45, ...conditions }, 1)
  }
  fx.render(0.03)
  assert.equal(particles.count, 0)
  for (let i = 0; i < 500; i++) fx.emit(point, model, { track: 'caldera', muddy: true, v: 45 }, 1)
  fx.render(0.03)
  assert.equal(particles.count, particles.instanceMatrix.count)
  fx.reset()
  assert.equal(particles.visible, false)
  assert.equal(particles.count, 0)
})

test('distance culling keeps the correct stone colors as the viewpoint changes', () => {
  const g = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 2)
  const c = new T.PerspectiveCamera()
  const colors = [new T.Color(0xff2200), new T.Color(0x2a1ff0)]
  const cull = nearbyInstances(
    g,
    [0, 85].map(x => new T.Matrix4().makeTranslation(x, 0, 0)),
    45,
    colors
  )
  for (const i of [0, 1, 0]) {
    c.position.x = 85 * i
    cull(c)
    const tint = new T.Color()
    g.getColorAt(0, tint)
    assert.equal(tint.getHex(), colors[i].getHex())
    assert.equal(g.count, 1)
  }
})

test('chips retain road momentum through a slide and rise equally on different displays', () => {
  function run(rate) {
    const scene = new T.Scene()
    const fx = gravel(scene, () => 0.65)
    const model = new T.Group()
    model.userData.roadPitch = 0.09
    model.userData.roadHeading = 0
    const car = { track: 'lido', v: 48, yaw: 0.3, vx: 0 }
    fx.emit(new T.Vector3(1, 0.14, 0), model, car, 1, 'mud')
    fx.render(0)
    for (let i = 0; i < rate / 10; i++) fx.render(1 / rate)
    const mesh = scene.getObjectByName('Gravel spray')
    assert.equal(mesh.instanceMatrix.updateRanges[0].count, mesh.count * 16)
    assert.equal(mesh.instanceColor.updateRanges[0].count, mesh.count * 3)
    const m = new T.Matrix4()
    mesh.getMatrixAt(0, m)
    return new T.Vector3().setFromMatrixPosition(m)
  }
  const at30 = run(30)
  assert.ok(at30.z < -1 && at30.y > 0.14 && at30.x < 1)
  assert.ok(at30.distanceTo(run(120)) < 1e-5)
})
