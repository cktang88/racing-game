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

test('steam and dust keep rotated edges in an off-axis lens and skip the reverse view', () => {
  const { mesh, begin, puff, finish } = cloudSheet(new T.Group(), 'jet', 3, new T.MeshBasicMaterial())
  const camera = new T.PerspectiveCamera(90, 1, 0.1, 720)
  // Look through the lower right quarter of a square lens.
  camera.setViewOffset(800, 800, 400, 400, 400, 400)
  camera.updateMatrixWorld()
  function draw() {
    begin(camera)
    const emit = (x, y, z) => puff(0, x, y, z, 1, 1, Math.PI / 4, 1, 1, 1, 1)
    emit(12, -12, 24)
    emit(-8, -12, -24)
    emit(12, 8, -24)
    emit(12, -12, -24)
    emit(25.2, -12, -24)
    emit(12, -25.2, -24)
    finish()
  }
  draw()
  assert.equal(mesh.geometry.drawRange.count, 18)
  // The first three lie outside. The next three include two slivers
  // that would be clipped by a centre-only visibility test.
  const p = mesh.geometry.attributes.position
  for (let i = 0; i < 12; i += 4) {
    const opposite = new T.Vector3().fromBufferAttribute(p, i + 2)
    const centre = new T.Vector3().fromBufferAttribute(p, i).lerp(opposite, 0.5)
    assert.ok(centre.x > 0 && centre.y < 0 && centre.z < 0)
  }
  camera.lookAt(0, 0, 1)
  camera.updateMatrixWorld()
  draw()
  assert.equal(mesh.visible, false)
})

test('trimming the dust atlas keeps each texel in place and leaves a single fallback sprite intact', () => {
  const { mesh, begin, puff, finish } = cloudSheet(new T.Group(), 'jet', 5, new T.MeshBasicMaterial())
  begin(new T.PerspectiveCamera())
  for (const tile of [0, 1, 2, 3, null]) puff(tile, 0, 0, -25, 2, 4, 0, 1, 1, 1, 1)
  finish()
  const { position, uv } = mesh.geometry.attributes
  for (let i = 0; i < 16; i++) {
    const tile = Math.floor(i / 4)
    const u = uv.getX(i) * 2 - (tile % 2)
    const v = uv.getY(i) * 2 - Math.floor(tile / 2)
    assert.equal(position.getX(i), (2 * u - 1) * 2)
    assert.equal(position.getY(i), (2 * v - 1) * 4)
    assert.equal(Math.abs(position.getX(i)), 1.875)
  }
  assert.deepEqual(Array.from(uv.array.slice(32)), [0, 0, 1, 0, 1, 1, 0, 1])
  assert.equal(position.getX(16), -2)
  assert.equal(position.getY(16), -4)
})
