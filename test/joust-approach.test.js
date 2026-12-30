import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { driver } from '../scripts/drive-inputs.mjs'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cueClock, joustCue, joustStrike } from '../client/course-cues.js'
import { tiltFrame } from '../client/vale-lists.js'

test('braking and boosting drivers see the shields meet and the knight land in the chase lens', () => {
  const track = TRACKS.vale
  const { x, y, z, yaw } = tiltFrame(track)
  const lists = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)
  for (const style of ['novice', 'keys', 'apex', 'hunter']) {
    const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false)
    const car = race.cars[0]
    const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3()),
      input = driver(style, track, 1)
    const age = cueClock(track, [joustCue])
    const moments = [joustStrike, joustStrike + 0.74]
    let last = -1
    for (let tick = 1; tick < 9000 && car.s < 3000 && moments.length; tick++) {
      stepRace(race, { me: input(tick, car, race) })
      if (car.s < 2450) continue
      rig.aim(track, car, DT, race.time, tick, false, 'chase')
      const [t] = age(car, race.time)
      if (last >= 0) assert.ok(t >= last && t - last < 1.32 * DT)
      last = t
      if (t < moments[0]) continue
      const target =
        moments.shift() === joustStrike ? new T.Vector3(0, 2, 0) : new T.Vector3(3.14, 0.4, -2.93)
      target.applyMatrix4(lists).project(camera)
      assert.ok(Math.max(Math.abs(target.x), Math.abs(target.y)) < 0.9 && Math.abs(target.z) < 1, style)
    }
    assert.equal(moments.length, 0, style)
  }
})
