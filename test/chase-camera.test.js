import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, PerspectiveCamera, Vector3 } from 'three'
import { alignToRoad } from '../client/road-pose.js'
import { chaseCamera } from '../client/chase-camera.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
import { createRace, DT, predictCar, stepRace } from '../shared/sim.js'

const views = ['chase', 'close', 'wide']
const aspects = [16 / 9, 390 / 844, 1 / 3]
const tracks = Object.values(TRACKS)

function fixture(track, aspect = 16 / 9, view = 'chase') {
  const camera = new PerspectiveCamera(50, aspect, 0.12, 720)
  const focus = new Vector3()
  const rig = chaseCamera(camera, focus)
  const root = new Object3D()
  return {
    ...rig,
    camera,
    focus,
    update(c, calm = false, ticks = 330, time = ticks * DT) {
      rig.aim(track, c, DT, time, ticks, calm, view)
      const p = track.sample(c.s, c.x, c.route)
      alignToRoad(root, c, p, track)
    },
    project(x, y, z) {
      return new Vector3(x, y, z).applyQuaternion(root.quaternion).add(root.position).project(camera)
    }
  }
}

test('a change of route at either end of any shortcut preserves the shot', () => {
  for (const track of tracks) {
    const car = createRace([], track.id).cars[0]
    for (const cut of track.cuts)
      for (const edge of [cut.start, cut.end])
        for (const offset of [-2.2, 0, 2.2])
          for (const view of views)
            for (const aspect of aspects) {
              const { camera, update, project } = fixture(track, aspect, view)
              const delta = edge === cut.start ? 1e-5 : -1e-5
              Object.assign(car, { s: edge - delta, x: cut.side * CUT_CENTER + offset, v: 55, route: 0 })
              update(car)
              const before = project(0, 0.8, 0)
              const eye = camera.position.clone()
              const direction = camera.quaternion.clone()
              Object.assign(car, { s: edge + delta, x: offset, route: cut.route })
              update(car)
              const at = cut.name + ' at ' + edge + ' in ' + view
              assert.ok(eye.distanceTo(camera.position) < 0.1, at)
              assert.ok(direction.angleTo(camera.quaternion) < 0.007, at)
              assert.ok(before.distanceTo(project(0, 0.8, 0)) < 0.005, at)
            }
  }
})

test('takeoff, flight and landing keep the rear in view with stock trim and a raised wing', () => {
  for (const track of tracks)
    for (const ramp of track.ramps) {
      const cameras = views.flatMap(view => aspects.map(aspect => fixture(track, aspect, view)))
      for (const raised of [false, true]) {
        const car = createRace([{ id: '1', model: 'pack', power: 'pack' }], track.id).cars[0]
        Object.assign(car, {
          s: ramp.s - 19,
          x: ramp.x,
          v: 46.8,
          chassis: raised ? 'lift' : 'street',
          aero: raised ? 'wing' : 'sport'
        })
        let peak = 0
        for (const camera of cameras) camera.reset()
        for (let tick = 0; tick < 120; tick++) {
          predictCar(car, { gas: true, steer: (ramp.x - car.x) * 0.48 })
          peak = Math.max(peak, car.lift)
          for (const { update, project } of cameras) {
            update(car)
            const at = track.id + ' at ' + car.s
            const plate = project(0, raised ? 1 : 0.72, 2.08)
            assert.ok(plate.y < 0.05 && plate.y > -0.93, at)
            for (const side of [-1, 1]) {
              const tyre = project(side * 0.96, 0.05, 1.56)
              const wing = project(side * 1.15, raised ? 2.34 : 1.24, 1.95)
              assert.ok(tyre.y > -1 && Math.abs(tyre.x) < 1, at)
              assert.ok(wing.y < 0.38 && Math.abs(wing.x) < 1, at)
            }
          }
          if (peak && !car.lift) break
        }
        assert.ok(peak > 2.5 && !car.lift)
      }
    }
})

test('the close lens survives a hard first tick of a hop beside the Lido ramp', () => {
  const track = TRACKS.lido
  const c = createRace([], track.id).cars[0]
  Object.assign(c, {
    s: 988.53,
    x: -4.73,
    v: 43,
    air: 1.07,
    lift: 0.196,
    tilt: 0.263,
    yaw: 0.109,
    chassis: 'trike',
    aero: 'sport'
  })
  const { project, update } = fixture(track, 16 / 9, 'close')
  update(c)
  assert.ok(project(0, 0.05, 2.34).y > -0.96)
})

test('a hop from rest keeps the trike tyre in both rear shots', () => {
  const track = TRACKS.lido
  const race = createRace([{ id: 'd', chassis: 'trike', aero: 'sport' }], track.id)
  const car = Object.assign(race.cars[0], { s: 870, x: 5, item: 'hop', v: 0 })
  const cameras = ['chase', 'close'].map(view => fixture(track, 16 / 9, view))
  for (let i = 0; i < 66; i++) {
    stepRace(race, { d: { use: i === 0, brake: true } })
    if (!i) assert.ok(car.tilt > 0.35 && car.air)
    for (const { project, update } of cameras) {
      update(car)
      // Lower rear corner of the trike tyre silhouette used for camera fitting.
      assert.ok(project(0, 0.028, 2.487).y > -0.96, 'tick ' + i)
    }
  }
})

test('reduced motion bypasses steering roll, boost and crash shake, including the countdown', () => {
  const track = TRACKS.nami
  const car = createRace([], track.id).cars[0]
  const { camera, impact, update, focus } = fixture(track)
  update(car, true)
  const lens = camera.projectionMatrix.clone()
  const shot = camera.matrixWorld.clone()
  impact(0.9, -1)
  Object.assign(car, { v: 60, boosting: true, steer: 1, yaw: 0.3, drifting: true })
  update(car, true, -12)
  assert.ok(camera.projectionMatrix.equals(lens))
  assert.ok(camera.matrixWorld.equals(shot))
  assert.ok(Number.isFinite(focus.length()))
})

test('on a tall phone the close lens stays closer than chase, including the tall wing', () => {
  const track = TRACKS.lido
  const c = createRace([], track.id).cars[0]
  Object.assign(c, { s: 511, x: -2, v: 55 })
  for (const aspect of [1 / 3, 390 / 844, 0.5])
    for (const chassis of ['street', 'lift']) {
      c.chassis = chassis
      c.aero = chassis === 'lift' ? 'wing' : 'sport'
      const widths = views.map(view => {
        const { update, project } = fixture(track, aspect, view)
        update(c)
        return project(1, 0.87, 1.9).x - project(-1, 0.87, 1.9).x
      })
      const [chase, close, wide] = widths
      assert.ok(close > chase && chase > wide)
    }
})

test('a full boost keeps the car prominent without reversing the order of the rear cameras', () => {
  for (const track of tracks) {
    const car = createRace([], track.id).cars[0]
    Object.assign(car, { s: 480, x: 0, v: 65, chassis: 'street', aero: 'sport', yaw: 0 })
    for (const boosting of [false, true]) {
      car.boosting = boosting
      const widths = views.map(view => {
        const { update, project } = fixture(track, 16 / 9, view)
        for (let i = 0; i < 60; i++) update(car)
        const edge = sign => project(sign * 1.06, 0.775, 1.96)
        return 0.5 * (edge(1).x - edge(-1).x)
      })
      const [chase, close, wide] = widths
      assert.ok(close > chase && chase > wide)
      assert.ok(chase > (boosting ? 0.23 : 0.255) && chase < 0.34, track.id + ' width ' + chase)
    }
  }
})

test('a portrait camera previews the next bend while holding the car in frame', () => {
  for (const [track, s, x, metres] of [
    [TRACKS.nami, 551, -2, 37],
    [TRACKS.nami, 2591, 0, 38],
    [TRACKS.caldera, 1309, 0, 41],
    [TRACKS.lido, 1677, 0, 44]
  ]) {
    const c = Object.assign(createRace([], track.id).cars[0], {
      s,
      x,
      v: 65,
      yaw: 0.16,
      steer: 0.65,
      chassis: 'street',
      aero: 'sport'
    })
    const { update, camera, project } = fixture(track, 390 / 844)
    for (let i = 0; i < 48; i++) update(c)
    const point = track.sample(s + metres)
    const next = new Vector3(point.x, point.y + 0.6, point.z).project(camera)
    assert.ok(Math.abs(next.x) < 0.9, track.id + ' at ' + s)
    assert.ok(Math.abs(project(0, 0.8, 0).x) < 0.24)
    for (const side of [-1, 1]) assert.ok(Math.abs(project(side * 1.15, 0.7, 2.3).x) < 0.95)
  }
})

test('a hop landing on a steep deck does not snap the horizon', () => {
  const track = TRACKS.caldera
  const c = Object.assign(createRace([], track.id).cars[0], {
    s: 935.85,
    x: -3.7,
    v: 59,
    air: 0.06,
    lift: 0.61,
    tilt: -0.07,
    vy: -9.85
  })
  const { update, camera } = fixture(track)
  for (let i = 0; i < 20; i++) update(c)
  const before = camera.quaternion.clone()
  Object.assign(c, { lift: 0.55, tilt: 0.141, air: 0, vy: 0 })
  update(c)
  assert.ok(before.angleTo(camera.quaternion) < Math.PI / 180)
})

test('the same impact has the same displacement after 100 ms at three frame rates', () => {
  const track = TRACKS.lido
  const c = Object.assign(createRace([], track.id).cars[0], { s: 480, x: 0, v: 65 })
  function impact(fps, start) {
    const { aim, impact, camera } = fixture(track)
    aim(track, c, 1 / fps, start, 330, false, 'chase')
    const resting = camera.position.clone()
    impact(0.95, -1)
    for (let i = 1; i <= fps / 10; i++) aim(track, c, 1 / fps, start + i / fps, 330, false, 'chase')
    return camera.position.clone().sub(resting)
  }
  const low = impact(30, 2)
  assert.ok(low.length() > 0.08)
  assert.ok(low.distanceTo(impact(60, 4)) < 1e-7)
  assert.ok(low.distanceTo(impact(120, 8)) < 1e-7)
})

test('a boost and impact cannot bleed into the next spectator shot or reduced motion', () => {
  const track = TRACKS.nami
  const c = Object.assign(createRace([], track.id).cars[0], {
    s: 551,
    x: -2,
    v: 65,
    yaw: 0.29,
    steer: 1,
    boosting: true
  })
  const a = fixture(track),
    b = fixture(track)
  for (let i = 0; i < 60; i++) a.update(c)
  a.impact(0.8, -1)
  a.update(c)
  Object.assign(c, { s: 703, x: 3, v: 44, yaw: 0, steer: 0, boosting: false })
  a.reset()
  a.update(c)
  b.update(c)
  assert.ok(a.camera.matrixWorld.equals(b.camera.matrixWorld))
  assert.ok(a.camera.projectionMatrix.equals(b.camera.projectionMatrix))
  a.impact(0.6, 1)
  a.update({ ...c, boosting: true, yaw: 0.3, steer: -1 })
  a.update(c, true)
  b.update(c, true)
  assert.ok(a.camera.matrixWorld.equals(b.camera.matrixWorld))
  assert.ok(a.camera.projectionMatrix.equals(b.camera.projectionMatrix))
})

test('a corrected pose mid-bend keeps the rear axle stable on a tall phone', () => {
  const track = TRACKS.nami
  const car = Object.assign(createRace([], track.id).cars[0], {
    s: 2561,
    x: 0,
    v: 60,
    yaw: 0,
    steer: 0,
    chassis: 'street',
    aero: 'sport'
  })
  const { update, project } = fixture(track, 390 / 844)
  for (; car.s < 2591; car.s++) update(car)
  update(car)
  const plate = () => project(0, 0.72, 2.08).x * 0.5
  let last = plate()
  // At 60 m/s the next update advances 1 metre and corrects a 4 m error.
  for (const step of [5, 1, 1]) {
    car.s += step
    update(car)
    const next = plate()
    assert.ok(Math.abs(next - last) < 0.02)
    last = next
  }
})

test('redrawing a paused replay preserves the shot and the next moving frame', () => {
  const track = TRACKS.nami
  const c = Object.assign(createRace([], track.id).cars[0], {
    x: 0,
    v: 60,
    yaw: 0.21,
    steer: 0.6,
    boosting: true,
    chassis: 'street',
    aero: 'sport'
  })
  for (const aspect of aspects) {
    const live = fixture(track, aspect)
    const replay = fixture(track, aspect)
    for (let i = 0; i <= 30; i++) {
      c.s = 2561 + i
      live.update(c)
      replay.update(c)
    }
    function compare() {
      assert.ok(replay.camera.position.distanceTo(live.camera.position) < 1e-8)
      assert.ok(1 - Math.abs(replay.camera.quaternion.dot(live.camera.quaternion)) < 1e-10)
    }
    for (let i = 0; i < 5; i++) {
      replay.aim(track, c, 0, 5.5, 330, false, 'chase')
      compare()
    }
    c.s++
    replay.update(c)
    live.update(c)
    compare()
  }
})

test('the finishing shot stays behind the axle, between the rails and clear of the tyres', () => {
  for (const track of tracks) {
    const car = createRace([], track.id).cars[0]
    for (const view of views)
      for (const raised of [false, true])
        for (const v of [55, 80])
          for (const x of [-7.92, -4.5, 0, 4.5, 7.92]) {
            Object.assign(car, {
              v,
              x,
              finish: 220,
              chassis: raised ? 'lift' : 'street',
              aero: raised ? 'wing' : 'sport'
            })
            const { camera, update, project } = fixture(track, 16 / 9, view)
            const direction = camera.quaternion.clone()
            let fov
            for (let i = 0; i <= 105; i++) {
              car.s = track.length * lapsFor(track) + i * v * DT
              update(car, false, 13200 + i, 220 + i * DT)
              const label = `${track.id} ${view} at ${x} m, ${v} m/s, tick ${i}`
              if (!i) fov = camera.fov
              else assert.ok(direction.angleTo(camera.quaternion) < 0.05, label + ' jump')
              direction.copy(camera.quaternion)
              const p = track.sample(car.s - 6)
              const eye = camera.position
              const lane = (eye.x - p.x) * Math.cos(p.heading) + (eye.z - p.z) * Math.sin(p.heading)
              assert.ok(Math.abs(lane) < 8.55, label + ' rail ' + lane)
              const plate = project(0, raised ? 1 : 0.72, 2.08)
              assert.ok(
                plate.y > -0.85 && plate.y < 0.15 && Math.abs(plate.x) < 0.4,
                label + ' plate ' + plate.toArray()
              )
              for (const side of [-1, 1]) {
                const tyre = project(side * 0.96, 0.05, 1.56)
                const wing = project(side * 1.15, raised ? 2.34 : 1.24, 1.95)
                assert.ok(tyre.y > -0.999 && Math.abs(tyre.x) < 1, label + ' tyre ' + tyre.toArray())
                assert.ok(wing.y < 0.5 && Math.abs(wing.x) < 1, label + ' wing ' + wing.toArray())
              }
            }
            assert.ok(camera.fov < fov - 3)
          }
  }
})

test('crossing timing alone never moves the live, portrait or reduced-motion camera', () => {
  const track = TRACKS.lido
  const car = Object.assign(createRace([], track.id).cars[0], { v: 55, x: 3.2 })
  for (const view of views)
    for (const [aspect, calm] of [
      [16 / 9, false],
      [16 / 9, true],
      [390 / 844, false]
    ]) {
      const pre = fixture(track, aspect, view),
        after = fixture(track, aspect, view)
      for (let i = 0; i <= 90; i++) {
        car.s = track.length * lapsFor(track) + i * car.v * DT
        const t = 220 + i * DT
        pre.update({ ...car, finish: null }, calm, 13200 + i, t)
        after.update({ ...car, finish: 220 }, calm, 13200 + i, t)
        const fixed = calm || aspect < 1 || i <= 3
        if (fixed || i === 90) {
          assert.equal(pre.camera.matrixWorld.equals(after.camera.matrixWorld), fixed)
          assert.equal(pre.camera.projectionMatrix.equals(after.camera.projectionMatrix), fixed)
        }
      }
    }
})

test('a wide phone lens keeps the overtaking bonnet visible through a tight bend', () => {
  const track = TRACKS.nami
  const view = fixture(track, 390 / 844, 'wide')
  const [me, other] = createRace([], track.id).cars
  Object.assign(me, { x: -6.8, s: 575, v: 54, chassis: 'street', aero: 'clean' })
  Object.assign(other, { x: -4.4, v: 54, chassis: 'street', aero: 'clean' })
  for (let i = 0; i < 20; i++) view.update(me)
  for (const gap of [-5.21, -7.4, -10.5, -18]) {
    other.s = me.s + gap
    const p = track.sample(other.s, other.x)
    const root = new Object3D()
    alignToRoad(root, other, p, track)
    const nose = new Vector3(-0.6, 0.67, -2.2)
      .applyQuaternion(root.quaternion)
      .add(root.position)
      .project(view.camera)
    if (gap > -18)
      assert.ok(Math.abs(nose.x) < 1 && Math.abs(nose.y) < 1 && Math.abs(nose.z) < 1, 'bonnet at ' + gap)
    assert.equal(view.obscures(p, other, gap), gap === -18)
  }
})

test('a car flying through the boom cannot surround the eye even with its centre behind the lens', () => {
  const track = TRACKS.lido
  const view = fixture(track)
  const [me, other] = createRace([], track.id).cars
  Object.assign(me, { x: 0, s: 47, v: 54, chassis: 'street', aero: 'clean' })
  Object.assign(other, { x: 0, s: me.s - 7.9, v: 54, chassis: 'street', aero: 'clean', lift: 1.8, air: 0.4 })
  for (let i = 0; i < 20; i++) view.update(me)
  const p = track.sample(other.s, other.x)
  const root = new Object3D()
  alignToRoad(root, other, p, track)
  const eye = root.worldToLocal(view.camera.position.clone())
  assert.ok(Math.abs(eye.x) < 1 && Math.abs(eye.z) < 2 && eye.y > 0.1 && eye.y < 1.4)
  assert.ok(view.obscures(p, other, -7.9))
})

test('contact is visible against either rail, scales with the obstacle and settles during a grind', () => {
  const track = TRACKS.lido
  for (const side of [-1, 1]) {
    const c = Object.assign(createRace([], track.id).cars[0], { s: 30, x: side * 7.85, v: 45, grind: side })
    function displacement(source, strength, repeat = false, calm = false) {
      const a = fixture(track), b = fixture(track)
      a.update(c, calm)
      b.update(c, calm)
      a.impact(strength, side, source)
      let peak = 0
      for (let i = 1; i <= 36; i++) {
        if (repeat && i <= 6) a.impact(strength, side, source)
        a.update(c, calm)
        b.update(c, calm)
        const dy = Math.abs(a.project(0, 0.8, 0).y - b.project(0, 0.8, 0).y) / 2
        peak = Math.max(peak, dy)
        if (i * DT > 0.34) assert.ok(dy < 0.001)
      }
      return peak
    }
    const rail = displacement('rail', 0.8)
    const barrier = displacement('break', 0.35)
    const cone = displacement('cone', 0.35)
    assert.ok(rail > 0.005 && rail < 0.025)
    assert.ok(barrier > 0.0025 && barrier < rail)
    assert.ok(cone > 0 && cone < 0.005 && cone < barrier)
    assert.equal(displacement('rail', 0.8, true), rail)
    assert.equal(displacement('rail', 0.8, false, true), 0)
  }
})
