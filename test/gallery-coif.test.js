import assert from 'node:assert/strict'
import test from 'node:test'
import { Ray, Vector3 } from 'three'
import { headMesh } from '../client/faces.js'
import { headwear } from '../client/gallery-drapery.js'

// The head and coif use the same neck matrices, gaze and mirroring.
// Check their clearances once in joint space, including the case where
// simplified cloth skips the lower fold and spans the wearer’s ears.
function coif(slot, x) {
  const vertices = []
  const mesh = {
    count: 0,
    near: [],
    middle: [],
    surface(indices, start, mirror, panels) {
      const p = i => vertices[indices[i]]
      for (let i = 0; i < indices.length; i += 3) panels.push([p(i), p(i + 1), p(i + 2)])
    }
  }
  headwear(mesh, (u, v, d) => vertices.push(new Vector3(u, v, d)), { slot, x }, false)
  return mesh
}

for (const slot of [6, 7]) {
  test('Bellfort linen covers the back of Meridian portrait ' + slot + ' and keeps both eyes clear', () => {
    const ray = new Ray()
    const v = new Vector3(),
      hit = new Vector3()
    let fitted = 0
    for (const x of [-0.8, -0.79, ...Array.from({ length: 25 }, (_, i) => i * 0.268 - 3)]) {
      const { near, middle } = coif(slot, x)
      if (!near.length) continue
      fitted++
      for (const compact of [false, true]) {
        const head = headMesh(slot, compact)
        const panels = compact ? middle : near
        const covered = () => panels.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit))
        for (const i of new Set(head.indices)) {
          v.fromArray(head.positions, i * 3)
          // Keep the cheek opening and the neck below the linen free.
          if (v.y < -0.043 || (v.y < 0.174 && v.z >= 0 && (v.y < 0.015 || Math.abs(v.x) < 0.086))) continue
          ray.origin.set(0, Math.min(v.y, 0.111), 0.008)
          ray.direction.copy(v).sub(ray.origin).normalize()
          ray.origin.copy(v).addScaledVector(ray.direction, 0.001)
          assert.ok(covered(), 'exposed hair at ' + v.toArray())
        }
        ray.direction.set(0, 0, 1)
        for (const side of [-1, 1]) {
          ray.origin.set(side * 0.037, 0.09, 0.058)
          assert.ok(!covered())
        }
      }
    }
    assert.ok(fitted >= 9)
  })
}
