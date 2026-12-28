import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { roadVisibility } from '../client/road-culling.js'

function corridor(camera) {
  const positions = [],
    indices = [],
    ends = []
  // The third cell is on the edge of the frustum. Even at a slant range
  // of over 540 m, its projected depth is short of the 470 m fog plane.
  for (const [depth, lateral] of [
    [210, 0],
    [340, 0],
    [463, 300],
    [470.31, 0],
    [518, 0],
    [681, 0]
  ]) {
    const start = positions.length / 3
    for (const [x, y, z] of [
      [-1, 1, -1],
      [0, -1, 0],
      [1, 1, 1]
    ]) {
      const p = new T.Vector3(lateral + x, y, -depth + z).applyMatrix4(camera.matrixWorld)
      positions.push(p.x, p.y, p.z)
    }
    for (let i = 0; i < 40; i++) indices.push(start, start + 1, start + 2)
    ends.push(indices.length)
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const mesh = new T.Mesh(geometry)
  return { mesh, geometry, indices, ends }
}

for (const [system, label] of [
  [T.WebGLCoordinateSystem, 'WebGL'],
  [T.WebGPUCoordinateSystem, 'WebGPU']
])
  for (const reversed of [false, true]) {
    test(
      label +
        (reversed ? ' reversed' : '') +
        ' depth cull uses view space, restores probes and leaves the camera untouched',
      () => {
        const camera = new T.PerspectiveCamera(57, 16 / 9, 0.13, 710)
        camera.coordinateSystem = system
        camera._reversedDepth = reversed
        camera.position.set(-328.33, 54, 143.31)
        camera.lookAt(-340, 18, 325)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const { mesh, geometry, indices, ends } = corridor(camera)
        const standard = roadVisibility()
        standard.register(mesh, ends)
        standard.update(camera)
        assert.deepEqual(Array.from(geometry.index.array), indices)
        assert.equal(geometry.drawRange.count, Infinity)
        const limited = roadVisibility(470)
        limited.register(mesh, ends)
        const matrix = camera.projectionMatrix.clone()
        limited.update(camera)
        assert.equal(camera.far, 710)
        assert.deepEqual(camera.projectionMatrix, matrix)
        assert.equal(geometry.drawRange.count, ends[3])
        assert.deepEqual(Array.from(geometry.index.array.slice(0, ends[3])), indices.slice(0, ends[3]))
        const version = geometry.index.version
        limited.update(camera)
        assert.equal(geometry.index.version, version)
        camera.far = 310
        camera.updateProjectionMatrix()
        limited.update(camera)
        assert.equal(geometry.drawRange.count, ends[0])
        limited.update(new T.OrthographicCamera())
        assert.deepEqual(Array.from(geometry.index.array), indices)
        assert.equal(geometry.drawRange.count, indices.length)
        camera.far = 710
        camera.updateProjectionMatrix()
        limited.update(camera)
        assert.equal(geometry.drawRange.count, ends[3])
        limited.update(null)
        assert.equal(geometry.drawRange.count, indices.length)
      }
    )
  }

test('Nami only trims opted-in decoration and keeps the silhouette of the same street', async t => {
  const doc = globalThis.document,
    path = globalThis.Path2D
  t.after(() => {
    if (doc) globalThis.document = doc
    else delete globalThis.document
    if (path) globalThis.Path2D = path
    else delete globalThis.Path2D
  })
  const ctx = new Proxy({}, { get: () => () => ctx })
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  globalThis.Path2D = class {}
  const { shipyard } = await import('../client/nami-batch.js')
  const group = new T.Group()
  const b = shipyard(group)
  b.zone('Street', true)
  for (let j = 0; j < 64; j++) {
    b.box([0, 0, -500 - j], 4, 0.41, 0.42, 0xffffff)
    b.block([0, -1, -500 - j], 5, 1, 1, 0x341936, 0)
  }
  b.zone('Skyline')
  for (let j = 0; j < 64; j++) b.box([1, 3, -511 - j], 4, 6, 4, 0x541646)
  const update = b.finish()
  const camera = new T.PerspectiveCamera(53, 16 / 9, 0.12, 720)
  update(7, camera)
  const visible = () => group.children.filter(o => o.visible).map(o => o.name)
  assert.deepEqual(visible(), ['Nami · Street foundations steel', 'Nami · Skyline steel'])
  camera.position.z = -246
  update(8, camera)
  assert.equal(visible().length, 3)
  update(8)
  assert.equal(visible().length, 3)
})
