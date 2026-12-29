import test from 'node:test'
import assert from 'node:assert/strict'
import { doorsteps, streetFrame } from '../client/doorsteps.js'

test('A shop on the hill keeps level thresholds and lands on the lower pavement', () => {
  const soil = (x, z) => 18 + x * 0.106 - 0.022 * z
  const f = streetFrame([0, 18, 0], 0, soil, 5, 4, -0.7)
  const rows = []
  const b = {
    face() {},
    sheet(r) {
      rows.push(r)
    }
  }
  const [, top] = f(-4, -0.7, 4)
  assert.equal(top, f(4, -0.7, 4)[1])
  assert.ok(top > soil(5, 4) && top < soil(5, 4) + 0.1)
  doorsteps(b, soil, f, -4, -0.7, 4, 2)
  assert.ok(rows.length >= 5 && rows.length <= 8)
  for (const [x, y, z] of rows.at(-1)[0]) {
    assert.ok(y < soil(x, z), 'last riser closes against the hill')
    assert.ok(z <= 4 + 1.92, 'do not reach the street barrier')
  }
  for (let i = 0; i < rows.length; i++) {
    const [, , rim] = rows[i]
    assert.ok(rim[1][1] < rim[0][1] && rim[1][1] < rim[2][1])
    if (i) {
      const rise = rows[i - 1][2][0][1] - rim[0][1]
      assert.ok(rise > 0.115 && rise < 0.21)
    }
  }
  rows.length = 0
  doorsteps(b, soil, f, 4, -0.7, 4, 2)
  assert.ok(rows.length < 3)
})
