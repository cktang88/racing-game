import { onGravel, onShoulder, shoulders } from '../shared/surfaces.js'
import { surfaceAt, shoulderBed, loosePatch, depositKind } from './districts.js'
import { trackFor } from '../shared/track.js'

// Physical contact and visual material are independent. Spire's mine
// and the Circus sand run under every driver, including the trail class.
export function looseSurface(car, road = trackFor(car.track), patch) {
  if (road.id === 'nami') return null
  const bed = surfaceAt(road, car.s, car.route)
  if (bed === 'beach') return 'beach'
  if (bed === 'shale' && !car.muddy) return 'shale'
  if (bed === 'gravel' && road.id === 'caldera') return 'gravel'
  if (road.id === 'spire') {
    if (bed === 'forest') {
      const s = road.local(car.s)
      const cut = road.cuts[car.route - 1]
      return s >= cut.start && s < cut.end ? 'earth' : null
    }
    if (bed === 'gravel') return car.muddy ? 'earth' : 'gravel'
  }
  if (car.route) return null
  if (car.muddy) {
    // The right apron under Bellfort's stained glass is polished stone.
    if (road.id === 'vale') {
      const s = road.local(car.s)
      if (s >= 3580 && s < 3678) return null
    }
    if (road.surface === 'sand') {
      // Wheel probes already know the patch. Only a whole-car sample needs a lookup.
      if (patch === undefined) patch = loosePatch(road, road.local(car.s), car.x)
      return depositKind(road, patch)
    }
    if (car.x && onShoulder(road, car.s, car.x)) {
      const s = road.local(car.s)
      for (const span of shoulders[road.id]) {
        if (span[0] < s && span[1] > s && span[2] === Math.sign(car.x))
          return shoulderBed(road, span) === 'beach' ? 'beach' : 'earth'
      }
    }
    return 'mud'
  }
  if (onGravel(road, car.s, car.route)) return 'shale'
  if (bed === 'hardpan' || bed === 'saltpan' || bed === 'cinder') return bed
  if (bed === 'arena') return 'arena'
  return null
}
