import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { archStations, rimCrossing, rimSpan } from '../client/caldera-crossing.js'

const track = TRACKS.caldera
const { start, end, halfWidth } = rimSpan

test('Caldera’s viaducts carry gentle grades and the rim deck follows a level chord', () => {
  const a = track.sample(start)
  const b = track.sample(end)
  const dx = b.x - a.x,
    dz = b.z - a.z
  const length = Math.hypot(dx, dz)
  const level = (a.y + b.y) * 0.5
  assert.ok(length > 65)
  for (const [from, to] of [
    [553, 651],
    [1030, 1254],
    [1745, 1848],
    [start, 2695]
  ]) {
    for (let s = from; s <= to; s += 0.25) {
      const p = track.sample(s)
      assert.ok(Math.abs(Math.tan(p.pitch)) < 0.1, 'steep viaduct at ' + s)
      if (s < start || s > end) continue
      assert.ok(Math.abs(p.y - level) < 0.08, 'deck separates from floor beams at ' + s)
      assert.ok(Math.abs(Math.tan(p.pitch)) < 0.01, 'steep arch deck at ' + s)
      for (const side of [-1, 1]) {
        const edge = track.sample(s, side * (track.edge(s, side) + 0.61))
        const distance = Math.abs(dz * (edge.x - a.x) - dx * (edge.z - a.z)) / length
        assert.ok(distance < halfWidth - 1.5, 'rail under hanger at ' + s)
      }
    }
  }
})

test('Caldera’s arch ribs run parallel and cross frames give equal clearance over both lanes', () => {
  const stations = archStations(track)
  const datum = stations[0].here(0, 0)[1]
  const [ax, , az] = stations[0].here(0, 0)
  const [bx, , bz] = stations.at(-1).here(0, 0)
  for (const [i, { here, rib }] of stations.entries()) {
    const left = rib(-1),
      right = rib(1)
    assert.equal(left[1], right[1])
    assert.equal(here(0, 0)[1], datum)
    const t = i / (stations.length - 1)
    assert.ok(Math.abs((left[0] + right[0]) / 2 - (ax + t * (bx - ax))) < 1e-6)
    assert.ok(Math.abs((left[2] + right[2]) / 2 - (az + t * (bz - az))) < 1e-6)
    assert.ok(Math.abs(Math.hypot(left[0] - right[0], left[2] - right[2]) - 2 * halfWidth) < 1e-6)
  }

  let frames = 0,
    posts = 0,
    girders = 0
  const beams = (_, a, b, width, depth) => {
    const span = Math.hypot(a[0] - b[0], a[2] - b[2])
    if (span >= 2 * halfWidth - 0.01 && width > 0.4) {
      assert.equal(a[1], b[1], 'tilted cross beam')
      if (a[1] > datum) {
        assert.ok(a[1] - depth / 2 > datum + 11)
        frames++
      } else {
        assert.ok(a[1] + depth / 2 < datum - 0.9)
        girders++
      }
    }
    if (depth > 5) {
      assert.ok(a[1] - depth / 2 < 0, 'foot above test surface')
      posts++
    }
  }
  rimCrossing({ track, batch: () => ({ face() {} }), ground: () => 0 }, beams, () => {})
  assert.equal(posts, 4)
  assert.equal(girders, stations.length)
  assert.ok(frames >= 8)
})
