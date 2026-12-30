import * as T from 'three'
import { bystanderSteps } from './gallery-people.js'

// The +z axis points out towards the road and +x up the street. A group
// may recur in a distant district but its geometry only lives once.
// Meridian slot, gesture, x, z, body yaw, head yaw.
const castList = {
  conversation: [
    [6, 'talk', -0.54, 0.06, 1.08, 1.42],
    [2, 'listen', 0.63, -0.07, -1.24, -1.62]
  ],
  queue: [
    [7, 'watch', -1, 0, 0.69, 0.5],
    [1, 'phone', 0.07, -0.18, 0.85],
    [5, 'talk', 0.93, 0.11, -0.84, -1.1]
  ],
  records: [[4, 'watch', 0, 0, 2.57]],
  friends: [
    [0, 'wave', -0.55, 0, 0.27, 0.49],
    [5, 'watch', 0.55, -0.22, 0.59, 0.47]
  ],
  texting: [[3, 'phone', 0, 0, 0.48]],
  waiting: [
    [6, 'watch', -0.44, -0.11, 0.27, 0.58],
    [1, 'clap', 0.63, 0.06, 0.55, 0.32]
  ],
  commuter: [[2, 'watch', 0, 0, 0.85, 0.58]],
  drinks: [
    [7, 'listen', -0.57, -0.15, 1.19, 1.54],
    [4, 'talk', 0.64, 0.04, -1.03, -1.28]
  ],
  host: [
    [3, 'talk', 0, -3.78, 0.16],
    [6, 'listen', 0.25, -0.67, -2.81, -3]
  ],
  supper: [
    [5, 'watch', -0.63, -3.79, 0.46, 0.37],
    [0, 'talk', -0.38, -0.58, 2.84],
    [7, 'phone', 0.72, -0.7, 1.6]
  ],
  vendor: [
    [1, 'watch', 0, -3.82, -0.7, -0.22],
    [2, 'listen', -0.55, -0.71, -2.95, -3.14]
  ],
  terrace: [
    [0, 'listen', -0.69, -0.12, 1.27, 1.46],
    [3, 'talk', 0.61, 0, -1.04, -1.49]
  ]
}

export function pedestrians(group, track) {
  const places = new Map()
  function place(name, station, side, origin, heading) {
    if (!places.has(name)) places.set(name, [])
    places.get(name).push({ station, side, origin, heading })
  }
  const parties = []
  group.userData.fillBystanders = function* (cast, material) {
    delete group.userData.fillBystanders
    const matrix = new T.Matrix4()
    for (const [name, sites] of places) {
      const seats = castList[name].map(([slot, pose, x, z, turn, gaze = turn]) => ({
        slot,
        pose,
        x,
        z,
        turn,
        gaze,
        floor: 0
      }))
      const people = yield* bystanderSteps(seats, 'nami', material, cast, 11741 + parties.length * 691)
      people.name = 'Nami · street ' + name
      for (const site of sites) {
        matrix
          .makeRotationY(-site.heading)
          .scale(new T.Vector3(site.side, 1, 1))
          .setPosition(...site.origin)
        site.box = people.geometry.boundingBox.clone().applyMatrix4(matrix)
      }
      parties.push({ people, sites })
      group.add(people)
    }
    places.clear()
  }

  const frustum = new T.Frustum(),
    view = new T.Matrix4()
  function animate(t, camera, scale, driver) {
    if (!parties.length || !camera?.isPerspectiveCamera) return
    const small = scale < 0.8
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(view, camera.coordinateSystem, camera.reversedDepth)
    for (const { people, sites } of parties) {
      people.visible = false
      if (people.material.map.userData.wardrobePending) continue
      let near,
        distance = small ? 45 : 66
      for (const site of sites) {
        const d = site.box.distanceToPoint(camera.position)
        if (d >= distance || !frustum.intersectsBox(site.box)) continue
        near = site
        distance = d
      }
      if (!near) continue
      const { station, side, origin, heading } = near
      people.position.set(...origin)
      people.rotation.y = -heading
      people.scale.x = side
      people.visible = true
      const tier = distance < (small ? 9 : 19) ? 0 : distance < (small ? 18 : 36) ? 1 : 2
      people.geometry.setDrawRange(...people.geometry.userData.ranges[tier])
      // Only the local racer draws a look or a wave. The conversational
      // poses keep facing their companions. Leave all joints still in calm mode.
      const d = driver ? track.gap(station - driver.s) : Infinity
      const lead = 1 - T.MathUtils.smoothstep(Math.abs(d - 5), 14, 39)
      const yaw = lead * T.MathUtils.clamp(Math.atan2(d, 12) - 0.49, -0.64, 0.64)
      const beat = driver ? t : 0
      const pose = people.morphTargetInfluences
      pose[0] = 0.81 * Math.sin(2.55 * beat + station)
      pose[1] = 0.81 * Math.cos(2.55 * beat + station)
      pose[2] = lead * Math.sin(8.29 * beat + station)
      pose[3] = lead * Math.cos(8.29 * beat + station)
      pose[4] = Math.sin(yaw)
      pose[5] = Math.cos(yaw) - 1
    }
  }
  return { place, animate }
}
