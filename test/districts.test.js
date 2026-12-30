import { courseKit } from '../client/course-kit.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { roadSections, ribbons } from '../client/ribbons.js'
import { splitStreets, tilesFor, surfaceAt, scanPath } from '../client/districts.js'
import { paving } from '../client/pavement.js'

for (const track of Object.values(TRACKS)) {
  test(track.name + ' has continuous districts, independent shortcuts and small fallback scans', async () => {
    const spans = splitStreets(track, roadSections(track))
    const tiles = tilesFor(track.id)
    assert.ok(tiles.length >= 4)
    const mains = spans.filter(s => !s.route)
    assert.equal(mains[0].start, 0)
    assert.equal(mains.at(-1).end, track.length)
    for (let i = 1; i < mains.length; i++) assert.equal(mains[i].start, mains[i - 1].end)
    for (const { start, end, route, surface } of spans) {
      assert.ok(end > start)
      for (const station of [start + 0.01, end - 0.01, 0.5 * (start + end)]) {
        assert.equal(surfaceAt(track, station, route), surface)
        assert.equal(surfaceAt(track, station + track.length, route), surface)
      }
      if (route) {
        assert.equal(start, track.cuts[route - 1].start)
        assert.equal(end, track.cuts[route - 1].end)
        assert.notEqual(surface, surfaceAt(track, (start + end) * 0.5, 0))
      }
    }
    const mini = JSON.parse(await readFile(new URL('../public/first/' + courseKit(track.id) + '.json', import.meta.url)))
    let weight = 0
    for (const surface of tiles)
      for (const pass of ['diff', 'orm', 'normal']) {
        const path = scanPath(surface, pass)
        const file = await readFile(new URL('../public' + path, import.meta.url))
        weight += file.length
        assert.equal(file.toString('ascii', 8, 12), 'WEBP')
        assert.equal(Buffer.from(mini[path], 'base64').toString('ascii', 8, 12), 'WEBP')
      }
    assert.ok(weight < 900000)
  })
  test(track.name + ' shares tyre wear and batches all spans with the same paving', t => {
    const previous = globalThis.document
    t.after(() => {
      if (previous) globalThis.document = previous
      else delete globalThis.document
    })
    const brush = new Proxy({}, { get: () => () => brush })
    globalThis.document = { createElement: () => ({ getContext: () => brush }) }
    const loader = { load: () => new T.Texture() }
    const material = paving(track, false, loader)
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    for (const { start, end, route, edge, surface } of splitStreets(track, roadSections(track))) {
      const m = material(surface)
      assert.equal(m.wearMap, material('asphalt').wearMap)
      if (surface !== 'asphalt') {
        assert.ok(m.normalMap.repeat.equals(m.map.repeat))
        assert.ok(m.aoMap.repeat.equals(m.map.repeat))
        assert.equal(m.metalnessMap, surface === 'steel' ? m.aoMap : null)
      }
      strip(m, edge(-1), edge(1), 0, 0, start, end, 1, 1.2, route, true)
    }
    flush()
    assert.equal(group.children.length, new Set(splitStreets(track, roadSections(track)).map(section => section.surface)).size)
    for (const { geometry: g } of group.children) {
      assert.equal(g.attributes.wearUV.count, g.attributes.position.count)
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite))
    }
  })
}

test('Lido leaves the town paving for sand below the cable cars, with clear edges on each lap', () => {
  const track = TRACKS.lido
  for (const lap of [0, 1, 3]) {
    const material = s => surfaceAt(track, lap * track.length + s, 0)
    assert.equal(material(713.99), 'piazza')
    assert.equal(material(714), 'beach')
    assert.equal(material(857.99), 'beach')
    assert.equal(material(858), 'quayside')
  }
})

test('unsealed and period roads have no asphalt deck or painted asphalt texture', () => {
  for (const id of ['spire', 'caldera', 'vale', 'delta']) {
    const track = TRACKS[id]
    const paths = new Set()
    const material = paving(track, false, { load(path) { paths.add(path); return new T.Texture() } })
    for (const section of splitStreets(track, roadSections(track))) {
      assert.notEqual(section.surface, 'asphalt')
      assert.notEqual(material(section.surface).name, 'Asphalt')
    }
    assert.ok(!paths.has('/road/aggregate.webp'))
  }
})
