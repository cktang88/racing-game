import { courseKit } from '../client/course-kit.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { crashRail, railing, railPath, railProfile } from '../client/barriers.js'
import { medianBand } from '../client/median.js'
import { ribbons, roadSections } from '../client/ribbons.js'
import { splitStreets } from '../client/districts.js'
import { buildDeck } from '../client/road-furniture.js'
import { villageBatch } from '../client/hamlet.js'

const loader = { load: () => new T.Texture() }

for (const track of Object.values(TRACKS)) {
  test(track.name + ' has a single batch of four distinct guard rail profiles', async t => {
    const old = globalThis.document
    t.after(() => {
      if (old) globalThis.document = old
      else delete globalThis.document
    })
    const brush = new Proxy({}, { get: () => () => brush })
    globalThis.document = { createElement: () => ({ getContext: () => brush }) }
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    buildDeck(track, strip, false, loader)
    flush()
    if (track.id === 'lido') {
      const deck = new T.Box3().setFromObject(group)
      assert.equal(deck.min.y, 0, 'retaining walls must stop at the projected waterline')
    }
    const trail = group.children.filter(m => m.material.name === 'Weathered timber')
    assert.equal(trail.length, Number(track.id === 'spire' || track.id === 'lido'))
    if (trail.length) {
      const { position, uv } = trail[0].geometry.attributes
      assert.ok(uv.count > 200 && uv.count === position.count)
      assert.ok(position.array.every(Number.isFinite))
      assert.equal(trail[0].material.map.wrapT, T.RepeatWrapping)
      const kit = JSON.parse(
        await readFile(new URL('../public/first/' + courseKit(track.id) + '.json', import.meta.url))
      )
      assert.ok(kit['/road/timber.webp'] && kit['/road/timber-n.webp'])
    }
    if (track.id === 'vale') {
      t.mock.method(T.TextureLoader.prototype, 'load', loader.load)
      const walls = group.children.filter(m => m.material.name === 'Bellfort retaining wall')
      assert.equal(walls.length, 1)
      const { material, geometry } = walls[0]
      const { masonry } = villageBatch(group, false).materials
      assert.equal(material.map, masonry.map)
      assert.equal(material.normalMap, masonry.normalMap)
      const { uv, position } = geometry.attributes
      const p = i => new T.Vector3().fromBufferAttribute(position, i)
      for (let i = 0; i < uv.count; i += 2) {
        assert.equal(uv.getX(i), uv.getX(i + 1), 'stone courses run along the road')
        const depth = p(i).distanceTo(p(i + 1))
        assert.ok(Math.abs(uv.getY(i + 1) - uv.getY(i) + 0.216 * depth) < 0.00005)
      }
    }
    const rails = group.children.filter(o => ['Nami barrier', 'Crash rail'].includes(o.material.name))
    assert.equal(rails.length, 1)
    const { material, geometry } = rails[0]
    assert.equal(material.normalMap.wrapT, T.RepeatWrapping)
    assert.equal(material.roughnessMap, material.metalnessMap)
    assert.equal(material.roughnessMap, material.aoMap)
    const panels = new Set()
    const { uv, position } = geometry.attributes
    for (let j = 0; j < uv.count; j += 2) {
      const a = uv.getX(j),
        b = uv.getX(j + 1)
      assert.ok(a > 0 && b < 1 && b > a)
      assert.equal(Math.floor(4 * a), Math.floor(4 * b))
      panels.add(a)
    }
    assert.equal(panels.size, 12)
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
    const starter = JSON.parse(
      await readFile(new URL('../public/first/' + courseKit(track.id) + '.json', import.meta.url))
    )
    let bytes = 0
    for (const pass of ['diff', 'orm', 'normal']) {
      const url = railPath(track.id, pass)
      const map = await readFile(new URL('../public' + url, import.meta.url))
      assert.equal(map.toString('ascii', 8, 12), 'WEBP')
      bytes += map.length
      assert.equal(Buffer.from(starter[url], 'base64').toString('ascii', 8, 12), 'WEBP')
    }
    assert.ok(bytes < 555000, bytes + ' byte rail set')
  })

  test(track.name + ' retracts every rail cross-section under both overhangs at splits and merges', () => {
    const trim = new T.MeshBasicMaterial()
    const mat = crashRail(track, loader, false)
    const sections = splitStreets(track, roadSections(track)).filter(s => s.cut)
    for (const section of sections) {
      const { start, end, cut, route, rail } = section
      const { wall, top } = railProfile(track, rail, section.id)
      let pieces = 0
      const check = (material, x1, x2, left, right) => {
        pieces++
        for (let s = start; s <= end; s += 0.25) {
          const t = (s - start) / (end - start)
          const d = Math.min(s - cut.start, cut.end - s)
          for (const height of [left(t, s), right(t, s)]) {
            assert.ok(height > 0 && height <= top + 1e-6)
            if (d < 2.6) assert.ok(height <= 0.06)
          }
          if (d === 0) {
            assert.ok(left(t, s) <= 0.0241 && right(t, s) <= 0.0241)
            const x = a => (typeof a === 'function' ? a(s) : a)
            assert.ok(Math.abs(x(x1) - x(x2)) < 1e-6)
          }
        }
      }
      const band = (material, a, b, y, z, size, type, uv) =>
        medianBand(check, section, material, a, b, y, z, size, type, uv, wall)
      railing(track, section, band, mat, trim, true)
      assert.ok(pieces >= 7)
    }
  })
}
