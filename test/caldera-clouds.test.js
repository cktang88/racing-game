import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cloudSheet } from '../client/caldera-clouds.js'

test('Caldera sends only live cloud vertices and preserves atlas cells through culling', () => {
  const group = new T.Group()
  const { mesh, begin, puff, finish } = cloudSheet(group, 'wind', 3, new T.MeshBasicMaterial())
  const camera = new T.PerspectiveCamera()
  const g = mesh.geometry
  const { uv, position } = g.attributes
  camera.position.set(52, 7, 6)
  camera.lookAt(2, 6, 0)
  camera.updateMatrixWorld()
  function draw(skip) {
    assert.ok(begin(camera))
    // The first source can disappear behind the spectator's camera.
    for (let i = skip; i < 4; i++) puff(i, i * 5, 8, 0, 1, 2, i * 0.1, 1, 0.7, 0.5, 0.92)
    finish()
    const quads = Math.min(3, 4 - skip)
    assert.equal(g.drawRange.count, quads * 6)
    assert.equal(mesh.visible, !!quads)
    for (const a of Object.values(g.attributes)) {
      assert.equal(a.usage, T.StreamDrawUsage)
      if (quads) assert.deepEqual(a.updateRanges, [{ start: 0, count: quads * 4 * a.itemSize }])
    }
  }
  draw(0)
  const frame = position.array.slice(24, 36)
  const tile = uv.array.slice(16, 24)
  draw(2)
  assert.deepEqual(position.array.slice(0, 12), frame)
  assert.deepEqual(uv.array.slice(0, 8), tile)
  draw(4)
  draw(1)
  assert.equal(begin(null), false)
  assert.equal(mesh.visible, false)
})
