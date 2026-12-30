import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { launchers, mechanism } from '../client/launchers.js'
import { roadSetting } from '../client/road-setting.js'

test('boost and jump surfaces follow each district, including both sides of the Lido transitions', t => {
  const old = globalThis.document
  const brush = new Proxy({}, { get: () => () => brush })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  for (const track of Object.values(TRACKS)) {
    const group = new T.Group()
    const strips = []
    launchers(group, track, (...args) => strips.push(args), false)
    let timber = false
    let steel = false
    for (const jump of [false, true]) {
      for (const feature of jump ? track.ramps : track.pads) {
        const { width, start, length } = mechanism(track, feature, jump)
        const setting = roadSetting(track, feature.s, feature.route)
        const tag = track.id + ' at ' + feature.s
        const [floor, left, right, , , , end, , , , , panel] = strips.find(s => s[5] === start)
        const [spill] = strips.find(s => s[5] === start - 0.85)
        assert.equal(end, start + length, tag)
        assert.equal(left, feature.x - width, tag)
        assert.equal(right, feature.x + width, tag)
        assert.equal(spill.blending === T.AdditiveBlending, !jump && !setting, tag)
        if (setting) {
          timber ||= jump
          const name = jump
            ? 'Ochre launch planks'
            : setting === 'roman'
              ? 'Tessellated boost'
              : 'Painted boost planks'
          assert.equal(floor.name, name, tag)
          assert.equal(floor.metalness, 0, tag)
          assert.equal(floor.emissive.getHex(), 0, tag)
          if (width > 8) assert.deepEqual(panel, [0, 4], tag)
        } else {
          steel = true
          assert.equal(floor.name, 'Traction plates', tag)
          assert.ok(floor.metalness > 0, tag)
        }
      }
    }
    assert.equal(!!group.getObjectByName('Timber trestles'), timber)
    assert.equal(!!group.getObjectByName('Launch rails'), steel)
    const { uv, color } = group.getObjectByName('Runway lighting').geometry.attributes
    let guides = 0
    for (let i = 0; i < uv.count; i++) {
      if (uv.getX(i) >= 0.25) continue
      if (uv.getY(i) < 0) guides++
      assert.ok(Math.max(color.getX(i), color.getY(i), color.getZ(i)) <= 1, 'paint stays below bloom')
    }
    const ramps = track.ramps.filter(f => roadSetting(track, f.s, f.route))
    // Four approach marks on each side, each with two wings and two tones.
    assert.equal(guides, ramps.length * 4 * 2 * 2 * 2 * 6)
  }
})
