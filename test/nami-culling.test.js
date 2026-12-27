import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { shipyard } from '../client/nami-batch.js'

test('Nami compacts district indices for both renderer conventions, retaining entire visible triangles', t => {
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
  const yard = shipyard(scene)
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
