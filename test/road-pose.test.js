import assert from 'node:assert/strict'
import test from 'node:test'
import { Object3D, Vector3 } from 'three'
import { alignToRoad } from '../client/road-pose.js'
import { axles } from '../client/car-curves.js'
import { JUMP } from '../shared/surfaces.js'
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
          if (track.pads.some(p => Math.abs(s - p.s) < 7) || track.ramps.some(r => Math.abs(s - r.s) < 15))
            continue
          check(root, track, { s, x, route: 0, yaw, lift: 0, air: 0, tilt: 0 }, null, 0.023)
        }
    }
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
