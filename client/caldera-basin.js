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
  loader.load('/caldera/floor.webp', source => {
    try {
      if (disposed || source.image?.width !== n || source.image.height !== n) return
      const canvas = document.createElement('canvas')
      // A full RGBA readback at this resolution creates two simultaneous
      // 36 MiB copies. Read strips so the single-channel map and decoded
      // source account for nearly all the transient memory.
      const rows = 128
      canvas.width = n
      canvas.height = rows
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      for (let y = 0; y < n; y += rows) {
        const h = Math.min(rows, n - y)
        ctx.drawImage(source.image, 0, y, n, h, 0, 0, n, h)
        const rgb = ctx.getImageData(0, 0, n, h).data
        for (let j = 0; j < rgb.length; j += 4) data[n * y + (j >> 2)] = rgb[j]
      }
      canvas.width = canvas.height = 0
      map.needsUpdate = true
    } finally {
      source.dispose()
    }
  })
  return map
}
