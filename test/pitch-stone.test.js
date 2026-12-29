import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { pitchStone } from '../client/breach.js'
import { siegeSteps } from '../client/vale-siege.js'
import { villageBatch } from '../client/hamlet.js'
import { finishBuild } from '../client/build-steps.js'
import { TRACKS } from '../shared/track.js'

test('pitch stones have a weathered silhouette, mipmapped relief and no hot seams pinched at the poles', () => {
  for (const software of [true, false]) {
    const { geometry, material } = pitchStone(software)
    const p = geometry.attributes.position
    const radii = Array.from({ length: p.count }, (_, i) =>
      new T.Vector3().fromBufferAttribute(p, i).length()
    )
    assert.ok(Math.max(...radii) - Math.min(...radii) > 0.12)
    const triangles = geometry.index.count / 3
    assert.ok(triangles > 500 && triangles <= (software ? 600 : 1700))
    for (const map of [material.map, material.normalMap, material.emissiveMap]) {
      assert.ok(map.generateMipmaps)
      assert.equal(map.minFilter, T.LinearMipmapLinearFilter)
    }
    const { data, width } = material.emissiveMap.image
    const heat = data.filter((_, i) => i % 4 === 0)
    assert.ok(heat.some(v => v > 120))
    assert.ok(heat.slice(0, width).every(v => v === 0))
    assert.ok(heat.slice(-width).every(v => v === 0))
  }
})

test('both sides share the projectile and flame assets, and off-screen shots vanish', t => {
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => delete globalThis.document)
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group(),
    track = TRACKS.vale
  const effects = finishBuild(siegeSteps(group, track, villageBatch(group, true), true))
  const pool = n => group.getObjectByName('Bellfort · ' + n)
  const shells = pool('siege stones'),
    missiles = pool('trebuchet missiles'),
    sparks = pool('firebrands')
  assert.equal(shells.material, missiles.material)
  assert.equal(shells.geometry, missiles.geometry)
  assert.equal(sparks.material.map, pool('burning pitch').material.map)
  assert.ok(sparks.material.transparent && !sparks.material.depthWrite)
  const camera = new T.PerspectiveCamera()
  const me = { s: 924, id: 'chase' }
  camera.position.copy(track.sample(me.s))
  effects(1, camera, true, me)
  for (const pool of [shells, missiles, sparks]) assert.ok(pool.visible && pool.count > 0, pool.name)
  effects(1, camera, true, me, { intersectsSphere: () => false })
  for (const pool of [shells, missiles, sparks]) assert.ok(!pool.visible && pool.count === 0, pool.name)
})
