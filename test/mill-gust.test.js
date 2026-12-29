import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { mill } from '../client/vale-mill.js'
import { harvest } from '../client/mill-gust.js'
import { cues, cueClock } from '../client/course-cues.js'
import { brakingZones } from '../client/braking.js'
import { chaseCamera } from '../client/chase-camera.js'
import { createRace } from '../shared/sim.js'

const track = TRACKS.vale
const [kind, , site, side] = cues.vale.find(c => c[0] === 'harvest')
const point = track.sample(site)

test('the gust opens a sightline to the 30 m board through the mill bend', () => {
  const { s, side: direction } = brakingZones(track).find(zone => zone.s > site)
  const rack = new T.Vector3().copy(track.sample(s - 30, -direction * 10.34))
  rack.y += 2.01
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const rig = chaseCamera(camera, new T.Vector3())
  const group = new T.Group(), gust = harvest(group, track, false)
  const me = createRace([{ id: 'me' }], 'vale', 'tour', 0, false).cars[0]
  const sample = new T.Vector3(), board = new T.Vector3()
  const [straw] = group.children
  me.x = 0
  for (const v of [28, 40, 75]) {
    const clock = cueClock(track, [cues.vale.find(c => c[0] === 'harvest')])
    me.v = v
    rig.reset()
    for (let i = 0; i < 180; i++) {
      me.s = site - 130 + i * v / 30
      if (me.s >= s - 32) break
      rig.aim(track, me, 1 / 30, i / 30, 1000, false, 'chase')
      gust(kind, site, side, clock(me, i / 30)[0], camera, 1)
      if (!straw.visible) continue
      board.copy(rack).applyMatrix4(camera.matrixWorldInverse)
      let overlap = 0
      for (let k = 0; k < straw.count; k++) {
        sample.fromArray(straw.instanceMatrix.array, k * 16 + 12).applyMatrix4(camera.matrixWorldInverse)
        if (sample.z < board.z || sample.z >= 0) continue
        sample.multiplyScalar(board.z / sample.z).sub(board)
        if (Math.abs(sample.x) < 1.07 && Math.abs(sample.y) < 0.88) overlap++
      }
      assert.equal(overlap, 0, 'straw over the 30 m board at ' + me.s)
    }
  }
})

test('mill gust follows the grade from left to right and fades clear of a close lens', () => {
  for (const software of [false, true]) {
    const group = new T.Group(), camera = new T.PerspectiveCamera()
    const gust = harvest(group, track, software)
    const [straw, dust] = group.children
    camera.position.copy(track.sample(site - 38))
    const render = (t, scale = 1) => gust(kind, site, side, t, camera, scale)
    const average = t => {
      render(t)
      let sum = 0
      const a = straw.instanceMatrix.array
      for (let i = 0; i < straw.count; i++) {
        const k = i * 16 + 12
        sum += (a[k] - point.x) * Math.cos(point.heading) + (a[k + 2] - point.z) * Math.sin(point.heading)
      }
      return sum / straw.count
    }
    assert.ok(average(0.55) < -7)
    assert.ok(Math.abs(average(1.31)) < 2)
    const before = straw.instanceMatrix.array.slice(0, straw.count * 16)
    assert.ok(average(1.98) > 6)
    if (!software) {
      render(1.31, 0.69)
      assert.ok(straw.count * 16 < before.length * 0.6)
    }
    render(1.31)
    assert.deepEqual(before, straw.instanceMatrix.array.slice(0, straw.count * 16))
    camera.position.copy(point)
    camera.position.y += 3
    for (let k = 1; k < 50; k++) {
      render(k / 10)
      for (const mesh of [straw, dust]) {
        assert.equal(mesh.visible, mesh.count > 0)
        if (!mesh.visible) continue
        assert.ok(mesh.count <= mesh.instanceMatrix.count)
        assert.equal(mesh.instanceMatrix.updateRanges[0].count, mesh.count * 16)
        assert.equal(mesh.instanceColor.updateRanges[0].count, mesh.count * 3)
        const m = new T.Matrix4(), p = new T.Vector3()
        for (let i = 0; i < mesh.count; i += 11) {
          mesh.getMatrixAt(i, m)
          assert.ok(m.elements.every(Number.isFinite))
          p.setFromMatrixPosition(m)
          assert.ok(p.distanceTo(camera.position) > 1.49)
        }
      }
    }
    gust(null)
    assert.ok(!straw.visible && !dust.visible)
  }
})

test('a paused driver adds no cumulative rotation to the windmill and calm restores its reference pose', () => {
  const group = new T.Group(), sails = new T.Object3D()
  const batch = {
    box() {}, beam() {}, face() {}, sheet() {},
    rig(name, finish, draw, pose) {
      pose(sails, 3)
    }
  }
  group.userData.millGust = mill(batch, track.sample(2290, 26), () => {})
  const base = sails.rotation.z
  const gust = harvest(group, track, false)
  for (let i = 0; i < 5; i++) {
    gust(kind, site, side, 2.28, null, 1)
    assert.ok(Math.abs(sails.rotation.z - base - 0.22) < 1e-6)
  }
  gust(null)
  assert.equal(sails.rotation.z, base)
})
