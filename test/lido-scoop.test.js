import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { chaseCamera } from '../client/chase-camera.js'
import { batches } from '../client/lido-batch.js'
import { marea } from '../client/lido-marea.js'
import { lidoBreakers } from '../client/lido-breakers.js'
import { TRACKS } from '../shared/track.js'
import { driverShow } from '../client/course-cues.js'
import { scoop } from '../client/lido-scoop.js'
import { passSound } from '../client/track-audio.js'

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

function flight() {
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
  function frame(t, live = true) {
    draw(37, 1 / 60, null, 1, false, live, null, t === null ? null : { scoop: t })
    group.updateMatrixWorld()
  }
  return { hull, props, frame }
}

test('the flying boat fills the upper chase view on the jump and the flat lane', () => {
  const { hull, frame } = flight()
  frame(2.21)
  const vertex = new T.Vector3()
  const extent = new T.Box3()
  const position = hull.geometry.attributes.position
  for (const aspect of [16 / 9, 390 / 844]) {
    const camera = new T.PerspectiveCamera(53, aspect, 0.12, 720)
    const rig = chaseCamera(camera, new T.Vector3())
    for (const v of [18, 40, 68, 85]) {
      for (const [x, lift] of [
        [-5, 0],
        [0, 0],
        [4.4, 0],
        [4.4, 3]
      ]) {
        rig.reset()
        rig.aim(track, { s: 1255, x, lift, v, steer: 0 }, 1 / 60, 30, 1800, false, 'chase')
        extent.makeEmpty()
        for (let i = 0; i < position.count; i++) {
          vertex.fromBufferAttribute(position, i).applyMatrix4(hull.matrixWorld).project(camera)
          extent.expandByPoint(vertex)
        }
        const { min, max } = extent
        assert.ok(min.y > 0 && min.z > 0 && max.z < 1)
        const width = (Math.min(max.x, 1) - Math.max(min.x, -1)) / 2
        assert.ok(width > (aspect < 1 ? 0.38 : 0.15))
        assert.ok((max.y + min.y) / 2 < 0.93)
      }
    }
  }
})

test('the bank, both propellers and the climb seek together and leave a quiet sky on a camera cut', () => {
  const { hull, props, frame } = flight()
  assert.ok(!hull.visible)
  assert.equal(props.count, 2)
  assert.ok(hull.geometry.index.count + 2 * props.geometry.index.count < 6000)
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

test('belly spray stays offshore and shares the breaker pools on fast and compact renderers', () => {
  for (const software of [true, false]) {
    const group = new T.Group()
    const frame = lidoBreakers(group, track, software)
    assert.equal(group.children.length, 4)
    const [, drops, mist] = group.children
    const camera = new T.PerspectiveCamera(54, 16 / 9, 0.12, 720)
    camera.position.set(158, 19, 204)
    camera.lookAt(119, 22, 249)
    camera.updateMatrixWorld()
    const draw = (scoop, scale = 1) => frame('gulls', 1254, -1, 1.8, camera, scale, null, { scoop })
    const pools = [drops, mist]
    for (let i = -150; i < 540; i += 4) {
      draw(i / 100)
      for (const mesh of pools) {
        assert.ok(mesh.count <= mesh.instanceMatrix.count)
        const pos = mesh.instanceMatrix.array
        for (let j = 0; j < mesh.count; j++) {
          assert.ok(pos[16 * j + 13] > 0)
          assert.ok(pos[16 * j + 14] > 242)
        }
      }
    }
    draw(2.2)
    const count = mist.count
    assert.ok(count > 120 && drops.count > 100)
    const matrix = mist.instanceMatrix.array.slice(0, count * 16)
    draw(2.2, 0.68)
    if (!software) assert.ok(mist.count < count * 0.6)
    draw(null)
    assert.ok(pools.every(m => !m.visible && m.count === 0))
    draw(2.2)
    assert.deepEqual(mist.instanceMatrix.array.slice(0, count * 16), matrix)
  }
})

test('the propeller pressure catches up to the bank, then passes right and drops in pitch', () => {
  for (const v of [18, 40, 68, 85]) {
    const me = { id: 'me', v }
    const read = driverShow(c => c.id === 'me')
    let approach, closest, exit
    for (let frame = -120; frame <= 90; frame++) {
      const t = frame / 60
      me.s = 1255 + t * v
      const ages = read(track, me, 30 + t)
      const ear = track.sample(me.s, 4)
      const p = {}
      if (!passSound(p, track, 30 + t, me, ear, ages)) continue
      assert.ok(p.age < ages.scoop)
      if (frame === 0) approach = p
      if (frame === 84) exit = p
      if (!closest || p.level > closest.level) closest = p
    }
    assert.ok(approach.pan < 0 && exit.pan > 0)
    assert.ok(approach.rate > closest.rate && closest.rate > exit.rate)
    assert.ok(closest.level > approach.level && closest.level > exit.level)
    assert.equal(passSound({}, track, 5.33, me, track.sample(me.s), null), false)
  }
})
