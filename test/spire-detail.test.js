import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { roadVisibility } from '../client/road-culling.js'
import { registerSlope } from '../client/spire-detail.js'

// Cancel opposite edges. Chart boundaries, holes and the external
// boundary must be exactly the same after simplifying a patch.
function boundary(indices) {
  const edges = new Set()
  for (let i = 0; i < indices.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j], b = indices[i + ((j + 1) % 3)]
      assert.notEqual(a, b)
      if (edges.delete(b + '-' + a)) continue
      assert.ok(!edges.has(a + '-' + b))
      edges.add(a + '-' + b)
    }
  return edges
}

test('Spire keeps cell and chart edges and raised ledges on both sides of a distant bank', () => {
  const positions = [], indices = [], ends = []
  const g = new T.BufferGeometry()
  for (let j = 0; j < 18; j++)
    for (let i = 0; i < 9; i++)
      positions.push(i, (j === 3 && i === 4) || (j === 12 && i === 5) ? 1 : 0, j)
  for (const row of [0, 9]) {
    for (let j = row; j < row + 8; j++)
      for (let i = 0; i < 8; i++) {
        if (j === row + 5 && i === 2) continue
        const a = j * 9 + i, b = a + 9
        if (row) indices.push(a, b, a + 1, b, b + 1, a + 1)
        else indices.push(a, a + 1, b, b, a + 1, b + 1)
      }
    ends.push(indices.length)
  }
  g.setIndex(indices)
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const visibility = roadVisibility()
  finishBuild(registerSlope(visibility, new T.Mesh(g), ends, 175, 0.23))

  const camera = new T.PerspectiveCamera(70, 1, 0.1, 1000)
  camera.up.set(0, 0, -1)
  camera.position.set(4, 250, 8)
  camera.lookAt(4, 0, 8)
  visibility.update(camera, false, 0.5)
  const low = g.index.array.slice(0, g.drawRange.count)
  assert.ok(low.length < indices.length * 0.75)
  assert.deepEqual(boundary(low), boundary(indices))
  assert.ok(low.includes(3 * 9 + 4))
  // Flat along the column but crossing a ridge in the next column.
  assert.ok(low.includes(12 * 9 + 4))
  const version = g.index.version
  visibility.update(camera, false, 0.5)
  assert.equal(g.index.version, version)
  visibility.update(camera, false, 1)
  assert.deepEqual([...g.index.array], indices)
  visibility.update(camera, false, 0.5)
  camera.zoom = 3
  camera.updateProjectionMatrix()
  visibility.update(camera, false, 0.5)
  assert.deepEqual([...g.index.array], indices)
  camera.zoom = 1
  camera.updateProjectionMatrix()
  visibility.update(camera, false, 0.5)
  camera.position.y = 50
  visibility.update(camera, false, 0.5)
  assert.deepEqual([...g.index.array], indices)
})
