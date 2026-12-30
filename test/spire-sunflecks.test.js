import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { finishBuild } from '../client/build-steps.js'
import { SPIRE_SUN } from '../client/daylight.js'
import { frondLight, sunflecks } from '../client/spire-sunflecks.js'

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
    const material = deck === 'gravel' ? new T.MeshLambertMaterial() : new T.MeshStandardMaterial()
    const mesh = new T.Mesh(new T.BufferGeometry(), material)
    mesh.material.userData.deck = deck
    mesh.geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    mesh.geometry.setIndex(Array.from({ length: pos.length / 3 }, (_, i) => i))
    group.add(mesh)
    return mesh
  }
  const road = layer('gravel', 0)
  const verge = layer('forest', 3)
  const duff = layer('duff', 0)
  duff.name = 'Spire · redwood duff'
  const fern = layer('fern', 0)
  const colours = new Uint8Array(fern.geometry.attributes.position.count * 3)
  fern.geometry.setAttribute('color', new T.BufferAttribute(colours, 3, true))
  for (const compact of [true, false]) {
    const air = finishBuild(sunflecks(group, { cover: () => 0 }, compact))
    colours.fill(96)
    finishBuild(frondLight(group, fern.material))
    const map = road.material.lightMap
    assert.equal(map, verge.material.lightMap)
    assert.ok(road.material.lightMapIntensity < verge.material.lightMapIntensity)
    assert.equal(map.channel, 2)
    assert.ok(map.image.data.byteLength < (compact ? 1 : 4) * 1024 ** 2)
    const a = road.geometry.attributes.uv2,
      b = verge.geometry.attributes.uv2
    let bright = 0,
      dark = 0,
      open = 0,
      blocked = 0
    for (let i = 0; i < a.count; i++) {
      const point = new T.Vector3().fromBufferAttribute(road.geometry.attributes.position, i)
      const gap = air(point.x, point.y, point.z)
      point.addScaledVector(sun, 37)
      assert.ok(Math.abs(gap - air(point.x, point.y, point.z)) < 1e-8)
      if (gap > 0.8) open++
      if (gap < 0.1) blocked++
      assert.ok(Math.abs(a.getX(i) - b.getX(i)) < 1e-6)
      assert.ok(Math.abs(a.getY(i) - b.getY(i)) < 1e-6)
      const { width, height, data } = map.image
      const p = 4 * (Math.floor(a.getX(i) * width) + Math.floor(a.getY(i) * height) * width)
      if (data[p] > 160) {
        assert.ok(data[p] > data[p + 1] && data[p + 1] > data[p + 2])
        assert.ok(colours[3 * i] > colours[3 * i + 1] && colours[3 * i + 1] > colours[3 * i + 2])
        bright++
      }
      if (data[p] < 35) dark++
    }
    assert.ok(bright > 20 && dark > 20)
    assert.ok(open > 20 && blocked > 20)
    const shade = finishBuild(sunflecks(group, { cover: () => 1 }, compact))
    const p = TRACKS.spire.sample(480)
    assert.equal(shade(p.x, p.y + 5, p.z), 0)
    assert.ok(!road.material.lightMap.image.data.some(Boolean))
    colours.fill(96)
    finishBuild(frondLight(group, fern.material))
    assert.ok(colours.every(c => c === 96))
  }
})
