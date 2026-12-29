import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { mill } from '../client/vale-mill.js'
import { harvest } from '../client/mill-gust.js'
import { cues } from '../client/course-cues.js'

const track = TRACKS.vale
const [kind, , site, side] = cues.vale.find(c => c[0] === 'harvest')
const point = track.sample(site)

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
