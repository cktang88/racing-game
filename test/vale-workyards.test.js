import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { frame } from '../client/lido-batch.js'
import { workyard } from '../client/vale-workyards.js'
import { villageBatch } from '../client/hamlet.js'
import { TRACKS } from '../shared/track.js'

test('Bellfort trades face the approaching car and stay in the side lanes on both banks', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const soil = (x, z) => -1.15 - z * 0.082 - 0.14 * x
  const f = frame([0, 0, 0], 0)
  for (const side of [-1, 1]) {
    for (const trade of ['cloth', 'wood', 'entry', 'wine', 'home']) {
      const group = new T.Group()
      const batch = villageBatch(group, true)
      workyard(batch, f, 0, 4.5, side, 0x2e6365, soil, trade)
      batch.finish(TRACKS.vale)
      let nearest = -Infinity
      let foot = Infinity
      let cost = 0
      for (const mesh of group.children) {
        const pos = mesh.geometry.attributes.position
        cost += mesh.geometry.index.count / 3
        for (let i = 0; i < pos.count; i++) {
          const d = side * pos.getX(i) - 4.5
          const z = pos.getZ(i)
          assert.ok(d > -0.1 && d < 1.62, [trade, d])
          if (!mesh.name.includes('· leaf ')) assert.ok(Math.abs(z) < 3.75)
          nearest = Math.max(nearest, d)
          foot = Math.min(foot, pos.getY(i) - soil(pos.getX(i), z))
        }
      }
      assert.ok(nearest > 0.4)
      assert.ok(foot < 0, trade + ' has no contact with the earth')
      assert.ok(cost < 570, trade + ' cost ' + cost)
    }
  }
})
