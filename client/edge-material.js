import { JUMP } from '../shared/surfaces.js'
import { TRACKS } from '../shared/track.js'
import { district } from './districts.js'
import { oldRoad } from './old-roads.js'
import { districtSetting } from './road-setting.js'
import { wildVerge } from './wild-verges.js'

export function vergeProfile(id, name) {
  const setting = districtSetting(id, name)
  if (setting) return oldRoad(setting, name) ?? wildVerge(setting, name)
}

// Ramp sides and road edges share the same contact message. On a ramp
// the struck side points in towards the deck. On the outside verge it
// points away from it, even beside a ramp on the very edge of the road.
export function rampContact(road, car, side) {
  if (car.route || car.grind || !Number.isFinite(car.x)) return false
  for (const ramp of road.ramps) {
    const distance = road.gap(ramp.s - car.s)
    if (distance > JUMP.run || distance < -2.2) continue
    const reach = (ramp.x - car.x) * Math.sign(side)
    if (reach > 0 && reach < (ramp.width ?? JUMP.half) + 2.7) return true
  }
  return false
}

// Contacts are still one physics boundary. Resolve what the driver
// actually grazed using the same profile that built this side of the road.
export function edgeMaterial(track, car, side) {
  const id = typeof track === 'string' ? track : track?.id
  if (!Object.hasOwn(TRACKS, id) || id === 'nami' || !Number.isFinite(car?.s)) return 'metal'
  const road = TRACKS[id]
  const s = road.local(car.s)
  const name = district(id, s, car.route)
  const profile = vergeProfile(id, name)
  if (!profile) return 'metal'
  if (rampContact(road, car, side)) return 'timber'
  if (profile.rope) return 'sand'
  if (profile.rock) return 'gravel'
  if (profile.stone) return 'stone'
  if (profile.dividerOnly) {
    const cut = road.branch(s)
    if (!cut || Math.sign(side) !== (car.route ? -cut.side : cut.side)) return 'earth'
  }
  return 'timber'
}
