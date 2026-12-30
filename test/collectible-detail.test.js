import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { ITEMS } from '../shared/items.js'
import { TRACKS } from '../shared/track.js'
import { collectibleStand } from '../client/collectibles.js'

// Box3.setFromObject would count unused positions shared with the original.
// Visit exactly the indices submitted for each shell, light and turbine.
function frame(device) {
  const bounds = new Box3()
  const parts = []
  const v = new Vector3()
  let count = 0
  device.scale.setScalar(1)
  device.updateMatrixWorld()
  device.traverseVisible(o => {
    if (!o.isMesh) return
    const g = o.geometry
    parts.push(g)
    count += g.index.count
    const position = g.attributes.position
    for (const i of g.index.array) {
      assert.ok(i < position.count)
      bounds.expandByPoint(v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
    }
  })
  return { parts, count, bounds }
}

test('distant coils share the same scans, vertices and rotor pose in every lane and after a seek', () => {
  const stands = collectibleStand()
  const place = TRACKS.vale.sample(2960)
  let near = 0,
    far = 0
  for (const [id, type] of Object.keys(ITEMS).entries()) {
    const item = { id, type, cooldown: 0 }
    const first = stands.create(item, place)
    const second = stands.create({ ...item, id: id + 20 }, place)
    function view(bay, gap, scale = 1) {
      stands.update(bay, item, 9, gap, 54, scale)
      return frame(bay.children[0])
    }
    const a = view(first, 10, 0.69)
    const b = view(first, 51, 0.69)
    const c = view(second, 82)
    const d = view(second, 51)
    stands.reset(first)
    const e = view(first, 4)
    assert.equal(a.parts.length, b.parts.length)
    for (const [i, full] of a.parts.entries()) {
      assert.equal(b.parts[i], c.parts[i])
      assert.equal(d.parts[i], full)
      assert.equal(e.parts[i], full)
      for (const [key, attr] of Object.entries(full.attributes))
        assert.equal(b.parts[i].attributes[key], attr)
    }
    for (const key of ['min', 'max']) assert.ok(a.bounds[key].distanceTo(b.bounds[key]) < 0.05, type)
    near += a.count
    far += b.count
  }
  assert.ok(far < near * 0.56, [near, far])
})
