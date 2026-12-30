import assert from 'node:assert/strict'
import test from 'node:test'
import { DoubleSide, Group, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { finishBuild } from '../client/build-steps.js'
import { causeways } from '../client/delta.js'
import { batches } from '../client/lido-batch.js'
import { TRACKS } from '../shared/track.js'

test('Both Tiber crossings have level, open stone vaults seated on the piers', () => {
  const track = TRACKS.delta
  const group = new Group()
  const ashlar = new MeshBasicMaterial({ side: DoubleSide })
  const b = batches(group, { ashlar, shade: new MeshBasicMaterial() })
  finishBuild(causeways(b, track))
  b.finish(track)
  const stone = group.children.filter(m => m.material === ashlar)
  const triangles = stone.reduce((n, m) => n + m.geometry.index.count / 3, 0)
  assert.ok(triangles < 9000, triangles + ' causeway triangles')

  // Cast from below the footings. A solid wall across the river or a
  // missing vault would give a flat profile at the bed or deck height.
  const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0))
  function underside(s, x) {
    const p = track.sample(s, x)
    ray.ray.origin.set(p.x, -3, p.z)
    const near = stone.filter(m => ray.ray.intersectsBox(m.geometry.boundingBox))
    const [hit] = ray.intersectObjects(near, false)
    assert.ok(hit, 'missing stone at ' + [s, x])
    return hit.point.y
  }
  for (const [first, last] of [
    [2324, 2524],
    [2884, 3064]
  ]) {
    for (let s = first + 10; s < last; s += 20) {
      const crown = underside(s, 0)
      assert.ok(crown > 4.5 && crown < track.sample(s).y - 3, 'headroom at ' + s)
      for (const x of [-8.6, 8.6]) {
        assert.ok(Math.abs(underside(s, x) - crown) < 0.01, 'barrel slopes across ' + s)
        const a = underside(s - 6.8, x)
        const c = underside(s + 6.8, x)
        assert.ok(Math.abs(a - c) < 0.03, 'tilted arch at ' + s)
        assert.ok(a > 2.8 && a < crown - 1.4, 'blocked opening at ' + s)
        for (const ds of [-8.4, 8.4]) assert.ok(underside(s + ds, x) < 0, 'unseated spring at ' + [s, x, ds])
      }
    }
  }

  // From the river, the abutment must close both ends right down to
  // the bank. Probe below the deck at the exposed parts of the slope.
  ray.far = 3
  for (const [s, drop] of [
    [2525, 18],
    [2529, 16],
    [2533, 11],
    [3065, 3]
  ]) {
    for (const side of [-1, 1]) {
      const p = track.sample(s, 12 * side)
      ray.ray.origin.set(p.x, p.y - drop, p.z)
      ray.ray.direction.set(-side * Math.cos(p.heading), 0, -side * Math.sin(p.heading))
      assert.ok(ray.intersectObjects(stone, false).length, 'open abutment at ' + [s, side])
    }
  }
})
