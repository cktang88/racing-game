import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { batches } from '../client/lido-batch.js'
import { marea } from '../client/lido-marea.js'
import { TRACKS } from '../shared/track.js'
import { driverShow } from '../client/course-cues.js'
import { scoop } from '../client/lido-scoop.js'

const track = TRACKS.lido

test('the flying boat commits separately for two drivers arriving seven seconds apart', () => {
  for (const v of [16, 42, 65, 85]) {
    const a = driverShow(car => car.id === 1)
    const b = driverShow(car => car.id === 2)
    const lead = { id: 1, v }
    const late = { id: 2, v }
    for (let tick = -180; tick <= 420; tick++) {
      const t = tick / 60
      lead.s = 1255 + v * t
      late.s = lead.s - 7 * v
      assert.equal(a(track, late, t), null)
      assert.equal(b(track, lead, t), null)
      const now = a(track, lead, t).scoop
      const next = b(track, late, t).scoop
      if (tick === 0) {
        assert.ok(Math.abs(now - 2.21) < 1e-6)
        assert.equal(next, null)
      }
      if (tick === 420) {
        assert.equal(now, null)
        assert.ok(Math.abs(next - 2.21) < 1e-6)
      }
    }
    late.v = 0
    assert.ok(Math.abs(b(track, late, 7.25).scoop - 2.46) < 1e-6)
    assert.equal(b(track, { ...late, s: 1255 + track.length }, 7.5).scoop, 2.21)
  }
})

test('the moving sound source follows the climbing hull between the two sailing courses', () => {
  const p = {},
    before = {},
    after = {}
  for (let i = -380; i <= 700; i++) {
    const t = i / 100
    scoop(t, p)
    scoop(t - 0.0001, before)
    scoop(t + 0.0001, after)
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs((after[k] - before[k]) / 0.0002 - p['v' + k]) < 0.001)
    assert.ok(p.y >= 1.16)
    if (p.y < 40) {
      // Include half a wing span and a full sloop bow in the margin.
      assert.ok(Math.hypot(p.x - 29, p.z - 309) > 41 + 30)
      assert.ok(Math.hypot(p.x - 260, p.z - 283) > 86 + 30)
    }
  }
})

test('the bank, both propellers and the climb seek together and leave a quiet sky on a camera cut', () => {
  const group = new T.Group()
  const b = batches(group, {
    pearl: new T.MeshLambertMaterial(),
    shade: new T.MeshBasicMaterial(),
    surf: new T.MeshBasicMaterial({ map: new T.Texture() })
  })
  marea(b)
  const draw = b.finish(track)
  const hull = group.getObjectByName('Costa · Marea 7')
  const [props] = hull.children
  assert.ok(!hull.visible)
  assert.equal(props.count, 2)
  assert.ok(hull.geometry.index.count + 2 * props.geometry.index.count < 6000)
  function frame(t, live = true) {
    draw(37, 1 / 60, null, 1, false, live, null, t === null ? null : { scoop: t })
    group.updateMatrixWorld()
  }
  frame(2.4)
  assert.ok(hull.visible)
  const pose = hull.matrix.clone()
  const blades = props.instanceMatrix.array.slice()
  frame(2.46)
  assert.ok(hull.position.y > pose.elements[13])
  assert.notDeepEqual(props.instanceMatrix.array, blades)
  frame(2.4)
  assert.deepEqual(hull.matrix, pose)
  assert.deepEqual(props.instanceMatrix.array, blades)
  frame(2.4, false)
  assert.ok(!hull.visible)
  frame(null)
  assert.ok(!hull.visible)
})
