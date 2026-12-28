// Offline only. Bake Table Mountain 2 (Pure Sky) over the procedural
// range, including the sun position used by both graphics backends.
// node scripts/bake-caldera-sky.mjs table_mountain_2_puresky_4k.hdr
import { readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { FloatType } from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { ridgePainter, smoke } from './caldera-ridges.mjs'
import { CALDERA_LENS as lens, CALDERA_SUN } from '../client/daylight.js'

const { min, max, hypot, cos, floor, atan2, PI, round } = Math
const tau = PI * 2
const clamp = t => max(0, min(t, 1))
const mix = (a, b, t) => a + (b - a) * t
const ease = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const {
  data,
  width: w,
  height: h
} = new HDRLoader().setDataType(FloatType).parse(new Uint8Array(await readFile(process.argv[2])).buffer)
if (w !== 4096 || h !== 2048) throw new Error('Supply the 4K HDR radiance capture')
const width = 4096,
  height = 1152
const [x, y, z] = CALDERA_SUN
const bearing = atan2(x, -z)
const target = atan2(y, hypot(x, z))
let peak = 0
for (let i = 1; i < w * h * 2; i += 4) peak = max(peak, data[i])
let sx = 0,
  sy = 0,
  weight = 0
for (let i = 0; i < w * h * 0.5; i++) {
  const v = max(0, data[i * 4 + 1] - 0.34 * peak)
  sx += ((i % w) + 0.5) * v
  sy += (floor(i / w) + 0.5) * v
  weight += v
}
const azimuth = sx / weight / w
const altitude = PI * (0.5 - sy / weight / h)
console.log(
  'Solar bearing and elevation',
  (bearing * 180) / PI,
  (target * 180) / PI,
  'from',
  azimuth,
  (altitude * 180) / PI
)
function sample(u, v, c) {
  const x = u * w - 0.5,
    y = v * h - 0.5
  const a = floor(x),
    b = floor(y)
  const left = ((a + 2 * w) % w) * 4 + c,
    right = ((a + 2 * w + 1) % w) * 4 + c
  const top = max(0, b) * w * 4,
    bottom = min(h - 1, b + 1) * w * 4
  return mix(
    mix(data[top + left], data[top + right], x - a),
    mix(data[bottom + left], data[bottom + right], x - a),
    y - b
  )
}
function encode(value) {
  // Keep the same headroom as Costa Lido to share a single daylight shader.
  const v = (value < 0.64 ? max(0, value) : 1.64 - 1 / (1 + (value - 0.64))) / 1.64
  return round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
}
const sky = Buffer.alloc(width * height * 3)
const paint = ridgePainter(width, height, lens)
for (let j = 0; j < width; j++) {
  const angle = ((j + 0.5) / width - lens.rotation) * tau
  const facing = angle - bearing
  const bearingUV = facing / tau + azimuth
  const sunward = clamp(cos(facing))
  const column = paint(j)
  const east = clamp(cos(angle - 1.41)) ** 2
  for (let i = 0; i < height; i++) {
    const p = (j + (height - i - 1) * width) * 3
    const t = i * 4
    const area = column[t + 3]
    if (area > 0.99999) {
      for (let c = 0; c < 3; c++) sky[p + c] = encode(column[t + c])
      continue
    }
    const heightAngle = ((i + 0.5) / height - lens.offset) / lens.elevation
    // Raise the captured solar disc to the same elevation as the
    // directional shadows. Preserve silhouettes opposite the sun.
    const e = max(0, heightAngle)
    const sunMask = sunward ** 6
    const offset = min(PI * 0.5, e + (altitude - target) * sunMask * (cos(e) / cos(target)) ** 0.65)
    // Sample the sparse break in the cloud sheet above the sun and
    // feather its underlit floor into the orange boundary layer.
    const stratus = ease((0.136 - offset) / 0.159)
    const v = 0.5 - max(0.031, offset + east * 0.113) / PI
    const u = bearingUV - 0.072 * east
    const r = sample(u, v, 0),
      g = sample(u, v, 1),
      b = sample(u, v, 2)
    const blue = ease(((b - r) / max(0.001, b) - 0.13) / 0.61)
    const exposure = 1 - 0.79 * sunward ** 10
    const rim = ease((r - 0.18) / 0.3)
    const rgb = [
      mix(r * 2.87, r * 0.76, blue) * exposure + 0.065 * rim,
      mix(g * 1.98, g * 1.55 + 0.101, blue) * exposure,
      mix(b * 1.36, b * 1.3 + 0.117, blue) * exposure
    ]
    const dust = mix(0.776 * ease((0.257 - e) / 0.206), 0.92 * ease((0.44 - e) / 0.334), stratus * sunMask)
    rgb[0] = mix(rgb[0], 0.926 + 0.09 * sunward, dust)
    rgb[1] = mix(rgb[1], 0.573 + 0.088 * sunward, dust)
    rgb[2] = mix(rgb[2], 0.436 + 0.06 * sunward, dust)
    const valley = stratus * sunMask
    rgb[0] = mix(rgb[0], 0.95 + 0.24 * e, valley)
    rgb[1] = mix(rgb[1], 0.62 + 0.29 * e, valley)
    rgb[2] = mix(rgb[2], 0.38 + 0.22 * e, valley)
    smoke(rgb, angle, heightAngle)
    for (let c = 0; c < 3; c++) sky[p + c] = encode(column[t + c] + (1 - area) * rgb[c])
  }
}
async function webp(dest, width, height, bytes, quality) {
  const out = execFileSync(
    'magick',
    ['-size', width + 'x' + height, '-depth', '8', 'rgb:-', '-quality', String(quality), 'webp:-'],
    { input: bytes, maxBuffer: 8e6 }
  )
  await writeFile(dest, out)
  console.log(dest, width, height, out.length)
}
await webp('public/caldera.webp', width, height, sky, 94)
const env = Buffer.alloc(1024 * 512 * 3)
for (let i = 0; i < 512; i++) {
  const elevation = (0.5 - (i + 0.5) / 512) * PI
  const row = floor(clamp(1 - lens.offset - lens.elevation * elevation) * (height - 1))
  const lower = ease((-elevation - 0.04) / 0.66)
  const upper = ease((elevation - 1.1) / 0.46)
  for (let j = 0; j < 1024; j++) {
    const source = 3 * (row * width + j * 4)
    for (let c = 0; c < 3; c++) {
      const p = source + c
      const value = (sky[p] + sky[p + 3] + sky[p + 6] + sky[p + 9]) * 0.25
      env[3 * (j + i * 1024) + c] = mix(mix(value, [86, 60, 46][c], lower), [56, 96, 119][c], upper)
    }
  }
}
await webp('public/light/caldera-sky.webp', 1024, 512, env, 89)
