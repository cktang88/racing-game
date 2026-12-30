import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { eruptionLife, fissure, flight, pour } from '../client/caldera-fissure.js'

const track = TRACKS.caldera

test('both halves of the lava curtain clear the viaduct throughout their flight', () => {
  const road = []
  for (let s = 2420; s <= 2780; s += 2) road.push(track.sample(s))
  const height = [0, 0]
  const out = {}
  let gap = Infinity
  for (const vent of fissure) {
    const parcels = pour(vent, false)
    const compact = pour(vent, true)
    assert.deepEqual(parcels.slice(0, compact.length), compact)
    for (const p of parcels) {
      for (const f of [-2, -1, 0, 1, 2]) {
        for (let t = 0; t <= eruptionLife; t += 0.125) {
          const { x, y, z } = flight(out, p, t, f)
          if (y < p.y) break
          assert.ok(t + p.start < eruptionLife)
          height[vent.bank] = Math.max(height[vent.bank], y - p.y)
          for (const q of road) gap = Math.min(gap, (x - q.x) ** 2 + (z - q.z) ** 2)
        }
      }
    }
  }
  // Include the largest hot clumps, both hanger lines and a full metre
  // of tolerance for the distance between adjacent samples.
  assert.ok(gap > 21 ** 2)
  assert.ok(height.every(h => h > 50 && h < 65))
})

test('a clump tears in mid-air without a jump or a change in net momentum', () => {
  const p = pour(fissure[1], true)[0]
  const t = p.split
  assert.deepEqual(flight({}, p, t, 1), flight({}, p, t, -1))
  const a = flight({}, p, t + 1, 1)
  const b = flight({}, p, t + 1, -1)
  const centre = flight({}, p, t + 1)
  for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(a[k] + b[k] - 2 * centre[k]) < 1e-9)
  const acceleration = flight({}, p, t).y - 2 * centre.y + flight({}, p, t + 2).y
  assert.ok(Math.abs(acceleration + 9.81) < 1e-9)
})
