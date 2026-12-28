import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { indexCells } from '../client/road-culling.js'

function strip(Type, variable = false) {
  const geometry = new T.BufferGeometry()
  const vertices = [],
    indices = [],
    ends = [],
    sections = []
  for (let i = 0; i < 9; i++) {
    vertices.push(i, -1, 0, i, 1, -1, i, 1, 1)
    const first = indices.length
    for (let j = 0; j < 33 + (variable ? i : 0); j++) indices.push(i * 3, i * 3 + 1, i * 3 + 2)
    ends.push(indices.length)
    sections.push(indices.slice(first))
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const index = new T.BufferAttribute(new Type(indices), 1)
  geometry.setIndex(index)
  const compact = indexCells(new T.Mesh(geometry), ends)
  const gpu = index.array.slice()
  function show(ids) {
    const lens = ids && { intersectsBox: box => ids.includes(Math.round(box.min.x)) }
    const visible = compact(lens)
    const wanted = ids ? ids.flatMap(id => sections[id]) : indices
    assert.equal(visible, wanted.length > 0)
    const n = Math.min(geometry.drawRange.count, index.count)
    assert.deepEqual(Array.from(index.array.subarray(0, n)), wanted)
  }
  function upload() {
    for (const { start, count } of index.updateRanges) {
      assert.ok(start >= 0 && count > 0 && start + count <= index.count)
      gpu.set(index.array.subarray(start, start + count), start)
    }
    const n = geometry.drawRange.count
    assert.deepEqual(gpu.subarray(0, n), index.array.subarray(0, n))
    index.clearUpdateRanges()
  }
  return { show, upload, index }
}

test('Removing a tail needs no write, exchanging two cells preserves prefix and suffix', () => {
  const { show, upload, index } = strip(Uint16Array)
  show([0, 1, 2, 3])
  assert.equal(index.version, 0)
  show([0, 2, 3])
  assert.deepEqual(index.updateRanges, [{ start: 99, count: 198 }])
  upload()
  show([0, 1, 3])
  assert.deepEqual(index.updateRanges, [{ start: 99, count: 99 }])
  upload()
  const version = index.version
  show([0, 1, 3])
  show([0, 1])
  show([])
  assert.equal(index.version, version)
  show(null)
  upload()
})

test('Deferring a draw retains disjoint edits until upload', () => {
  const { show, upload, index } = strip(Uint32Array)
  show([0, 2, 3, 4, 5, 7, 8])
  upload()
  show([0, 1, 3, 4, 5, 7, 8])
  show([0, 1, 3, 4, 5, 6, 8])
  assert.deepEqual(index.updateRanges, [{ start: 99, count: 495 }])
  upload()
  show(null)
  upload()
})

for (const Type of [Uint16Array, Uint32Array])
  test(Type.name + ' buffers match full compaction across varying cells and skipped draws', () => {
    const { show, upload } = strip(Type, true)
    const ids = Array.from({ length: 9 }, (_, i) => i)
    for (let n = 0; n < 512; n++) {
      const mask = (n * 71) & 511
      show(ids.filter(i => mask & (1 << i)))
      if (n % 3 !== 1) upload()
      if (n % 53 === 0) show(null)
    }
    show(null)
    upload()
  })
