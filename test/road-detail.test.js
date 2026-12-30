import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { ribbons } from '../client/ribbons.js'

// A straight road and a splitter with one steep step. The chase view
// spans both sides of the detail change in the same draw.
function course() {
  const group = new T.Group()
  const track = {
    cuts: [],
    length: 338,
    sample: s => ({ x: 0, y: 0, z: -s, heading: 0 })
  }
  const { strip, flush } = ribbons(group, track)
  strip(new T.MeshBasicMaterial(), -9, 9, 0, 0, 0, 338, 1, 1, 0, true)
  const height = (_, s) => (s === 223 ? 1.5 : 1)
  strip(new T.MeshBasicMaterial(), -9, -8.9, height, height, 0, 338, 1, 1, 0, false, [0, 1])
  flush()
  return group
}

function border(indices) {
  const edges = new Set()
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j]
      const b = indices[i + ((j + 1) % 3)]
      assert.notEqual(a, b)
      if (edges.delete(b + '-' + a)) continue
      assert.ok(!edges.has(a + '-' + b))
      edges.add(a + '-' + b)
    }
  }
  return edges
}

test('low-resolution decks preserve both seams, all edges and the close view', () => {
  const group = course()
  const [deck, rail] = group.children.map(m => m.geometry)
  const fine = [deck, rail].map(g => g.index.array.slice())
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  camera.position.set(0, 2, 18)
  for (const system of [T.WebGLCoordinateSystem, T.WebGPUCoordinateSystem]) {
    camera.coordinateSystem = system
    camera.updateProjectionMatrix()
    for (const scale of [0.69, 0.75]) {
      group.userData.cullRoad(camera, false, scale)
      const body = deck.index.array.subarray(0, deck.drawRange.count)
      const cap = rail.index.array.subarray(0, rail.drawRange.count)
      assert.ok(body.length < fine[0].length * 0.85)
      assert.ok(cap.length < fine[1].length * 0.8)
      assert.deepEqual(body.subarray(0, 72 * 36), fine[0].subarray(0, 72 * 36))
      assert.deepEqual(cap.subarray(0, 72 * 6), fine[1].subarray(0, 72 * 6))
      assert.deepEqual(border(body), border(fine[0]))
      assert.ok(cap.includes(223 * 2) && cap.includes(223 * 2 + 1))
      assert.equal(cap.at(-1), fine[1].at(-1))

      // A lens change must recover full resolution even before a
      // renderer has consumed the previous index upload.
      group.userData.cullRoad(camera, true, 1)
      for (const [i, g] of [deck, rail].entries()) {
        assert.equal(g.drawRange.count, fine[i].length)
        assert.deepEqual(g.index.array, fine[i])
      }
    }
  }
})

test('distant runoff keeps every shoreline edge and restores its full surface on a cut', () => {
  const group = new T.Group()
  const track = { cuts: [], length: 60, sample: s => ({ x: 0, y: 0, z: -s, heading: 0 }) }
  const { strip, flush } = ribbons(group, track)
  const bank = new T.MeshBasicMaterial({ transparent: true })
  const puddle = bank.clone()
  bank.userData.runoff = true
  const edge = s => -9 + 5 * Math.sin((Math.PI * s) / 60)
  strip(bank, -9, edge, 0.024, 0.024, 0, 60, 1, 0.55, 0, false, [0.17, 0.975, 0.18, 0.82])
  strip(puddle, -2, 2, 0.019, 0.019, 0, 60, 1, 0.51)
  flush()
  const [water, pool] = group.children.map(m => m.geometry)
  const full = water.index.array.slice()
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  for (const [distance, scale] of [[200, 0.69], [24, 0.69], [200, 0.69], [200, 1]]) {
    camera.position.set(0, 3, distance)
    group.userData.cullRoad(camera, false, scale)
    const visible = water.index.array.subarray(0, water.drawRange.count)
    if (distance === 200 && scale < 1) {
      assert.ok(visible.length < full.length / 4)
      assert.deepEqual(border(visible), border(full))
    } else assert.deepEqual(visible, full)
    assert.equal(pool.index.version, 0)
  }
})

test('a distant bank keeps both stone edges, every cell boundary and the masonry chart', () => {
  const group = new T.Group()
  const track = {
    cuts: [],
    length: 330,
    sample: s => ({ x: 0.3 * Math.sin(0.14 * s), y: 0, z: -s, heading: 0 })
  }
  const { strip, flush } = ribbons(group, track)
  const stone = new T.MeshBasicMaterial()
  stone.userData.wallScale = 0.245
  // A ledge on just the lower edge. Neither point is a midpoint of its cell.
  const floor = (_, s) => (Math.abs(s - 227) < 0.1 ? -3.3 : Math.abs(s - 241) < 0.1 ? -2.8 : -3)
  strip(stone, -9, -9, 0, floor, 0, track.length, 1, 1)
  flush()
  const g = group.children[0].geometry
  const original = g.index.array.slice()
  const { position, uv } = g.attributes
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  camera.position.set(0, 2, 18)
  group.userData.cullRoad(camera, false, 0.75)
  const seen = g.index.array.subarray(0, g.drawRange.count)
  assert.ok(seen.length < original.length * 0.52)
  assert.deepEqual(seen.subarray(0, 88 * 6), original.subarray(0, 88 * 6))
  assert.ok(seen.includes(227 * 2 + 1) && seen.includes(241 * 2 + 1))
  for (let i = 0; i <= track.length; i += 22) assert.ok(seen.includes(2 * i))
  const point = i => new T.Vector3().fromBufferAttribute(position, i)
  let end = 0
  for (let j = 0; j < seen.length; j += 6) {
    const a = seen[j], b = seen[j + 2]
    assert.equal(a, end)
    assert.deepEqual([...seen.subarray(j, j + 6)], [a, a + 1, b, b, a + 1, b + 1])
    for (let k = a + 2; k < b; k += 2) {
      const t = (k - a) / (b - a)
      for (const side of [0, 1]) {
        const chord = point(a + side).lerp(point(b + side), t)
        assert.ok(chord.distanceTo(point(k + side)) <= 0.05)
        const u = T.MathUtils.lerp(uv.getX(a + side), uv.getX(b + side), t)
        assert.ok(Math.abs(u - uv.getX(k + side)) < 0.00001)
        assert.equal(uv.getY(k + side), uv.getY(a + side))
      }
    }
    end = b
  }
  assert.equal(end, 2 * track.length)
  group.userData.cullRoad(camera, false, 1)
  assert.deepEqual(g.index.array, original)
})
