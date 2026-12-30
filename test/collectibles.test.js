import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { ITEMS } from '../shared/items.js'
import { TRACKS } from '../shared/track.js'
import { createCollectibleLibrary, animatePickup } from '../client/collectible-models.js'
import { collectibleStand } from '../client/collectibles.js'
import { lens } from '../client/lens.js'

test('each item has a full 3D model, lights and a corresponding WebP portrait', async () => {
  const library = createCollectibleLibrary()
  const hulls = new Set()
  for (const type of Object.keys(ITEMS)) {
    const object = library.create(type)
    let triangles = 0,
      lit = 0
    object.traverse(o => {
      assert.equal(!!o.isSprite, false)
      if (!o.isMesh) return
      const { attributes, index } = o.geometry
      if (o.material.isMeshBasicMaterial) lit++
      triangles += index.count / 3
      for (const attr of Object.values(attributes)) assert.ok(attr.array.every(Number.isFinite), type)
      assert.equal(attributes.normal.count, attributes.uv.count)
      assert.equal(attributes.position.count, attributes.color.count)
      assert.ok(index.array.every(i => i < attributes.position.count))
    })
    assert.ok(triangles > 1000 && triangles < 12000, type)
    assert.ok(lit > 0, type)
    const before = object.children[1].geometry
    hulls.add(before)
    const duplicate = library.create(type)
    assert.equal(duplicate.children[1].geometry, before)
    assert.notEqual(duplicate.children[0], object.children[0])
    animatePickup(object, type, 1.37)
    const bounds = new T.Box3().setFromObject(object, true).getSize(new T.Vector3())
    assert.ok(Math.min(bounds.x, bounds.y, bounds.z) > 0.42, type)
    const icon = await readFile(new URL('../public/items/' + type + '.webp', import.meta.url))
    assert.equal(icon.toString('ascii', 8, 12), 'WEBP')
  }
  assert.equal(hulls.size, Object.keys(ITEMS).length)
})

test('the induction pad and rotating model follow each course without filling the screen', () => {
  const stands = collectibleStand()
  for (const track of Object.values(TRACKS)) {
    for (const [id, type] of Object.keys(ITEMS).entries()) {
      const item = { id, type }
      const p = track.sample(170 + id * 44)
      const bay = stands.create(item, p)
      for (const fov of [51, 68, 77]) {
        for (const d of [0, 3, 20, 55, 120]) {
          const size = stands.update(bay, item, id + d / 100, d, fov)
          const ratio = size / ((d + 7) * Math.tan((fov * Math.PI) / 360))
          assert.ok(ratio <= 0.112)
          assert.equal(bay.children[2].visible, d < 58)
        }
      }
    }
  }
})

test('a pickup reappears at its current animation and lens position on the first frame', () => {
  const stands = collectibleStand()
  const item = { id: 4, type: 'hop', cooldown: 0 }
  const bay = stands.create(item, { x: 3, y: 0, z: -16, heading: 0, pitch: 0 })
  const device = bay.children[0]
  const optics = lens(), camera = new T.PerspectiveCamera()
  stands.update(bay, item, 0, 10, 52)
  bay.updateMatrixWorld(true)
  const start = device.matrixWorld.clone()
  bay.visible = false
  device.position.y = 9
  bay.updateMatrixWorld(true)
  assert.deepEqual(device.matrixWorld, start)
  optics.focusDevices([bay], camera)
  assert.equal(optics.devices[0].w, 0)
  stands.update(bay, item, 14, 10, 52)
  optics.focusDevices([bay], camera)
  bay.updateMatrixWorld()
  assert.notDeepEqual(device.matrixWorld, start)
  const focus = new T.Vector3().copy(optics.devices[0])
  assert.deepEqual(new T.Vector3().setFromMatrixPosition(device.matrixWorld), focus)
})

test('pickup lights gather gradually on approach without changing the near field', () => {
  const stands = collectibleStand()
  const item = Object.freeze({ id: 4, type: 'hop', cooldown: 0 })
  const bay = stands.create(item, TRACKS.vale.sample(2960))
  const [, pad, dust] = bay.children
  let last = 0
  for (let d = 58; d >= 0; d--) {
    const size = stands.update(bay, item, 4, d, 52)
    assert.ok(pad.material.opacity >= last)
    if (d < 58) assert.ok(pad.material.opacity - last < 0.03)
    last = pad.material.opacity
    if (d === 48) {
      assert.ok(size > 0.9 && size < 1)
      assert.ok(last < 0.45)
      assert.ok(dust.scale.y < 0.3)
    }
    if (d <= 18) {
      assert.equal(last, 1)
      assert.equal(dust.scale.y, 1)
      assert.equal(size, Math.min(1.08 + d * 0.004, (d + 7) * Math.tan((52 * Math.PI) / 360) * 0.111))
    }
  }
})

test('the distant pad sheds subpixel dashes and restores full rails after an instant replay cut', () => {
  const stands = collectibleStand()
  const item = { id: 5, type: 'pulse', cooldown: 0 }
  const rack = stands.create(item, TRACKS.spire.sample(535))
  const [device, pad] = rack.children
  const near = pad.geometry
  const at = (d, scale = 1) => stands.update(rack, item, 4, d, 55, scale)
  at(112)
  assert.ok(!pad.visible && device.visible)
  at(53)
  assert.ok(pad.visible && pad.geometry.index.count < near.index.count / 2)
  const far = pad.geometry
  at(27)
  assert.equal(pad.geometry, near)
  at(27, 0.69)
  assert.equal(pad.geometry, far)
  item.cooldown = 1
  at(110)
  assert.ok(!rack.visible)
  stands.reset(rack)
  item.cooldown = 0
  at(12, 0.69)
  assert.equal(pad.geometry, near)
  assert.ok(rack.visible && pad.visible && device.visible)
})

test('a spent rack relights at the end of cooldown and a missed Mine stays in shot after crossing', () => {
  for (const bitmask of [false, true]) {
    const stands = collectibleStand()
    const p = TRACKS.nami.sample(994)
    const item = { id: 1, type: 'mine', cooldown: 0 }
    const rack = stands.create(item, p)
    const [device, lamp, sparks] = rack.children
    const other = stands.create({ ...item, id: 2 }, p)
    function draw(t, gap, cooldown) {
      item.cooldown = bitmask && cooldown ? 1 : cooldown
      const size = stands.update(rack, item, t, gap, 73)
      assert.equal(other.children[1].material.opacity, 1)
      return size
    }
    assert.equal(draw(0, 27, 0.38), 0)
    assert.ok(!device.visible && !sparks.visible)
    assert.equal(lamp.material.opacity, 0)
    assert.equal(draw(0.35, 5.41, 0.03), 0)
    assert.ok(!device.visible && !sparks.visible)
    assert.ok(lamp.material.opacity > 0.25 && lamp.material.opacity < 0.4)
    const first = draw(0.39, 3.42, 0)
    assert.ok(device.visible && !sparks.visible && first > 0 && first < 0.38)
    assert.ok(lamp.material.opacity < 0.36)
    const near = draw(0.45, -0.51, 0)
    assert.ok(!sparks.visible)
    const last = draw(0.51, -4, 0)
    assert.ok(near > 0.25 && last > 0 && last < near / 3)
    assert.ok(device.visible && lamp.material.opacity < 0.36)
    assert.equal(draw(0.56, -6, 0), 0)
    assert.equal(lamp.material.opacity, 0)
    assert.ok(draw(50, 27, 0) > 1)
  }
})

test('a pickup cannot pop back in behind the driver and a replay seek restores the correct state', () => {
  const stands = collectibleStand()
  const p = TRACKS.lido.sample(197)
  const item = { id: 0, type: 'bolt', cooldown: 0 }
  const rack = stands.create(item, p)
  const [device, lamp] = rack.children
  function draw(t, d, cooldown) {
    item.cooldown = cooldown
    return stands.update(rack, item, t, d, 66)
  }
  assert.ok(draw(10, 8, 0) > 0)
  assert.equal(draw(10.1, 1.45, 0.38), 0)
  assert.equal(draw(10.15, -0.51, 0.33), 0)
  assert.equal(draw(10.5, -3, 0), 0)
  assert.equal(device.visible, false)
  assert.equal(lamp.material.opacity, 0)
  stands.reset(rack)
  assert.ok(draw(5, 1.45, 0) > 0)
  assert.equal(device.visible, true)
  assert.equal(lamp.material.opacity, 1)
})
