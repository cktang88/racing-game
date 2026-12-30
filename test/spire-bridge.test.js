import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS, HALF_WIDTH } from '../shared/track.js'
import { addSpire } from '../client/spire.js'

test('Spire stays land in steel on both ends and clear the curved approaches', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const track = TRACKS.spire
  const group = new T.Group()
  addSpire(group, track, true)
  const mesh = group.getObjectByName('Spire · high crossing')
  const stays = [],
    steel = []
  for (let i = 0; i < mesh.count; i++) {
    const m = new T.Matrix4()
    mesh.getMatrixAt(i, m)
    const { x, z } = new T.Vector3().setFromMatrixScale(m)
    if (x >= 1 && z >= 1) steel.push(m.clone().invert())
  }
  const cables = group.getObjectByName('Spire · cable stays')
  assert.equal(cables.geometry.index.count, 36, 'twelve triangles per stay')
  for (let i = 0; i < cables.count; i++) {
    const m = new T.Matrix4()
    cables.getMatrixAt(i, m)
    const axis = new T.Vector3().setFromMatrixColumn(m, 1)
    assert.ok(Math.abs(axis.y) >= 30 && Math.hypot(axis.x, axis.z) >= 6)
    const end = sign => new T.Vector3(0, sign * Math.sign(axis.y) * 0.5, 0).applyMatrix4(m)
    stays.push([end(-1), end(1)])
  }
  assert.equal(stays.length, 64)
  const box = new T.Box3().setFromCenterAndSize(new T.Vector3(), new T.Vector3(1, 1, 1))
  const p = new T.Vector3()
  const seated = end => steel.some(inv => box.containsPoint(p.copy(end).applyMatrix4(inv)))
  const road = []
  for (let s = 1840; s < 2300; s += 0.5) road.push(track.sample(s))
  for (const [shoe, tower] of stays) {
    assert.ok(seated(shoe), 'stay anchored in the edge bearing')
    assert.ok(seated(tower), 'stay anchored in the pylon')
    // Test the actual chord. Checking just the end points misses the
    // outside of the exit bend, where a cable used to go through the rail.
    for (let i = 0; i <= 128; i++) {
      p.lerpVectors(shoe, tower, i / 128)
      for (const { x, y, z } of road) {
        if (p.y - y > 7 || p.y - y < -1) continue
        assert.ok((p.x - x) ** 2 + (p.z - z) ** 2 > (HALF_WIDTH + 0.75) ** 2, 'clear rail and jump')
      }
    }
  }
  // Each pier starts with its flared foot, then seven more rings.
  const piers = group.getObjectByName('Spire · concrete piers')
  const feet = piers.geometry.attributes.position
  for (let i = 0; i < feet.count; i += 8 * 17) {
    for (let j = 0; j < 17; j++) {
      p.fromBufferAttribute(feet, i + j)
      assert.ok(p.y < group.userData.spireGround(p.x, p.z), 'entire footing seated in the rock')
    }
  }
  // Measure down from the top of the driving envelope so even a steel
  // knee protruding just a few centimetres through the deck is detected.
  const ray = new T.Raycaster(undefined, new T.Vector3(0, -1, 0), 0, 7)
  for (const [crossing, span, step] of [
    [124, 36, 3],
    [1247, 36, 3],
    [2000, 2, 1],
    [2176, 2, 1]
  ]) {
    for (let s = crossing - span; s <= crossing + span; s += step) {
      for (const lane of [-HALF_WIDTH, 0, HALF_WIDTH]) {
        ray.ray.origin.copy(track.sample(s, lane))
        ray.ray.origin.y += 7
        assert.equal(ray.intersectObjects([mesh, piers], false).length, 0, 'clear road at ' + s)
      }
    }
  }
  ray.far = 1.17
  // Both longitudinal girders must touch the slab all the way to the
  // banks, including the span beyond the final cable on the descent.
  for (let s = 1832; s <= 2272; s++) {
    for (const x of [-7, 7]) {
      ray.ray.origin.copy(track.sample(s, x))
      assert.ok(ray.intersectObject(mesh).length, 'girder under the deck at ' + s + ', lane ' + x)
    }
  }
  for (const s of [1832, 1856, 1880, 1936, 2000, 2176, 2240, 2264]) {
    ray.ray.origin.copy(track.sample(s))
    assert.ok(ray.intersectObject(mesh).length, 'pier cap meets the deck at ' + s)
  }
})
