import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { finishBuild } from '../client/build-steps.js'
import { junctionSteps } from '../client/median.js'
import { attenuators } from '../client/attenuators.js'
import { TRACKS } from '../shared/track.js'
import { splitStreets, surfaceAt } from '../client/districts.js'
import { roadSections } from '../client/ribbons.js'
import { roadSetting, districtSetting } from '../client/road-setting.js'

test('roadside styling follows the actual district through both sides of every fork and the lap seam', () => {
  for (const [id, track] of Object.entries(TRACKS)) {
    for (const { start, end, route, id: name } of splitStreets(track, roadSections(track))) {
      const style = districtSetting(id, name)
      for (const s of [start + 0.01, end - 0.01, start + 0.01 + track.length, end - 0.01 - track.length]) {
        assert.equal(roadSetting(track, s, route), style, id + ' at ' + s)
      }
      if (id !== 'lido')
        assert.equal(
          style,
          { delta: 'roman', vale: 'medieval', spire: 'wild', caldera: 'volcanic', nami: null }[id]
        )
    }
  }
  const track = TRACKS.lido
  // Walk the entire coast, both marina approaches and all three shortcuts.
  for (let s = 0; s < track.length; s += 0.25) {
    const coast = s >= 134 && s < 2660
    assert.equal(roadSetting(track, s), coast ? 'beach' : null)
    if (coast) assert.notEqual(surfaceAt(track, s), 'asphalt')
  }
  for (const cut of track.cuts) {
    for (let s = cut.start; s <= cut.end; s += 0.25) {
      assert.equal(roadSetting(track, s, cut.route), 'beach')
      assert.equal(surfaceAt(track, s, cut.route), cut.route === 3 ? 'piazza' : 'pier')
    }
  }
  assert.equal(roadSetting(track, 720), 'beach')
  assert.equal(roadSetting(track, 883), 'beach')
  assert.equal(roadSetting(track, 350, 1), 'beach')
  assert.equal(roadSetting(track, 1988), 'beach')
  assert.equal(roadSetting(track, 1988, 3), 'beach')
  assert.equal(roadSetting(track, track.cuts[2].start - 41), 'beach')
  assert.equal(roadSetting(track, 90), null)
})

test('only Nami uses painted highway splits, hazard lamps or crash cushions', t => {
  const old = globalThis.document
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  for (const track of Object.values(TRACKS)) {
    const paved = track.id === 'nami' ? track.cuts : []
    const strips = []
    const line = finishBuild(junctionSteps(track, (mat, a, b, l, r, start, end) => strips.push([start, end])))
    assert.equal(strips.length, 5 * paved.length)
    assert.equal(!!line, !!paved.length)
    for (const [start, end] of strips) {
      assert.ok(paved.some(cut => start >= cut.start - 23 && end <= cut.end + 12))
      for (const at of [start, (start + end) / 2, end - 0.01]) assert.equal(roadSetting(track, at), null)
    }
    const scene = new Group()
    attenuators(scene, track)
    for (const name of ['Impact absorbers', 'Divergence lamps'])
      assert.equal(scene.getObjectByName(name)?.count ?? 0, paved.length)
    const post = scene.getObjectByName('Fork marker')
    assert.equal(post?.count ?? 0, track.cuts.length - paved.length)
    if (!post) continue
    assert.equal(post.material.metalness, 0)
    assert.equal(post.material.emissive.getHex(), 0)
    const p = post.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      // Only the bearing logs span the saddle, entirely below the lane.
      assert.ok(Math.abs(p.getX(i)) < (p.getY(i) < -0.03 ? 0.96 : 0.38))
      assert.ok(p.getZ(i) < 0.08 && p.getZ(i) > -2.5)
    }
  }
})
