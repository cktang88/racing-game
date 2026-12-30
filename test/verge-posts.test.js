import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { railProfile } from '../client/barriers.js'
import { splitStreets } from '../client/districts.js'
import { medianProfile } from '../client/median.js'
import { dividerRoom, roadSections } from '../client/ribbons.js'
import { vergePosts } from '../client/verge-posts.js'

test('oak uprights support the whole raised fence along both sides of a fork', () => {
  for (const track of Object.values(TRACKS)) {
    for (const section of splitStreets(track, roadSections(track))) {
      const { id, cut, rail, start, end, route } = section
      const profile = railProfile(track, rail, id)
      if (!profile.split || !cut) continue
      // Compress the stations to keep all instances inside the culling range.
      const scene = new T.Group()
      const cull = []
      const sample = (s, x) => ({ x, y: 0, z: (start - s) / 2, heading: 0 })
      const posts = vergePosts(scene, { sample }, new T.MeshLambertMaterial(), cull)
      posts.place(section, profile)
      posts.flush()
      cull[0](new T.PerspectiveCamera())
      const mesh = scene.children[0]
      const matrix = new T.Matrix4()
      const side = route ? -cut.side : cut.side
      const { leg, pitch } = profile
      const tag = track.id + ' ' + id + ' at ' + start
      let previous = Math.max(start, cut.start + 10.7)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        if (Math.sign(matrix.elements[12]) !== side) continue
        const s = start - matrix.elements[14] * 2
        assert.ok(s - previous <= pitch + 0.001, tag + ' unsupported until ' + s)
        assert.ok(medianProfile(cut, s).rail >= 0.97, tag + ' in fork entrance')
        const width = new T.Vector3().setFromMatrixScale(matrix).x
        assert.ok(Math.abs(width - Math.min(leg, dividerRoom(cut, s) / 4)) < 0.001, tag)
        previous = s
      }
      assert.ok(Math.min(end, cut.end - 10.7) - previous <= pitch + 0.001, tag + ' unsupported tail')
    }
  }
})
