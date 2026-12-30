import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { shipyard } from '../client/nami-batch.js'

test('a harbor light stays at its quay, breaks up with time and turns towards the viewer', () => {
  const group = new T.Group()
  const b = shipyard(group, new Proxy({}, { get: () => new T.Texture() }))
  b.reflect([0, 0.06, 0], 8, 21, 0x36aeef)
  const draw = b.finish()
  const mesh = group.getObjectByName('Nami · reflection')
  const { position, uv } = mesh.geometry.attributes
  const eye = new T.PerspectiveCamera(58, 16 / 9, 0.12, 720)
  const aim = (x, z, t) => {
    eye.position.set(x, 7, z)
    eye.lookAt(0, 0, 0)
    draw(t, eye)
  }
  const center = i =>
    new T.Vector3()
      .fromBufferAttribute(position, i)
      .lerp(new T.Vector3().fromBufferAttribute(position, i + 1), 0.5)
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    eye.coordinateSystem = system
    eye.updateProjectionMatrix()
    aim(29, 34, 2)
    assert.equal(mesh.visible, true)
    const start = center(0),
      tip = center(position.count - 2)
    assert.ok(start.length() < 0.2 && tip.x > 10 && tip.z > 10)
    const previous = uv.array.slice()
    aim(29, 34, 3)
    assert.notDeepEqual(uv.array, previous)
    assert.ok(center(0).distanceTo(start) < 0.3)
    aim(-29, 34, 2)
    assert.ok(center(position.count - 2).x < -10)
    assert.deepEqual(uv.array, previous)
    aim(0, -11, 3)
    assert.equal(mesh.visible, false)
    aim(0, 420, 3)
    assert.equal(mesh.visible, false)
  }
})
