import test from 'node:test'
import assert from 'node:assert/strict'
import { packTraffic } from '../scripts/traffic-pack.mjs'
import { copy, minCopy, readTraffic, run } from '../client/traffic-data.js'

test('strip runs span multiple tokens without reordering triangles or losing the next literal', () => {
  for (const step of [1, 2]) {
    const cell = [0, 1, 8, 0, 8, 7]
    const raw = []
    for (let i = 0; i < 134; i++) raw.push(...cell.map(n => n + i * step))
    raw.push(3000, 12, 65535)
    const indices = Uint16Array.from(raw)
    const packed = packTraffic({ row: { indices, stamp: 7 } })
    assert.deepEqual(readTraffic(packed).row.indices, indices)
    // Two full 130-triangle runs should fit in four bytes.
    const token = 254 + step - 1
    assert.ok(packed.includes(Buffer.from([run, token, run, token])))
  }
})

test('a run cannot cross the declared end of a surface', () => {
  const indices = Uint16Array.from([0, 1, 8, 0, 8, 7, 1, 2, 9, 1, 9, 8, 2, 3, 10])
  const packed = packTraffic({ row: { indices, stamp: 7 } })
  assert.equal(packed.at(-2), run)
  packed[packed.length - 1] = 255
  assert.throws(() => readTraffic(packed), /Invalid traffic run/)
})

test('translated runs keep both signs and cannot read before the row', () => {
  for (const step of [7, -7]) {
    const raw = []
    for (let i = 0; i < minCopy + 8; i++) {
      const base = 8000 + i * step
      raw.push(base, base + 4, base + step)
    }
    const indices = Uint16Array.from(raw)
    const packed = packTraffic({ row: { indices, stamp: 7 } })
    assert.equal(packed.at(-3), copy)
    assert.deepEqual(readTraffic(packed).row.indices, indices)
    for (const distance of [0, 255]) {
      packed[packed.length - 1] = distance
      assert.throws(() => readTraffic(packed), /Invalid traffic run/)
    }
  }
})
