import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { frame, randomSource } from '../client/lido-batch.js'
import { timberHouse } from '../client/vale-timber.js'
import { villageBatch } from '../client/hamlet.js'
import { TRACKS } from '../shared/track.js'

function build(software, style, side = 1) {
  const g = new T.Group()
  const b = villageBatch(g, software)
  timberHouse(b, frame([0, 0, 0], 0), 0, 4.5, 3.75, 2, side, false, style, randomSource(601))
  b.finish(TRACKS.vale)
  return g.children
}

for (const small of [true, false]) {
  test('Bellfort timber ranges project over both corners without leaving the lot, software=' + small, t => {
    t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
    for (const style of [-0.99, -0.25, 0.81]) {
      const meshes = build(small, style)
      const bounds = new T.Box3()
      for (const m of meshes) {
        const { position, uv, normal } = m.geometry.attributes
        assert.ok(position.array.every(Number.isFinite))
        assert.ok(uv.array.every(Number.isFinite))
        assert.ok(normal.array.every(Number.isFinite))
        bounds.union(m.geometry.boundingBox)
      }
      assert.ok(bounds.max.z > 4.6 && bounds.max.z < 6.25)
      assert.ok(bounds.max.x > 4.95 && bounds.min.x < -4.95)
      assert.ok(bounds.max.x < 6.2 && bounds.min.x > -6.2)
      assert.ok(meshes.some(m => m.name.includes('· roof ') && m.castShadow))
      assert.ok(meshes.some(m => m.name.includes('· walls ') && m.castShadow))
    }
  })
}

test('The two street gables change places with the approach and both ridges shelter their chambers', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  for (const side of [1, -1]) {
    const roofs = build(true, 0.62, side).filter(m => m.name.includes('· roof '))
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
    const height = (x, z) => {
      ray.ray.origin.set(x, 25, z)
      const [hit] = ray.intersectObjects(roofs, false)
      assert.ok(hit, 'uncovered room above ' + [x, z])
      return hit.point.y
    }
    for (const z of [-3.7, 0, 3.7]) {
      for (let x = -4.5; x <= 4.5; x += 0.25) assert.ok(height(x, z) > 6.7)
      assert.ok(height(side * 2.5, z) > 11)
      assert.ok(height(-side * 2.5, z) < 10)
    }
  }
})
