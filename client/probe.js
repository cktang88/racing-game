import { paintCanvas, readImage } from './paint-source.js'
import { asset } from './assets.js'
import { CompressedCubeTexture, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'

// The generator serializes one row of six faces per roughness, in the
// orientation used by WebGL cube uploads. Lossless WebP preserves the sRGB bytes.
export async function readProbe(id) {
  const img = await readImage(asset('/light/' + id + '.webp'))
  const size = img.width / 6
  if (size !== 256 || img.height !== size * 2) throw new Error('Invalid lighting atlas')
  const canvas = paintCanvas()
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)
  const faces = []
  for (let face = 0; face < 6; face++) {
    const mipmaps = []
    let y = 0
    for (let width = size; width >= 8; width >>= 1) {
      const pixels = ctx.getImageData(face * width, y, width, width)
      mipmaps.push({ data: new Uint8Array(pixels.data.buffer), width, height: width })
      y += width
    }
    faces.push({ width: size, height: size, mipmaps })
  }
  const probe = new CompressedCubeTexture(faces, RGBAFormat, UnsignedByteType)
  probe.name = 'GGX ' + id
  probe.colorSpace = SRGBColorSpace
  probe.isPMREMTexture = true
  probe.needsUpdate = true
  return probe
}
