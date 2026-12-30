import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'

const { sample, length } = TRACKS.spire

test('Spire has a sustained climb, two stacked crossings and a gently graded cable-stayed span', () => {
  assert.ok(length > 4100)
  assert.ok(sample(1728).y - sample(94).y > 130)
  const drop = sample(2000).y - sample(2176).y
  assert.ok(drop > 0 && drop < 6)
  for (let s = 2000; s <= 2176; s += 0.5)
    assert.ok(Math.abs(Math.tan(sample(s).pitch)) < 0.06, 'steep deck at ' + s)
  for (const [low, high, separation] of [[124, 2133, 80], [1247, 1912, 17]]) {
    const upper = sample(high)
    const lower = sample(low)
    assert.ok(Math.hypot(upper.x - lower.x, upper.z - lower.z) < 3)
    assert.ok(upper.y - lower.y > separation)
    // Check across the full width at each crossing, including the
    // clearance a landing car and its chase camera need on the lower road.
    for (let s = low - 40; s < low + 40; s++) {
      const p = sample(s)
      for (let t = high - 40; t < high + 40; t++) {
        const q = sample(t)
        if (Math.hypot(p.x - q.x, p.z - q.z) < 20) assert.ok(q.y - p.y > 10)
      }
    }
  }
})
