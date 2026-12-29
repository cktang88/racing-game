import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { harbourShow } from '../client/harbour-show.js'
import { cues } from '../client/course-cues.js'

function rig(software = false) {
  const group = new T.Group()
  const show = harbourShow(group, TRACKS.nami, software)
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  assert.equal(group.children.length, 1)
  const mesh = group.children[0]
  assert.ok(mesh.isInstancedMesh && !mesh.visible)
  function pose([kind, trigger, station, side], t, scale = 1) {
    const p = TRACKS.nami.sample(trigger)
    const q = TRACKS.nami.sample(station)
    camera.position.set(p.x, p.y + 3, p.z)
    camera.lookAt(q.x, q.y + 5, q.z)
    camera.updateMatrixWorld()
    show(kind, station, side, t, camera, scale)
  }
  return { pose, mesh, show }
}

test('Nami keeps both volleys and falling steel in one bounded upload on each tier', () => {
  for (const lite of [true, false]) {
    const { pose, mesh, show } = rig(lite)
    for (const cue of cues.nami) {
      let peak = 0
      for (let i = 0; i <= 100; i++) {
        pose(cue, i / 20)
        assert.equal(mesh.visible, mesh.count > 0)
        if (mesh.visible) {
          peak = Math.max(peak, mesh.count)
          for (const attr of [mesh.instanceColor, mesh.instanceMatrix]) {
            assert.ok(mesh.count <= attr.count)
            const n = mesh.count * attr.itemSize
            assert.equal(attr.updateRanges[0].count, n)
            assert.ok(attr.array.subarray(0, n).every(Number.isFinite))
          }
        }
      }
      assert.ok(!mesh.visible && peak > 100)
      pose(cue, 1)
      const n = mesh.count
      pose(cue, 1, 0.65)
      assert.ok(lite ? mesh.count === n : mesh.count < n)
      show(null)
      assert.ok(!mesh.visible && !mesh.count)
    }
  }
})

test('Nami effects replay by race age regardless of intervening venues or frame rate', () => {
  const { pose, mesh } = rig()
  for (const cue of cues.nami) {
    pose(cue, 1.24)
    const capture = () => mesh.instanceMatrix.array.slice(0, mesh.count * 16)
    const snapshot = capture()
    for (const other of cues.nami) pose(other, 0.75)
    pose(cue, 1.24)
    assert.deepEqual(capture(), snapshot)
    pose(cue, 1.3)
    assert.notDeepEqual(capture(), snapshot)
  }
})

test('Foundry light starts at the overhead plant and descends to the sloped road', () => {
  const { pose, mesh } = rig()
  const foundry = cues.nami.find(([kind]) => kind === 'foundry')
  function heightRange(t) {
    pose(foundry, t)
    let low = Infinity,
      high = -Infinity
    const m = new T.Matrix4()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m)
      const y = m.elements[13]
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
    return [low, high]
  }

  const [start] = heightRange(0.22)
  const [ground, source] = heightRange(1.48)
  const [, embers] = heightRange(2.8)
  assert.ok(start > 36 && source > 38)
  assert.ok(ground > 22 && ground < 25)
  assert.ok(embers > 23 && embers < 30)
})
