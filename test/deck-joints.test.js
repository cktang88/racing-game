import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { splitStreets, surfaceAt } from '../client/districts.js'
import { ribbons, roadSections } from '../client/ribbons.js'
import { buildDeck } from '../client/road-furniture.js'

for (const track of [TRACKS.caldera, TRACKS.spire]) {
  test(track.name + ' seats one pair of finger joints per steel deck, including the short lanes', () => {
    const scene = new T.Group()
    const { strip, flush } = ribbons(scene, track)
    const loader = { load: () => new T.Texture() }
    function capture(mat, ...args) {
      if (mat.name === 'Bridge finger joints' || (mat.userData.deck === 'steel' && !mat.userData.spill))
        strip(mat, ...args)
    }
    buildDeck(track, capture, false, loader)
    flush()
    const steel = scene.children.find(m => m.material.userData.deck === 'steel')
    const plates = scene.children.filter(m => m.material.name === 'Bridge finger joints')
    assert.equal(plates.length, 1)
    const plate = plates[0]
    assert.ok(plate.geometry.index.count / 3 <= 300)
    assert.ok(plate.material.map.generateMipmaps)

    // The underlying spline rises and rolls away on the approaches.
    // Shoot through the actual triangles so a flat world-space plate
    // would fail near the edges. Loose patches start at +25 mm.
    const ray = new T.Raycaster(undefined, new T.Vector3(0, -1, 0), 0, 0.3)
    for (const section of splitStreets(track, roadSections(track))) {
      if (section.surface !== 'steel') continue
      const { start, end, route, edge } = section
      for (const s of [start + 0.04, start + 0.68, end - 0.68, end - 0.04]) {
        for (const x of [edge(-1) + 0.1, 0, edge(1) - 0.1]) {
          ray.ray.origin.copy(track.sample(s, x, route))
          ray.ray.origin.y += 0.12
          const bed = ray.intersectObject(steel)[0]
          const joint = ray.intersectObject(plate)[0]
          assert.ok(bed && joint, 'seated at ' + s + ' m, offset ' + x)
          assert.ok(Math.abs(bed.distance - joint.distance - 0.014) < 0.001)
        }
      }
    }
  })

  test(track.name + ' carries loose ground onto the steel without filling the joints', () => {
    const dust = []
    function capture(mat, left, right, y, z, from, to, repeats, step, route, road, panel) {
      if (!mat.userData.spill || surfaceAt(track, (from + to) / 2) !== 'steel') return
      assert.equal(route, 0)
      assert.ok(road && y < 0.025 && z < 0.025)
      dust.push({ from, to, panel, mat })
    }
    const pave = buildDeck(track, capture, true, { load: () => new T.Texture() })
    const spans = splitStreets(track, roadSections(track)).filter(s => !s.route && s.surface === 'steel')
    assert.equal(dust.length, 2 * spans.length)
    for (const { start, end } of spans) {
      const entry = dust.find(d => d.from === start + 0.72)
      const exit = dust.find(d => d.to === end - 0.72)
      assert.equal(entry.mat.map, pave(surfaceAt(track, start - 0.01)).map)
      assert.equal(exit.mat.map, pave(surfaceAt(track, end)).map)
      assert.equal(entry.mat.alphaMap, exit.mat.alphaMap)
      assert.ok(entry.to < exit.from)
      assert.ok(entry.panel[2] > 0 && entry.panel[3] === 1)
      assert.ok(exit.panel[2] === 1 && exit.panel[3] > 0)
    }
  })
}
