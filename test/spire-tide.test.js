import test from 'node:test'
import assert from 'node:assert/strict'
import { rockyShore, stackWash } from '../client/spire-tide.js'

test('Spire breakers close at the stack seam, with a darker sheltered side and transparent margins', () => {
  const ring = [
    [-8, 0, -3, 0],
    [8, 0, 3, 0.5],
    [-8, 0, -3, 1]
  ]
  const ledge = ring.map(([x, , z]) => [x * 0.96, 3, z * 0.96])
  let rows
  stackWash({ strip(r) { rows = r } }, [ring, ledge], 0, 0, 52)
  for (const row of rows) {
    assert.deepEqual(row[0].slice(0, 3), row[2].slice(0, 3))
    assert.deepEqual(row[0].slice(4), row[2].slice(4))
    assert.ok(row.every(p => p.every(Number.isFinite)))
  }
  for (const p of [...rows[0], ...rows.at(-1)]) assert.equal(p[8], 0)
  assert.ok(rows[0][0][1] > rows[0][1][1])
  assert.ok(rows[2][0][8] > rows[2][1][8])
  assert.ok(Math.abs(rows[4][0][0]) > Math.abs(rows[4][1][0]))
})

test('the moving shoreline shares all vertices between adjacent culling cells', () => {
  const samples = []
  const cliffs = []
  const sheet = { strip: rows => samples.push(rows) }
  const stone = { strip: rows => cliffs.push(rows) }
  const track = { sample: (z, x) => ({ x, z, heading: 0 }) }
  const ground = (x, z) => Math.max(0, 36 + Math.sin(z * 0.12) * 2 - x)
  const draw = rockyShore(sheet, track, ground, stone)
  draw(2440)
  draw(2472)
  for (let j = 0; j < samples[0].length; j++) {
    assert.deepEqual(samples[0][j].at(-1), samples[1][j][0])
    assert.deepEqual(cliffs[0][j].at(-1), cliffs[1][j][0])
    for (const [x, y, z] of cliffs[0][j]) {
      assert.ok(y >= 0)
      if (j === 0) assert.ok(y <= ground(x, z))
      if (j === 4) assert.equal(ground(x, z), 0)
    }
  }
})
