import { Matrix4, Vector3 } from 'three'
import { frame } from './lido-batch.js'
import { bothSides } from './both-sides.js'
import { bystanderSteps } from './gallery-people.js'

// Looking out from the doorway, positive z faces the street. Mirror each
// whole transaction so that the open end faces the approaching driver.
// Meridian adult, clip, x, z, torso and head yaw, gesturing hand.
const traders = [
  [
    [1, 'lean', -0.06, -0.286, 0, -0.36],
    [6, 'talk', -0.8, 1.002, 2.24, 2.56, -1]
  ],
  [
    [7, 'watch', -0.79, -0.39, 0.82, 1.07],
    [3, 'talk', 0.44, -0.37, -0.91, -1.18, 1]
  ],
  [
    [2, 'talk', 0.18, -0.37, 0.32, 0.48, 1],
    [5, 'listen', 0.94, 0.99, -2.16, -2.61]
  ],
  [[0, 'watch', 0.34, -0.35, 0.69, 0.83]],
  [[6, 'lean', 0.091, -0.302, 0.043, 0.28]],
  [
    [4, 'listen', 0.6, 0.98, -2.37, -2.56],
    [1, 'talk', -0.31, -0.34, 0.51, 0.69, -1]
  ],
  [
    [7, 'talk', -0.089, -0.37, 0.31, 0.48, 1],
    [0, 'listen', 0.67, 1.003, -2.2, -2.63]
  ],
  [
    [2, 'watch', 1.14, -0.407, -0.64, 0.04],
    [3, 'lean', -0.124, -0.29, -0.03, -0.55],
    [5, 'talk', -0.894, 0.997, 2.27, 2.54, -1]
  ]
]

// The hips move in the lean clip, but the feet are planted a quarter
// metre behind its origin. Keep the contact patches on the paving.
export function marketPlaces(b, stalls) {
  stalls.sort((a, b) => a.station - b.station)
  for (const [i, site] of stalls.entries()) {
    site.role = i % traders.length
    const f = frame(site.origin, site.yaw)
    for (const [, pose, x, z] of traders[site.role]) {
      const foot = pose === 'lean' ? z - 0.242 : z
      const p = (u, d) => f(site.side * x + u, 0.004, foot + d)
      b.face(
        [p(-0.46, 0.21), p(0.46, 0.21), p(0.46, -0.21), p(-0.46, -0.21)],
        0xffffff,
        'shade',
        [0.51, 0.01, 0.99, 0.49]
      )
    }
  }
}

// Pale cobbles and the counter cloth return warm light through the
// open side of each booth, especially under chins and sleeves.
function reflectedLight(geometry, gain) {
  const { position, color, normal } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const rise = Math.min(1, position.getY(i))
    const outward = Math.max(0, normal.getZ(i) * 0.84 - normal.getY(i) * 0.54)
    const light = (0.48 + 0.72 * outward) * rise * gain
    color.setXYZ(
      i,
      color.getX(i) * (1 + light),
      color.getY(i) * (1 + light * 0.91),
      color.getZ(i) * (1 + light * 0.8)
    )
  }
}

// Build one mesh per group from the same loaded wardrobe and cast as
// the judges. Each scene recurs only after the previous shop is out of
// the chase view. Keep the same people on either side of a replay seek.
export function marketPeople(group, stalls, software) {
  const parties = []
  const court = group.userData.fillBystanders
  group.userData.fillBystanders = function* (cast, material) {
    delete group.userData.fillBystanders
    if (court) yield* court(cast, material)
    const transform = new Matrix4()
    const scale = new Vector3(1, 1, 1)
    const groups = new Map()
    for (const site of stalls) {
      const troupe = site.workers || traders[site.role]
      if (!groups.has(troupe)) groups.set(troupe, [])
      groups.get(troupe).push(site)
    }
    for (const [troupe, sites] of groups) {
      const index = parties.length
      const seats = troupe.map(([slot, pose, x, z, turn, gaze, raisedSide, floor = 0]) => ({
        slot,
        pose,
        x,
        z,
        turn,
        gaze,
        raisedSide,
        floor
      }))
      const barrow = sites[0].workers
      const seed = barrow ? sites[0].station * 23 : 12208 + index * 252
      const people = yield* bystanderSteps(seats, 'vale', material, cast, seed)
      if (group.userData.retired) return
      reflectedLight(people.geometry, barrow ? 0.48 : 1)
      people.name = 'Bellfort · market ' + index
      for (const site of sites) {
        scale.x = site.side
        transform
          .makeRotationY(-site.yaw)
          .scale(scale)
          .setPosition(...site.origin)
        site.box = people.geometry.boundingBox.clone().applyMatrix4(transform)
      }
      people.userData.spares = bothSides(people)
      group.add(people)
      parties.push({ people, sites })
    }
  }

  return function trade(time, camera, frustum, scale, live) {
    const small = software || scale < 0.8
    for (const { people, sites } of parties) {
      people.visible = false
      if (!camera || people.material.map.userData.wardrobePending) continue
      let nearest
      let distance = small ? 43 : 65
      for (const site of sites) {
        const d = site.box.distanceToPoint(camera.position)
        if (d >= distance || (frustum && !frustum.intersectsBox(site.box))) continue
        nearest = site
        distance = d
      }
      if (!nearest) continue
      people.position.set(...nearest.origin)
      people.rotation.y = -nearest.yaw
      people.scale.x = nearest.side
      people.visible = true
      const tier = distance < (small ? 8 : 19) ? 0 : distance < (small ? 18 : 35) ? 1 : 2
      const g = people.geometry
      g.setDrawRange(...g.userData.ranges[tier])
      const pose = people.morphTargetInfluences
      // Keep traders facing their partners. Only bystanders on the open
      // side of the table occasionally turn from the wares to the street.
      const phase = live ? time * 2.51 + nearest.station : 0
      const glance = live ? 0.27 * Math.sin(phase * 0.37) : 0
      pose[0] = 0.91 * Math.sin(phase)
      pose[1] = 0.91 * Math.cos(phase)
      pose[4] = Math.sin(glance)
      pose[5] = Math.cos(glance) - 1
    }
  }
}
