import { contactClip, materials } from './impact-synthesis.js'

self.onmessage = ({ data: rate }) => {
  for (const kind of materials) {
    const clip = contactClip(kind, rate)
    self.postMessage({ kind, clip }, [clip.buffer])
  }
}
