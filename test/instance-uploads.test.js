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

test('skipping distant spans preserves road order, tint slots and exact range boundaries', () => {
  const camera = new T.PerspectiveCamera()
  const positions = Array.from({ length: 235 }, (_, i) => {
    const x = i < 145 ? i * 3 : -i * 2
    return new T.Matrix4().makeTranslation(x, i % 9, 0)
  })
  const colours = positions.map((_, i) => new T.Color(i, 0, 0))
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), positions.length)
  const cull = nearbyInstances(mesh, positions, 45, colours)
  const direction = new T.Vector3()
  for (const x of [45, 170, 180, 290, 760, -425, -390, -460, -45, 0, 22]) {
    camera.position.x = x
    camera.lookAt(x + 1, 0, 0)
    camera.getWorldDirection(direction)
    cull(camera)
    const expected = []
    for (const [i, m] of positions.entries()) {
      const offset = new T.Vector3().setFromMatrixPosition(m).sub(camera.position)
      if (offset.lengthSq() <= 45 * 45 && offset.dot(direction) >= -28) expected.push(i)
    }
    assert.equal(mesh.visible, expected.length > 0)
    assert.equal(mesh.count, expected.length)
    for (const [slot, i] of expected.entries()) {
      const result = new T.Matrix4()
      mesh.getMatrixAt(slot, result)
      assert.deepEqual(result, positions[i])
      assert.equal(mesh.instanceColor.getX(slot), i)
    }
  }
})

test('roadside clipping keeps overhanging signs and nearby shadow casters on either renderer', () => {
  const camera = new T.PerspectiveCamera(60, 1, 0.1, 720)
  const frustum = new T.Frustum()
  const matrices = [
    new T.Matrix4().makeTranslation(0, 0, -10),
    new T.Matrix4().makeScale(3, 1, 1).setPosition(12, 0, -10),
    new T.Matrix4().makeTranslation(24, 0, -10),
    new T.Matrix4().makeTranslation(100, 0, -10),
    new T.Matrix4().makeTranslation(0, 0, 8)
  ]
  const sign = new T.BoxGeometry(2, 1, 0.3).translate(-2.4, 0, 0)
  const mesh = new T.InstancedMesh(sign, new T.MeshBasicMaterial(), matrices.length)
  mesh.castShadow = true
  const cull = nearbyInstances(mesh, matrices, 160)
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    camera.coordinateSystem = system
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      system
    )
    const slots = () => Array.from({ length: mesh.count }, (_, i) => mesh.instanceMatrix.array[i * 16 + 12])
    cull(camera, frustum, false)
    assert.deepEqual(slots(), [0, 12])
    cull(camera, frustum, true)
    assert.deepEqual(slots(), [0, 12, 24, 0])
    cull(camera)
    assert.deepEqual(slots(), [0, 12, 24, 100, 0])
  }
})
