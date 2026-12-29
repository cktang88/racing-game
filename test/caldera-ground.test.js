import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUT_WIDTH, TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { calderaTerrain } from '../client/caldera.js'

const track = TRACKS.caldera

test('packed Caldera shoulders meet the kerbs without breaking through a deck or filling a wash', () => {
  // The builder returns the triangle-height query used for the actual props.
  const { ground } = finishBuild(calderaTerrain(() => ({ vertex() {}, join() {} }), track))
  const drop = (s, x, route = 0) => {
    const p = track.sample(s, x, route)
    return p.y - ground(p.x, p.z)
  }
  for (const side of [-1, 1]) {
    for (const s of [45, 140, 480, 818, 1580, 2820]) {
      assert.ok(drop(s, side * 9.61) < 0.4)
      assert.ok(drop(s, side * 11) < 0.5)
    }
    for (const s of [635, 1145, 1820, 2635]) assert.ok(drop(s, side * 11) > 7)
  }
  // Main route runs next to a sunken lava tube on the right.
  assert.ok(drop(1985, -11) < 0.4)
  assert.ok(drop(1985, 11) > 1)

  for (const { start, end, route } of [{ start: 0, end: track.length, route: 0 }, ...track.cuts]) {
    let clearance = Infinity
    for (let s = start; s < end; s += 0.5) {
      for (const side of [-1, 1]) {
        const edge = route ? CUT_WIDTH : track.edge(s, side)
        for (const x of [0, edge * 0.7, edge, edge + 0.61])
          clearance = Math.min(clearance, drop(s, side * x, route))
      }
    }
    assert.ok(clearance > 0.08, `route ${route} has only ${clearance} m clearance`)
  }
})
