import { test } from 'node:test'
import assert from 'node:assert/strict'
import { masonryChart, frame } from '../client/lido-batch.js'

test('stone courses remain level and one tile spans three metres through a full turn', () => {
  for (let i = 0; i < 72; i++) {
    const p = frame([539, 15, -450], (Math.PI * i) / 36)
    const wall = [p(0, 0), p(3, 0), p(3, 6), p(0, 6)]
    const [u, v, x, y, a, b] = masonryChart(wall)
    assert.ok(Math.abs(Math.abs(x - u) - 1) < 1e-9)
    assert.ok(Math.abs(x - a) < 1e-9 && Math.abs(v - y) < 1e-9)
    assert.ok(Math.abs(b - v - 2) < 1e-9)
    assert.ok(
      masonryChart([wall[1], wall[2], p(6, 0)]).every((n, j) => j > 3 || Math.abs(n - [x, y, a, b][j]) < 1e-9)
    )
    const roof = masonryChart([p(0, 0), p(3, 0), p(3, 4, 3), p(0, 4, 3)])
    assert.ok(Math.abs(Math.hypot(roof[4] - roof[2], roof[5] - roof[3]) - 5 / 3) < 1e-9)
  }
})
