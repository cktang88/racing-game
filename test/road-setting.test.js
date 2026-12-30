import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { splitStreets } from '../client/districts.js'
import { roadSections } from '../client/ribbons.js'
import { roadSetting, districtSetting } from '../client/road-setting.js'

test('roadside styling follows the actual district through both sides of every fork and the lap seam', () => {
  for (const [id, track] of Object.entries(TRACKS)) {
    for (const { start, end, route, id: name } of splitStreets(track, roadSections(track))) {
      const style = districtSetting(id, name)
      for (const s of [start + .01, end - .01, start + .01 + track.length, end - .01 - track.length]) {
        assert.equal(roadSetting(track, s, route), style, id + ' at ' + s)
      }
      if (id !== 'lido') assert.equal(style, { delta: 'roman', vale: 'medieval', spire: 'wild', caldera: 'volcanic', nami: null }[id])
    }
  }
  const track = TRACKS.lido
  assert.equal(roadSetting(track, 656), 'beach')
  assert.equal(roadSetting(track, 720), 'beach')
  assert.equal(roadSetting(track, 883), 'beach')
  assert.equal(roadSetting(track, 350, 1), 'beach')
  assert.equal(roadSetting(track, 1988), 'beach')
  assert.equal(roadSetting(track, 1988, 3), 'beach')
  assert.equal(roadSetting(track, track.cuts[2].start - 41), 'beach')
  assert.equal(roadSetting(track, 90), null)
})
