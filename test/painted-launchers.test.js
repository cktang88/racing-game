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
    let lightEnds
    group.userData.registerRoad = (mesh, ends) => {
      if (mesh.name === 'Runway lighting') lightEnds = ends
    }
    launchers(group, track, (...args) => strips.push(args), false)
    const { uv, color, position } = group.getObjectByName('Runway lighting').geometry.attributes
    let timber = false
    let steel = false
    for (const jump of [false, true]) {
      for (const [i, feature] of (jump ? track.ramps : track.pads).entries()) {
        const { width, start, length } = mechanism(track, feature, jump)
        const setting = roadSetting(track, feature.s, feature.route)
        const tag = track.id + ' at ' + feature.s
        const [floor, left, right, , , , end, repeats, , , , panel] = strips.find(s => s[5] === start)
        const [spill] = strips.find(s => s[5] === start - 0.85)
        assert.equal(end, start + length, tag)
        assert.equal(left, feature.x - width, tag)
        assert.equal(right, feature.x + width, tag)
        assert.equal(spill.blending === T.AdditiveBlending, !jump && !setting, tag)
        if (!jump) {
          assert.equal(length, feature.length, tag)
          assert.ok(Number.isInteger(repeats) && Math.abs(length / repeats - 8) <= 1.5, tag)
          // Only the chevron tips reach the centre of the strip. Confirm
          // each follows the sweep around the bend, right through the exit.
          const tips = new Set()
          for (let j = lightEnds[i - 1] || 0; j < lightEnds[i]; j += 6) {
            const z = uv.getY(j) * length
            const p = track.sample(start + z, feature.x)
            for (const k of [j, j + 1]) {
              if (Math.hypot(position.getX(k) - p.x, position.getZ(k) - p.z) < 1.2) tips.add(z)
            }
          }
          if (setting) assert.equal(tips.size, repeats * 4, tag)
          let last = 0
          for (const z of [...tips, length]) {
            assert.ok(z > last && z - last < 3, tag)
            last = z
          }
        }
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
