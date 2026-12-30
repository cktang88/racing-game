import { inWorker, paintCanvas } from './paint-source.js'
import * as T from 'three'

// World-space mapping shared by the ground mesh and scripts/bake-basin.py.
export const basin = { x: -426, z: -422, size: 1008, pixels: 3072 }

// Only the red channel is needed on the GPU. Retain a single R8 texture
// with a neutral fallback while the optional visibility map is loading.
export function basinMap(loader) {
  const n = basin.pixels
  const data = new Uint8Array(n * n).fill(255)
  const map = new T.DataTexture(data, n, n, T.RedFormat)
  map.name = 'Caldera / floor'
  map.channel = 1
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  let disposed = false
  map.addEventListener('dispose', () => {
    disposed = true
  })
  loader.load('/caldera/floor.webp', async source => {
    let canvas
    try {
      if (disposed || source.image?.width !== n || source.image.height !== n) return
      canvas = paintCanvas()
      // A full RGBA readback at this resolution creates two simultaneous
      // 36 MiB copies. Read strips so the single-channel map and decoded
      // source account for nearly all the transient memory.
      const rows = 128
      canvas.width = n
      canvas.height = rows
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      // Reading the whole 3072² image blocked input for several frames.
      // Never upload a partially converted map if a stage starts mid-read.
      const deferred = inWorker || typeof window !== 'undefined'
      const pixels = deferred ? new Uint8Array(n * n) : data
      for (let y = 0; y < n; y += rows) {
        if (deferred && y % (rows * 2) === 0) {
          if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
          else await new Promise(resolve => setTimeout(resolve, 0))
          if (disposed) return
        }
        const h = Math.min(rows, n - y)
        ctx.drawImage(source.image, 0, y, n, h, 0, 0, n, h)
        const rgb = ctx.getImageData(0, 0, n, h).data
        for (let j = 0; j < rgb.length; j += 4) pixels[n * y + (j >> 2)] = rgb[j]
      }
      map.image.data = pixels
      map.needsUpdate = true
    } finally {
      if (canvas) canvas.width = canvas.height = 0
      source.dispose()
    }
  })
  return map
}
