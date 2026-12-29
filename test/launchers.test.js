import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { gridSlots, JUMP, PAD } from '../shared/surfaces.js'
import { createRace, predictCar } from '../shared/sim.js'
import { launchers, mechanism } from '../client/launchers.js'
import { ribbons } from '../client/ribbons.js'

test('the start paint and every car share a grid slot', () => {
  for (const track of Object.values(TRACKS)) {
    const race = createRace([], track.id)
    assert.deepEqual(
      race.cars.map(c => [c.x, -c.s]),
      gridSlots(track)
    )
  }
})

test('every ramp follows the wheel height and clears a 2.5 m jump across slopes and curves', () => {
  for (const track of Object.values(TRACKS)) {
    for (const ramp of track.ramps) {
      const spec = mechanism(track, ramp, true)
      for (const fraction of [0.1, 0.5, 0.9]) {
        const c = createRace([], track.id).cars[0]
        c.s = spec.start + fraction * spec.length
        c.x = ramp.x
        c.v = 52
        predictCar(c, {})
        const position = spec.slope(c.x - ramp.x, c.s - spec.start)
        const at = track.sample(c.s, c.x)
        assert.ok(Math.abs(position[1] - at.y - c.lift) < 1e-5, track.id + ' at ' + ramp.s)
        assert.ok(Math.abs(c.tilt - Math.atan(JUMP.height / JUMP.run)) < 1e-7)
      }
      const c = createRace([], track.id).cars[0]
      Object.assign(c, { s: ramp.s - 0.08, x: ramp.x, v: 51 })
      assert.equal(predictCar(c, {}), 'jump')
      let peak = c.lift
      for (let i = 0; i < 120 && c.air; i++) {
        predictCar(c, {})
        peak = Math.max(c.lift, peak)
      }
      assert.ok(peak > 2.5)
      assert.equal(c.air, 0)
      assert.equal(c.lift, 0)
    }
  }
})

test('boost detection agrees with the inset deck edges on every pad', () => {
  for (const track of Object.values(TRACKS))
    for (const pad of track.pads) {
      const { length, width, start } = mechanism(track, pad, false)
      assert.equal(start + length / 2, pad.s)
      assert.equal(width, PAD.half)
      for (const d of [-0.05, 0.05])
        for (const side of [-1, 1]) {
          const c = createRace([], track.id).cars[0]
          Object.assign(c, { s: pad.s, x: pad.x + (width + d) * side, v: 37 })
          const event = predictCar(c, { gas: true })
          assert.equal(event === 'pad', d < 0, track.id + ' at ' + pad.s)
        }
    }
})

test('a single sweep lights all jump rails and each vertex has a finite road position', t => {
  const brush = new Proxy({}, { get: () => () => brush })
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  for (const track of Object.values(TRACKS)) {
    const group = new T.Group()
    const { strip, flush } = ribbons(group, track)
    const tick = launchers(group, track, strip, false)
    flush()
    const lamp = group.getObjectByName('Runway lighting')
    // Probe the actual light mesh against the physics guide. Every pair
    // must sit 2–5 cm above the banking, with an open path down the centre.
    const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.1)
    for (const feature of track.ramps) {
      const { point, width } = mechanism(track, feature, true)
      for (let i = 0; i < 4; i++) {
        const z = JUMP.guide * (i / 4 - 1) + 0.86
        const hit = x => {
          ray.ray.origin.fromArray(point(x, z, 0.056))
          return ray.intersectObject(lamp)[0]
        }
        assert.ok(!hit(0))
        for (const s of [-1, 1]) {
          const p = hit(s * (width + 0.27 - 0.25 * (i / 3)))
          assert.ok(
            p && p.distance > 0.006 && p.distance < 0.036,
            [track.id, feature.s, i, s, p?.distance].join(' ')
          )
          assert.ok(p.uv.y < 0)
        }
      }
    }
    tick(0.16, false)
    const v = lamp.material.map.offset.y
    tick(0.23, false)
    assert.notEqual(v, lamp.material.map.offset.y)
    tick(0.37, true)
    assert.ok(lamp.material.map.offset.y === 0)
    for (const mesh of group.children) {
      const geom = mesh.geometry
      geom.computeBoundingSphere()
      assert.ok(Number.isFinite(geom.boundingSphere.radius))
      for (const attr of Object.values(geom.attributes))
        assert.equal(attr.count, geom.attributes.position.count)
    }
  }
})
