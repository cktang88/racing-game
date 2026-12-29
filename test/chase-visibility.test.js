import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { chaseCamera } from '../client/chase-camera.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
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

test('after the flag a rival wing can pass down the right without crossing the lens', () => {
  for (const track of Object.values(TRACKS))
    for (const view of ['chase', 'wide', 'close']) {
      const s = track.length * lapsFor(track) + 78
      const car = Object.assign(createRace([], track.id).cars[0], { s, x: 0, v: 55, finish: 220 })
      const camera = new PerspectiveCamera(51, 16 / 9, 0.12, 720)
      const rig = chaseCamera(camera, new Vector3())
      function offset(rival) {
        rig.reset()
        rig.aim(track, car, DT, 221.42, 13285, false, view, [car, rival])
        const p = track.sample(s)
        return (
          (camera.position.x - p.x) * Math.cos(p.heading) + (camera.position.z - p.z) * Math.sin(p.heading)
        )
      }
      const other = { id: 'rival', x: 2.5, s: s - 3.5, finish: 220.06 }
      const safe = offset(other)
      assert.ok(Math.abs(safe) < 0.6)
      assert.ok(offset({ ...other, x: -3 }) > 1.46)
      assert.ok(offset({ ...other, s: s + 25 }) > 1.46)
      assert.equal(offset({ ...other, s: s - track.length - 3.5, finish: null }), safe)
    }
})

test('a rival overtaking during the finishing shot does not snap the horizon', () => {
  for (const track of Object.values(TRACKS))
    for (const gap of [-19, 10]) {
      const [car, other] = createRace([], track.id).cars
      Object.assign(car, { v: 60, x: 0, finish: 220 })
      Object.assign(other, { x: 2.35, v: gap < 0 ? 80 : 40 })
      const camera = new PerspectiveCamera(52, 16 / 9, 0.12, 720)
      const rig = chaseCamera(camera, new Vector3())
      const previous = camera.quaternion.clone()
      for (let i = 0; i <= 110; i++) {
        car.s = track.length * lapsFor(track) + car.v * i * DT
        other.s = track.length * lapsFor(track) + gap + other.v * i * DT
        rig.aim(track, car, DT, 220 + i * DT, 13200 + i, false, 'chase', [car, other])
        if (i) assert.ok(previous.angleTo(camera.quaternion) < 0.05, track.id + ' at ' + i)
        previous.copy(camera.quaternion)
      }
    }
})
