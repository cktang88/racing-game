// Polygonal basoli. Generate the three aligned 4.5 metre maps offline,
// including a bevel and pits that catch the sky at grazing angles.
import { execFileSync } from 'node:child_process'
const n = 768,
  size = n * n,
  count = 9
let seed = 78351
const rand = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
const stones = Array.from({ length: count * count }, () => [rand(), rand(), rand(), rand()])
const mod = (x, n) => ((x % n) + n) % n
const clamp = x => Math.min(1, Math.max(0, x))
const index = (x, y) => mod(x, n) + n * mod(y, n)
const noise = Float32Array.from({ length: size }, () => rand() - 0.5)
function grain(x, y, w) {
  const i = Math.floor(x / w),
    j = Math.floor(y / w)
  const a = x / w - i,
    b = y / w - j
  const at = (i, j) => noise[mod(i, n / w) + n * mod(j, n / w)]
  return (
    (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  )
}
// Reuse the CC0 Dark Rock survey bundled with Caldera. Sample independent
// offsets per slab so fissures cannot run continuously through the joints.
const rock = execFileSync(
  'convert',
  ['public/caldera/basalt.webp', '-resize', n + 'x' + n, '-colorspace', 'gray', '-depth', '8', 'gray:-'],
  { maxBuffer: size * 2 }
)
const color = Buffer.alloc(3 * size),
  orm = Buffer.alloc(3 * size),
  normal = Buffer.alloc(3 * size)
const height = new Float32Array(size)
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const k = index(x, y)
    const fleck = noise[k] * 0.38 + grain(x, y, 3) * 0.68 + grain(x, y, 8) * 0.53 + grain(x, y, 16) * 0.31
    const u = ((x + 12 * grain(x, y, 32) + 3.5 * fleck) * count) / n
    const v = ((y + 9 * grain(y, x, 32) + 3.5 * grain(y, x, 6)) * count) / n
    let d = 10,
      next = 10,
      stone
    for (let i = Math.floor(u) - 2; i <= Math.floor(u) + 2; i++)
      for (let j = Math.floor(v) - 2; j <= Math.floor(v) + 2; j++) {
        const p = stones[mod(i, count) + count * mod(j, count)]
        const r = (u - i - p[0] * 0.82) ** 2 + (v - j - p[1] * 0.82) ** 2
        if (r < d) {
          next = d
          d = r
          stone = p
        } else if (r < next) next = r
      }
    const faceX = x + Math.floor(stone[1] * n)
    const faceY = y + Math.floor(stone[0] * n)
    const fracture = (rock[index(faceX, faceY)] - 29) / 7
    const coarser = (rock[index(faceX >> 1, faceY >> 1)] - 29) / 7
    const chip = Math.max(0, -grain(x, y, 6) - 0.1) + Math.max(0, -0.25 * fracture)
    const joint = Math.sqrt(next) - Math.sqrt(d) - chip * 0.052 + fleck * 0.016
    const bevel = clamp((joint - 0.008) / (0.074 + 0.07 * chip)) ** 0.53
    const patch = grain(x, y, 48)
    const pit = Math.max(0, -fleck - 0.24)
    const face = 100 + 29 * stone[2] + patch * 19 + 25 * fleck - pit * 44 + 12 * fracture + 7 * coarser
    const sand = clamp(0.56 + patch * 1.45 + fleck * 0.6)
    const base = Math.max(12, Math.min(226, (0.47 + 0.53 * bevel) * face + (1 - bevel) * sand * 44))
    color[3 * k] = base + 13 * stone[3] + 12 * (1 - bevel)
    color[3 * k + 1] = base + 1
    color[3 * k + 2] = base - 9 * stone[3] - 9 * (1 - bevel)
    orm[3 * k] = 147 + 108 * bevel
    orm[3 * k + 1] = Math.min(
      255,
      229 - (37 + 38 * stone[3]) * bevel + 23 * fleck + 20 * patch - 8 * fracture
    )
    height[k] =
      bevel * (3.1 + stone[2] - d * 0.72) +
      fleck * 0.33 +
      patch * 0.72 -
      pit * 1.3 +
      fracture * 0.42 +
      coarser * 0.46
  }
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const k = index(x, y)
    const a = height[index(x - 1, y)] - height[index(x + 1, y)]
    const b = height[index(x, y + 1)] - height[index(x, y - 1)]
    const f = 127 / Math.hypot(a, b, 2)
    normal.set([128 + a * f, 128 + b * f, 128 + 2 * f], k * 3)
  }
for (const [part, input, quality] of [
  ['diff', color, 80],
  ['normal', normal, 75],
  ['orm', orm, 74]
]) {
  execFileSync(
    'convert',
    [
      '-size',
      n + 'x' + n,
      '-depth',
      '8',
      'rgb:-',
      '-quality',
      String(quality),
      'public/road/sections/basalt-' + part + '.webp'
    ],
    { input }
  )
}
