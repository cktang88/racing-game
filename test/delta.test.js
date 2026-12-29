import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { addDelta } from '../client/delta.js'

const track = TRACKS.delta

test('Via Imperia crosses fifty metres above the Circus floor', () => {
  const lower = track.sample(160)
  const upper = track.sample(2108.8)
  assert.ok(Math.hypot(lower.x - upper.x, lower.z - upper.z) < 0.2)
  assert.ok(upper.y - lower.y > 50)
  assert.ok(Math.abs(Math.cos(upper.heading - lower.heading)) < 0.1)
})

test('Via Imperia architecture leaves the race line and every shortcut clear', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const update = addDelta(group, track, true)
  const ray = new T.Raycaster()
  const up = new T.Vector3(0, 1, 0)
  const origin = new T.Vector3()
  const solid = group.children.filter(mesh => /ashlar|masonry|trim|roof|grass/.test(mesh.name))
  assert.ok(solid.length > 0)
  for (const mesh of solid) mesh.geometry.computeBoundingBox()
  function clear(s, x, cut) {
    const p = track.sample(s, x, cut?.route)
    ray.set(origin.set(p.x, p.y + 0.15, p.z), up)
    ray.far = 6.85
    const nearby = solid.filter(m => m.geometry.boundingBox.distanceToPoint(origin) < 7)
    const hit = ray.intersectObjects(nearby, false)[0]
    assert.ok(
      !hit,
      (cut?.name ?? 'main') + ' at ' + s + ', ' + x + ' hit ' + hit?.object.name + ' y=' + hit?.point.y
    )
  }
  for (const cut of track.cuts) {
    for (let s = cut.start; s < cut.end; s += 5)
      for (const x of [0, CUT_WIDTH - 0.5, 0.5 - CUT_WIDTH]) clear(s, x, cut)
  }
  for (let s = 0; s < track.length; s += 9) {
    clear(s, 0)
    for (const side of [-1, 1]) clear(s, side * (track.edge(s, side) - 0.9))
  }
  const tiber = group.children.find(m => m.name.includes('stream'))
  update(3, 1 / 60, null)
  assert.ok(tiber.material.normalMap.offset.x > 0)
})
