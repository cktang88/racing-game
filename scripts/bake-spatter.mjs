// Four original cutouts for hot basalt thrown up from the rim lakes.
// Run offline with ImageMagick. The map carries rough radiance ratios,
// independent of the cooling applied to each parcel during its flight.
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { randomSource } from '../client/caldera-materials.js'

const { cos, sin, floor, round, max, min, hypot } = Math
const clamp = x => max(0, min(1, x))
const ease = t => t * t * (3 - 2 * t)
const lerp = (a, b, t) => a + (b - a) * t
const random = randomSource(30122014)
const noise = Float32Array.from({ length: 512 * 512 }, () => random() * 2 - 1)
const sample = (x, y) => noise[(x & 511) + ((y & 511) << 9)]
function grain(x, y) {
  const i = floor(x), j = floor(y)
  const u = ease(x - i)
  return lerp(
    lerp(sample(i, j), sample(i + 1, j), u),
    lerp(sample(i, j + 1), sample(i + 1, j + 1), u),
    ease(y - j)
  )
}

// Rotate successive scales to keep horizontal seams out of the skin.
function turbulence(x, y, octaves) {
  let d = 0, w = 1
  for (let k = 0; k < octaves; k++) {
    d += w * grain(x, y)
    const u = 1.63 * x - 1.27 * y
    y = 1.27 * x + 1.63 * y
    x = u
    w *= 0.71
  }
  return d
}

const size = 512
const rgba = new Uint8Array(4 * size ** 2)
for (let cell = 0; cell < 4; cell++) {
  const spray = cell >= 2
  const ax = 84 * cos(3.9 * cell), ay = 93 * sin(3.9 * cell)
  for (let j = 0; j < size / 2; j++)
    for (let i = 0; i < size / 2; i++) {
      const u = (4 * i + 2) / size - 1, v = (4 * j + 2) / size - 1
      const radius = hypot(u, v)
      if (radius >= 0.91) continue
      // Dense cores pull into thin necks. Smaller pieces break clear of
      // the ragged edges. The separate spray cells leave more open air.
      const a = turbulence(ax + 3 * u, ay + 2.6 * v, 4)
      const b = turbulence(ay - 3.3 * u, ax + 2.2 * v, 4)
      const x = ax + u + 0.055 * b
      const y = ay + v + 0.047 * a
      const curl = turbulence(17 * x, 17 * y, 4)
      const pores = turbulence(48 * x, 48 * y, 3)
      const edge = (spray ? 0.34 : 0.59) + 0.09 * a + 0.08 * b - radius
      const skin = edge + (spray ? 0.26 : 0.16) * curl + 0.11 * pores
      const coverage = clamp(0.5 + 6.4 * skin) * ease(clamp((0.91 - radius) * 7.5))
      const hot = clamp(0.69 + 0.31 * edge + 0.23 * curl + 0.19 * pores + 0.12 * a)
      const k = 4 * (i + (cell % 2) * size / 2 + (j + (cell >> 1) * size / 2) * size)
      rgba[k] = round(255 * clamp(0.17 + 1.21 * hot))
      rgba[k + 1] = round(255 * (0.12 + 0.88 * hot ** 1.3))
      rgba[k + 2] = round(255 * (0.14 + 0.86 * hot ** 2.1))
      rgba[k + 3] = round(255 * coverage)
    }
}
const webp = execFileSync(
  process.env.MAGICK || 'magick',
  ['-size', size + 'x' + size, '-depth', '8', 'rgba:-', '-quality', '90', '-define', 'webp:method=6', 'webp:-'],
  { input: rgba }
)
await writeFile('public/caldera/spatter.webp', webp)
