import { contactClip, materials } from './impact-synthesis.js'
import { roadClip, roadClips } from './road-synthesis.js'

self.onmessage = ({ data: { rate, noise } }) => {
  // Continuous textures first so a late join can start its tyre layers
  // without waiting for every one-shot effect.
  for (const kind of roadClips) {
    const clip = roadClip(kind, rate, noise)
    self.postMessage({ kind, clip }, clip.map(channel => channel.buffer))
  }
  for (const kind of materials) {
    const clip = contactClip(kind, rate)
    self.postMessage({ kind, clip }, [clip.buffer])
  }
}
