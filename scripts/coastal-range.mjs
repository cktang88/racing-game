// Offline height field in metres, looking due north along +Z towards the sun.
// Sampling each azimuth from the waterline up leaves the far shore behind
// nearer headlands. The game samples the finished panorama in one pass.
import { LIDO_SUN } from '../client/daylight.js'

const { PI, floor, cos, sin, max, min, abs, atan2, hypot, exp } = Math
const tau = 2 * PI
const unit = v => min(1, max(0, v))
const mix = (a, b, t) => a + (b - a) * t
const ease = t => t * t * (3 - 2 * t)
const grid = new Float32Array(512 * 512)
let seed = 9514
for (let i = 0; i < grid.length; i++) grid[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1

function noise(x, y) {
  const i = floor(x),
    j = floor(y)
  const a = ease(x - i),
    b = ease(y - j)
  const x0 = i & 511,
    x1 = (i + 1) & 511,
    y0 = (j & 511) * 512,
    y1 = ((j + 1) & 511) * 512
  return mix(mix(grid[y0 + x0], grid[y0 + x1], a), mix(grid[y1 + x0], grid[y1 + x1], a), b)
}
function terrain(x, z) {
  const d = hypot(x, z)
  if (d < 750 || d > 3520) return -1
  let u = x + 54 * noise(x / 192, z / 280 - 3),
    v = z + 48 * noise(x / 330, z / 240 + 11)
  const far = d / 3370
  let n = 0,
    weight = 0.75
  // Compress the windward faces, displace the gullies at successive scales.
  for (let i = 0; i < 8; i++) {
    const ridge = 1 - abs(noise(u / 385 + i * 7, v / 385))
    n += weight * (ridge * ridge - 0.37)
    const t = 1.82 * u + 0.82 * v
    v = 1.82 * v - 0.82 * u
    u = t
    weight *= 0.525
  }
  const shelf = unit((d - 860) / 555) * unit((3500 - d) / 450)
  const arc = noise(x / 780 + 1.1, z / 760 + 6)
  const tide = unit(0.5 + 0.68 * noise(x / 1008, z / 480 + 6.4))
  return (n * 131 + arc * 209 + 57 + 55 * far + tide * 84) * (0.55 + 0.86 * far) * shelf - 54
}
const size = 2816,
  step = 2.5
const slope = LIDO_SUN[1] / hypot(LIDO_SUN[0], LIDO_SUN[2])
function field() {
  const height = new Float32Array(size * size),
    shade = new Float32Array(size)
  const direct = new Uint8Array(height.length)
  shade.fill(-1000)
  for (let j = size - 1; j >= 0; j--) {
    const z = (j - size / 2) * step
    for (let i = 0; i < size; i++) {
      const n = j * size + i
      const h = terrain((i - size / 2) * step, z)
      height[n] = h
      const horizon = shade[i] - step * slope
      direct[n] = 255 * unit(1 + (h - horizon) * 0.17)
      shade[i] = max(h, horizon)
    }
  }
  return { height, direct }
}
export function islandPainter(width, offset) {
  const { height: rock, direct } = field()
  // Two sub-pixel samples in azimuth, with exact vertical coverage.
  const seaLine = (offset * width) / tau
  const maxRows = 512
  const rgb = new Float32Array(maxRows * 4)
  const half = size / 2
  return function paintColumn(column) {
    rgb.fill(0)
    for (const tap of [0.25, 0.75]) {
      const a = ((column + tap - width / 2) * tau) / width,
        dx = sin(a) / step,
        dz = cos(a) / step
      let top = seaLine
      // The harbour sits to the east, flanked by a low pass on each side.
      const pass = 0.28 + 0.72 * ease(unit((0.56 - cos(a - 1.97)) / 0.56))
      for (let d = 845; d < 3500; d += 1.2) {
        const u = dx * d + half,
          v = dz * d + half
        const k = floor(v) * size + floor(u)
        const h = mix(mix(rock[k], rock[k + 1], u % 1), mix(rock[k + size], rock[k + size + 1], u % 1), v % 1)
        if (h < 1) continue
        const row = seaLine + (width / tau) * atan2((h - 1) * pass, d)
        if (row <= top) continue
        const nx = rock[k - 1] - rock[k + 1],
          nz = rock[k - size] - rock[k + size],
          ny = step * 2
        const length = hypot(nx, ny, nz)
        const sky = ny / length
        const light = (direct[k] / 255) * unit((nz + ny * slope) / length)
        const tint = unit(
          0.51 +
            0.35 * noise(d / 10, 500 * sin(a) + 33 * cos(a)) +
            0.51 * (0.65 - sky) +
            0.67 * (h / 330 - 0.44)
        )
        const grazing = unit(0.7 - 0.58 * cos(a))
        const fog = unit(1 - exp(-d * (0.00044 + 0.00014 * cos(a)) * (1.15 - 0.75 * unit(h / 510))))
        const limestone = [0.5, 0.45, 0.39],
          juniper = [0.075, 0.139, 0.074]
        const mist = [0.27, 0.405, 0.6]
        const ao = 0.68 + 0.32 * sky
        const energy = ao * (0.15 + 1.3 * light + 0.137 * sky)
        for (let i = floor(top); i < min(row, maxRows); i++) {
          const weight = (min(i + 1, row) - max(i, top)) * 0.5
          const at = i * 4
          for (let c = 0; c < 3; c++) {
            const hue = mix(juniper[c], limestone[c], tint)
            const value = hue * energy + (0.009 + 0.017 * c) * sky + 0.068 * grazing
            rgb[at + c] += weight * mix(value, mist[c], fog)
          }
          rgb[at + 3] += weight
        }
        top = row
      }
    }
    return rgb
  }
}
