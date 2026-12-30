import { MathUtils } from 'three'
import { bystanderSteps } from './gallery-people.js'
import { at, frame, NEAR } from './lido-batch.js'

// Face the road, with +x along the promenade and +z towards the race.
// Slot, gesture, x, z, body and head yaw, gesturing hand.
const parties = [
  // Two spectators have left the café table to watch the landing.
  [218, [
    [7, 'wave', -0.72, -0.08, -0.43, -0.67, -1],
    [0, 'watch', 0.85, 0.37, -0.95, -0.7]
  ]],
  // The greengrocer serves from the open end of the first counter.
  [611, [
    [1, 'talk', -1.34, -0.57, 0.88, 0.64, 1],
    [6, 'listen', -0.55, 0.4, -2.28, -2.52],
    [2, 'wave', 1.21, 0.67, -0.52, -0.68, -1]
  ]],
  [628.5, [
    [5, 'phone', -0.59, 0.53, -0.79],
    [3, 'shade', 0.68, 0.41, -0.71]
  ]],
  // At the blue awning the seller stands at the far end, clear of the mast.
  [646, [
    [0, 'listen', 0.08, 0.59, 2.4, 2.67],
    [7, 'talk', 1.03, -1.13, -0.69, -0.52, -1]
  ]],
  // Leave the entire storm wall open. Friends watch from the sheltered return.
  [706, [
    [4, 'watch', -0.43, 0.33, -0.65],
    [6, 'clap', 0.79, 0.65, -0.46, -0.76]
  ]]
]

// The broad promenade drops 9 cm between the inner and outer slab edges.
// Take the grade along the offset lane, which is longer on the outside
// of a bend. Fit the planted shoes and the shadows to the same plane.
function landing(track, s) {
  const x = -12.34
  const cross = 0.09 / (16.3 - 10.15)
  const origin = at(track, s, x, -0.28 + (x + 10.15) * cross)
  const yaw = track.sample(s).heading - Math.PI / 2
  const a = track.sample(s - 1, x)
  const b = track.sample(s + 1, x)
  const grade = (b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z)
  return { origin, yaw, floor: (u, v) => grade * u + cross * v }
}

// The cast keeps both feet planted through each gesture. Fade the slope
// correction out above the ankles so the torsos and faces stay upright.
function fitSoles(g, seats, floor) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    if (y > 0.5) continue
    const x = p.getX(i), z = p.getZ(i)
    for (const seat of seats) {
      if ((seat.x - x) ** 2 + (seat.z - z) ** 2 > 0.55 ** 2) continue
      const ankle = 1 - MathUtils.smoothstep(y - seat.floor, 0.1, 0.35)
      p.setY(i, y + (floor(x, z) - seat.floor) * ankle)
      break
    }
  }
  g.boundingBox.min.y -= 0.05
  g.boundingBox.getBoundingSphere(g.boundingSphere)
}

export function promenadePeople(group, b, track, software) {
  const sites = parties.map(([s, cast]) => {
    const { origin, yaw, floor } = landing(track, s)
    const f = frame(origin, yaw)
    const seats = cast.map(([slot, pose, x, z, turn, gaze = turn, raisedSide]) => {
      const p = (u, v) => f(x + u, floor(x + u, z + v) + 0.008, z + v)
      b.face(
        [p(-0.4, 0.32), p(0.4, 0.32), p(0.4, -0.32), p(-0.4, -0.32)],
        0xffffff, 'ground', [0.51, 0.01, 0.99, 0.49], 1, 1, NEAR
      )
      return { slot, pose, x, z, turn, gaze, raisedSide, floor: floor(x, z) }
    })
    return { s, seats, origin, yaw, floor }
  })

  const groups = []
  group.userData.fillBystanders = function* (cast, material) {
    delete group.userData.fillBystanders
    for (const { s, seats, origin, yaw, floor } of sites) {
      const mesh = yield* bystanderSteps(seats, 'lido', material, cast, s * 42, 0.58)
      if (group.userData.retired) return
      fitSoles(mesh.geometry, seats, floor)
      mesh.name = 'Lido · promenade ' + s
      mesh.position.set(...origin)
      mesh.rotation.y = -yaw
      mesh.updateMatrixWorld()
      mesh.matrixAutoUpdate = false
      group.add(mesh)
      groups.push({ s, mesh, box: mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld) })
    }
  }

  return (time, camera, view, scale, driver) => {
    const small = software || scale < 0.8
    for (const { s, mesh, box } of groups) {
      mesh.visible = false
      if (!view || mesh.material.map.userData.wardrobePending) continue
      const distance = camera.position.distanceToSquared(mesh.position)
      if (distance > (small ? 52 : 72) ** 2 || !view.intersectsBox(box)) continue
      mesh.visible = true
      const tier = distance < (small ? 10 : 20) ** 2 ? 0 : distance < (small ? 22 : 36) ** 2 ? 1 : 2
      mesh.geometry.setDrawRange(...mesh.geometry.userData.ranges[tier])
      const pose = mesh.morphTargetInfluences
      const t = driver ? time : 0
      const d = driver ? track.gap(s - driver.s) : Infinity
      const lead = 1 - MathUtils.smoothstep(Math.abs(d - 5), 12, 41)
      const turn = lead * MathUtils.clamp(0.62 - Math.atan2(d, 12), -0.62, 0.62)
      pose[0] = Math.sin(2.5 * t + s)
      pose[1] = Math.cos(2.5 * t + s)
      pose[2] = lead * Math.sin(8.3 * t + s)
      pose[3] = lead * Math.cos(8.3 * t + s)
      pose[4] = Math.sin(turn)
      pose[5] = Math.cos(turn) - 1
    }
  }
}
