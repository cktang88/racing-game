import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { ribbons, roadSections } from '../client/ribbons.js'

for (const track of Object.values(TRACKS))
  test(track.name + ' keeps visible asphalt across bends, forks and the lap line', () => {
    const scene = new T.Group(),
      material = new T.MeshBasicMaterial()
    const { strip, flush } = ribbons(scene, track)
    for (const { start, end, edge, route } of roadSections(track))
      strip(material, edge(-1), edge(1), 0, 0, start, end, 1, 1.2, route, true)
    flush()
    const [mesh] = scene.children,
      g = mesh.geometry,
      { position } = g.attributes
    const full = g.index.array.slice()
    const cells = []
    const p = new T.Vector3()
    for (let i = 0; i < full.length; i += 6) {
      const box = new T.Box3()
      for (let j = 0; j < 6; j++) box.expandByPoint(p.fromBufferAttribute(position, full[i + j]))
      cells.push(box)
    }
    const view = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
    const lens = new T.Frustum()
    let saved = 0,
      maximum = 0
    for (let n = 0; n < 54; n++) {
      const branch = n > 39 ? track.cuts[n % track.cuts.length] : null
      const s = branch
        ? branch.start + ((n - 40) / 14) * (branch.end - branch.start)
        : (n / 40) * track.length
      const here = track.sample(s, 0, branch?.route ?? 0),
        ahead = track.sample(s + 12, 0, branch?.route ?? 0)
      view.aspect = n % 2 ? 16 / 9 : 9 / 18
      view.position.set(here.x, here.y + 3, here.z)
      view.lookAt(ahead.x, ahead.y + 0.8, ahead.z)
      view.updateProjectionMatrix()
      scene.userData.cullRoad(view)
      lens.setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
      )
      const version = g.index.version
      scene.userData.cullRoad(view)
      assert.equal(g.index.version, version)
      const visible = g.index.array.subarray(0, g.drawRange.count)
      assert.equal(visible.length % 6, 0)
      saved += full.length - visible.length
      maximum += full.length
      let to = 0
      for (let i = 0; i < full.length; i += 6) {
        if (full[i] === visible[to]) {
          for (let j = 0; j < 6; j++) if (full[i + j] !== visible[to + j]) assert.fail('altered indices')
          to += 6
        } else if (lens.intersectsBox(cells[i / 6])) assert.fail('removed visible quad at ' + s)
      }
      assert.equal(to, visible.length)
    }
    assert.ok(saved > maximum * 0.28)
    scene.userData.cullRoad(null)
    assert.equal(mesh.visible, true)
    assert.deepEqual(g.index.array, full)
  })
