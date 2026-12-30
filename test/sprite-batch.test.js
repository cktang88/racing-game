import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { spriteBatch } from '../client/sprite-batch.js'

test('software and instanced sparks share all four corners, UVs, winding and linear colour', () => {
  const plane = new T.PlaneGeometry()
  const fast = spriteBatch(plane, new T.MeshBasicMaterial(), 31, true)
  const gpu = spriteBatch(plane, new T.MeshBasicMaterial(), 31, false)
  const pose = new T.Object3D()
  const p = new T.Vector3(), t = new T.Matrix4()
  const { geometry } = fast.mesh
  const { position, uv, color } = geometry.attributes
  assert.ok(fast.mesh.material.vertexColors)
  for (const count of [31, 1, 15]) {
    gpu.mesh.count = fast.mesh.count = 0
    for (let i = 0; i < count; i++) {
      pose.position.set(i * 0.25, 10, -21.1 * i)
      pose.rotation.set(-i / 13, i / 7, i)
      pose.scale.set(0.1 + i / 20, 1.75 + i, 1)
      pose.updateMatrix()
      const tint = new T.Color(5 / (1 + i), 0.62, (i + 1) / 33)
      for (const batch of [gpu, fast]) batch.add(pose.matrix, tint)
    }
    for (const batch of [gpu, fast]) batch.upload(batch.mesh.count)
    assert.equal(geometry.drawRange.count, count * 6)
    assert.equal(position.updateRanges.length, 1)
    assert.equal(position.updateRanges[0].count, count * 12)
    assert.equal(color.updateRanges[0].count, count * 12)
    for (let i = 0; i < count; i++) {
      gpu.mesh.getMatrixAt(i, t)
      for (let corner = 0; corner < 6; corner++) {
        const j = plane.index.getX(corner), k = geometry.index.getX(6 * i + corner)
        assert.equal(k, 4 * i + j)
        p.fromBufferAttribute(plane.attributes.position, j).applyMatrix4(t)
        assert.ok(p.distanceTo(new T.Vector3().fromBufferAttribute(position, k)) < 0.0001)
        assert.equal(uv.getX(k), plane.attributes.uv.getX(j))
        assert.equal(uv.getY(k), plane.attributes.uv.getY(j))
        for (let c = 0; c < 3; c++) {
          assert.equal(color.getComponent(k, c), gpu.mesh.instanceColor.getComponent(i, c))
        }
      }
    }
  }
})
