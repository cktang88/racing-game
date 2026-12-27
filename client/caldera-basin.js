import * as T from 'three'

// World-space mapping shared by the ground mesh and scripts/bake-basin.py.
export const basin = { x: -112, z: -396, size: 672, pixels: 2048 }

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
      canvas.width = canvas.height = n
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return
      ctx.drawImage(source.image, 0, 0)
      const rgb = ctx.getImageData(0, 0, n, n).data
      for (let i = 0; i < data.length; i++) data[i] = rgb[4 * i]
      map.needsUpdate = true
    } finally {
      source.dispose()
    }
  })
  return map
}
