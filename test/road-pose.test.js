import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D, Vector3 } from 'three'
import { alignToRoad } from '../client/road-pose.js'
import { axles } from '../client/car-curves.js'
import { createRace, DT, predictCar, stepRace } from '../shared/sim.js'
import { solveChassis, suspension, wheelMotion } from '../shared/vehicle.js'
import { JUMP, padSpan } from '../shared/surfaces.js'
import { TRACKS } from '../shared/track.js'

function rig() {
  const root = new Object3D()
  root.userData.shadow = new Object3D()
  return root
}

// Independently locate the cross-section directly below a world-space
// tyre. Bisect along the spline, without using the pitch or curvature.
function station(track, wheel, c) {
  let left = c.s - 4,
    right = c.s + 4
  for (let i = 0; i < 13; i++) {
    const mid = (left + right) * 0.5
    const p = track.sample(mid, 0, c.route)
    if ((wheel.x - p.x) * Math.sin(p.heading) - (wheel.z - p.z) * Math.cos(p.heading) > 0) left = mid
    else right = mid
  }
  return (left + right) / 2
}
function position(root, x, z) {
  return new Vector3(x, 0, z).applyQuaternion(root.quaternion).add(root.position)
}
function check(root, track, c, ramp, limit) {
  const p = track.sample(c.s, c.x, c.route)
  alignToRoad(root, c, p, track)
  assert.ok(root.userData.shadow.visible)
  for (const z of axles)
    for (const side of [-1, 1]) {
      const wheel = position(root, side * (z > 0 ? 0.935 : 0.883), z)
      const s = station(track, wheel, c)
      const correction = ramp ? 0.033 + ((s - ramp.s + JUMP.run) * JUMP.height) / JUMP.run : 0
      const distance = wheel.y - track.sample(s, 0, c.route).y - correction
      assert.ok(Math.abs(distance) < limit, track.id + ' ' + s + ' gap ' + distance)
    }
}

test('wheels follow changes in grade while sliding on the inside and outside of a bend', () => {
  const root = rig()
  for (const track of Object.values(TRACKS)) {
    for (const yaw of [-0.4, 0, 0.4]) {
      for (const cut of track.cuts)
        for (let s = cut.start + 4; s <= cut.end - 4; s += 3)
          for (const x of [-1.2, 1.2]) {
            check(root, track, { s, x, route: cut.route, yaw, lift: 0, air: 0, tilt: 0 }, null, 0.025)
          }
      for (let s = 0; s < track.length; s += 6)
        for (const x of [-6, 0, 6]) {
          if (Math.abs(x) > track.edge(s, Math.sign(x)) - 1.8) continue
          if (track.pads.some(p => Math.abs(s - p.s) < padSpan(p) + 3) || track.ramps.some(r => Math.abs(s - r.s) < 15))
            continue
          check(root, track, { s, x, route: 0, yaw, lift: 0, air: 0, tilt: 0 }, null, 0.023)
        }
    }
  }
})

test('the extended inside line keeps all four patches against steep switchbacks', () => {
  const root = rig()
  for (const track of Object.values(TRACKS))
    for (let s = 0; s < track.length; s++) {
      const p = track.sample(s)
      if (Math.abs(p.pitch) < 0.13 || Math.abs(p.curvature) < 0.015) continue
      if (track.pads.some(p => Math.abs(s - p.s) < padSpan(p) + 3) || track.ramps.some(r => Math.abs(s - r.s) < 15))
        continue
      const x = Math.sign(p.curvature) * 7.6
      if (Math.abs(x) > track.edge(s, Math.sign(x)) - 1.05) continue
      for (const yaw of [-0.47, -0.23, 0, 0.23, 0.47])
        check(root, track, { s, x, route: 0, yaw, lift: 0, air: 0, tilt: 0 }, null, 0.023)
    }
})

test('front wheels climb first and the contact patch follows every raised deck until takeoff', () => {
  const root = rig()
  for (const track of Object.values(TRACKS))
    for (const r of track.ramps) {
      const start = r.s - JUMP.run
      const c = { s: start, x: r.x, route: 0, yaw: 0, lift: 0, air: 0, tilt: 0 }
      alignToRoad(root, c, track.sample(start, r.x), track)
      const front = position(root, 0, axles[0])
      const rear = position(root, 0, axles[1])
      const a = station(track, front, c),
        b = station(track, rear, c)
      assert.ok(
        Math.abs(front.y - track.sample(a).y - 0.033 - ((a - start) * JUMP.height) / JUMP.run) < 0.016
      )
      assert.ok(Math.abs(rear.y - track.sample(b).y) < 0.016)
      c.tilt = Math.atan(JUMP.height / JUMP.run)
      for (const yaw of [-0.24, 0, 0.24])
        for (let ds = 2; ds <= 10; ds++) {
          Object.assign(c, { s: start + ds, lift: (ds * JUMP.height) / JUMP.run, yaw })
          check(root, track, c, r, 0.01)
        }
      c.air = 1.1
      alignToRoad(root, c, track.sample(c.s, c.x), track)
      assert.equal(root.userData.shadow.visible, false)
    }
})

test('hops pitch smoothly and clear the road even with the trike rear axle and suspension droop', () => {
  const root = rig()
  for (const track of Object.values(TRACKS))
    for (const v of [0, 30, 60]) {
      const race = createRace([{ id: 'd', chassis: 'trike' }], track.id)
      const car = Object.assign(race.cars[0], { s: 870, x: 5, v, item: 'hop' })
      const chassis = suspension()
      let last = 0,
        peak = 0
      for (let i = 0; i < 80; i++) {
        stepRace(race, { d: { use: i === 0, brake: !v } })
        const p = track.sample(car.s, car.x)
        alignToRoad(root, car, p, track)
        solveChassis(chassis, car, p.curvature, DT)
        const tilt = root.rotation.x - root.userData.roadPitch
        assert.ok(Math.abs(tilt - last) < 0.06)
        last = tilt
        peak = Math.max(peak, tilt)
        if (!car.air) break
        assert.ok(!root.userData.shadow.visible)
        for (const [x, z] of [
          [0, 2.05],
          [-1.038, axles[0]],
          [1.038, axles[0]]
        ]) {
          const { travel } = wheelMotion(chassis, car, x, z, 0.399)
          const wheel = new Vector3(x, travel, z).applyQuaternion(root.quaternion).add(root.position)
          const s = station(track, wheel, car)
          const gap = wheel.y - track.sample(s).y
          // Allow the same grade tolerance as a grounded wheel at touchdown.
          assert.ok(gap > (i === 0 ? 0.1 : -0.023), track.id + ' tick ' + i + ' gap ' + gap)
        }
      }
      assert.ok(peak > 0.1 && !car.air)
    }
})

test('a trike entering or leaving a launcher keeps its rear tyre above the deck', () => {
  const model = rig()
  for (const track of Object.values(TRACKS))
    for (const ramp of track.ramps) {
      const car = createRace([{ id: 'd', chassis: 'trike' }], track.id).cars[0]
      Object.assign(car, { s: ramp.s - JUMP.run - 3, x: ramp.x, v: 65 })
      const spring = suspension()
      let entered = false,
        launched = false
      for (let i = 0; i < 36; i++) {
        predictCar(car, { gas: true, steer: (ramp.x - car.x) * 0.48 })
        const p = track.sample(car.s, car.x)
        alignToRoad(model, car, p, track)
        solveChassis(spring, car, p.curvature, DT)
        const { travel } = wheelMotion(spring, car, 0, 2.05, 0.399)
        const wheel = new Vector3(0, travel, 2.05).applyQuaternion(model.quaternion).add(model.position)
        const s = station(track, wheel, car)
        if (s > ramp.s) break
        const d = s - ramp.s + JUMP.run
        const rise = d > 0 ? 0.033 + (d * JUMP.height) / JUMP.run : 0
        const gap = wheel.y - track.sample(s).y - rise
        assert.ok(gap > -0.023, track.id + ' station ' + s + ' gap ' + gap)
        if (d < 0 && car.lift > 0) entered = true
        if (car.air) launched = true
      }
      assert.ok(entered && launched)
    }
})

test('firing a hop halfway up a ramp preserves wheel clearance and the launch angle', () => {
  const track = TRACKS.caldera
  const ramp = track.ramps[1]
  for (const [v, x, z] of [
    [65, 1.038, -1.405],
    [25, 0, 2.05]
  ]) {
    const race = createRace([{ id: 'd', chassis: 'trike' }], track.id)
    const car = race.cars[0]
    const model = rig()
    const spring = suspension()
    Object.assign(car, { s: ramp.s - 6, x: ramp.x, lift: JUMP.height / 2, v, item: 'hop' })
    alignToRoad(model, car, track.sample(car.s, car.x), track)
    const start = model.rotation.x
    stepRace(race, { d: { use: true } })
    const p = track.sample(car.s, car.x)
    alignToRoad(model, car, p, track)
    solveChassis(spring, car, p.curvature, DT)
    assert.ok(car.air && Math.abs(model.rotation.x - start) < 0.04)
    const { travel } = wheelMotion(spring, car, x, z, 0.399)
    const wheel = new Vector3(x, travel, z).applyQuaternion(model.quaternion).add(model.position)
    const s = station(track, wheel, car)
    const rise = 0.033 + ((s - ramp.s + JUMP.run) * JUMP.height) / JUMP.run
    assert.ok(wheel.y - track.sample(s).y - rise > -0.023)
  }
})

test('a hop fired in mid-air turns a falling nose back up without snapping in one frame', () => {
  const track = TRACKS.nami,
    ramp = track.ramps[3]
  const car = createRace([{ id: 'd', chassis: 'trike' }], track.id).cars[0]
  for (const hz of [30, 60, 120]) {
    const root = rig()
    function update(ds, dx, lift, vy, air, tilt) {
      Object.assign(car, { s: ramp.s + ds, x: ramp.x + dx, lift, vy, air, tilt, chassis: 'trike' })
      alignToRoad(root, car, track.sample(car.s, car.x), track, 1 / hz)
      return root.userData.tilt
    }
    const prev = update(1.045, 3.038, 1.364, -1.833, 0.279, -0.061)
    assert.ok(prev < 0)
    const next = update(1.544, 3.071, 1.513, 8.742, 0.941, 0.284)
    assert.ok(next > prev && next - prev < 3.3 / hz)
    assert.ok(update(30, 3.071, 1.513, 8.742, 0.941, 0.284) > 0.26)
  }
})
