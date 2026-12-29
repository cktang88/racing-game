import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import { TRACKS } from '../shared/track.js'
import { createRace, DT } from '../shared/sim.js'
import { chaseCamera } from '../client/chase-camera.js'
import { flock } from '../client/flock.js'
import { cueClock, cues } from '../client/course-cues.js'

const species = ['condors', 'gulls', 'starlings', 'bells']
for (const [id, list] of Object.entries(cues)) {
  for (const [kind, trigger, station, side] of list) {
    if (!species.includes(kind)) continue
    test(`${id} ${station}m: ${kind === 'bells' ? 'doves' : kind} cross the chase view in one draw and replay deterministically`, () => {
      const group = new Group()
      const track = TRACKS[id]
      const draw = flock(group, track, false)
      assert.equal(group.children.length, 1)
      const [mesh] = group.children
      assert.equal(mesh.visible, false)
      const camera = new PerspectiveCamera(55, 16 / 9, 0.12, 720)
      const rig = chaseCamera(camera, new Vector3())
      const race = createRace([{ id: 'me', model: 'pack', power: 'pack' }], id, 'tour', 0, false)
      const me = race.cars[0]
      me.x = 0
      me.v = 40
      const age = 1.25
      me.s = trigger + age * me.v
      rig.reset()
      rig.aim(track, me, DT, me.s / 40, 1000, false, 'chase')
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      draw(kind, station, side, age, camera)
      assert.equal(mesh.visible, true)
      mesh.updateMatrixWorld()
      const g = mesh.geometry
      const a = g.attributes.position
      const p = new Vector3()
      let seen = 0
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).project(camera)
        if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1) seen++
      }
      assert.ok(seen / a.count > 0.25, `only ${seen}/${a.count} vertices visible`)
      assert.ok(g.index.array.every(i => i < a.count))
      assert.ok(g.index.count / 3 < 13000)
      const frame = a.array.slice()
      for (let tick = 0; tick < 50; tick++) {
        draw(kind, station, side, tick * 0.1, camera)
        assert.ok(a.array.every(Number.isFinite))
        // Local +Z points toward the approaching cars. Check the banked
        // surface below the birds, not the height of the centreline.
        for (let i = 0; i < a.count; i += 11) {
          const x = a.getX(i)
          if (Math.abs(x) > 11) continue
          const surface = track.sample(station - a.getZ(i), x)
          assert.ok(mesh.position.y + a.getY(i) - surface.y > 2)
        }
      }
      assert.notDeepEqual(a.array, frame)
      draw(kind, station, side, age, camera)
      assert.deepEqual(a.array, frame)
      for (const t of [-0.01, 5]) {
        draw(kind, station, side, t, camera)
        assert.equal(mesh.visible, false)
      }
      draw(kind, station, side, age, camera)
      draw(null)
      assert.equal(mesh.visible, false)
      camera.position.addScalar(500)
      draw(kind, station, side, age, camera)
      assert.equal(mesh.visible, false)
    })
  }
}

function boostedFlight(track, type, count, pixels, minimum, target, software = false) {
  const g = new Group(), draw = flock(g, track, software)
  const mesh = g.children[0], pos = mesh.geometry.attributes.position
  const camera = new PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const rig = chaseCamera(camera, new Vector3()), clip = new Matrix4(), p = new Vector3()
  const me = createRace([{ id: 'me' }], track.id, 'tour', 0, false).cars[0]
  me.x = 0
  me.v = 85
  for (const [i, [kind, trigger, site, side]] of cues[track.id].entries()) {
    if (kind !== type) continue
    const time = cueClock(track)
    let frames = 0
    rig.reset()
    for (let f = 0; f < 90; f++) {
      me.s = trigger - 100 + me.v * f / 30
      rig.aim(track, me, 1 / 30, f / 30, 1000, false, 'chase')
      draw(kind, site, side, time(me, f / 30)[i], camera, software ? 0.7 : 1)
      if (!mesh.visible) continue
      mesh.updateMatrixWorld()
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld)
      // Test the entire silhouette at 800 × 450 or 640 × 360. A wingtip or tiny
      // shape at the edge of the frame is not a readable flypast.
      const stride = pos.count / count
      let seen = 0
      for (let b = 0; b < count; b++) {
        let left = 1, right = -1, top = -1, bottom = 1, full = true
        for (let j = 0; j < stride; j++) {
          p.fromBufferAttribute(pos, b * stride + j).applyMatrix4(clip)
          if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1) {
            full = false
            break
          }
          left = Math.min(left, p.x)
          right = Math.max(right, p.x)
          bottom = Math.min(bottom, p.y)
          top = Math.max(top, p.y)
        }
        const size = Math.hypot(400 * (right - left), 225 * (top - bottom)) * (software ? 0.8 : 1)
        if (full && size >= pixels) seen++
      }
      if (seen >= minimum) frames++
    }
    assert.ok(frames >= target, site + ' m: ' + frames + ' frames')
  }
}

test('boost leaves time to see three entire condors or nine startled doves in frame', () => {
  boostedFlight(TRACKS.spire, 'condors', 5, 23, 3, 14)
  boostedFlight(TRACKS.vale, 'bells', 46, 9, 9, 19)
  boostedFlight(TRACKS.vale, 'bells', 25, 9, 5, 17, true)
})

test('the murmuration reduces upload and draw size on constrained devices', () => {
  const [kind, , station, side] = cues.delta.find(c => c[0] === 'starlings')
  function budget(software, scale) {
    const group = new Group()
    const update = flock(group, TRACKS.delta, software)
    update(kind, station, side, 1, null, scale)
    const g = group.children[0].geometry
    return { draw: g.drawRange.count, upload: g.attributes.position.updateRanges[0].count }
  }
  const full = budget(false, 1)
  const reduced = budget(false, 0.6)
  const low = budget(true, 0.6)
  for (const key of ['draw', 'upload']) {
    assert.ok(full[key] > reduced[key])
    assert.ok(reduced[key] > low[key])
    assert.ok(low[key] > 0)
  }
  const group = new Group()
  flock(group, TRACKS.caldera, true)(null)
  assert.equal(group.children.length, 0)
})

test('the starling flock keeps a dense following knot and open lead on both budgets', () => {
  const [kind, , station, side] = cues.delta.find(c => c[0] === 'starlings')
  for (const software of [false, true]) {
    const group = new Group()
    const draw = flock(group, TRACKS.delta, software)
    draw(kind, station, side, 1.25, null, software ? 0.7 : 1)
    const pos = group.children[0].geometry.attributes.position
    const vertices = pos.updateRanges[0].count / 3
    let knot = 0,
      lead = 0
    for (let i = 0; i < vertices; i++) {
      const x = side * pos.getX(i)
      if (x < 0) lead++
      if (Math.abs(x - 10) < 2.36 && Math.abs(pos.getY(i) - 5.4) < 2) knot++
    }
    assert.ok(knot > 0.3 * vertices && knot < 0.6 * vertices)
    assert.ok(lead > 0.1 * vertices)
  }
})
