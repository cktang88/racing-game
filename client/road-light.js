import { paintCanvas, readImage } from './paint-source.js'
import { probeStations } from './probe-stations.js'
import { courseKit } from './course-kit.js'
import { asset } from './assets.js'
import { CompressedCubeTexture, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three'

// Real surroundings captured from car height. Each 384 x 128 row contains
// six faces at four GGX roughness levels. Keep just ONE 128 KiB cubemap
// resident on the GPU and reuse its storage as the car rounds the circuit.
const size = 64,
  stride = size * 6,
  rows = size * 2,
  area = stride * rows
const linear = Uint16Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return Math.round(4095 * (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
})
const srgb = Uint8Array.from({ length: 4096 }, (_, i) => {
  const c = i / 4095
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
})

// Pairs of source texels share the same linear-light blend. The
// second half of the transition reverses the two source pixels.
// Allocate only on first use. All six circuits share up to 33 × 64 KiB.
const blends = []
function blendMap(weight) {
  if (blends[weight]) return blends[weight]
  const table = new Uint8Array(65536)
  for (let i = 0; i < 256; i++) {
    const first = (64 - weight) * linear[i] + 32
    for (let j = 0; j < 256; j++) table[i * 256 + j] = srgb[(first + weight * linear[j]) >> 6]
  }
  blends[weight] = table
  return table
}

export function localProbe(pixels, length, opaque = false, id) {
  const count = pixels.length / (area * 4)
  if (!Number.isInteger(count) || count < 2 || !(length > 0)) throw new Error('Invalid circuit light map')
  // The atlas can be a view into an existing buffer. Explicit byte order
  // keeps each 32-bit read and write in RGBA order even at odd offsets.
  const words = new DataView(pixels.buffer, pixels.byteOffset, pixels.byteLength)
  const levels = []
  const faces = Array.from({ length: 6 }, (_, face) => {
    const mipmaps = []
    let y = 0
    for (let width = size; width >= 8; width >>= 1) {
      const data = new Uint8Array(width * width * 4)
      const frame = { data, width, height: width }
      levels.push({ target: new DataView(data.buffer), width, start: y * stride + face * width })
      mipmaps.push(frame)
      y += width
    }
    return { width: size, height: size, mipmaps }
  })
  const texture = new CompressedCubeTexture(faces, RGBAFormat, UnsignedByteType)
  texture.name = 'Circuit reflections'
  texture.colorSpace = SRGBColorSpace
  texture.isPMREMTexture = true
  const stations = probeStations(id, length, count)
  function position(distance) {
    if (!stations) return (distance * count) / length
    const s = ((distance % length) + length) % length
    let i = 0
    while (i + 1 < count && stations[i + 1] <= s) i++
    return i + (s - stations[i]) / ((stations[i + 1] ?? length) - stations[i])
  }
  // Reuse the coarsest +Y and -Y faces to estimate open sky and road
  // bounce per station. No GPU readback or extra texture is needed.
  const light = new Float32Array(count)
  const energy = i =>
    0.2126 * linear[pixels[i]] + 0.7152 * linear[pixels[i + 1]] + 0.0722 * linear[pixels[i + 2]]
  for (let i = 0; i < count; i++) {
    let sky = 0,
      road = 0
    for (let y = 112; y < 120; y++)
      for (let x = 16; x < 24; x++) {
        const k = 4 * (i * area + y * stride + x)
        sky += energy(k)
        road += energy(k + 8 * 4)
      }
    // Under a roof, reflected road light can dominate the overhead
    // radiance. Suppress the long sun silhouette in those passages.
    light[i] = sky / (sky + 0.9 * road + 1)
  }
  function exposure(distance) {
    const u = ((position(distance) % count) + count) % count
    const i = Math.floor(u)
    return Math.min(1, (light[i] + (light[(i + 1) % count] - light[i]) * (u - i)) * 1.25)
  }
  let previous = -1
  function update(distance) {
    // Quantize movement to 1/64 of the distance between probes. A stationary
    // grid or menu therefore doesn't upload a texture on every frame.
    const cycle = count * 64
    const u = ((Math.round(position(distance) * 64) % cycle) + cycle) % cycle
    if (u === previous) return false
    previous = u
    const first = Math.floor(u / 64)
    const a = first * area,
      b = ((first + 1) % count) * area
    const weight = u % 64
    const reverse = weight > 32
    const mixed = blendMap(reverse ? 64 - weight : weight)
    for (const { target, width, start } of levels) {
      let j = 0
      for (let y = 0; y < width; y++) {
        const k = start + y * stride
        let p = (reverse ? b : a) + k,
          q = (reverse ? a : b) + k
        const end = p + width
        for (; p < end; p++, q++, j++) {
          const left = words.getUint32(p * 4, true),
            right = words.getUint32(q * 4, true)
          const red = mixed[((left & 255) << 8) | (right & 255)]
          const green = mixed[(left & 0xff00) | ((right >>> 8) & 255)]
          const blue = mixed[((left >>> 8) & 0xff00) | ((right >>> 16) & 255)]
          const alpha = opaque ? 255 : mixed[((left >>> 16) & 0xff00) | (right >>> 24)]
          target.setUint32(j * 4, (alpha << 24) | (blue << 16) | (green << 8) | red, true)
        }
      }
    }
    texture.needsUpdate = true
    return true
  }
  return { texture, update, exposure }
}

async function loadCircuit(track) {
  const image = await readImage(asset('/light/' + track.id + '-street.webp'))
  if (image.width !== stride || image.height % rows) throw new Error('Invalid light map dimensions')
  const canvas = paintCanvas()
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(image, 0, 0)
  // bake-local-light writes opaque texels on every face, including the small mips.
  return localProbe(ctx.getImageData(0, 0, canvas.width, canvas.height).data, track.length, true, track.id)
}

export function roadLight(refresh, load = loadCircuit) {
  let track, probe, active, studio
  const brightness = new WeakMap()
  async function select(next) {
    if (next === track) return
    track = next
    probe?.texture.dispose()
    probe = active = null
    try {
      const pending = await load(next)
      if (next !== track || probe) {
        pending.texture.dispose()
        return
      }
      probe = pending
      active = null
      refresh()
    } catch {
      // The wider environment stays in use if an optional light map is
      // unavailable, e.g. in a partially cached installation.
    }
  }
  function bind(car) {
    for (const material of car.userData.polished) {
      if (!brightness.has(material)) brightness.set(material, material.envMapIntensity)
      // The bake leaves headroom for sun glare and signs in the compressed
      // atlas. Restore the light scale when attaching it to physical paint.
      const gain =
        studio || !track ? 2.97 : track.id === 'nami' ? 3.65 : courseKit(track.id) === 'caldera' ? 2.19 : 1.95
      const texture = studio ?? probe?.texture ?? null
      if (material.envMap === texture) continue
      material.envMap = texture
      material.envMapIntensity = brightness.get(material) * (texture ? gain : 1)
      material.needsUpdate = true
    }
  }
  function update(carOrGrid, distance, room = null) {
    if (!room) probe?.update(distance)
    if (active === carOrGrid && room === studio) return
    studio = room
    active = carOrGrid
    if (Array.isArray(active)) for (const car of active) bind(car)
    else bind(active)
  }
  return { select, update, exposure: distance => probe?.exposure?.(distance) ?? 1 }
}
