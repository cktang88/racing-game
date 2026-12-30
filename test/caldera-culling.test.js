import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch, batches } from '../client/caldera-batch.js'
import { column } from '../client/caldera-basalt.js'

test('Both levels of basalt column detail have outward-facing walls and upward-facing crowns', () => {
  for (const close of [false, true]) {
    const rock = new Batch()
    column(rock, () => 0.5, 0, 0, -3, 6, 2, 0, 0, false, close)
    const { geometry } = rock.build(new T.Group(), new T.MeshStandardMaterial(), 'basalt', false)
    const { position, normal } = geometry.attributes
    const corners = close ? 6 : 5
    for (let i = 0; i < position.count - corners; i++) {
      const radial = position.getX(i) * normal.getX(i) + position.getZ(i) * normal.getZ(i)
      assert.ok(radial > 0)
    }
    for (let i = position.count - corners; i < position.count; i++) assert.ok(normal.getY(i) > 0)
  }
})

// An artificial ridge crosses the camera plane twice. The centre ridge
// lies wholly beyond the right edge until the height map shifts it.
test('Caldera culls complete cells, keeping displaced rock and offscreen casters', () => {
  const scene = new T.Group()
  const { batch, build } = batches(scene, {
    rock: new T.MeshStandardMaterial({
      displacementMap: new T.Texture(),
      displacementScale: 1.1,
      displacementBias: -0.53
    }),
    umbra: new T.MeshBasicMaterial()
  })
  for (const cast of [false, true]) {
    const ridge = batch('rock', 0, 0, cast)
    for (const [x, z] of [
      [0, 10],
      [10.45, -10],
      [0, -10],
      [0, 10]
    ]) {
      for (let i = 0; i < 255; i++) {
        const y = i / 255
        ridge.face(
          [
            [x, y, z],
            [x, y + 0.1, z],
            [x + 0.05, y, z]
          ],
          0xffffff
        )
      }
    }
  }
  const update = build({
    length: 1,
    cuts: [],
    sample: () => ({ x: 0, y: 0, z: 0, heading: 0 }),
    edge: () => 9
  })
  const [rock, caster] = scene.children
  const g = rock.geometry
  const full = g.index.array.slice()
  const camera = new T.PerspectiveCamera(90, 1, 0.1, 65)
  const frustum = new T.Frustum()
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    camera.coordinateSystem = system
    camera.updateProjectionMatrix()
    for (const side of [-1, 1]) {
      camera.lookAt(0, 0, side)
      update(camera)
      frustum.setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        system
      )
      assert.equal(rock.visible, true)
      assert.ok(g.drawRange.count > 0 && g.drawRange.count < 0.8 * full.length)
      const written = g.index.version
      const shadowVersion = caster.geometry.index.version
      update(camera)
      assert.equal(g.index.version, written)
      assert.equal(caster.visible, true)
      assert.equal(caster.geometry.index.version, shadowVersion)
      assert.deepEqual(caster.geometry.index.array, full)
      update(camera, 0.6, false)
      const reduced = caster.geometry.drawRange.count
      assert.equal(reduced, g.drawRange.count)
      assert.deepEqual(caster.geometry.index.array.slice(0, reduced), g.index.array.slice(0, reduced))
      update(camera, 1, true)
      assert.deepEqual(caster.geometry.index.array, full)
      let offset = 0
      for (let i = 0; i < full.length; i += 3) {
        if (offset < g.drawRange.count && g.index.getX(offset) === full[i]) {
          assert.equal(g.index.getX(offset + 1), full[i + 1])
          assert.equal(g.index.getX(offset + 2), full[i + 2])
          offset += 3
        } else {
          const p = new T.Vector3().fromBufferAttribute(g.attributes.position, full[i])
          assert.equal(frustum.containsPoint(p), false)
          p.x -= 0.52
          assert.equal(frustum.containsPoint(p), false)
        }
      }
      assert.equal(offset, g.drawRange.count)
    }
    // Look directly away. Mesh-level rejection can skip compaction.
    camera.lookAt(-1, 0, 0)
    update(camera)
    update(null)
    assert.equal(caster.layers.mask, 1)
    assert.deepEqual(caster.geometry.index.array, full)
    assert.equal(rock.visible, true)
    assert.deepEqual(g.index.array, full)
    assert.equal(g.drawRange.count, full.length)
  }
  camera.position.set(-10, 0, 0)
  camera.lookAt(-20, 0, 0)
  update(camera, 1, true)
  assert.equal(caster.visible, true)
  assert.equal(caster.layers.mask, 2, 'offscreen shadow does not enter the colour pass')
  update(camera, 0.6, false)
  assert.equal(caster.visible, false)
  update(null)
  assert.equal(caster.layers.mask, 1)
  assert.equal(caster.visible, true)
})
