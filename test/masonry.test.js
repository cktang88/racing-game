import { test } from 'node:test'
import assert from 'node:assert/strict'
import { masonryChart, frame } from '../client/lido-batch.js'

test('stone courses remain level and one tile spans three metres through a full turn', () => {
  for (let i = 0; i < 72; i++) {
    const p = frame([539, 15, -450], (Math.PI * i) / 36)
    const wall = [p(0, 0), p(3, 0), p(3, 6), p(0, 6)]
    const [u, v, x, y, a, b] = masonryChart(wall)
    assert.ok(Math.abs(Math.abs(x - u) - 1) < 1e-9)
    assert.ok(Math.abs(x - a) < 1e-9 && Math.abs(v - y) < 1e-9)
    assert.ok(Math.abs(b - v - 2) < 1e-9)
    assert.ok(
      masonryChart([wall[1], wall[2], p(6, 0)]).every((n, j) => j > 3 || Math.abs(n - [x, y, a, b][j]) < 1e-9)
    )
    const roof = masonryChart([p(0, 0), p(3, 0), p(3, 4, 3), p(0, 4, 3)])
    assert.ok(Math.abs(Math.hypot(roof[4] - roof[2], roof[5] - roof[3]) - 5 / 3) < 1e-9)
  }
})

import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { splitStreets } from '../client/districts.js'
import { paving } from '../client/pavement.js'
import { stoneJoins } from '../client/stone-joins.js'
import { roadSections, ribbons } from '../client/ribbons.js'

for (const track of [TRACKS.delta, TRACKS.vale]) {
  test(track.name + ' joins stone and earth without stretching the scan or its wear map', () => {
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    const pave = paving(track, false, { load: () => new T.Texture() })
    const join = stoneJoins(track, strip, pave, new T.MeshStandardMaterial())
    for (const section of splitStreets(track, roadSections(track))) {
      assert.ok(['basalt', 'piazza', 'quayside', 'pier', 'arena'].includes(section.surface))
      join(section)
    }
    flush()
    const sand = pave('arena')
    const { geometry, material } = group.children.find(m => m.material.userData.spill)
    for (const key of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'wearMap']) {
      assert.ok(sand[key])
      assert.equal(material[key], sand[key])
    }
    assert.equal(material.alphaMap.channel, 1)
    const { uv1, uv, wearUV } = geometry.attributes
    assert.equal(uv1.count, uv.count)
    assert.equal(wearUV.count, uv.count)
    assert.equal(Math.min(...uv1.array), 0)
    assert.equal(Math.max(...uv1.array), 1)
    assert.ok(uv.array.every(Number.isFinite))
    assert.ok(group.children.some(m => m.material.name === 'Stone sill'))
  })
}

for (const track of [TRACKS.lido, TRACKS.spire, TRACKS.caldera]) {
  test(track.name + ' feathers worn paving using a single indexed batch and the existing scan', () => {
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    const source = new T.MeshPhysicalMaterial({ map: new T.Texture() })
    source.wearMap = new T.Texture()
    const join = stoneJoins(track, strip, () => source)
    for (const section of splitStreets(track, roadSections(track))) join(section)
    flush()
    assert.equal(group.children.length, 1)
    const { material, geometry } = group.children[0]
    assert.equal(material.map, source.map)
    assert.equal(material.wearMap, source.wearMap)
    assert.equal(material.depthWrite, false)
    const { uv, uv1, wearUV } = geometry.attributes
    assert.equal(uv.count, uv1.count)
    assert.equal(uv.count, wearUV.count)
    assert.ok(uv1.array.every(n => n >= 0 && n <= 1))
    assert.ok(wearUV.array.every(n => n >= 0 && n <= 1))
  })
}
