import * as T from 'three'
import { bothSides } from './both-sides.js'
import { crowdSteps } from './gallery-people.js'

// Reuse the animated hands, faces and clothes already resident for Via’s
// two race galleries. Each player of a pose needs its own draw range and
// morph weights. The vertex data, indices and material belong to the stage.
function atRail(group, stand) {
  const { geometry: source, material } = stand.fans
  const g = new T.BufferGeometry()
  g.index = source.index
  g.attributes = source.attributes
  g.morphAttributes = source.morphAttributes
  g.morphTargetsRelative = true
  g.boundingBox = source.boundingBox
  g.boundingSphere = source.boundingSphere
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Circus · rail ' + stand.station
  mesh.receiveShadow = true
  mesh.visible = false
  mesh.userData.spares = bothSides(mesh)
  group.add(mesh)
  return { mesh, side: stand.side, base: stand.base, ranges: source.userData.ranges }
}

const { sin, cos, PI } = Math

export function frontRows(group, software, floor) {
  const actors = []
  group.userData.fillBystanders = function* (cast, material, galleries) {
    delete group.userData.fillBystanders
    for (const gallery of galleries) actors.push(atRail(group, gallery))
    if (software) return
    const gallery = new T.Group()
    gallery.rotation.y = PI / 2
    const stand = { station: 37, base: 0, side: -1, gallery }
    yield* crowdSteps(stand, 'delta', material, cast)
    actors.push(atRail(group, stand))
  }
  return (tiers, time, camera, frustum, scale, track, driver) => {
    if (!actors.length) return
    const small = software || scale < 0.8
    const ready = !actors[0].mesh.material.map.userData.wardrobePending
    for (const slot of actors) {
      slot.tier = null
      slot.mesh.visible = false
      slot.limit = (small ? 31 : 48) ** 2
    }
    if (!ready) return
    // Adjacent blocks never play the same group. Limit the number of
    // active pairs of rows even from the high overhead spectator camera.
    for (const tier of tiers) {
      if (!tier.visible || !frustum.intersectsBox(tier.railBounds)) continue
      const { start, origin } = tier.bay
      const slot = actors[((start + 56) / 12) % (small ? 2 : actors.length)]
      const eye = camera.position
      const dist =
        (eye.x - origin[0]) ** 2 + (eye.y - origin[1] - floor - 1.2) ** 2 + (eye.z - origin[2]) ** 2
      if (dist >= slot.limit) continue
      slot.tier = tier
      slot.limit = dist
    }
    for (const { mesh, side, base, ranges, tier, limit } of actors) {
      if (!tier) continue
      const { origin, side: bank } = tier.bay
      const distance = Math.sqrt(limit)
      const level = small ? (distance < 16 ? 1 : 2) : distance < 18 ? 0 : 1
      mesh.geometry.setDrawRange(...ranges[level])
      mesh.position.set(origin[0], origin[1] + floor - base, origin[2])
      mesh.rotation.y = (-bank * PI) / 2
      mesh.scale.x = bank * side
      mesh.visible = true
      tier.near = true
      const d = driver ? track.gap(tier.station - driver.s) : Infinity
      const pose = mesh.morphTargetInfluences
      const lead = 1 - T.MathUtils.smoothstep(Math.abs(d - 6), 24, 56)
      const t = driver ? time : 0
      const phase = sin(0.32 * tier.station)
      const rhythm = 0.22 + 0.78 * lead
      pose[0] = rhythm * sin(2.83 * t + phase)
      pose[1] = rhythm * cos(2.83 * t + phase)
      pose[2] = lead * sin(8.9 * t + 2.14 * phase)
      pose[3] = lead * cos(8.9 * t + 2.14 * phase)
      const look = side * lead * T.MathUtils.clamp(Math.atan2(d, Math.abs(origin[0])) - 0.48, -0.65, 0.65)
      pose[4] = sin(look)
      pose[5] = cos(look) - 1
    }
  }
}
