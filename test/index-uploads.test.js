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

test('indexed scenery bounds match Three exactly for plain, interleaved and normalized coordinates', () => {
  const points = Float32Array.from({ length: 96 }, (_, i) => 371 * Math.sin(i * 1.7))
  const data = new T.InterleavedBuffer(new Float32Array(32 * 4), 4)
  const interleaved = new T.InterleavedBufferAttribute(data, 3, 1)
  for (let i = 0; i < 32; i++) interleaved.setXYZ(i, points[i * 3], points[i * 3 + 1], points[i * 3 + 2])
  for (const position of [
    new T.BufferAttribute(points, 3),
    interleaved,
    new T.Int16BufferAttribute(points, 3, true)
  ]) {
    const geometry = new T.BufferGeometry().setAttribute('position', position)
    const indices = Array.from({ length: 720 }, (_, i) => (i * 19) % position.count)
    geometry.setIndex(indices)
    const ends = Array.from({ length: 40 }, (_, i) => 18 * (i + 1))
    const actual = []
    indexCells(new T.Mesh(geometry), ends, 0.013)({ intersectsBox: box => actual.push(box) })
    assert.equal(actual.length, ends.length)
    for (const [i, end] of ends.entries()) {
      const box = new T.Box3()
      for (const index of indices.slice(end - 18, end))
        box.expandByPoint(new T.Vector3().fromBufferAttribute(position, index))
      assert.deepEqual(actual[i], box.expandByScalar(0.013))
    }
  }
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

test('span plane masks retain exactly the individual frustum tests across cuts and tall views', () => {
  const positions = [], indices = [], ends = [], cells = []
  for (let i = 0; i < 257; i++) {
    const angle = i / 39
    const x = 83 * Math.sin(angle)
    const y = 27 * Math.cos(5 * angle)
    const z = 111 * Math.cos(angle)
    positions.push(x, y, z, x + 2, y + 5, z - 3, x - 1, y + 4, z + 2)
    indices.push(3 * i, 3 * i + 1, 3 * i + 2)
    ends.push(indices.length)
  }
  const geometry = new T.BufferGeometry()
  const points = new T.Float32BufferAttribute(positions, 3)
  geometry.setAttribute('position', points)
  geometry.setIndex(indices)
  for (let i = 0; i < points.count; i += 3) {
    const box = new T.Box3()
    for (let k = i; k < i + 3; k++) box.expandByPoint(new T.Vector3().fromBufferAttribute(points, k))
    cells.push(box.expandByScalar(0.06))
  }
  const compact = indexCells(new T.Mesh(geometry), ends)
  const camera = new T.PerspectiveCamera(62, 1.7, 0.12, 145)
  const view = new T.Frustum()
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    camera.coordinateSystem = system
    for (let k = 0; k < 48; k++) {
      camera.position.set(Math.sin(k) * 48, 26 * Math.cos(k / 3), Math.cos(k) * 97)
      camera.lookAt(133 * Math.sin(k / 2), 12, 88 * Math.cos(k / 2))
      camera.aspect = k % 3 ? 16 / 9 : 9 / 19
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      view.setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        system
      )
      compact(view)
      const expected = indices.filter(i => view.intersectsBox(cells[Math.floor(i / 3)]))
      assert.deepEqual(Array.from(geometry.index.array.subarray(0, geometry.drawRange.count)), expected)
    }
  }
  compact(null)
  assert.deepEqual(Array.from(geometry.index.array), indices)
})
