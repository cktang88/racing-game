// Convert a radiance capture into a sky layer for the Costa Lido horizon.
// node scripts/bake-clouds.mjs /path/to/kloofendal_48d_partly_cloudy_puresky-4k.hdr
// Source, lens and reproduction notes live in docs/lido.md.
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { islandPainter } from './coastal-range.mjs'
import { LIDO_LENS as lens, LIDO_SUN } from '../client/daylight.js'

const [source, dest = 'public/lido/sky.webp'] = process.argv.slice(2)
const {
  data,
  width: w,
  height: h
} = new HDRLoader().setDataType(FloatType).parse(new Uint8Array(await readFile(source)).buffer)
const { PI, cos, max, min, floor, atan2, hypot, abs } = Math
const width = 4096,
  height = 1408
const sky = Buffer.alloc(width * height * 3)
if (w !== 4096 || h !== 2048) throw new Error('Expected the 4K radiance capture')
// Photographic peak with neighbouring bright samples. Exclude the dim
// lower hemisphere and include the sub-pixel centre of the solar disc.
let peak = 0
for (let i = 1; i < w * h * 2; i += 4) peak = max(peak, data[i])
let sx = 0,
  sy = 0,
  weight = 0
for (let i = 0; i < (w * h) / 2; i++) {
  const v = max(0, data[i * 4 + 1] - peak * 0.3)
  sx += ((i % w) + 0.5) * v
  sy += (floor(i / w) + 0.5) * v
  weight += v
}
const azimuth = sx / weight / w,
  altitude = PI * (0.5 - sy / weight / h)
const [x, y, z] = LIDO_SUN
const target = atan2(y, hypot(x, z))
const tilt = (altitude - target) / cos(target) ** 2
console.log('Camera peak', azimuth, (altitude * 180) / PI, 'Target', (target * 180) / PI)
function sample(u, v, offset) {
  const x = u * w - 0.5,
    y = v * h - 0.5
  const a = floor(x),
    b = floor(y)
  const left = ((a + w) % w) * 4 + offset,
    right = ((a + 1) % w) * 4 + offset
  const top = min(h - 1, max(0, b)) * w * 4,
    bottom = min(h - 1, max(0, b + 1)) * w * 4
  return mix(
    mix(data[top + left], data[top + right], x - a),
    mix(data[bottom + left], data[bottom + right], x - a),
    y - b
  )
}
const unit = v => min(1, max(0, v))
const ease = v => unit(v) ** 2 * (3 - 2 * unit(v))
const mix = (a, b, t) => a + (b - a) * t
const tau = 2 * PI
const fract = t => t - floor(t)
const sea = -0.036
const offset = lens.offset / lens.elevation
const islands = islandPainter(width, offset + sea)
const angle = atan2(x, -z)
const port = 1413 / 1774
const harbour = execFileSync('magick', ['public/amalfi.webp', '-depth', '8', 'rgb:-'], { maxBuffer: 8e6 })
const linear = Float32Array.from({ length: 256 }, (_, i) =>
  i < 11 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4
)
function water(u, v, c) {
  const x = unit(u) * 1773,
    y = unit(1 - v) * 886
  const i = (floor(y) * 1774 + floor(x)) * 3 + c
  const value = k => linear[harbour[min(k, harbour.length - 1)]]
  return mix(mix(value(i), value(i + 3), x % 1), mix(value(i + 5322), value(i + 5325), x % 1), y % 1)
}
// Keep the village in the east. The headlands at either end of the
// original painting taper down to the open water between the islands.
const outline = [
  0.033, 0.042, 0.046, 0.052, 0.043, 0.021, 0.002, 0.012, 0.04, 0.069, 0.075, 0.092, 0.14, 0.15, 0.16, 0.174,
  0.182, 0.197, 0.222, 0.24, 0.23, 0.242, 0.219, 0.194, 0.184, 0.165, 0.138, 0.132, 0.106, 0.107, 0.079,
  0.056, 0.044, 0.052, 0.035, 0.027, 0.032, 0.024, 0.028, 0.028, 0.021, 0.02, 0.024, 0.019, 0.009, 0.007,
  0.004, 0.003, 0.002, 0.002, 0.002
]
function skyline(u) {
  const t = unit(u) * (outline.length - 1)
  const i = floor(t)
  return mix(outline[i], outline[min(outline.length - 1, i + 1)], t - i)
}
function store(i, value) {
  // Leave headroom for bright cloud rims above diffuse white.
  const t = max(0, value)
  const a = t < 0.64 ? t : 1.64 - 1 / (1 + (t - 0.64))
  const s = a / 1.64
  sky[i] = Math.round(255 * (s < 0.0031308 ? 12.92 * s : 1.055 * s ** (1 / 2.4) - 0.055))
}
for (let j = 0; j < width; j++) {
  const a = ((j + 0.5) / width - lens.rotation) * tau
  const heading = fract((a - angle) / tau + 0.5) - 0.5
  const shore = islands(j + width * (0.5 - lens.rotation - angle / tau))
  const townU = fract(0.434 + (a - 1.29) * 0.288)
  const waterU = fract(0.11 + heading * 4)
  const seaLeft = 0.025 + waterU * 0.613
  const blend = ease(waterU / 0.102)
  const town = ease((a - 0.12) / 0.53) * ease((2.655 - a) / 0.54)
  const crest = skyline(townU)
  const solarBay = port + heading * 1.88
  const glint = ease((0.077 - abs(heading)) / 0.04)
  for (let i = 0; i < height; i++) {
    const heightAngle = (1 - (i + 0.5) / height - lens.offset) / lens.elevation
    const elevation = max(0, heightAngle)
    // Lower the centre of the bright cloud bank to the afternoon light.
    // The opposite shore and the zenith keep their original elevation.
    const altitude = min(PI / 2, elevation + tilt * cos(elevation) ** 2 * max(0, cos(heading * 2 * PI)) ** 4)
    const u = heading + azimuth,
      v = 0.5 - altitude / PI
    const r = sample(u, v, 0),
      g = sample(u, v, 1),
      b = sample(u, v, 2)
    const p = (i * width + j) * 3
    const blue = min(1, max(0, (b - r) / max(0.001, b) - 0.25) * 2)
    const out = [
      (r * 1.61 - 0.085) * (1 - 0.73 * blue),
      g * 1.46 - 0.096 + blue * (0.067 + g * 0.18),
      b * 1.39 - 0.034 + 0.21 * blue
    ]
    const haze = 0.56 * ease((0.225 - elevation) / 0.192)
    const mist = [0.39, 0.54, 0.78]
    for (let c = 0; c < 3; c++) out[c] = mix(out[c], mist[c], haze)
    const row = 4 * (height - 1 - i)
    const weight = shore[row + 3] || 0

    const waterline = ease((sea - heightAngle) / 0.005)
    const visible = town * (1 - ease((heightAngle - crest + 0.021) / 0.046))
    const level = 0.462 + min(heightAngle - sea, 0) * 1.037
    for (let c = 0; c < 3; c++) {
      let v = out[c] * (1 - weight) + (shore[row + c] || 0)
      if (waterline > 0) {
        const ocean =
          blend < 1
            ? mix(water(seaLeft + 0.613, level, c), water(seaLeft, level, c), blend)
            : water(seaLeft, level, c)
        const marine = mix(ocean, water(solarBay, level, c), glint)
        v = mix(v, marine, waterline)
      }
      if (visible > 0)
        v = mix(v, water(townU, 0.52 + heightAngle * 1.037, c), visible * ease((heightAngle + 0.115) / 0.071))
      store(p + c, v)
    }
  }
}
const bytes = execFileSync(
  'magick',
  ['-size', width + 'x' + height, '-depth', '8', 'rgb:-', '-quality', '92', 'webp:-'],
  { input: sky, maxBuffer: 5e6 }
)
await writeFile(dest, bytes)
console.log(width, height, bytes.length, 'bytes')
// Feed the wider environment to Three's GGX convolution at its native
// 256-pixel face resolution. Use the same projection at every longitude.
const env = Buffer.alloc(1024 * 512 * 3)
for (let i = 0; i < 512; i++) {
  const elevation = (0.5 - (i + 0.5) / 512) * PI
  const horizon = unit(1 - lens.offset - elevation * lens.elevation)
  const row = floor(horizon * (height - 1))
  const floorWeight = ease((-elevation - 0.33) / 0.83)
  for (let j = 0; j < 1024; j++) {
    const pixel = (i * 1024 + j) * 3,
      src = (row * width + j * 4) * 3
    for (let c = 0; c < 3; c++) {
      const colour = (sky[src + c] + sky[src + c + 3] + sky[src + c + 6] + sky[src + c + 9]) / 4
      env[pixel + c] = mix(colour, [50, 55, 59][c], floorWeight)
    }
  }
}
const envBytes = execFileSync(
  'magick',
  ['-size', '1024x512', '-depth', '8', 'rgb:-', '-quality', '88', 'webp:-'],
  { input: env, maxBuffer: 2e6 }
)
await writeFile(dest.replace('.webp', '-env.webp'), envBytes)
