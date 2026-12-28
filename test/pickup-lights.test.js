import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Color, Group } from 'three'
import { itemBursts } from '../client/weapon-bursts.js'
import { lightField } from '../client/weapon-light.js'
import { trackFor } from '../shared/track.js'

test('extra pickup sweep is local, finite, batched and respects reduced motion', () => {
  const group = new Group()
  const field = lightField(group)
  const track = trackFor('lido')
  const me = { s: 495, x: 0, route: 0 }
  const rival = { ...me }
  const colors = { bolt: new Color(0xff4b47) }
  function draw(car, calm) {
    const fx = itemBursts(track, colors, field)
    fx.event({ type: 'pickup', item: 'bolt' }, car)
    const frames = []
    for (let i = 0; i < 36; i++) {
      field.begin()
      fx.update(1 / 60, {}, me, calm)
      field.end()
      const active = group.children.filter(mesh => mesh.visible)
      assert.ok(active.length <= 1)
      if (active.length) {
        const { geometry } = active[0]
        const count = geometry.drawRange.count
        assert.ok(count > 0 && count <= geometry.index.count)
        assert.ok(geometry.attributes.position.array.subarray(0, count * 2).every(Number.isFinite))
        frames.push(count)
      }
    }
    return frames
  }
  const original = draw(rival, false)
  assert.deepEqual(draw(me, true), original)
  const local = draw(me, false)
  assert.ok(local.length > original.length && local.length < 36)
  assert.ok(Math.max(...local) > Math.max(...original))
  field.dispose()
  assert.equal(group.children.length, 0)
})
