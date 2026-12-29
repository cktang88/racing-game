import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { addSpire } from '../client/spire.js'
import { addLandmarkSteps } from '../client/spire-landmarks.js'
import { finishBuild } from '../client/build-steps.js'

test('Spire shares its branch atlas and uploads only the roadside tree positions', t => {
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const track = TRACKS.spire
  for (const software of [true, false]) {
    const group = new T.Group()
    const update = addSpire(group, track, software)
    finishBuild(addLandmarkSteps(group, track, software))
    const ground = group.userData.spireGround
    for (let s = 530; s < 812; s += 2) {
      const bank = track.sample(s, -24)
      assert.ok(Math.abs(ground(bank.x, bank.z) - bank.y) < 5, 'planting bench at ' + s)
      for (const x of [-10, 0, 10]) {
        const p = track.sample(s, x)
        assert.ok(ground(p.x, p.z) < p.y, 'clear carriageway at ' + s)
      }
    }
    const trees = group.children.filter(mesh => mesh.name === 'Spire · subalpine firs')
    const boughs = group.children.filter(mesh => mesh.name.includes('· leaf '))
    assert.ok(trees.length && boughs.length)
    const atlas = trees[0].material.map
    assert.ok(boughs.every(m => m.material.map === atlas))
    let fans = 0
    for (const mesh of [...trees, ...boughs]) {
      const { uv } = mesh.geometry.attributes
      for (let i = 0; i < uv.count; i++) {
        if (uv.getX(i) <= 0.75) continue
        assert.notEqual(mesh.material, trees[0].material)
        fans++
      }
    }
    assert.ok(fans > 0)
    const camera = new T.PerspectiveCamera()
    camera.position.copy(track.sample(550))
    update(0, 0, camera)
    camera.position.copy(track.sample(555))
    update(0.1, 0.1, camera)
    let updated = 0,
      total = 0
    for (const tree of trees) {
      const pos = tree.geometry.attributes.position
      if (pos.usage !== T.StreamDrawUsage) continue
      assert.equal(pos.updateRanges.length, 1)
      const [{ start, count }] = pos.updateRanges
      assert.equal(start, 0)
      assert.equal(count % 12, 0)
      updated += count
      total += pos.array.length
    }
    assert.ok(updated > 0 && updated < total / 2)
  }
})
