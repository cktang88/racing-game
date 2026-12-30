import { district } from './districts.js'

// Use the same boundaries for the verge, surface, course markings and
// wayfinding. A shortcut can be a completely different road from its parent.
export function districtSetting(id, name) {
  if (id === 'delta') return 'roman'
  if (id === 'vale') return 'medieval'
  if (id === 'caldera') return 'volcanic'
  if (id === 'spire') return 'wild'
  // Both marina approaches sit in the same view as the headlands.
  // Only the start and finish straight keeps city race equipment.
  if (id === 'lido' && name && name !== 'grid') return 'beach'
  return null
}

export function roadSetting(track, s, route = 0) {
  return districtSetting(track.id, district(track.id, track.local(s), route))
}

// The decision markings share one deck before the two roads separate.
export function forkSetting(track, cut) {
  return roadSetting(track, cut.start) || roadSetting(track, cut.start, cut.route)
}
