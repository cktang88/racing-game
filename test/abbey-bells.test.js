import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { abbeyGate, bellStrokes, cues } from '../client/course-cues.js'
import { abbeyBells } from '../client/abbey-bells.js'
import { courseAction } from '../client/course-action.js'
import { actionAudio } from '../client/action-audio.js'

const track = TRACKS.vale
const [kind, start, station, side] = cues.vale.find(c => c[0] === 'bells')

test('all six strikes coincide with the clapper at the lip and the axle stays fixed', () => {
  const group = new T.Group()
  const camera = new T.PerspectiveCamera()
  camera.position.copy(track.sample(start))
  const update = abbeyBells(group, track, false, abbeyGate)
  const [bells, clappers] = group.children
  const body = new T.Matrix4(), relative = new T.Matrix4()
  const tip = new T.Vector3(), fixed = new T.Vector3()
  const impacts = []
  const audio = actionAudio((type, frequency) => {
    if (type === 'noise' && frequency === 1700) impacts.push(age)
  }, () => {})
  const render = t => update(kind, station, side, t, camera)
  render(0)
  const rest = bells.instanceMatrix.array.slice()
  let age
  for (let tick = -1; tick <= 500; tick++) {
    age = tick / 100
    render(age)
    audio({ s: start + 40 * age, id: 'car' }, { time: 5 + age, track: 'vale' })
    for (let i = 0; i < 3; i++) {
      bells.getMatrixAt(i, body)
      clappers.getMatrixAt(i, relative)
      fixed.setFromMatrixPosition(body)
      assert.deepEqual(fixed.toArray(), Array.from(rest.slice(i * 16 + 12, i * 16 + 15)))
      tip.set(0, -2.39, 0).applyMatrix4(relative)
      assert.ok(tip.y > 9.9)
      relative.premultiply(body.invert())
      tip.set(0, -2.07, 0).applyMatrix4(relative)
      assert.ok(Math.abs(tip.z) < 0.604)
      if (bellStrokes.indexOf(age) % 3 === i) assert.ok(Math.abs(tip.z) > 0.6, String(age))
    }
  }
  assert.deepEqual(rest, bells.instanceMatrix.array)
  assert.equal(impacts.length, bellStrokes.length)
  impacts.forEach((t, i) => assert.ok(Math.abs(t - bellStrokes[i]) < 0.011))
})

test('the belfry keeps its static casting in reduced motion and culls away from the portal', () => {
  const group = new T.Group(), camera = new T.PerspectiveCamera()
  const update = courseAction(group, track, true)
  const bells = group.getObjectByName('Bellfort · cast bells')
  const me = { id: 'car', s: start + 40 }
  camera.position.copy(track.sample(me.s))
  update(5, me, camera, 1, false)
  assert.ok(bells.visible)
  const strike = bells.instanceMatrix.array.slice()
  update(5, me, camera, 1, true)
  assert.ok(bells.visible)
  assert.notDeepEqual(strike, bells.instanceMatrix.array)
  update(5, me, camera, 1, false)
  assert.deepEqual(strike, bells.instanceMatrix.array)
  // On a boost the riders can still be running out at the first stroke.
  const overlap = cues.vale.map(([kind, , site]) =>
    kind === 'bells' ? 1 : kind === 'joust' && site > 3200 ? 6.31 : -1
  )
  update(5, me, camera, 1, false, overlap)
  assert.deepEqual(strike, bells.instanceMatrix.array)
  camera.position.copy(track.sample(1300))
  update(6, null, camera, 1, false)
  assert.ok(group.children.every(m => !m.visible))
})
