import * as T from 'three'
import { inWorker } from './paint-source.js'
import { asset } from './assets.js'
import { advanceBuild } from './build-steps.js'
import { cues, joustCue, joustStrike } from './course-cues.js'
import { tiltSand } from './tilt-sand.js'
import { tiltFrame } from './vale-lists.js'
import { courser, readCoursers, chargeSpeed, stride } from './courser.js'
import { chevalier } from './chevalier.js'
import { caparison } from './caparison.js'
import { tiltingLance } from './tilting-lance.js'
import { filterShadow } from './tent-shadow.js'
import { redLead, blueLead, release, chargeDirection } from './canter.js'

// Keep the entire fight in coordinates of the strip of level sand. Both
// horses travel along their local -Z. The blue rider has the opposite lead.
function* contestant(lists, rig, blue) {
  const sign = blue ? -1 : 1
  const lane = new T.Group()
  lists.add(lane)
  const mount = courser(rig, blue)
  lane.add(mount.root)
  yield
  const rider = chevalier(lists, blue, rig.compact)
  lane.add(rider.root)
  yield
  const tack = caparison(mount, rider, blue, rig.compact)
  const lead = blue ? blueLead : redLead
  const hand = new T.Vector3(),
    target = new T.Vector3()
  lane.rotation.y = blue ? Math.PI : 0
  function pose(t) {
    const phase = t / stride + lead
    lane.position.set(sign * 1.14, 0, sign * (1.57 - t * chargeSpeed))
    mount.gait(phase)
    rider.root.position.copy(mount.seat)
    rider.pose(t, phase, mount.seat.y - 1.58, mount.seat.z)
    tack(t, phase)
    lane.updateMatrix()
    hand.copy(rider.hand).add(mount.seat).applyMatrix4(lane.matrix)
    target.copy(rider.target).add(mount.seat).applyMatrix4(lane.matrix)
  }
  // Capture a single release point and both contact frames. A seek to
  // midway through the fall must match a fully played run-up.
  pose(release)
  const drop = hand.clone()
  pose(0)
  const seat = rider.root.children[0].skeleton.getBoneByName('Seat')
  return { mount, blue, hand, target, drop, pose, lead, lane, seat }
}

export function* duelSteps(lists, bytes, compact) {
  const rig = readCoursers(bytes, compact)
  yield
  const red = yield* contestant(lists, rig, false)
  yield
  const blue = yield* contestant(lists, rig, true)
  yield
  const redLance = tiltingLance(lists, false, compact, red.hand, blue.target, red.drop)
  yield
  const blueLance = tiltingLance(lists, true, compact, blue.hand, red.target, blue.drop)
  yield
  const sand = tiltSand(lists, red, blue, compact)
  lists.traverse(m => {
    if (m.receiveShadow) filterShadow(m.material)
  })
  return (t, camera) => {
    red.pose(t)
    blue.pose(t)
    redLance(t, red.hand, blue.target)
    blueLance(t, blue.hand, red.target)
    sand(t, camera)
  }
}

export function listsFrame(track) {
  const lists = new T.Group()
  const { x, y, z, yaw } = tiltFrame(track)
  lists.name = 'Joust'
  lists.visible = false
  lists.position.set(x, y, z)
  lists.rotation.y = yaw
  lists.scale.z = chargeDirection
  lists.updateMatrix()
  return lists
}

// Replay only. The camera sits outside the tilt and pans toward the
// falling rider. Use the same animation age as the lances, even on a seek.
export function listsCamera(track) {
  const { x, y, z, yaw } = tiltFrame(track)
  const c = Math.cos(yaw)
  const s = Math.sin(yaw)
  const index = cues.vale.indexOf(joustCue)
  return (camera, focus, ages) => {
    const t = ages[index] - joustStrike
    if (!(t >= -0.62 && t < 1.62)) return false
    const follow = T.MathUtils.smoothstep(t, 0.24, 1.03)
    camera.position.set(x + 7.4 * c + 3.4 * s, y + 2.05, z - 7.4 * s + 3.4 * c)
    focus.set(
      x + (2.48 * c + 2.63 * s) * follow,
      y + 1.72 - 0.94 * follow,
      z + (2.63 * c - 2.48 * s) * follow
    )
    camera.lookAt(focus)
    // Hold both approaching horses between the phone's narrow edges.
    // Tighten the field of view as they meet and leave room for controls.
    const width = 0.59 + 0.85 * T.MathUtils.smoothstep(-t, 0, 0.63)
    camera.fov = 2 * Math.atan(Math.max(0.39, width / camera.aspect)) * T.MathUtils.RAD2DEG
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return true
  }
}

export function joust(group, track, compact) {
  const lists = listsFrame(track)
  group.add(lists)
  let draw
  if (inWorker || typeof window !== 'undefined') {
    const url = asset('/vale/coursers.bin')
    new T.FileLoader().setResponseType('arraybuffer').load(url, bytes => {
      if (group.userData.retired) return
      const assembling = duelSteps(lists, bytes, compact)
      const mark = url + '#riders'
      T.DefaultLoadingManager.itemStart(mark)
      function build() {
        if (!group.userData.retired) {
          // Keep the generator's return value as the pose callback.
          if (!advanceBuild(work)) return requestAnimationFrame(build)
          group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
        }
        T.DefaultLoadingManager.itemEnd(mark)
      }
      function* prepare() {
        draw = yield* assembling
        group.userData.listsCamera = listsCamera(track)
      }
      const work = prepare()
      build()
    })
  }
  return (kind, _site, _side, age, camera) => {
    lists.visible = kind === 'joust' && !!draw && age - joustStrike < 3.87
    if (lists.visible) draw(age - joustStrike, camera)
  }
}
