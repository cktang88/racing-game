import assert from 'node:assert/strict'
import test from 'node:test'
import { TRACKS } from '../shared/track.js'
import { limestone } from '../client/lido-land.js'

test('the Costa Lido limestone chart stays oriented over the lip of each cliff', () => {
  let triangles = 0
  function inspect(a, b, c) {
    const u = b[3] - a[3],
      v = b[4] - a[4],
      s = c[3] - a[3],
      t = c[4] - a[4]
    const area = u * t - v * s
    // Rise first and run second. A crest must preserve this handedness.
    assert.ok(area > 0, 'Fold in a rock texture chart')
    // Distance in metres per texture repeat in the two tangent directions.
    // A flat projection over the back of a cliff once ran for over a km.
    let du = 0,
      dv = 0
    for (let i = 0; i < 3; i++) {
      const ab = b[i] - a[i],
        ac = c[i] - a[i]
      du += ((ab * t - ac * v) / area) ** 2
      dv += ((ac * u - ab * s) / area) ** 2
    }
    assert.ok(du < 52 ** 2 && dv < 52 ** 2, 'Stretched rock texture')
    triangles++
  }
  const sink = {
    sheet(grid, _color, material) {
      if (material !== 'crag' && material !== 'fault') return
      // The sea stacks are closed around a centre column with a
      // separate UV seam. Inspect the transverse cliff profiles only.
      const [start] = grid[0]
      const end = grid[0].at(-1)
      if (Math.hypot(start[0] - end[0], start[2] - end[2]) < 1e-4) return
      for (let i = 1; i < grid.length; i++) {
        const upper = grid[i],
          lower = grid[i - 1]
        for (let j = 1; j < upper.length; j++) {
          inspect(lower[j - 1], upper[j - 1], upper[j])
          inspect(lower[j - 1], upper[j], lower[j])
        }
      }
    }
  }
  limestone(sink, TRACKS.lido)
  assert.ok(triangles > 10000)
})
