import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { calderaTerrain } from '../client/caldera.js'
import { Batch } from '../client/caldera-batch.js'
import { fireFields } from '../client/caldera-fire.js'
import { pools, springs } from '../client/caldera-geology.js'

// The two sides of a UV seam are one physical edge. Cancel shared edges
// so we test the actual perimeter independent of the tessellation.
function boundary(mesh) {
  const seams = new Map()
  for (let i = 0; i < mesh.seams.length; i += 2) seams.set(mesh.seams[i + 1], mesh.seams[i])
  const edges = new Map()
  for (let i = 0; i < mesh.used; i++) {
    const a = mesh.indices[i],
      b = mesh.indices[i % 3 === 2 ? i - 2 : i + 1]
    const u = seams.get(a) ?? a,
      v = seams.get(b) ?? b
    const key = Math.min(u, v) * mesh.count + Math.max(u, v)
    if (!edges.delete(key)) edges.set(key, [u, v])
  }
  return edges.values()
}

test('Caldera lava meets basalt or an overflow around every rim and the banks reach terrain', () => {
  const terrain = finishBuild(calderaTerrain(() => ({ vertex() {}, join() {} }), TRACKS.caldera))
  const batches = new Map()
  function batch(name, x, z) {
    const key = [name, x, z].join()
    if (!batches.has(key)) batches.set(key, new Batch())
    return batches.get(key)
  }
  const fields = fireFields({ ...terrain, batch })
  // Stop before the volcano adds its own lava channels.
  for (let i = 0; i <= springs.length; i++) fields.next()
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 8.001)
  const rock = new T.MeshBasicMaterial()
  for (const [index, [x, z, y]] of pools.entries()) {
    const lake = batch('incandescent', x, z)
    const bank = batch('basalt', x, z)
    const group = new T.Group()
    bank.build(group, rock, 'basalt')
    const flow = batch('current', x, z)
    flow.build(group, rock, 'current')
    // Each exposed drop discharges into the next basin, clear of its far bank.
    if (index < 2) {
      const [cx, cz, level] = pools[index + 1]
      const lower = batch('incandescent', cx, cz).build(new T.Group(), rock, 'incandescent')
      let submerged = 0
      for (let i = 0; i < flow.count; i++) {
        const p = ray.ray.origin.fromArray(flow.positions, i * 3)
        if (p.y >= level) continue
        submerged++
        p.y = level + 1
        assert.ok(ray.intersectObject(lower, false).length, 'overflow misses the lower basin')
      }
      assert.ok(submerged > 0)
    }
    assert.ok(lake.used && bank.used)
    for (const mesh of [lake, bank]) {
      const point = i => new T.Vector3().fromArray(mesh.positions, i * 3)
      let count = 0
      for (const [i, j] of boundary(mesh)) {
        const a = point(i),
          b = point(j)
        // The inside of the rock strip is tucked under the molten surface.
        if (mesh === bank && a.y > y - 1) continue
        count++
        for (const f of [0, 0.25, 0.5, 0.75, 1]) {
          const p = ray.ray.origin.lerpVectors(a, b, f)
          if (mesh === bank) {
            assert.ok(p.y < terrain.ground(p.x, p.z), 'bank ends above the terrain')
          } else {
            p.y += 8
            assert.ok(ray.intersectObjects(group.children, false).length, 'uncontained lava rim')
          }
        }
      }
      assert.ok(count > 0)
    }
    for (let i = 0; i < bank.count; i++) {
      const p = new T.Vector3().fromArray(bank.positions, i * 3)
      const { d, near } = terrain.road(p.x, p.z)
      if (d < 0) assert.ok(near.y - p.y > 3, 'basalt crowds a road deck')
    }
  }
})
