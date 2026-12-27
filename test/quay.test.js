import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { addQuay, onQuay, quay, railLines } from '../client/nami-quay.js'
import { TRACKS } from '../shared/track.js'

test('the quay top carries a single aligned atlas and shares road grain at metre scale', () => {
  const group = new T.Group()
  const asphalt = new T.MeshStandardMaterial({
    name: 'Wet asphalt',
    normalMap: new T.Texture(),
    roughnessMap: new T.Texture()
  })
  group.add(new T.Mesh(new T.BufferGeometry(), asphalt))
  const surface = addQuay(group, new T.Texture())
  assert.equal(surface.material.normalMap, asphalt.normalMap)
  assert.equal(surface.material.roughnessMap, asphalt.roughnessMap)
  assert.equal(surface.material.map.channel, 1)
  assert.equal(surface.material.map, surface.material.emissiveMap)
  const { uv, uv1, position } = surface.geometry.attributes
  assert.equal(uv.count, 4)
  for (let i = 0; i < uv.count; i++) {
    assert.ok(Math.abs(position.getX(i) - quay.w * (uv1.getX(i) - 0.5)) < 1e-4)
    assert.ok(Math.abs(position.getZ(i) - quay.d * (0.5 - uv1.getY(i))) < 1e-4)
    assert.ok(Math.abs(18 * uv.getX(i) - quay.w * uv1.getX(i)) < 1e-4)
    assert.ok(Math.abs(18 * uv.getY(i) - quay.d * uv1.getY(i)) < 1e-4)
  }
  for (const [x, z, u, v] of railLines) {
    assert.ok(onQuay(x, z, 1))
    assert.ok(onQuay(u, v, 1))
    assert.ok((x === u) !== (z === v))
  }
})

test('the port stays below both roads even at the lowest point of the shortcut', () => {
  const track = TRACKS.nami
  let inspected = 0
  for (let s = 0; s < track.length; s += 0.5) {
    const cut = track.branch(s)
    for (const route of cut ? [0, cut.route] : [0]) {
      const p = track.sample(s, 0, route)
      if (!onQuay(p.x, p.z)) continue
      inspected++
      assert.ok(p.y - 1.17 > quay.y + 2.3)
    }
  }
  assert.ok(inspected > 700)
})
