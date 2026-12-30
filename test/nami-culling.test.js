import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { shipyard } from '../client/nami-batch.js'
import { saluteBrackets } from '../client/nami-salute.js'
import { TRACKS } from '../shared/track.js'

function district(t) {
  const doc = globalThis.document
  const path = globalThis.Path2D
  t.after(() => {
    if (doc) globalThis.document = doc
    else delete globalThis.document
    if (path) globalThis.Path2D = path
    else delete globalThis.Path2D
  })
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  globalThis.Path2D = class {}
  const scene = new T.Group()
  return { scene, yard: shipyard(scene) }
}

test('Nami compacts district indices for both renderer conventions, retaining entire visible triangles', t => {
  const { scene, yard } = district(t)
  // End caps with an odd number of facets straddle consecutive cells.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 44; i++) yard.drum([Math.sin(i) * 2, -1, side * (i + 10)], 0.24, 2, 0.18, 0xffffff, 7)
  }
  const update = yard.finish()
  const [mesh] = scene.children
  const g = mesh.geometry
  const full = g.index.array.slice()
  const point = new T.Vector3()
  const viewer = new T.PerspectiveCamera(48, 16 / 9, 0.1, 500)
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    viewer.coordinateSystem = system
    viewer.updateProjectionMatrix()
    for (const side of [-1, 1]) {
      viewer.lookAt(0, 0, side)
      update(1.8, viewer)
      const now = g.index.array.subarray(0, g.drawRange.count)
      assert.ok(now.length > 0 && now.length < 0.63 * full.length)
      assert.equal(now.length % 6, 0)
      const version = g.index.version
      update(1.8, viewer)
      assert.equal(g.index.version, version)
      let next = 0
      for (let i = 0; i < full.length; i += 3) {
        if (full[i] === now[next] && full[i + 1] === now[next + 1] && full[i + 2] === now[next + 2]) next += 3
        else
          for (let j = i; j < i + 3; j++) {
            point.fromBufferAttribute(g.attributes.position, full[j])
            assert.ok(side * point.z < 0)
          }
      }
      assert.equal(next, now.length)
    }
  }
  update(1.8)
  assert.equal(mesh.visible, true)
  assert.deepEqual(g.index.array, full)
})

test('Hibana launch cradles leave both shoulders clear across the span', t => {
  const { scene, yard } = district(t)
  const track = TRACKS.nami
  saluteBrackets(yard, track)
  yard.finish()
  const lane = Array.from({ length: 261 }, (_, i) => track.sample(1932 + i))
  const p = new T.Vector3()
  const position = scene.children[0].geometry.attributes.position
  assert.ok(position.count > 0)
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    assert.ok(Number.isFinite(p.y))
    for (const q of lane) assert.ok((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > 11.7 ** 2)
  }
})

test('near steel hides distant shells without burying flush lamps, signs or windows', t => {
  const { scene, yard } = district(t)
  const p = [0, 0, -12]
  yard.zone('Nanko yards')
  yard.box(p, 3, 4, 2, 0xffffff)
  yard.block(p, 3, 4, 2, 0xffffff, 0)
  yard.zone('Outer wharves')
  yard.box(p, 3, 4, 2, 0xffffff)
  for (const kind of ['flat', 'city', 'signs', 'pulse1', 'flare']) yard.panel(p, 2, 1, 0, kind)
  yard.finish()
  const order = name => scene.getObjectByName('Nami · ' + name).renderOrder
  for (const shell of ['Skyline steel', 'Street foundations steel']) {
    assert.ok(order('Drydock steel') < order(shell))
    for (const light of ['Skyline flat', 'Windows city', 'signs', 'pulse1'])
      assert.ok(order(shell) < order(light))
  }
  assert.equal(order('flare'), 0)
})

test('Static districts share draws and keep independent visibility cells', t => {
  const { scene, yard } = district(t)
  for (const [name, x] of [
    ['Nanko yards', 0],
    ['Aonagi terminal', 200],
    ['Nanko block lift', -200]
  ]) {
    yard.zone(name)
    // 17 boxes span one complete cell and a partial second cell.
    for (let i = 0; i < 17; i++) yard.box([x, 0, -21 - i], 1, 1, 1, 0xffffff)
    yard.panel([x, 0, -20], 4, 3, 0, 'city', [0, 0, 1, 1])
  }
  const update = yard.finish()
  const camera = new T.PerspectiveCamera(51, 16 / 9, 0.12, 720)
  assert.equal(scene.children.length, 2)
  const steel = scene.children.find(o => o.name.endsWith(' steel'))
  const windows = scene.children.find(o => o.name.endsWith(' city'))
  assert.equal(windows.geometry.attributes.position.count, 3 * 4)
  assert.ok(steel.geometry.index.array instanceof Uint16Array)
  for (const x of [0, -200, 200]) {
    camera.position.x = x
    update(1, camera)
    const g = steel.geometry
    assert.equal(g.drawRange.count, 17 * 36)
    for (let i = 0; i < g.drawRange.count; i++)
      assert.ok(Math.abs(g.attributes.position.getX(g.index.getX(i)) - x) <= 0.51)
  }
  update(1)
  assert.equal(steel.geometry.drawRange.count, 3 * 17 * 36)
})

test('harbour lights share the viaduct draw and only the shop fittings leave at distance', t => {
  const { scene, yard } = district(t)
  const row = x => {
    for (let i = 0; i < 20; i++) yard.box([x, 0, -20 - i], 1, 1, 1, 0xffffff)
  }
  yard.zone('Viaduct')
  row(0)
  yard.zone('Harbour lights')
  row(2)
  yard.zone('Pier town', true)
  yard.interior(() => row(-2))
  row(-4)
  const update = yard.finish()
  const road = scene.getObjectByName('Nami · Viaduct steel')
  const fittings = scene.getObjectByName('Nami · Moorings steel')
  const shops = scene.getObjectByName('Nami · Promenade steel')
  assert.equal(scene.children.length, 3)
  const camera = new T.PerspectiveCamera(55, 1.67, 0.1, 720)
  camera.position.z = 205
  update(1, camera)
  assert.ok(road.visible)
  assert.equal(road.geometry.index.count, 40 * 36)
  assert.equal(fittings.visible, false)
  assert.ok(shops.visible)
  camera.position.z = 0
  update(2, camera)
  assert.ok(fittings.visible)
  assert.equal(fittings.geometry.index.count, 20 * 36)
})

test('world-space scenery stays fixed while local ferry transforms follow their rig', t => {
  const { scene, yard } = district(t)
  yard.zone('Quayside')
  yard.box([0, 0, -5], 1, 1, 1, 0xffffff)
  let samples = 0
  yard.motion('Ferry', [1, 2, -4], 0, (sample, time) => {
    samples++
    sample.surge = time * 4
    sample.heave = Math.sin(time)
  })
  yard.box([0, 0, 0], 1, 1, 1, 0xffffff)
  yard.box([0, 1, 0], 1, 1, 1, 0xffeebb, 0, 'flat')
  const update = yard.finish()
  const [pier, ferry, cabin] = scene.children
  assert.equal(pier.matrixAutoUpdate, false)
  assert.equal(pier.matrixWorldAutoUpdate, false)
  for (const time of [2, 0, 1]) {
    samples = 0
    update(time)
    scene.updateMatrixWorld()
    assert.equal(samples, 1)
    assert.ok(cabin.matrixWorld.equals(ferry.matrixWorld))
    assert.ok(pier.matrixWorld.equals(new T.Matrix4()))
    const offset = new T.Vector3().setFromMatrixPosition(ferry.matrixWorld)
    assert.deepEqual(offset.toArray(), [time * 4, Math.sin(time), 0])
  }
})
