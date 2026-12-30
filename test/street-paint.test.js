import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { pickupRows } from '../shared/course.js'
import { padSpan } from '../shared/surfaces.js'
import { ribbons, roadSections } from '../client/ribbons.js'
import { splitStreets } from '../client/districts.js'
import { districtSetting, roadSetting } from '../client/road-setting.js'
import { streetStamps, streetMarkings, streetPaintPath } from '../client/street-paint.js'

for (const track of Object.values(TRACKS)) {
  if (['lido', 'caldera', 'spire'].includes(track.id)) {
    test(track.name + ' omits the highway lettering atlas and lane paint entirely', () => {
      const starter = JSON.parse(readFileSync(`public/first/${track.id}.json`))
      assert.ok(!Object.hasOwn(starter, streetPaintPath(track.id)))
      assert.deepEqual(streetStamps(track), [])
      const mark = streetMarkings(track, () => assert.fail('unexpected paint strip'), {
        load() { assert.fail('unexpected paint texture') }
      })
      for (const section of splitStreets(track, roadSections(track))) mark(section)
    })
    continue
  }
  test(track.name + ' lettering leaves fork arrows and pickups clear', () => {
    const stamps = streetStamps(track)
    assert.deepEqual(new Set(stamps.map(([, n]) => n)), new Set([0, 1, 2]))
    for (const [s] of stamps) {
      for (const at of [s - 4, s, s + 4]) assert.notEqual(roadSetting(track, at), 'beach')
      assert.ok(s > 36 && s < track.length - 46)
      assert.ok(track.cuts.every(cut => s <= cut.start - 30 || s >= cut.end + 18))
      assert.ok(pickupRows[track.id].every(row => Math.abs(s - row) >= 12))
      assert.ok(track.pads.every(pad => Math.abs(s - pad.s) >= padSpan(pad) + 6))
      assert.ok(stamps.every(([at]) => s === at || Math.abs(at - s) > 8))
    }
  })
  test(track.name + ' draws all local lane paint in one pass with a starter texture', () => {
    const path = streetPaintPath(track.id)
    assert.ok(statSync('public' + path).size < 155000)
    const preview = JSON.parse(readFileSync(`public/first/${track.id}.json`))
    assert.equal(Buffer.from(preview[path], 'base64').toString('ascii', 8, 12), 'WEBP')
    const scene = new T.Group()
    const { strip, flush } = ribbons(scene, track)
    let count = 0
    const mark = streetMarkings(track, (...args) => {
      count++
      return strip(...args)
    }, {
      load(url) {
        assert.equal(url, path)
        return new T.Texture()
      }
    })
    for (const section of splitStreets(track, roadSections(track))) {
      const before = count
      mark(section)
      if (districtSetting(track.id, section.id)) assert.equal(count, before)
    }
    flush()
    assert.equal(scene.children.length, 1)
    const [{ geometry, material, receiveShadow }] = scene.children
    assert.ok(receiveShadow && material.forceSinglePass && material.transparent && !material.depthWrite)
    const { position, uv } = geometry.attributes
    assert.equal(position.count, uv.count)
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(uv.array.every(Number.isFinite))
    // A broad decal receives the light at the middle of the street too.
    assert.ok(Math.abs(uv.getX(3) - 0.75) < 1e-6)
    assert.ok(uv.getX(0) < uv.getX(3) && uv.getX(3) < uv.getX(6))
    assert.equal(uv.getY(0), uv.getY(6))
  })
}
