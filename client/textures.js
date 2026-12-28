import { asset } from './assets.js'
import * as T from 'three'

export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d', { willReadFrequently: true }), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

// One invalidation per material batch, even if a scan fails to decode.
// Keep Three's default manager intact for offline bakes and preloaders.
export function courseTextures(group) {
  const loader = new T.TextureLoader()
  let pending = 0
  function complete() {
    if (!--pending) group.userData.sceneryRevision = (group.userData.sceneryRevision || 0) + 1
  }
  return {
    load(url, paint) {
      pending++
      const stream = group.courseStream
      const texture = loader.load(
        asset(url),
        map => {
          try {
            if (!paint) stream?.upgrade(map)
            paint?.(map)
          } finally {
            complete()
          }
        },
        undefined,
        complete
      )
      // Canvas overlays already have a complete base coat.
      if (!paint) stream?.watch(texture, url)
      return texture
    }
  }
}
