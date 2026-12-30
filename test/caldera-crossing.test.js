import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch } from '../client/caldera-batch.js'
import { adit, trusses } from '../client/caldera-mine.js'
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
  assert.equal(girders, stations.length + 2)
  assert.ok(frames >= 8)
})

test('Eagle Ridge has a girder under each shoulder all the way from fork to merge', () => {
  const { start, end, route } = track.cuts[1]
  const steel = new Batch()
  const frame = ({ x, y, z, heading }) => {
    const c = Math.cos(heading),
      s = Math.sin(heading)
    return (u, h) => [x + c * u, y + h, z + s * u]
  }
  trusses({ track, frame, spans: [[1030, 1254]], batch: () => steel, ground: () => -3 })
  const mesh = steel.build(new T.Group(), new T.MeshBasicMaterial({ side: T.DoubleSide }), 'timber', false)
  const ray = new T.Raycaster()
  ray.far = 3.25
  for (let s = start; s <= end; s += 0.5) {
    const p = track.sample(s, 0, route)
    ray.ray.origin.set(p.x, p.y - 1, p.z)
    for (const side of [-1, 1]) {
      ray.ray.direction.set(side * Math.cos(p.heading), 0, side * Math.sin(p.heading))
      assert.ok(ray.intersectObject(mesh).length, 'no support on side ' + side + ' of ' + s)
    }
  }
})

test('the Red Vein tunnel has caged work lamps overhead and no lights along either rail', () => {
  const batches = new Map()
  const batch = key => {
    if (!batches.has(key)) batches.set(key, new Batch())
    return batches.get(key)
  }
  // Keep y relative to the deck while the horizontal path follows the spur.
  const frame = ({ x, z, heading }) => (u, h, d = 0) => [
    x + Math.cos(heading) * u + Math.sin(heading) * d,
    h,
    z + Math.sin(heading) * u - Math.cos(heading) * d
  ]
  const work = adit({ track, batch, frame })
  while (!work.next().done) {}
  const lamps = batch('bulbs')
  let lampVertices = 0
  assert.ok(lamps.count > 0)
  for (let i = 0; i < lamps.count; i++) {
    const y = lamps.positions[3 * i + 1]
    assert.ok(y > 4.4, 'low luminous paint at ' + y)
    if (y < 5.2) lampVertices++
  }
  assert.ok(lampVertices > 100, 'keep both rows of work lights')
})
