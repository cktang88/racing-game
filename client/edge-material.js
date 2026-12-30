import { TRACKS } from '../shared/track.js'
import { district } from './districts.js'
import { oldRoad } from './old-roads.js'
import { districtSetting } from './road-setting.js'
import { wildVerge } from './wild-verges.js'

export function vergeProfile(id, name) {
  const setting = districtSetting(id, name)
  if (setting) return oldRoad(setting, name) ?? wildVerge(setting, name)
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
  if (profile.rope) return 'sand'
  if (profile.rock) return 'gravel'
  if (profile.stone) return 'stone'
  if (profile.dividerOnly) {
    const cut = road.branch(s)
    if (!cut || Math.sign(side) !== (car.route ? -cut.side : cut.side)) return 'earth'
  }
  return 'timber'
}
