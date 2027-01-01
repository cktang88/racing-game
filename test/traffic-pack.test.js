import assert from 'node:assert/strict'
import test from 'node:test'
import { packTraffic } from '../scripts/traffic-pack.mjs'
import { patterns, sharedEdge, readTraffic } from '../client/traffic-data.js'

function surface(source) {
  const result = Object.create(null)
  result.test = { stamp: 1909215, indices: Uint16Array.from(source) }
  return result
}

test('traffic compression preserves connected triangles, jumps and both ends of the index range', () => {
  const a = [0, 1, 8, 0, 8, 7, 1, 2, 9, 1, 9, 8, 0, 1, 8, 0, 8, 7]
  for (let i = 0; i < 10; i++) a.push(65535, 1, 65406, 65535, 65406, 65420)
  for (const x of [0, 1, 2, 31, 32, 62, 63, 64, 126, 127, 128, 190, 191, 192, 254, 255, 256, 512, 65535]) {
    a.push(x, 0, x, 0, x, 0, x, 65535, x)
  }
  for (let i = 0; i < 304; i++) a.push(i, 2 * i, 3 * i + 13, i, i + 1, i + 4)
  const source = surface(a)
  const data = packTraffic(source)
  assert.deepEqual(readTraffic(data), source)
  // The game can receive a slice of a larger response buffer.
  const padded = Buffer.concat([Buffer.alloc(12), data, Buffer.alloc(7)])
  assert.deepEqual(readTraffic(padded.subarray(12, -7)), source)
  assert.deepEqual(packTraffic(readTraffic(data)), data)
})

test('reject malformed traffic codes and partial tables before using an index buffer', () => {
  const source = surface([0, 1, 2, 0, 2, 1])
  const data = packTraffic(source)
  const start = 9 + 3 * (sharedEdge - patterns) + 11 + 'test'.length
  assert.equal(data[start], patterns)
  assert.ok(data[start + 1] >= sharedEdge)
  for (let at = 0; at < data.length; at++) assert.throws(() => readTraffic(data.subarray(0, at)))
  for (const [at, value] of [
    [3, 49],
    [4, 0],
    [10, 66],
    [start, sharedEdge],
    [start + 1, 255]
  ]) {
    const copy = Buffer.from(data)
    copy[at] = value
    assert.throws(() => readTraffic(copy))
  }
  assert.throws(() => packTraffic(surface([1, 2, 3, 4])))
  assert.throws(() => packTraffic(surface([])))
})

test('uncommon first triangles with a unit edge keep their row width and full vertex range', () => {
  const source = []
  // Force the strip form after exhausting the single-byte table.
  for (let i = 0; i < 200; i++) source.push(i * 200, i * 200 + 2, i * 200 + 3 + i % 125)
  for (const a of [0, 318, 65000, 4, 65518]) {
    for (const stride of [1, 9, 16]) source.push(a, a + 1, a + 1 + stride)
  }
  const entries = surface(source)
  const data = packTraffic(entries)
  assert.deepEqual(readTraffic(data), entries)
  const end = data.length - 2
  assert.throws(() => readTraffic(data.subarray(0, end)))
})
