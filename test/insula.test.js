import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3, Ray } from 'three'
import { insulaPlot, shopWall } from '../client/insula.js'

const street = Array.from({ length: 7 }, (_, i) => insulaPlot(336, i, 1, 336 + i * 24))

// Inspect the actual faces in wall coordinates, before batching or lighting.
function wall(plot, end, grade = 0) {
  const triangles = []
  function face(points) {
    for (let i = 2; i < points.length; i++)
      triangles.push([points[0], points[i - 1], points[i]].map(p => new Vector3().fromArray(p)))
  }
  function sheet(rows) {
    for (let i = 1; i < rows.length; i++)
      for (let j = 1; j < rows[i].length; j++)
        face([rows[i - 1][j - 1], rows[i - 1][j], rows[i][j], rows[i][j - 1]])
  }
  shopWall(
    { face, sheet },
    (x, y, z = 0) => [x, y, z],
    5,
    plot,
    () => grade,
    end
  )
  return (x, y) => {
    const ray = new Ray(new Vector3(x, y, 2), new Vector3(0, 0, -1))
    const hit = new Vector3()
    let z = -Infinity
    for (const triangle of triangles)
      if (ray.intersectTriangle(...triangle, false, hit)) z = Math.max(z, hit.z)
    return z
  }
}

test('A block varies the trades and keeps a recessed, weather-tight entrance on every lot', () => {
  assert.equal(new Set(street.map(p => p.trade)).size, 7)
  for (const plot of street) {
    const front = wall(plot, 0)
    assert.ok(front(0, 1) < -0.5)
    for (let x = -4.96; x < 5; x += 0.11)
      for (let y = 0.32; y < 3.71; y += 0.19) assert.ok(Number.isFinite(front(x, y)), plot.trade)
  }
})

test('Only a low approach gets a side gate, with headroom under the crown of its arch', () => {
  const granary = street.find(p => p.trade === 'granary')
  for (const side of [-1, 1]) {
    const plot = { ...granary, side }
    const end = wall(plot, side)
    assert.ok(end(0, 2.86) < -0.5)
    assert.ok(end(1.81, 2.86) >= 0)
    assert.equal(wall(plot, -side)(0, 2.86), 0)
    assert.equal(wall(plot, side, -2.5)(0, 2.86), 0)
  }
})
