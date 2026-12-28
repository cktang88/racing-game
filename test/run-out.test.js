import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { LAPS } from '../shared/tuning.js'
import { trackFor } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { onCourse, trafficLaps, inPlay } from '../client/run-out.js'
import { wetReflections } from '../client/wet-reflections.js'
import { wetMirrors } from '../client/wet-mirrors.js'
import { wetWeather } from '../client/wet-weather.js'

const track = trackFor('nami')
const end = track.length * LAPS

test('keep a close finish and the camera car, retire distant finishers without hiding lapped rivals', () => {
  const me = { id: 'me', s: end - 5 }
  const other = { id: 'them', s: end + 4, finish: 218 }
  assert.equal(onCourse(other, me, track), true)
  me.s -= track.length
  assert.equal(onCourse(other, me, track), false)
  other.finish = null
  assert.equal(onCourse(other, me, track), true)
  other.finish = 218
  me.s = end - 1
  other.s = end + 150
  assert.equal(onCourse(other, me, track), false)
  assert.equal(onCourse(other, { ...other }, track), true)
})

test('a retired car on the next lap contributes no puddle image, tail streak, headlight or spray', () => {
  const race = createRace([], 'nami')
  const [me, rival] = race.cars
  const patch = track.dirt[1]
  Object.assign(me, { s: end - track.length + patch.s - 10, x: patch.x, v: 48 })
  Object.assign(rival, { s: me.s + track.length + 10, x: patch.x, v: 51, boosting: true })
  const camera = new PerspectiveCamera(58, 16 / 9, 0.1, 350)
  chaseCamera(camera, new Vector3()).aim(track, me, 1 / 60, 2, 330, false, 'chase')
  const group = new Group()
  const rain = wetWeather(group, track, false)
  const lamps = wetReflections(group, track, false)
  const mirror = wetMirrors(group, track)
  const count = name => {
    const mesh = group.getObjectByName('Nami · ' + name)
    return mesh.visible ? mesh.geometry.drawRange.count : 0
  }
  function draw(cars) {
    rain.update(2, camera, { cars }, me, 1)
    lamps.update(camera, { cars }, me, 1)
    mirror(2, camera, me, 1, cars)
    return [count('Traffic in water'), count('Wet reflections'), count('Rain and spray')]
  }
  const solo = draw([me])
  rival.finish = 218
  assert.deepEqual(draw([me, rival]), solo)
  // Rewinding into the race must bring the same effects back.
  rival.s -= track.length
  rival.finish = null
  const pack = draw([me, rival])
  assert.ok(pack.every((n, i) => n > solo[i]))
})

test('lapping marks compare race distance, including both sides of the line and a replay focus change', () => {
  for (const id of ['lido', 'caldera', 'nami']) {
    const course = trackFor(id)
    for (const metres of [-22, -3, 0, 0.4, 25, 55]) {
      const focus = { s: course.length * 2 - 4 }
      for (const delta of [-2, -1, 0, 1, 2]) {
        const other = { s: focus.s + metres + delta * course.length }
        assert.equal(trafficLaps(other, focus, course, course.gap(other.s - focus.s)), delta)
        assert.equal(trafficLaps(focus, other, course, course.gap(focus.s - other.s)), -delta || 0)
      }
    }
  }
})

test('pickup banks can straddle the lap seam until the last crossing', () => {
  const me = { s: end - track.length - 10, finish: null }
  assert.equal(inPlay(me, track, 50), true)
  me.s += track.length
  assert.equal(inPlay(me, track, 5), true)
  assert.equal(inPlay(me, track, -0.51), true)
  assert.equal(inPlay(me, track, -5.99), true)
  assert.equal(inPlay(me, track, -6), false)
  assert.equal(inPlay(me, track, 10), false)
  assert.equal(inPlay(me, track, 50), false)
  me.finish = 199
  assert.equal(inPlay(me, track, 1), false)
})
