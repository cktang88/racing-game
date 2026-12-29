import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { villageBatch } from '../client/hamlet.js'
import { abbey } from '../client/abbey.js'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'

test('Bellfort abbey clears the driving corridor and keeps projected light off the centre line', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const track = TRACKS.vale
  const group = new T.Group()
  const b = villageBatch(group, false)
  finishBuild(abbey(track, b))
  b.finish(track)
  const glass = group.children.filter(m => m.name.includes('· jewel '))
  const ceiling = group.children.filter(m => m.name.includes('· painted '))
  assert.ok(ceiling.length && [...ceiling, ...glass].every(mesh => mesh.castShadow))
  const spill = group.children.filter(m => m.material.blending === T.AdditiveBlending)
  const shafts = spill.filter(m => m.name.includes('· shafts '))
  assert.ok(glass.length && shafts.length && spill.some(m => m.name.includes('· caustic ')))
  for (const mesh of shafts) {
    // A hard additive edge or writing depth here would cut through the
    // view as the camera crosses a shaft on the outside of the bend.
    assert.ok(!mesh.material.depthWrite && !mesh.material.fog)
    const { color, uv } = mesh.geometry.attributes
    assert.ok(color.array.some(channel => channel > 0))
    for (let i = 0; i < color.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i)
      if (u === 0 || u === 1 || v === 0 || v === 1)
        assert.equal(color.getX(i) + color.getY(i) + color.getZ(i), 0)
    }
  }
  for (const mesh of [...glass, ...spill]) {
    assert.ok(mesh.geometry.attributes.uv.array.every(value => value >= 0 && value <= 1))
  }
  const ray = new T.Raycaster(undefined, new T.Vector3(0, 1, 0), 0, 6)
  for (let s = 3577; s <= 3715; s += 3) {
    for (const lane of [-9, 0, 9]) {
      const { x, y, z } = track.sample(s, lane)
      ray.ray.origin.set(x, y + 0.18, z)
      assert.equal(
        ray.intersectObjects(group.children, false).length,
        0,
        'clearance at ' + s + 'm, lane ' + lane
      )
      if (lane === 0) {
        ray.ray.origin.set(x, y - 0.5, z)
        assert.equal(ray.intersectObjects(spill, false).length, 0, 'light spill at ' + s + 'm')
      }
    }
  }
})
