import assert from 'node:assert/strict'
import test from 'node:test'
import { MID } from '../client/lido-batch.js'
import { marketWares, shopWindow } from '../client/market-wares.js'

function measure(role, station, small) {
  let triangles = 0,
    peak = 0,
    contact = Infinity
  function check(points) {
    for (const [x, y, z] of points) {
      assert.ok(Math.abs(x) < 1.383 && z >= -0.005 && z <= 0.665, 'wares sit on the narrowest board')
      assert.ok(y >= 0.903 && y <= 1.73, 'clear sightline above the goods')
      if (Math.abs(x) < 0.42 && z < 0.229) contact = Math.min(contact, y)
      peak = Math.max(peak, y)
    }
  }
  marketWares(
    {
      face(points, _, kind, tex, lo, hi, detail) {
        assert.equal(kind, 'trim')
        assert.equal(detail, MID)
        triangles += points.length - 2
        check(points)
      },
      sheet(rows, _, kind, detail) {
        assert.equal(kind, 'trim')
        assert.equal(detail, MID)
        triangles += 2 * (rows.length - 1) * (rows[0].length - 1)
        for (const row of rows) check(row)
      }
    },
    { role, station, side: station % 2 ? 1 : -1, yaw: 0, origin: [0, 0, 0] },
    small
  )
  return { triangles, peak, contact }
}

test('display goods fit narrow counters and share the short range timber trim batches', () => {
  for (const station of [48, 179, 3319, 3785, 3836]) {
    for (let i = 0; i < 8; i++) {
      const large = measure(i, station, false)
      const small = measure(i, station, true)
      assert.ok(large.triangles <= 740 && small.triangles <= 520)
      assert.ok(large.peak > 1.15)
      if ([0, 4, 7].includes(i)) assert.ok(large.contact < 0.93)
    }
  }
})

test('recessed windows keep wares off the jambs and vary the shelf positions within one trim budget', () => {
  const types = new Set()
  for (let i = 0; i < 96; i++) {
    const origin = i * 13
    let tris = 0
    const b = {
      box() {
        tris += 12
      },
      face(points) {
        tris += points.length - 2
      },
      beam(p, q, r, t, c, n) {
        tris += 2 * n
      },
      sheet(rows, c, kind, range) {
        assert.equal(kind, 'trim')
        assert.equal(range, MID)
        tris += 2 * (rows.length - 1) * (rows[0].length - 1)
        for (const row of rows)
          for (const [x, y, z] of row) {
            assert.ok(Math.abs(x - origin) < 1.133 && y > 0.928 && y < 2.52 && z > -1.54 && z < 0.27)
          }
      }
    }
    shopWindow(b, (u, v, d) => [u + origin, v, d], 0, 0, 0, 0, 1.133, 1.54)
    assert.ok(tris < 280)
    types.add(tris)
  }
  assert.ok(types.size >= 4)
})
