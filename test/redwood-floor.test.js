import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buttresses, understorey } from '../client/redwood-floor.js'
import { finishBuild } from '../client/build-steps.js'
import { TRACKS } from '../shared/track.js'

for (const compact of [false, true]) {
  test('roots return to the hillside and fronds start below the soil, compact=' + compact, () => {
    const ground = (x, z) => 70 + 0.35 * Math.sin(0.36 * x) + 0.6 * Math.cos(0.42 * z)
    let contacts = 0
    ground.shade = () => contacts++
    let roots = 0,
      fronds = 0,
      area = 0,
      colonies = 0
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
          if (flat[0][3] > 0.86) {
            colonies++
            assert.ok(flat.every(p => p[3] >= 896 / 1024 && p[3] <= 1000 / 1024))
          } else fronds++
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
    const cast = finishBuild(understorey(b, TRACKS.spire, ground, compact))
    let shadows = 0
    finishBuild(
      cast({
        draw(vertices, index, count) {
          assert.equal(count, index.length)
          assert.ok(vertices.every(Number.isFinite))
          const [x, y, z] = vertices.slice(-3)
          assert.equal(y, ground(x, z))
          assert.ok(vertices[4] > y)
          shadows++
        }
      })
    )
    assert.ok(shadows > 550)
    assert.ok(colonies > 450)
    assert.ok(fronds > 3600)
    assert.ok(area < (compact ? 45000 : 200000), 'frond triangles ' + area)
  })
}
