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
  // The three coastal sections include both storm walls and the flying boat.
  for (const [from, to] of [[134, 1032], [1210, 2260], [2418, 2660]]) {
    for (let s = from; s < to; s += 0.5) {
      assert.equal(roadSetting(track, s), 'beach')
      assert.notEqual(surfaceAt(track, s), 'asphalt')
    }
    assert.equal(roadSetting(track, from - 0.01), null)
    assert.equal(roadSetting(track, to), null)
  }
  assert.equal(roadSetting(track, 1032), null)
  assert.equal(roadSetting(track, 720), 'beach')
  assert.equal(roadSetting(track, 883), 'beach')
  assert.equal(roadSetting(track, 350, 1), 'beach')
  assert.equal(roadSetting(track, 1988), 'beach')
  assert.equal(roadSetting(track, 1988, 3), 'beach')
  assert.equal(roadSetting(track, track.cuts[2].start - 41), 'beach')
  assert.equal(roadSetting(track, 90), null)
})

test('only the marina and Nami use painted highway splits, hazard lamps or crash cushions', t => {
  const old = globalThis.document
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  for (const track of Object.values(TRACKS)) {
    const paved = track.id === 'lido' ? [track.cuts[1]] : track.id === 'nami' ? track.cuts : []
    const strips = []
    const line = finishBuild(junctionSteps(track, (mat, a, b, l, r, start, end) => strips.push([start, end])))
    assert.equal(strips.length, (track.id === 'lido' ? 4 : 5) * paved.length)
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
