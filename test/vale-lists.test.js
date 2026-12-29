import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace, DT } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { tiltFrame, tiltStation, tiltSide } from '../client/vale-lists.js'

const track = TRACKS.vale
const tilt = tiltFrame(track)
const world = new T.Matrix4().makeRotationY(tilt.yaw).setPosition(tilt.x, tilt.y, tilt.z)

test('the entire tournament and its runouts sit behind the outside rail', () => {
  const local = world.clone().invert()
  const p = new T.Vector3()
  for (let s = 0; s < track.length; s += 0.5) {
    p.copy(track.sample(s)).applyMatrix4(local)
    const d = Math.hypot(Math.max(0, Math.abs(p.x) - 4.6), Math.max(0, Math.abs(p.z) - 35))
    assert.ok(d > 12, 'less than 3 m between the lists and the lane at ' + s)
  }
  assert.equal(track.branch(tiltStation), undefined)
  assert.ok(tiltSide * track.bend(tiltStation) < 0)
})

test('the chase lens frames the crossing from both sides of the lane', () => {
  const me = createRace([{ id: 'driver', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false).cars[0]
  for (const aspect of [16 / 9, 9 / 16]) {
    const camera = new T.PerspectiveCamera(55, aspect, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    for (const speed of [18, 40, 80]) {
      for (const offset of [-6, 0, 6]) {
        me.s = tiltStation - 37
        me.v = speed
        me.x = offset
        rig.reset()
        rig.aim(track, me, DT, me.s / speed, 1000, false, 'chase')
        const p = new T.Vector3(0, 2.1, 0).applyMatrix4(world).project(camera)
        assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.65 && Math.abs(p.z) < 1, [p.x, p.y, offset, speed])
      }
    }
  }
})
