import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { SPIRE_SUN } from '../client/daylight.js'
import { sunflecks } from '../client/spire-sunflecks.js'

test('Spire projects one fixed canopy through the road and shoulder, respecting full shade', () => {
  const group = new T.Group()
  const sun = new T.Vector3(...SPIRE_SUN).normalize()
  function layer(deck, shift) {
    const pos = []
    for (let s = 455; s <= 525; s++) {
      for (const offset of [-5, 0, 5]) {
        const p = new T.Vector3().copy(TRACKS.spire.sample(s, offset)).addScaledVector(sun, shift)
        pos.push(p.x, p.y, p.z)
      }
    }
    const mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial())
    mesh.material.userData.deck = deck
    mesh.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    mesh.geometry.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i))
    group.add(mesh)
    return mesh
  }
  const road = layer('gravel', 0)
  const verge = layer('forest', 3)
  for (const compact of [true, false]) {
    finishBuild(sunflecks(group, { cover: () => 0 }, compact))
    const map = road.material.lightMap
    assert.equal(map, verge.material.lightMap)
    assert.equal(map.channel, 2)
    assert.ok(map.image.data.byteLength < (compact ? 1 : 4) * 1024 ** 2)
    const a = road.geometry.attributes.uv2,
      b = verge.geometry.attributes.uv2
    let bright = 0,
      dark = 0
    for (let i = 0; i < a.count; i++) {
      assert.ok(Math.abs(a.getX(i) - b.getX(i)) < 1e-6)
      assert.ok(Math.abs(a.getY(i) - b.getY(i)) < 1e-6)
      const { width, height, data } = map.image
      const p = 4 * (Math.floor(a.getX(i) * width) + Math.floor(a.getY(i) * height) * width)
      if (data[p] > 160) {
        assert.ok(data[p] > data[p + 1] && data[p + 1] > data[p + 2])
        bright++
      }
      if (data[p] < 35) dark++
    }
    assert.ok(bright > 20 && dark > 20)
    finishBuild(sunflecks(group, { cover: () => 1 }, compact))
    assert.ok(!road.material.lightMap.image.data.some(Boolean))
  }
})
