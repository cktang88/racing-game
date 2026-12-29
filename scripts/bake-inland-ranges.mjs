// node scripts/bake-inland-ranges.mjs [rome|vale]
// An original height field, rendered offline from the centre of each basin.
// The grid's +Z axis points at the shared midday sun. Sweep down the grid
// to shade each sample, then trace level rays to resolve crossing ridges.
import { execFileSync } from 'node:child_process'
import { INLAND_STRIP, LIDO_LENS, LIDO_SUN } from '../client/daylight.js'

const { abs, atan2, cos, exp, floor, hypot, max, min, sin, PI } = Math
const tau = 2 * PI
const { width, height, horizon } = INLAND_STRIP
const unit = v => max(0, min(1, v))
const mix = (a, b, t) => a + (b - a) * t
const cubic = t => t * t * (3 - 2 * t)
const ease = t => cubic(unit(t))
const [sx, sy, sz] = LIDO_SUN
const sunBearing = atan2(sx, -sz)
const sunSlope = sy / hypot(sx, sz)
const size = 3456, pitch = 7
const end = (size / 2 - 3) * pitch

function lattice(seed) {
  const map = Float32Array.from({ length: 256 * 256 }, () => {
    seed = seed * 48271 % 2147483647
    return seed / 1073741824 - 1
  })
  return function noise(x, y) {
    const i = floor(x), j = floor(y)
    const u = cubic(x - i), v = cubic(y - j)
    const l = i & 255, r = (i + 1) & 255
    const a = (j & 255) << 8, b = ((j + 1) & 255) << 8
    return mix(mix(map[a + l], map[a + r], u), mix(map[b + l], map[b + r], u), v)
  }
}

function relief(noise, vale) {
  const heights = new Float32Array(size * size)
  const light = new Uint8Array(size * size)
  const shadow = new Float32Array(size).fill(-1000)
  for (let j = size - 1; j >= 0; j--) {
    const z = (j - size / 2) * pitch
    for (let i = 0; i < size; i++) {
      const x = (i - size / 2) * pitch
      const d = Math.sqrt(x * x + z * z)
      if (d > end || d < 950) continue
      // Curved spurs decay towards the basin floor. Broad volcanic hills
      // ring the Appian plain. Bellfort's limestone has sharper folds.
      const high = ease((d - 3300) / 5900)
      const broad = noise(x / 2380, z / 2780)
      const warp = noise(x / 1170 - 4, z / 1390 + 8)
      let u = (x + 540 * warp) / 1590, v = (z + 320 * broad) / 1510
      let amplitude = 1, ridge = 0
      for (let band = 0; band < 8; band++) {
        const n = noise(u, v)
        const tooth = 1 - Math.sqrt(n * n + (vale ? 0.005 : 0.016))
        ridge += amplitude * (vale ? tooth * tooth - 0.36 : 0.53 * tooth * tooth - 0.18 + 0.49 * n)
        amplitude *= vale ? 0.449 : 0.491
        const next = 1.91 * u - 0.84 * v + 11
        v = 0.84 * u + 1.91 * v - 31
        u = next
      }
      const roughness = vale ? 0.051 + 0.035 * high : 0.031 + 0.045 * high
      const summit = (vale ? 0.043 : 0.035) + (vale ? 0.042 : 0.024) * high
      const crown = summit + 0.045 * broad + 0.033 * warp + roughness * ridge
      const edge = ease((end - d) / 1900) * ease((d - 1030) / 1300)
      const k = j * size + i
      // Irregular canopy height gives way to exposed rock at altitude.
      const above = d * max(0, crown) * edge
      const cover = 1 - ease((above - 650) / 880)
      const h = heights[k] = above - 46 + cover * (6 + 4.8 * noise(i, j))
      const cut = shadow[i] - pitch * sunSlope
      light[k] = 255 * unit(0.95 + (h - cut) / 14)
      shadow[i] = max(cut, h)
    }
  }
  return { heights, light }
}

function bake(place) {
  const vale = place === 'vale'
  const noise = lattice(vale ? 65281 : 3377)
  const { heights, light } = relief(noise, vale)
  const data = Buffer.alloc(width * height * 4)
  const column = new Float32Array(height * 4)
  const foliage = vale ? [0.067, 0.135, 0.074] : [0.095, 0.148, 0.068]
  const rock = vale ? [0.46, 0.437, 0.424] : [0.49, 0.428, 0.319]
  const grain = [0.365, 0.310, 0.138]
  let low = height, peak = 0
  for (let x = 0; x < width; x++) {
    column.fill(0)
    // Two rays per texel with exact vertical coverage. A full turn on
    // the same grid gives both sides of the panorama a shared skyline.
    for (const sample of [0.25, 0.75]) {
      const a = ((x + sample) / width - LIDO_LENS.rotation) * tau - sunBearing
      const dx = sin(a) / pitch, dz = cos(a) / pitch
      const warm = max(0, cos(a)) ** 5
      const mist = [0.351 + 0.405 * warm, 0.478 + 0.135 * warm, 0.627 - 0.104 * warm]
      let top = 0
      for (let d = 1040; d < end; d += 3.2) {
        const u = dx * d + size / 2, v = dz * d + size / 2
        const i = floor(u), j = floor(v), k = j * size + i
        const h = mix(
          mix(heights[k], heights[k + 1], u - i),
          mix(heights[k + size], heights[k + size + 1], u - i),
          v - j
        )
        const row = horizon + width / tau * atan2(h, d)
        if (row <= top) continue
        const nx = heights[k - 1] - heights[k + 1]
        const nz = heights[k - size] - heights[k + size]
        const ny = 2 * pitch, length = hypot(nx, ny, nz)
        const sky = ny / length
        const sun = light[k] / 255 * unit((nz + ny * sunSlope) / length)
        const limestone = ease((0.94 - sky) * 2.1 + h / 2230 + 0.37 * noise(u / 13, v / 11) - 0.32)
        const fields = ease(2.4 * noise(i / 34, j / 39) + 0.74 * noise(i / 9, j / 7) - 0.48)
        const fog = 1 - exp(-0.32 - d * 0.000108 * (1.35 - 0.64 * unit(h / 1350)) - warm * 0.67)
        const sunlit = 0.13 + 0.14 * sky + 1.06 * sun
        for (let y = floor(top); y < min(height, row); y++) {
          const coverage = (min(y + 1, row) - max(y, top)) * 0.5
          for (let c = 0; c < 3; c++) {
            const hue = mix(mix(foliage[c], grain[c], fields), rock[c], limestone)
            const tone = hue * sunlit + (0.018 + 0.027 * c) * sky
            column[4 * y + c] += coverage * mix(tone, mist[c], fog)
          }
          column[4 * y + 3] += coverage
        }
        top = row
      }
      low = min(low, top)
      peak = max(peak, top)
    }
    for (let y = 0; y < height; y++) {
      const k = 4 * ((height - 1 - y) * width + x)
      const coverage = column[4 * y + 3]
      if (coverage === 0) break
      for (let c = 0; c < 3; c++) {
        const value = unit(column[4 * y + c] / coverage)
        data[k + c] = Math.round(255 * (1.055 * value ** (1 / 2.4) - 0.055))
      }
      data[k + 3] = Math.round(255 * coverage)
    }
  }
  console.log(place, low, peak)
  if (peak >= height || low <= horizon) throw Error('Terrain exceeded the horizon strip')
  execFileSync('convert', [
    '-size', width + 'x' + height, '-depth', '8', 'rgba:-', '-quality', '93',
    'public/' + place + '/ranges.webp'
  ], { input: data })
}

for (const place of ['rome', 'vale']) if (!process.argv[2] || process.argv[2] === place) bake(place)
