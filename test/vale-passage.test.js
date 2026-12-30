import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { frame } from '../client/lido-batch.js'
import { streetLevel } from '../client/vale-passage.js'
import { villageBatch } from '../client/hamlet.js'
import { TRACKS } from '../shared/track.js'

test('Bellfort cartways open to the back yard and the timber walk bears on the sloping street', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const soil = (x, z) => -1.26 + x * 0.07 - z * 0.03
  const f = frame([0, 0, 0], 0)
  for (const side of [-1, 1]) {
    for (const [walk, shop] of [
      [false, false],
      [true, false],
      [false, true]
    ]) {
      const group = new T.Group()
      const b = villageBatch(group, true)
      const half = 5,
        front = 3.75
      streetLevel(b, f, 0, soil, { half, front, side, shop, tint: 0xeddaac, shade: 0x803830, walk })
      b.finish(TRACKS.vale)
      for (const mesh of group.children) {
        const { position, normal, uv } = mesh.geometry.attributes
        assert.ok([position, normal, uv].every(a => a.array.every(Number.isFinite)))
      }
      const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1), 0, 14)
      const face = (x, y) => {
        ray.ray.origin.set(x, y, 6)
        return ray.intersectObjects(group.children, false)
      }
      const x = -side * (half - 2.09)
      if (walk || shop) assert.ok(face(x, 1).length)
      else {
        for (const dx of [-1, 0, 1]) assert.equal(face(x + dx, 1.5).length, 0)
        assert.ok(face(x, 3).length)
      }
      if (!walk) continue
      for (const k of [-1, -1 / 3, 1 / 3, 1]) {
        const u = k * (half + 0.21)
        const foot = face(u, soil(u, front + 1.47) - 0.1)[0]
        assert.ok(foot && foot.point.z > front + 1.4)
      }
    }
  }
})
