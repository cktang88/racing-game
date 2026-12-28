import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { shipyard } from '../client/nami-batch.js'
import { packetTerminal } from '../client/nami-ferries.js'
import { pierExpress } from '../client/nami-express.js'
import { foundry } from '../client/nami-foundry.js'
import { boards, signHeight, signUV } from '../client/nami-graphics.js'
import { trackFor } from '../shared/track.js'

function harbour(t) {
  const brush = new Proxy({}, { get: () => () => brush, set: () => true })
  const { document, Path2D } = globalThis
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  globalThis.Path2D = class {}
  t.after(() => {
    if (document) globalThis.document = document
    else delete globalThis.document
    if (Path2D) globalThis.Path2D = Path2D
    else delete globalThis.Path2D
  })
  const scene = new T.Group()
  const b = shipyard(scene)
  const sources = []
  packetTerminal(b, sources)
  pierExpress(b)
  const sparks = foundry(scene, b, sources, () => {})
  const tick = b.finish()
  return { scene, tick, sparks }
}

test('Nami signs stay in separate atlas cells through the last station band', () => {
  const rects = []
  for (const name of Object.keys(boards)) {
    const [x, y, w, h] = boards[name]
    const [u0, v0, u1, v1] = signUV(name)
    assert.ok(x >= 0 && x + w <= 2048 && y >= 0 && y + h <= signHeight, name)
    assert.ok(0 < u0 && u0 < u1 && u1 < 1 && 0 < v0 && v0 < v1 && v1 < 1, name)
    for (const [label, a, b, r, s] of rects) {
      assert.ok(x + w <= a || x >= a + r || y + h <= b || y >= b + s, name + ' overlaps ' + label)
    }
    rects.push([name, x, y, w, h])
  }
})

test('The Express stays clear of the road and both moving vehicles keep glazing aligned', t => {
  const { scene, tick } = harbour(t)
  const track = trackFor('nami')
  const camera = new T.PerspectiveCamera(53, 16 / 9, 0.12, 720)
  const pose = (label, material) => scene.getObjectByName('Nami · ' + label + ' ' + material)
  const ferry = pose('Aonagi', 'steel'),
    train = pose('Nami Express', 'steel')
  // Complete the shuttle cycle and the ship’s heave and roll periods.
  // Swept world bounds include every vertex in both batches at every pose.
  const sweep = new T.Box3()
  const box = new T.Box3()
  const c = new T.Vector3()
  const points = []
  for (let s = 1220; s < 2820; s += 2) {
    const { x, y, z } = track.sample(s)
    points.push(new T.Vector3(x, y, z))
  }
  for (const mesh of [ferry, train]) {
    const glazing = pose(mesh === ferry ? 'Aonagi' : 'Nami Express', 'flat')
    for (const part of [mesh, glazing]) part.geometry.computeBoundingBox()
    const initial = new T.Matrix4()
    for (let i = 0; i <= 96; i++) {
      camera.position.copy(points[i * 8])
      camera.lookAt(points[i * 8 + 5])
      camera.updateMatrixWorld()
      tick(i * 0.5, camera)
      scene.updateMatrixWorld()
      if (i === 0) initial.copy(mesh.matrixWorld)
      assert.ok(mesh.matrixWorld.elements.every(Number.isFinite))
      assert.ok(mesh.matrixWorld.equals(glazing.matrixWorld))
      assert.equal(mesh.geometry.drawRange.count, Infinity)
      for (const part of [mesh, glazing])
        sweep.union(box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld))
      if (mesh === train) {
        assert.ok(Math.abs(mesh.position.x) < 1e-8)
        assert.ok(Math.abs(mesh.position.y) < 1e-8)
      }
    }
    if (mesh === train) {
      assert.ok(sweep.min.z < 271 && sweep.max.z > 377)
      assert.ok(sweep.min.x > 64 && sweep.max.x < 72)
    } else {
      assert.ok(sweep.min.y < -1 && sweep.max.y > 23)
    }
    tick(9.7)
    scene.updateMatrixWorld()
    assert.ok(!mesh.matrixWorld.equals(initial))
    tick(0)
    scene.updateMatrixWorld()
    assert.ok(mesh.matrixWorld.equals(initial))
    // The straight guideway fits inside a narrow axis-aligned envelope.
    if (mesh === train)
      for (const p of points) {
        sweep.clampPoint(p, c)
        assert.ok(Math.hypot(c.x - p.x, c.z - p.z) > 11)
      }
    sweep.makeEmpty()
  }
})

test('The furnaces share one finite spark batch and discard distant showers', t => {
  const { scene, sparks } = harbour(t)
  const mesh = scene.getObjectByName('Nami · Mill sparks')
  const camera = new T.PerspectiveCamera(57, 16 / 9, 0.1, 720)
  camera.position.set(155, 17, 480)
  camera.lookAt(192, 16, 437)
  camera.updateMatrixWorld()
  sparks(7, camera)
  assert.ok(mesh.visible && mesh.count > 0)
  assert.ok(mesh.count <= mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
  assert.ok(mesh.instanceColor.array.every(Number.isFinite))
  const stamp = mesh.instanceMatrix.version
  camera.position.set(-300, 5, -100)
  camera.updateMatrixWorld()
  sparks(8, camera)
  assert.equal(mesh.visible, false)
  assert.equal(mesh.instanceMatrix.version, stamp)
  sparks(9)
  assert.equal(mesh.visible, false)
})
