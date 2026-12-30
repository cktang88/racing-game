import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { splitStreets } from '../client/districts.js'
import { roadSections } from '../client/ribbons.js'
import { finishBuild } from '../client/build-steps.js'
import { approachDust } from '../client/approach-dust.js'
import { stoneJoins } from '../client/stone-joins.js'

test('a single sliced fan leaves full coverage at the source and broken wheel marks beyond it', () => {
  const work = approachDust()
  assert.equal(work.next().done, false)
  const first = finishBuild(work)
  const next = finishBuild(approachDust())
  assert.notEqual(first, next)
  assert.equal(first.image.data, next.image.data)
  assert.equal(first.channel, 1)
  const { data, width, height } = first.image
  const row = y => Array.from({ length: width }, (_, x) => data[(y * width + x) * 4 + 1])
  for (let y = 0; y < 4; y++) {
    assert.ok(row(y).every(a => a === 255))
    assert.ok(row(height - 1 - y).every(a => a === 0))
  }
  const lip = row(Math.round(height * 0.21))
  assert.ok(lip.filter(a => a > 211).length > 48)
  assert.ok(lip.filter(a => a < 97).length > 48)
  const tail = row(Math.round(height * 0.59))
  const tracks = tail.filter(a => a > 82).length
  assert.ok(tracks > 10 && tracks < 90)
})

test('clay, salt, beach and farm tracks carry their own scan onto the next deck without crossing a split', () => {
  const cases = {
    caldera: [
      [666, 'hardpan', 1],
      [1252, 'slab', -1],
      [1520, 'hardpan', -1]
    ],
    vale: [
      [615, 'arena', -1],
      [870, 'arena', 1],
      [1810, 'arena', 1]
    ],
    lido: [
      [714, 'beach', -1],
      [858, 'beach', 1]
    ],
    spire: [
      [854, 'gravel', 1],
      [1650, 'hardpan', -1],
      [3590, 'haul', -1],
      [4040, 'haul', 1]
    ],
    delta: [
      [316, 'arena', 1],
      [6010, 'arena', -1]
    ]
  }
  for (const [id, transitions] of Object.entries(cases)) {
    const track = TRACKS[id]
    const maps = new Map()
    const paving = (deck, haul) => {
      const key = haul ? 'haul' : deck
      if (!maps.has(key)) {
        const road = new T.MeshLambertMaterial({ map: new T.Texture() })
        road.wearMap = new T.Texture()
        maps.set(key, road)
      }
      return maps.get(key)
    }
    const deposits = new Map()
    const masks = new Set()
    const strip = (material, left, right, low, high, a, b, repeats, step, route, road, panel) => {
      if (!material.userData.spill) return
      masks.add(material.alphaMap)
      assert.equal(route, 0)
      assert.ok(road && a < b && a >= 0 && b <= track.length)
      assert.equal(material.depthWrite, false)
      for (const cut of track.cuts)
        for (const boundary of [cut.start, cut.end])
          assert.ok(a >= boundary || b <= boundary, id + ' ' + boundary)
      const forward = panel[2] === 0
      deposits.set(forward ? a : b, { material, direction: forward ? 1 : -1, length: b - a })
    }
    const join = stoneJoins(track, strip, paving, new T.MeshLambertMaterial())
    for (const section of splitStreets(track, roadSections(track))) join(section)
    assert.equal(masks.size, 1, id)
    for (const [seam, name, dir] of transitions) {
      const { material, direction, length } = deposits.get(seam)
      assert.equal(direction, dir)
      assert.equal(material.map, maps.get(name).map)
      assert.equal(material.wearMap, maps.get(name).wearMap)
      assert.ok(length > 7 && length < 15)
    }
  }
})
