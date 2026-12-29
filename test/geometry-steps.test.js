import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { normalSteps } from '../client/geometry-steps.js'
import { roadVisibility } from '../client/road-culling.js'

test('slicing a shared road grid preserves the exact Three.js normals across all boundaries', () => {
  const grid = new T.PlaneGeometry(100, 100, 151, 177)
  const p = grid.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(i * 0.039) + Math.cos(i * 0.181))
  grid.deleteAttribute('normal')
  const reference = grid.clone()
  reference.computeVertexNormals()
  assert.ok([...normalSteps(grid)].length >= 6)
  assert.deepEqual(grid.attributes.normal.array, reference.attributes.normal.array)
})

test('hidden spans can trade index offsets and restore the full transparent scene for a probe', () => {
  const g = new T.BufferGeometry(),
    points = [],
    ends = []
  for (let i = 0; i < 160; i++) {
    const z = i % 16 < 8 ? -15 : 15
    for (let j = 0; j < 135; j++) points.push(0, 0, z, 1, 0, z, 0, 1, z)
    ends.push(points.length / 3)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true }))
  const vis = roadVisibility()
  assert.ok([...vis.registerSteps(m, ends)].length > 0)
  const index = g.index.array.slice()
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 200)
  for (const side of [-1, 1, -1]) {
    camera.lookAt(0, 0, side)
    vis.update(camera)
    assert.equal(g.drawRange.count, index.length / 2)
    const now = g.index.array.subarray(0, g.drawRange.count)
    assert.deepEqual(
      now,
      index.filter(i => g.attributes.position.getZ(i) * side > 0)
    )
    const version = g.index.version
    vis.update(camera)
    assert.equal(g.index.version, version)
  }
  vis.update(null)
  assert.deepEqual(g.index.array, index)
})
