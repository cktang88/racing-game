import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, CUT_WIDTH } from '../shared/track.js'
import { addDelta } from '../client/delta.js'

const track = TRACKS.delta

test('Delta Crown crosses fifty metres above the start approach', () => {
  const lower = track.sample(145.25)
  const upper = track.sample(2086.75)
  assert.ok(Math.hypot(lower.x - upper.x, lower.z - upper.z) < 0.2)
  assert.ok(upper.y - lower.y > 50)
  assert.ok(Math.abs(Math.cos(upper.heading - lower.heading)) < 0.1)
})

test('Delta Crown leaves the lower shortcuts clear of the main bridge piers', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const update = addDelta(group, track, true)
  const ray = new T.Raycaster()
  const up = new T.Vector3(0, 1, 0)
  const origin = new T.Vector3()
  ray.far = 7
  const piers = group.children.filter(mesh => mesh.name.includes('trim'))
  assert.ok(piers.length)
  for (const cut of track.cuts.filter(c => c.rise < 0)) {
    for (let s = cut.start; s < cut.end; s++) {
      for (const x of [0, CUT_WIDTH - 0.1, 0.1 - CUT_WIDTH]) {
        const p = track.sample(s, x, cut.route)
        ray.set(origin.set(p.x, p.y, p.z), up)
        assert.equal(ray.intersectObjects(piers, false).length, 0, cut.name + ' at ' + s)
      }
    }
  }
  const rotor = group.children.find(m => m.name.includes('Wind rotor'))
  const before = rotor.rotation.z
  update(3, 1 / 60, null)
  assert.notEqual(rotor.rotation.z, before)
})
