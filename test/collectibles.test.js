import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { ITEMS } from '../shared/items.js'
import { TRACKS } from '../shared/track.js'
import { createCollectibleLibrary, animatePickup } from '../client/collectible-models.js'
import { collectibleStand } from '../client/collectibles.js'

test('each item has a full 3D model, lights and a corresponding WebP portrait', async () => {
  const library = createCollectibleLibrary()
  const hulls = new Set()
  for (const type of Object.keys(ITEMS)) {
    const object = library.create(type)
    let triangles = 0,
      lit = 0
    object.traverse(o => {
      assert.equal(!!o.isSprite, false)
      if (!o.isMesh) return
      const { attributes, index } = o.geometry
      if (o.material.isMeshBasicMaterial) lit++
      triangles += index.count / 3
      for (const attr of Object.values(attributes)) assert.ok(attr.array.every(Number.isFinite), type)
      assert.equal(attributes.normal.count, attributes.uv.count)
      assert.equal(attributes.position.count, attributes.color.count)
      assert.ok(index.array.every(i => i < attributes.position.count))
    })
    assert.ok(triangles > 1000 && triangles < 12000, type)
    assert.ok(lit > 0, type)
    const before = object.children[1].geometry
    hulls.add(before)
    const duplicate = library.create(type)
    assert.equal(duplicate.children[1].geometry, before)
    assert.notEqual(duplicate.children[0], object.children[0])
    animatePickup(object, type, 1.37)
    const bounds = new T.Box3().setFromObject(object, true).getSize(new T.Vector3())
    assert.ok(Math.min(bounds.x, bounds.y, bounds.z) > 0.42, type)
    const icon = await readFile(new URL('../public/items/' + type + '.webp', import.meta.url))
    assert.equal(icon.toString('ascii', 8, 12), 'WEBP')
  }
  assert.equal(hulls.size, Object.keys(ITEMS).length)
})

test('the induction pad and rotating model follow each course without filling the screen', () => {
  const stands = collectibleStand()
  for (const track of Object.values(TRACKS)) {
    for (const [id, type] of Object.keys(ITEMS).entries()) {
      const item = { id, type }
      const p = track.sample(170 + id * 44)
      const bay = stands.create(item, p)
      for (const fov of [51, 68, 77]) {
        for (const d of [0, 3, 20, 55, 120]) {
          const size = stands.update(bay, item, id + d / 100, d, fov)
          const ratio = size / ((d + 7) * Math.tan((fov * Math.PI) / 360))
          assert.ok(ratio <= 0.112)
          assert.equal(bay.children[2].visible, d < 58)
        }
      }
    }
  }
})
