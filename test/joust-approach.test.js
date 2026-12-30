import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { driver } from '../scripts/drive-inputs.mjs'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cueClock, joustCue, joustStrike } from '../client/course-cues.js'
import { duelSteps, listsFrame } from '../client/joust.js'
import { finishBuild } from '../client/build-steps.js'

test('the charge and fall stay in the chase view at racing speed', () => checkApproach(800, 450))
test('a portrait driver can see the strike and the fall without panning', () => checkApproach(390, 844))

function checkApproach(width, height) {
  const track = TRACKS.vale
  const lists = listsFrame(track)
  const rigBytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
  const pose = finishBuild(duelSteps(lists, rigBytes, width < height))
  const camera = new T.PerspectiveCamera(55, width / height, 0.12, 720)
  const bone = (blue, name) => {
    const knight = lists.getObjectByName(blue ? 'Bellfort · azure chevron' : 'Bellfort · crimson cross')
    return knight.skeleton.getBoneByName(name).getWorldPosition(new T.Vector3())
  }
  const point = (p, style) => {
    const q = p.clone().project(camera)
    assert.ok(Math.max(Math.abs(q.x), Math.abs(q.y)) < (width < height ? 0.95 : 0.9) && Math.abs(q.z) < 1, style)
    return q
  }
  const span = (positions, style) => {
    const [a, b] = positions.map(p => point(p, style))
    return Math.hypot((a.x - b.x) * width / 2, (a.y - b.y) * height / 2)
  }
  pose(0, camera)
  const pair = name => [bone(false, name), bone(true, name)]
  const helmets = pair('Helm'),
    shields = pair('Targe')
  pose(0.74, camera)
  const fallen = [bone(false, 'Helm'), bone(false, 'Seat')]
  for (const style of ['novice', 'keys', 'apex', 'hunter']) {
    for (const seed of [1, 9, 22]) {
      const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false)
      const car = race.cars[0]
      const rig = chaseCamera(camera, new T.Vector3()),
        input = driver(style, track, seed)
      const age = cueClock(track, [joustCue])
      const moments = [joustStrike, joustStrike + 0.74]
      let last = -1
      for (let tick = 1; tick < 9000 && car.s < 3000 && moments.length; tick++) {
        stepRace(race, { me: input(tick, car, race) })
        if (car.s < 2350) continue
        rig.aim(track, car, DT, race.time, tick, false, 'chase')
        const [t] = age(car, race.time, camera.aspect)
        if (last >= 0) assert.ok(t >= last && t - last < 1.32 * DT)
        last = t
        if (t < moments[0]) continue
        if (moments.shift() === joustStrike) {
          assert.ok(span(helmets, style) >= 16, 'helmets overlap for ' + style)
          assert.ok(span(shields, style) >= 12, 'shields overlap for ' + style)
        } else for (const p of fallen) point(p, style)
      }
      assert.equal(moments.length, 0, style)
    }
  }
}
