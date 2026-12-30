import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { finishBuild } from '../client/build-steps.js'
import { spireBanks } from '../client/spire-banks.js'
import { TRACKS } from '../shared/track.js'

test('Spire bank cells stay local across the boundary of the redwood forest', () => {
  const group = new T.Group()
  const face = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial())
  face.name = 'Spire · north face'
  group.add(face)
  let patches = 0
  const visibility = {
    *registerSteps(mesh, ends) {
      const { attributes, index } = mesh.geometry
      let start = 0
      const point = new T.Vector3()
      for (const end of ends) {
        const box = new T.Box3()
        for (let i = start; i < end; i++)
          box.expandByPoint(point.fromBufferAttribute(attributes.position, index.getX(i)))
        assert.ok(box.max.x - box.min.x < 60 && box.max.z - box.min.z < 60, mesh.name)
        patches++
        start = end
      }
    }
  }
  const ground = () => 0, contour = () => ({ nearest: 0, grade: 0 })
  finishBuild(spireBanks(group, TRACKS.spire, ground, contour, visibility, () => new T.Texture(), false))
  assert.ok(patches > 0)
})
