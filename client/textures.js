import { paintCanvas } from './paint-source.js'
import { surfaceLoader } from './surface-loader.js'
import { finishBuild } from './build-steps.js'
import { asset } from './assets.js'
import * as T from 'three'

export function texture(w, h, draw) {
  return finishBuild(textureSteps(w, h, draw))
}

// Only the four junctions, three foundations, ramp and three grid patterns opt in.
// Store the finished pixels (10.3 MiB total), never a live texture owned by another stage.
const stencils = new Map()
export function* textureSteps(w, h, draw, stencil) {
  let canvas = stencils.get(stencil)
  if (!canvas) {
    canvas = paintCanvas()
    canvas.width = w
    canvas.height = h
    const steps = draw(canvas.getContext('2d', { willReadFrequently: true }), w, h)
    if (steps?.next) yield* steps
    if (stencil) stencils.set(stencil, canvas)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  return map
}

// One invalidation per material batch, even if a scan fails to decode.
// Keep Three's default manager intact for offline bakes and preloaders.
export function courseTextures(group) {
  const loader = surfaceLoader()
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
