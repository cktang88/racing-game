import assert from 'node:assert/strict'
import test from 'node:test'
import { MID } from '../client/lido-batch.js'
import { marketWares } from '../client/market-wares.js'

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
