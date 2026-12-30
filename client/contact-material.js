import { TRACKS } from '../shared/track.js'
import { edgeMaterial } from './edge-material.js'
import { roadSetting } from './road-setting.js'

// Network snapshots can land several metres after the hit. Match the
// sound and fragments to the original contact, even across a lap seam.
export function contactMaterial(track, event, car = event) {
  const at = Number.isFinite(event.s) ? event : car
  if (event.source === 'rail') return edgeMaterial(track, at, event.side)
  if (event.source === 'car' || !Number.isFinite(at?.s)) return
  const id = typeof track === 'string' ? track : track?.id
  if (!Object.hasOwn(TRACKS, id)) return
  const setting = roadSetting(TRACKS[id], at.s, at.route)
  if (!setting) return
  if (event.source === 'cone') return 'straw'
  if (event.source === 'barrel') return setting === 'roman' ? 'clay' : 'cask'
  if (event.source === 'tire') return 'wicker'
  if (event.source === 'break') return 'hurdle'
}
