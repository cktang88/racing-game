import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4 } from 'three'
import { TRACKS } from '../shared/track.js'
import { makeObstacles } from '../shared/course.js'
import { roadSetting } from '../client/road-setting.js'
import { makeProps } from '../client/obstacles.js'
import { buildModels } from '../client/obstacle-models.js'

test('cargo keeps the road footprint, impact pivots and five intact fragments at the detail switch', () => {
  const city = buildModels()
  const rig = m => m.pieces.map(({ x, y, z, w, h, d }) => [x, y, z, w, h, d])
  for (const setting of ['roman', 'medieval', 'wild', 'beach', 'volcanic']) {
    const models = buildModels(setting)
    for (const [type, model] of Object.entries(models)) {
      const base = city[type]
      assert.equal(model.pivot, base.pivot)
      assert.deepEqual(rig(model), rig(base))
      assert.ok(model.near.index.count > model.far.index.count)
      for (const level of ['near', 'far']) {
        const g = model[level]
        const reference = base[level]
        g.computeBoundingBox()
        reference.computeBoundingBox()
        const box = g.boundingBox,
          expected = reference.boundingBox
        assert.ok(Math.abs(box.min.y + model.pivot) < 0.002)
        for (const edge of ['min', 'max'])
          for (const axis of ['x', 'y', 'z']) {
            assert.ok(
              Math.abs(box[edge][axis] - expected[edge][axis]) < 0.08,
              setting + ' ' + type + ' ' + axis
            )
          }
        assert.ok(g.attributes.uv.array.every(n => n > 0 && n < 1))
        assert.ok(g.attributes.normal.array.every(Number.isFinite))
        assert.ok(g.index.count / 3 <= (level === 'near' ? 2000 : 1000))
      }
    }
    assert.equal(
      models.break.pieces.reduce((sum, m) => sum + m.geometry.index.count, 0),
      models.break.near.index.count
    )
  }
  const fresh = buildModels()
  assert.equal(fresh.barrel.near.index.count, city.barrel.near.index.count)
  assert.notEqual(fresh.barrel.near, city.barrel.near)
})

test('all three Lido shortcuts carry coastal cargo while Nami keeps city hardware', t => {
  const ctx = new Proxy(
    {
      createImageData(w, h) {
        return { data: new Uint8ClampedArray(w * h * 4) }
      }
    },
    { get: (o, k) => o[k] || (() => ctx) }
  )
  const original = { document: globalThis.document, Path2D: globalThis.Path2D }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {
    constructor() {
      return ctx
    }
  }
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  for (const track of Object.values(TRACKS)) {
    const props = makeObstacles(track)
    const scene = new Group()
    const kit = makeProps(scene, track, props)
    const surfaces = new Map()
    const root = p => scene.getObjectByName('Road ' + p.type + ' ' + p.id)
    const main = p => root(p).getObjectByName(p.type)
    // A fixed obstacle can miss its parent's only movement while hidden.
    const post = root(props[0])
    const shadow = post.children[0]
    scene.matrixAutoUpdate = false
    post.visible = true
    scene.updateMatrixWorld(true)
    const rest = shadow.matrixWorld.elements[12]
    post.visible = false
    scene.position.x = 14
    scene.updateMatrix()
    scene.updateMatrixWorld()
    assert.equal(shadow.matrixWorld.elements[12], rest)
    post.visible = true
    scene.updateMatrixWorld()
    assert.ok(Math.abs(shadow.matrixWorld.elements[12] - rest - 14) < 1e-9)
    scene.position.x = 0
    scene.updateMatrix()
    scene.updateMatrixWorld()
    for (const p of props) {
      const setting = roadSetting(track, p.s, p.route)
      const material = main(p).material
      if (!surfaces.has(setting)) surfaces.set(setting, material)
      assert.equal(surfaces.get(setting), material)
      assert.equal(material.userData.roadSetting ?? null, setting)
      if (setting) {
        assert.equal(material.metalness, 0)
        assert.equal(material.emissive.getHex(), 0)
      }
      if (p.period) assert.equal(main(p).children.length, p.wagon ? 0 : 2)
    }
    const markers = scene.children.filter(m => m.isInstancedMesh)
    const gates = props.filter(p => p.period)
    assert.equal(markers.length, gates.length)
    const pose = new Matrix4()
    for (const [j, m] of markers.entries()) {
      const gate = gates[j]
      assert.equal(m.count, 9)
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, pose)
        const expected = gate.wagon ? new Matrix4() : new Matrix4().makeScale(1.8, 0.38, 0.8)
        expected.setPosition(gate.side * (0.5 + i * 0.97), 0, 0.54)
        assert.deepEqual(pose.elements, expected.elements.map(Math.fround))
      }
    }
    if (track.id === 'lido') {
      for (const p of props.filter(p => p.route)) {
        assert.equal(main(p).material.userData.roadSetting, 'beach')
        if (p.route === 2) {
          assert.equal(p.type, 'cone')
          continue
        }
        assert.equal(p.type, 'break')
        const me = { s: p.s - 5, x: p.x, route: p.route }
        kit.impact({ source: 'break', other: p.id, speed: 46, side: 1 }, me)
        p.cooldown = 3
        kit.update(1 / 60, props, me)
        assert.equal(main(p).visible, false)
        const parts = root(p).children.slice(2)
        assert.equal(parts.length, 5)
        assert.ok(parts.every(o => o.visible && o.material === main(p).material && o.position.z < -0.35))
        kit.reset()
        p.cooldown = 0
        kit.update(0, props, me)
        assert.ok(main(p).visible && parts.every(o => !o.visible))
      }
    }
    let disposed = 0
    let released = 0
    for (const m of markers) m.addEventListener('dispose', () => released++)
    for (const material of surfaces.values()) material.map.addEventListener('dispose', () => disposed++)
    kit.dispose()
    assert.equal(released, markers.length)
    assert.equal(disposed, surfaces.size)
    assert.equal(scene.children.length, 0)
  }
})
