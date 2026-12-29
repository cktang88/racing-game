import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import Attributes from 'three/src/renderers/common/Attributes.js'
import { AttributeType } from 'three/src/renderers/common/Constants.js'
import { nearbyInstances } from '../client/instances.js'

// Use Three's actual WebGPU version check, recording only the resulting
// backend writes. A renderer can skip draws while the workshop is open.
test('compacted instances only submit changed matrices and matching tint runs', () => {
  const writes = []
  const buffers = new Attributes(
    {
      createAttribute(attribute) {
        attribute.clearUpdateRanges()
      },
      updateAttribute(attribute) {
        writes.push(...attribute.updateRanges)
        attribute.clearUpdateRanges()
      }
    },
    { createAttribute() {} }
  )
  const camera = new T.PerspectiveCamera()
  const matrices = [0, 60, 95, 150, 220].map(x => new T.Matrix4().makeTranslation(x, 0, 0))
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), matrices.length)
  const colors = matrices.map((_, i) => new T.Color(i, 0, 0))
  const cull = nearbyInstances(mesh, matrices, 100, colors)
  function position(x) {
    camera.position.x = x
    cull(camera)
  }
  position(400)
  assert.equal(mesh.instanceColor, null)
  position(0)
  const attributes = [mesh.instanceMatrix, mesh.instanceColor]
  for (const attr of attributes) assert.equal(attr.usage, T.StreamDrawUsage)
  function draw() {
    for (const attr of attributes) buffers.update(attr, AttributeType.VERTEX)
  }
  draw()
  for (let i = 0; i < 60; i++) {
    position(0)
    draw()
  }
  assert.deepEqual(writes, [])
  position(53)
  assert.equal(mesh.count, 4)
  draw()
  assert.deepEqual(writes.splice(0), [
    { start: 48, count: 16 },
    { start: 9, count: 3 }
  ])
  position(100)
  assert.equal(mesh.count, 4)
  position(125)
  assert.equal(mesh.count, 4)
  // A cut changes all slots. A second cut rewrites only a smaller
  // prefix before the GPU gets to draw the first change.
  position(0)
  position(220)
  assert.equal(mesh.count, 2)
  draw()
  assert.deepEqual(writes.splice(0), [
    { start: 0, count: 64 },
    { start: 0, count: 12 }
  ])
  assert.equal(mesh.instanceColor.getX(0), 3)
  assert.equal(mesh.instanceColor.getX(1), 4)
})
