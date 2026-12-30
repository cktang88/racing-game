import * as T from 'three'
import { inWorker } from './paint-source.js'
import { asset } from './assets.js'
import { advanceBuild } from './build-steps.js'
import { joustStrike } from './course-cues.js'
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
