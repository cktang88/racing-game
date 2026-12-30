import { paintCanvas, readImage } from './paint-source.js'
import { asset } from './assets.js'
import { courseKit, courseProbe } from './course-kit.js'
import { CompressedCubeTexture, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'

// The generator serializes one row of six faces per roughness, in the
// orientation used by WebGL cube uploads. Lossless WebP preserves the sRGB bytes.
export async function readProbe(id) {
  return unpack(id, await readImage(asset('/light/' + id + '.webp')))
}

function unpack(id, img, small = false) {
  const size = 256
  const canvas = paintCanvas()
  canvas.width = size * 6
  canvas.height = size * 2
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (small) {
    // Expand the starter strips individually. Retain the full mip count
    // and face dimensions so the same shaders and GPU storage stay valid.
    if (img.width !== 48 * 6 || img.height !== 200) throw new Error('Invalid lighting preview')
    let top = 0,
      y = 0
    for (let width = size; width >= 8; width >>= 1) {
      const w = Math.min(width, 48)
      ctx.drawImage(img, 0, top, w * 6, w, 0, y, width * 6, width)
      top += w
      y += width
    }
  } else {
    if (img.width !== canvas.width || img.height !== canvas.height) throw new Error('Invalid lighting atlas')
    ctx.drawImage(img, 0, 0)
  }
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

// Software rendering skips live GGX filtering. Use the same early
// response as the scenery and let the lossless atlas win either race.
export function streamProbe(id, stream, publish) {
  let full = false
  const url = courseProbe(id)
  stream
    .preview(url, () => !full)
    .then(image => {
      if (image && !full) publish(unpack(courseKit(id), image, true))
    })
    .catch(() => {})
  readProbe(courseKit(id)).then(
    probe => {
      full = true
      publish(probe)
    },
    // A stalled starter must not hold a usable panorama hostage.
    () => publish(null)
  )
}
