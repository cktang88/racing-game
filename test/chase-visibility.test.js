import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { chaseCamera } from '../client/chase-camera.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { createRace, DT } from '../shared/sim.js'

function scene(track, car, view = 'chase') {
  const rig = chaseCamera(new PerspectiveCamera(51, 16 / 9, 0.12, 720), new Vector3())
  const me = Object.assign(createRace([], track.id).cars[0], car)
  rig.aim(track, me, DT, 0, 330, false, view)
  return (gap, x, lift = 0, route = 0) => rig.obscures(track.sample(me.s + gap, x, route), { lift }, gap)
}

test('nearby rivals remain visible unless they stand between the player and the camera', () => {
  for (const view of ['chase', 'close', 'wide']) {
    const blocked = scene(TRACKS.lido, { s: 830, x: 0, v: 57 }, view)
    assert.ok(blocked(-4.52, 0, 1.6))
    assert.ok(blocked(-1.72, -0.65, 0.62))
    assert.ok(!blocked(-1.72, -2.65, 0.62))
    assert.ok(!blocked(-2.1, 0, 3.15))
    assert.ok(!blocked(-0.2, 0))
    assert.ok(!blocked(0, 0))
    assert.ok(!blocked(1.4, 0))
  }
})

test('the two coordinate systems at a shortcut share one physical sightline', () => {
  for (const track of Object.values(TRACKS))
    for (const { side, end, route } of track.cuts) {
      const blocked = scene(track, { s: end + 0.3, x: CUT_CENTER * side, route: 0, v: 55 })
      assert.ok(blocked(-2.37, 0, 0, route))
      assert.ok(!blocked(-2.37, 0, 0, 0))
    }
})
