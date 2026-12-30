import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { driver } from '../scripts/drive-inputs.mjs'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { chaseCamera } from '../client/chase-camera.js'
import { cues, cueClock, joustStrike } from '../client/course-cues.js'
import { duelSteps, listsCamera, listsFrame } from '../client/joust.js'
import { finishBuild } from '../client/build-steps.js'

const bouts = cues.vale.filter(([kind]) => kind === 'joust')
assert.equal(bouts.length, 2)

test('the charge and fall stay in the chase view at racing speed', () => checkApproach(800, 450))
test('a portrait driver can see the strike and the fall without panning', () => checkApproach(390, 844))

function targets(cue, camera) {
  const lists = listsFrame(TRACKS.vale, cue[2])
  const rigBytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
  const pose = finishBuild(duelSteps(lists, rigBytes, camera.aspect < 1))
  const bone = (blue, name) => {
    const knight = lists.getObjectByName(blue ? 'Bellfort · azure chevron' : 'Bellfort · crimson cross')
    return knight.skeleton.getBoneByName(name).getWorldPosition(new T.Vector3())
  }
  pose(0, camera)
  const pair = name => [bone(false, name), bone(true, name)]
  const helmets = pair('Helm'),
    shields = pair('Targe')
  pose(0.74, camera)
  const fallen = [bone(false, 'Helm'), bone(false, 'Seat')]
  return { helmets, shields, fallen }
}

function checkApproach(width, height) {
  const track = TRACKS.vale
  const camera = new T.PerspectiveCamera(55, width / height, 0.12, 720)
  const views = bouts.map(cue => targets(cue, camera))
  const point = (p, style) => {
    const q = p.clone().project(camera)
    assert.ok(Math.max(Math.abs(q.x), Math.abs(q.y)) < (width < height ? 0.95 : 0.9) && Math.abs(q.z) < 1, style)
    return q
  }
  const span = (positions, style) => {
    const [a, b] = positions.map(p => point(p, style))
    return Math.hypot((a.x - b.x) * width / 2, (a.y - b.y) * height / 2)
  }
  for (const style of ['novice', 'keys', 'apex', 'hunter']) {
    for (const seed of [1, 9, 22]) {
      const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], 'vale', 'tour', 0, false)
      const car = race.cars[0]
      const rig = chaseCamera(camera, new T.Vector3()),
        input = driver(style, track, seed)
      const age = cueClock(track, bouts)
      const previous = bouts.map(() => -1)
      const moments = bouts.map(() => [joustStrike, joustStrike + 0.74])
      for (let tick = 1; tick < 9000 && car.s < bouts.at(-1)[2] + 36; tick++) {
        stepRace(race, { me: input(tick, car, race) })
        if (car.s < 2350) continue
        rig.aim(track, car, DT, race.time, tick, false, 'chase')
        const times = age(car, race.time, camera.aspect)
        for (const [i, t] of times.entries()) {
          const last = previous[i]
          if (last >= 0) assert.ok(t >= last && t - last < 1.32 * DT)
          previous[i] = t
          if (!moments[i].length || t < moments[i][0]) continue
          const { helmets, shields, fallen } = views[i]
          const label = style + ' seed ' + seed + ' at ' + bouts[i][2]
          if (moments[i].shift() === joustStrike) {
            assert.ok(span(helmets, label) >= 16, 'helmets overlap for ' + label)
            assert.ok(span(shields, label) >= 12, 'shields overlap for ' + label)
          } else for (const p of fallen) point(p, label)
        }
      }
      for (const pending of moments) assert.equal(pending.length, 0, style)
    }
  }
}

for (const cue of bouts) {
  test('the rail replay follows the hit and the fall at ' + cue[2], () => checkRail(cue))
}

function checkRail(cue) {
  const track = TRACKS.vale
  const rail = listsCamera(track)
  const lists = listsFrame(track, cue[2])
  const bytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
  const pose = finishBuild(duelSteps(lists, bytes, false))
  const ages = new Float64Array(cues.vale.length)
  const focus = new T.Vector3()
  const red = lists.getObjectByName('Bellfort · crimson cross').skeleton
  const blue = lists.getObjectByName('Bellfort · azure chevron').skeleton
  for (const [w, h] of [[390, 844], [568, 320], [800, 450], [1280, 720], [2600, 1100]]) {
    const camera = new T.PerspectiveCamera(55, w / h, 0.12, 720)
    const lift = T.MathUtils.clamp(68 / h, 0.066, 0.139) * T.MathUtils.smoothstep(w / h, 0.7, 1.35)
    if (lift) camera.setViewOffset(w, h, 0, h * lift, w, h)
    const project = (knight, name) => {
      const pt = knight.getBoneByName(name).getWorldPosition(new T.Vector3()).project(camera)
      assert.ok(Math.abs(pt.x) < 0.86 && Math.abs(pt.y) < 0.48 && Math.abs(pt.z) < 1)
      return pt
    }
    for (const t of [-0.7, -0.58, -0.3, 0, 0.23, 0.51, 0.74, 1.18, 1.6, 1.7, 0]) {
      const index = cues.vale.indexOf(cue)
      ages[index] = joustStrike + t
      const cut = rail(camera, focus, ages, index)
      assert.equal(cut, t > -0.7 && t < 1.7)
      if (!cut) continue
      pose(t, camera)
      const helm = project(red, 'Helm')
      project(red, 'Seat')
      if (t < 0.24) {
        const other = project(blue, 'Helm')
        if (!t) assert.ok(Math.abs(helm.x - other.x) > 0.41)
      }
    }
  }
}
