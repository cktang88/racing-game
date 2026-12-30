import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buttresses, understorey } from '../client/redwood-floor.js'
import { TRACKS } from '../shared/track.js'

for (const compact of [false, true]) {
  test('roots return to the hillside and fronds start below the soil, compact=' + compact, () => {
    const ground = (x, z) => 70 + 0.35 * Math.sin(0.36 * x) + 0.6 * Math.cos(0.42 * z)
    let contacts = 0
    ground.shade = () => contacts++
    let roots = 0,
      fronds = 0,
      area = 0
    const b = {
      beam() {},
      sheet(rows, tint, kind) {
        assert.ok(rows.length >= 2)
        const distance = ([x, y, z]) => y - ground(x, z)
        const flat = rows.flat()
        assert.ok(flat.every(p => p.every(Number.isFinite)))
        if (kind === 'bark') {
          roots++
          assert.ok(rows[0].some(p => distance(p) > 1.2 && Math.hypot(p[0] - 16, p[2] - 12) < 1.56))
          assert.ok(rows.at(-1).every(p => distance(p) < 0))
          assert.ok(rows.every(row => distance(row[0]) < 0 && distance(row.at(-1)) < 0))
          assert.ok(flat.some(p => distance(p) > 0.4))
        }
        if (kind === 'fern') {
          fronds++
          const [a, b] = rows[0]
          const center = a.map((c, i) => (c + b[i]) / 2)
          assert.ok(distance(center) < 0)
          assert.ok(flat.every(p => p[3] > 0 && p[3] < 1 && p[4] > 0 && p[4] < 1))
          area += 2 * (rows.length - 1)
        }
      }
    }
    buttresses(b, ground, 16, 12, 1.56, compact)
    assert.equal(roots, 7)
    assert.equal(contacts, roots)
    for (const _ of understorey(b, TRACKS.spire, ground, compact)) {
    }
    assert.ok(fronds > 3600)
    assert.ok(area < (compact ? 45000 : 200000), 'frond triangles ' + area)
  })
}
