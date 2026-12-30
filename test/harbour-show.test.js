import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { TRACKS } from '../shared/track.js'
import { harbourShow } from '../client/harbour-show.js'
import { steelCascade } from '../client/nami-steel.js'
import { cues, cueClock } from '../client/course-cues.js'
import { wetReflections } from '../client/wet-reflections.js'
import { chaseCamera } from '../client/chase-camera.js'
import { createRace } from '../shared/sim.js'

// The software stream stores the four actual vertices in place of the
// instance transform. Opposite corners still give the source position.
function centre(mesh, i, p = new T.Vector3()) {
  if (mesh.isInstancedMesh) return p.fromArray(mesh.instanceMatrix.array, i * 16 + 12)
  const { position } = mesh.geometry.attributes
  const a = i * 4, b = a + 3
  return p.set(
    (position.getX(a) + position.getX(b)) / 2,
    (position.getY(a) + position.getY(b)) / 2,
    (position.getZ(a) + position.getZ(b)) / 2
  )
}

function rig(software = false) {
  const group = new T.Group()
  const show = harbourShow(group, TRACKS.nami, software)
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  assert.equal(group.children.length, 1)
  const mesh = group.children[0]
  assert.equal(!!mesh.isInstancedMesh, !software)
  assert.ok(!mesh.visible)
  function pose([kind, trigger, station, side], t, scale = 1) {
    const p = TRACKS.nami.sample(trigger)
    const q = TRACKS.nami.sample(station)
    camera.position.set(p.x, p.y + 3, p.z)
    camera.lookAt(q.x, q.y + 5, q.z)
    camera.updateMatrixWorld()
    show(kind, station, side, t, camera, scale)
  }
  return { pose, mesh, show, group }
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
          if (cue[0] === 'shells') {
            for (let j = 0; j < mesh.count; j++) assert.ok(centre(mesh, j).y > 0)
          }
          const attributes = lite
            ? [mesh.geometry.attributes.color, mesh.geometry.attributes.position]
            : [mesh.instanceColor, mesh.instanceMatrix]
          if (lite) assert.equal(mesh.geometry.drawRange.count, mesh.count * 6)
          for (const attr of attributes) {
            const size = mesh.count * (lite ? 4 : 1)
            assert.ok(size <= attr.count)
            const n = size * attr.itemSize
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

test('the first comet climbs ballistically over a trail of cooling fragments on both tiers', () => {
  for (const lite of [true, false]) {
    const { pose, mesh } = rig(lite)
    for (const cue of cues.nami.filter(c => c[0] === 'shells')) {
      function head(t) {
        pose(cue, t)
        return centre(mesh, 0)
      }
      const start = head(0.1), mid = head(0.25), end = head(0.4)
      const dy = end.y - mid.y
      assert.ok(dy > 3 && mid.y - start.y > dy)
      assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 2)
      let tail = 0
      for (let i = 1; i < mesh.count; i++) {
        const point = centre(mesh, i)
        if (point.y > mid.y || Math.abs(point.x - end.x) > 8) continue
        tail++
      }
      assert.ok(tail >= 4)
      const peak = head(0.4299)
      assert.ok(peak.y > end.y)
    }
  }
})

test('the last shells clear the lap panel and frame edge, leaving smoke after the final ember', () => {
  const track = TRACKS.nami
  const me = createRace([{ id: 'driver' }], track.id, 'tour', 0, false).cars[0]
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const chase = chaseCamera(camera, new T.Vector3())
  const { pose, mesh, group } = rig()
  const p = new T.Vector3()
  me.x = 0
  for (const cue of cues.nami.filter(c => c[0] === 'shells')) {
    // At ignition each reflection source is at the shell centre.
    const launch = new T.Vector3()
    const peony = new T.Vector3()
    if (cue[2] === 1578) {
      pose(cue, 1.48)
      group.userData.harbourLights((x, y, z) => peony.set(x, y, z))
    }
    pose(cue, 2.12)
    group.userData.harbourLights((x, y, z) => launch.set(x, y, z))
    for (const speed of [40, 78]) {
      me.v = speed
      me.s = cue[2] - 12
      chase.reset()
      chase.aim(track, me, 1 / 60, me.s / me.v, 1000, false, 'chase')
      camera.updateMatrixWorld()
      p.copy(launch).project(camera)
      assert.ok(p.y < 0.86 && p.y > 0.3, String(p.y))
      if (cue[2] === 1578) {
        p.copy(peony).project(camera)
        assert.ok(p.x > -0.95 && p.x < -0.46 && p.y > 0.35 && p.y < 0.65)
      }
    }
    pose(cue, 4.31)
    assert.ok(mesh.count > 0 && mesh.count < 20)
    assert.ok(mesh.instanceColor.array.subarray(0, mesh.count * 3).every(c => c >= 0 && c < 0.1))
    pose(cue, 4.97)
    assert.ok(!mesh.visible)
  }
})

test('harbour light follows the existing asphalt grain and clears after a cut or reduced motion', () => {
  const track = TRACKS.nami
  const race = createRace([{ id: 'driver' }], track.id, 'tour', 0, false)
  const me = race.cars[0]
  me.x = 0
  me.v = 40
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const chase = chaseCamera(camera, new T.Vector3())
  for (const software of [true, false]) {
    const g = new T.Group()
    const wet = wetReflections(g, track, software)
    const show = harbourShow(g, track, software)
    const deck = g.children[0]
    // Isolate the show from brake lights and headlamps.
    const draw = () => wet.update(camera, { cars: [] }, me, software ? 0.68 : 1)
    for (const [kind, trigger, station, side] of cues.nami) {
      me.s = trigger + 48
      chase.reset()
      chase.aim(track, me, 1 / 60, me.s / me.v, 1000, false, 'chase')
      show(kind, station, side, 1.2, camera, 1)
      draw()
      assert.ok(deck.visible, kind + ' at ' + station)
      const { color, uv, position } = deck.geometry.attributes
      const n = position.updateRanges[0].count / 3
      assert.ok(n < 2000 && n > 14)
      assert.equal(color.updateRanges[0].count, n * 4)
      assert.equal(uv.updateRanges[0].count, n * 2)
      const red = color.getX(0)
      assert.ok(red > color.getZ(0))
      for (let i = 0; i < n; i++) {
        assert.ok(uv.getX(i) >= 0 && uv.getX(i) <= 1)
        assert.ok(Number.isFinite(color.getW(i)))
      }
      show(null)
      draw()
      assert.ok(!deck.visible)
      assert.equal(deck.geometry.drawRange.count, 0)
    }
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

test('skipping steel stays on the wet shoulders of the downhill turn', () => {
  const track = TRACKS.nami
  for (const lite of [false, true]) {
    let left = 0, right = 0
    function contact(_, x, y, z) {
      // Project the moving glint back onto the centre spline. Use the
      // road height there, independent of the flight's tangent plane.
      let station = 2376
      for (let i = 0; i < 4; i++) {
        const p = track.sample(station)
        station += (x - p.x) * Math.sin(p.heading) - (z - p.z) * Math.cos(p.heading)
      }
      const p = track.sample(station)
      const d = (x - p.x) * Math.cos(p.heading) + (z - p.z) * Math.sin(p.heading)
      assert.ok(Math.abs(d) > 4 && Math.abs(d) < 8.6)
      assert.ok(y > p.y && y < p.y + 0.065)
      if (d < 0) left++
      else right++
    }
    const quiet = () => {}
    const draw = steelCascade(track, lite, quiet, quiet, quiet, contact)
    const eye = track.sample(2354)
    for (let i = 0; i < 100; i++) draw(i / 25, lite, eye)
    assert.ok(left > 500 && right > 500)
  }
})

test('at 85 m/s both fans of the Hibana salute remain visible at phone detail', () => {
  const { show, mesh } = rig(true)
  const track = TRACKS.nami
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const chase = chaseCamera(camera, new T.Vector3())
  const me = createRace([{ id: 'driver' }], track.id, 'tour', 0, false).cars[0]
  me.x = 0
  me.v = 85
  const p = new T.Vector3()
  const clock = cueClock(track)
  const index = cues.nami.findIndex(c => c[0] === 'salute')
  const [kind, trigger, station, side] = cues.nami[index]
  let frames = 0
  for (let f = 0; f < 180; f++) {
    me.s = trigger - 102 + me.v * f / 30
    chase.aim(track, me, 1 / 30, f / 30, 1000, false, 'chase')
    const ages = clock(me, f / 30)
    show(kind, station, side, ages[index], camera, 0.68, me, ages)
    let left = 0, right = 0
    for (let i = 0; i < mesh.count; i++) {
      if (mesh.geometry.attributes.color.getX(i * 4) < 3) continue
      centre(mesh, i, p).project(camera)
      if (Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) > 1) continue
      if (p.x < -0.12) left++
      if (p.x > 0.12) right++
    }
    if (left >= 2 && right >= 2) frames++
  }
  assert.ok(frames >= 90, frames + ' visible frames')
})

test('all Hibana banks light the deck on slow approaches and fit the existing pool during a boost', () => {
  const track = TRACKS.nami
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.12, 720)
  const chase = chaseCamera(camera, new T.Vector3())
  const me = createRace([{ id: 'driver' }], track.id, 'tour', 0, false).cars[0]
  me.x = 0
  for (const lite of [true, false]) {
    const { group, show, mesh } = rig(lite)
    for (const v of [12, 18, 40, 85]) {
      const clock = cueClock(track)
      me.v = v
      const banks = new Set()
      chase.reset()
      for (let f = 0; ; f++) {
        me.s = 1790 + (f * v) / 30
        if (me.s > 2190) break
        chase.aim(track, me, 1 / 30, f / 30, f + 1, false, 'chase')
        const ages = clock(me, f / 30)
        for (const [i, [kind, , station, side]] of cues.nami.entries()) {
          if (kind !== 'salute' || ages[i] < 0 || ages[i] >= 5) continue
          show(kind, station, side, ages[i], camera, 1, me, ages)
          assert.ok(mesh.count <= (lite ? mesh.geometry.attributes.position.count / 4 : mesh.instanceMatrix.count))
          let lights = 0
          group.userData.harbourLights(() => lights++)
          assert.ok(lights <= 4)
          if (ages[i] >= 0.4 && ages[i] < 0.51) {
            assert.ok(mesh.visible && mesh.count > 20 && lights >= 2)
            banks.add(i)
          }
        }
      }
      assert.equal(banks.size, 3)
    }
  }
})
