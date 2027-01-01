import * as T from 'three'
import { bothSides } from './both-sides.js'
import { bystanderSteps } from './gallery-people.js'
import { NEAR } from './lido-batch.js'

// Looking out of a shop, +z points to the road. Mirror the whole party
// across the street so its open side always faces the approaching car.
// Meridian slot, gesture, x, z, torso and head yaw, gesturing hand.
const parties = {
  // The innkeeper stands inside the L. The buyer pays across its short
  // return while a second visitor waves from the next bay.
  tavern: [
    [1, 'talk', -1.46, -1.68, 1.05, 1.34, 1],
    [6, 'listen', 0.5, -1.21, -1.31, -1.8],
    [2, 'wave', -4.15, 0.12, 0.31, 0.56]
  ],
  potter: [
    [7, 'talk', 0.66, -0.52, -0.91, -1.12, -1],
    [3, 'listen', -0.48, 0.31, 2.01, 2.19]
  ],
  // Below the hanging linen, leave both drying racks unobstructed.
  fuller: [
    [0, 'shade', -0.67, 0.17, 0.91, 0.91],
    [5, 'watch', 0.49, -0.17, 0.31, 0.55]
  ],
  baker: [
    [2, 'listen', -0.52, 0.24, 1.54, 2.02],
    [5, 'talk', 0.72, -0.42, -0.73, -1.08, 1]
  ],
  granary: [
    [6, 'watch', -1.51, 0.28, 0.45, 0.59],
    [0, 'talk', 1.18, -0.51, -0.79, -1.11, -1],
    [7, 'listen', -0.15, 0.11, 1.64, 2.02]
  ],
  merchant: [[3, 'clap', 0, 0.18, 0.39, 0.48]],
  house: [
    [7, 'wave', -0.56, 0.28, 0.22, 0.49, -1],
    [1, 'watch', 0.64, -0.03, 0.71, 0.58]
  ]
}

const range = 72

// Sites for a shared mesh must be farther apart than two viewing radii,
// even where the course doubles back. A new site can never steal a party
// from a shop still in view. Favour the broadest openings seen from the road.
export function shopPlaces(b, shops) {
  const places = new Map()
  shops.sort((a, b) => b.span - a.span)
  for (const { f, w, front, yaw, station, plot } of shops) {
    const { trade, side } = plot
    const bay = trade === 'tavern' ? 0.605 : trade === 'fuller' ? 0 : trade === 'merchant' ? 0.8 : 2 / 3
    const x = bay * w
    const origin = new T.Vector3(...f(side * x, 0.1, front))
    if (!places.has(trade)) places.set(trade, [])
    const sites = places.get(trade)
    if (sites.some(p => p.origin.distanceToSquared(origin) < (2 * range) ** 2)) continue
    sites.push({ origin, side, yaw, station: station - x })
    // Match each pair of planted soles on the actual level loggia.
    for (const [, , u, z] of parties[trade]) {
      const p = (a, d) => f(side * (x + u) + a, 0.105, front + z + d)
      b.face(
        [p(-0.39, 0.31), p(0.39, 0.31), p(0.39, -0.31), p(-0.39, -0.31)],
        0xffffff,
        'ground',
        [0.51, 0.01, 0.99, 0.49],
        1,
        1,
        NEAR
      )
    }
  }
  return places
}

export function shopPeople(group, places, track, software) {
  const rows = []
  const circus = group.userData.fillBystanders
  group.userData.fillBystanders = function* (cast, material, galleries) {
    delete group.userData.fillBystanders
    yield* circus(cast, material, galleries)
    if (group.userData.retired) return
    const matrix = new T.Matrix4()
    const scale = new T.Vector3()
    for (const [trade, sites] of places) {
      const seats = parties[trade].map(([slot, pose, x, z, turn, gaze, raisedSide]) => ({
        slot, pose, x, z, turn, gaze, raisedSide, floor: 0
      }))
      // Pale paving returns warm light under the arcades. The potter's
      // yard and the loading court already get direct sun.
      const bounce = trade === 'granary' || trade === 'potter' ? 0.24 : 1.09
      const mesh = yield* bystanderSteps(seats, 'delta', material, cast, 26062 + 947 * rows.length, bounce)
      if (group.userData.retired) return
      mesh.name = 'Via · ' + trade
      mesh.matrixAutoUpdate = false
      mesh.userData.spares = bothSides(mesh)
      group.add(mesh)
      for (const site of sites) {
        matrix.makeRotationY(-site.yaw).scale(scale.set(site.side, 1, 1)).setPosition(site.origin)
        site.box = mesh.geometry.boundingBox.clone().applyMatrix4(matrix)
      }
      rows.push({ mesh, sites })
    }
  }
  return (time, camera, frustum, scale, driver) => {
    const small = software || scale < 0.8
    const limit = (small ? 52 : range) ** 2
    const near = (small ? 9 : 19) ** 2
    // Keep the tunic's draped silhouette through the close drive-by,
    // including on compact screens. Only the far tier omits the folds.
    const middle = (small ? 35 : 43) ** 2
    for (const row of rows) {
      const { mesh, sites } = row
      mesh.visible = false
      if (!frustum || mesh.material.map.userData.wardrobePending) continue
      for (const site of sites) {
        const distance = site.origin.distanceToSquared(camera.position)
        if (distance >= limit || !frustum.intersectsBox(site.box)) continue
        if (site !== row.last) {
          mesh.position.copy(site.origin)
          mesh.rotation.y = -site.yaw
          mesh.scale.x = site.side
          mesh.updateMatrix()
          row.last = site
        }
        mesh.visible = true
        const tier = distance < near ? 0 : distance < middle ? 1 : 2
        mesh.geometry.setDrawRange(...mesh.geometry.userData.ranges[tier])
        // Trading partners keep their gaze on one another. Only onlookers
        // turn towards the local car. A seek or reduced motion needs no state.
        const pose = mesh.morphTargetInfluences
        const t = driver ? time : 0
        const idle = 2.37 * t + site.station + 0.73 * Math.sin(t * 1.2 + site.station)
        const d = driver ? track.gap(site.station - driver.s) : Infinity
        const lead = 1 - T.MathUtils.smoothstep(Math.abs(d - 5), 15, 43)
        const look = lead * T.MathUtils.clamp(Math.atan2(d, 15) - 0.51, -0.62, 0.62)
        pose[0] = 0.88 * Math.sin(idle)
        pose[1] = 0.88 * Math.cos(idle)
        pose[2] = lead * Math.sin(8.4 * t + site.station)
        pose[3] = lead * Math.cos(8.4 * t + site.station)
        pose[4] = Math.sin(look)
        pose[5] = Math.cos(look) - 1
        break
      }
    }
  }
}
