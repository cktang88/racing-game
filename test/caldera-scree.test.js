import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { Batch } from '../client/caldera-batch.js'
import { rampScree } from '../client/caldera-scree.js'
import { mechanism } from '../client/launchers.js'

test('ridge scree hugs both rails and leaves the launch guides and wheel tracks clear', () => {
  const track = TRACKS.caldera
  const { point, width } = mechanism(track, track.ramps.find(r => r.s === 1284), true)
  const tile = new Batch()
  rampScree(label => {
    assert.equal(label, 'earth')
    return tile
  }, track)
  const mesh = tile.build(new T.Group(), new T.MeshBasicMaterial(), 'earth', false)
  assert.ok(mesh.geometry.index.count <= 3 * 540)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 1)
  function height(x, d) {
    ray.ray.origin.fromArray(point(x, d, 1))
    const hit = ray.intersectObject(mesh)[0]
    return hit ? 1 - hit.distance : 0
  }
  for (const side of [-1, 1]) {
    let covered = 0
    for (let i = -16; i <= 120; i++) {
      const d = i / 10
      assert.equal(height(side * 0.96, d), 0)
      // The trim under the last pair of studs starts 19 mm above the road.
      if (d <= -0.5) {
        for (const x of [-0.25, 0, 0.25]) assert.ok(height(side * (width + x), d) < 0.015)
      }
      const h = height(side * (width + 0.28), d)
      if (h > 0.01) covered++
      assert.ok(h < 0.18)
    }
    assert.ok(covered > 40)
  }
})
