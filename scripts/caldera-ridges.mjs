// Offline reconstruction in metres around the circuit. The positive
// v axis points at the afternoon sun for a parallel horizon shadow scan.
import { CALDERA_SUN } from '../client/daylight.js'

const { sin, cos, atan2, abs, min, max, floor, hypot, exp, PI, sqrt } = Math
const tau = PI * 2
const [x, y, z] = CALDERA_SUN
const tilt = y / hypot(x, z)
const sun = atan2(x, -z)
const clamp = a => min(1, max(0, a))
const ease = a => a * a * (3 - 2 * a)
const smooth = t => ease(clamp(t))
const mix = (a, b, t) => a + (b - a) * t
const lattice = new Float32Array(512 * 512)
let seed = 703092
for (let i = 0; i < lattice.length; i++) {
  seed = (seed * 48271) % 2147483647
  lattice[i] = 2 * (seed / 2147483647) - 1
}
function noise(x, y) {
  const i = floor(x),
    j = floor(y)
  const a = ease(x - i),
    b = ease(y - j)
  const p = i & 511,
    q = (i + 1) & 511,
    r = (j & 511) * 512,
    s = ((j + 1) & 511) * 512
  return mix(mix(lattice[p + r], lattice[q + r], a), mix(lattice[p + s], lattice[q + s], a), b)
}
function ridges(u, v) {
  let weight = 0.6,
    sum = 0
  for (let i = 0; i < 7; i++) {
    const r = 1 - abs(noise(u + 5 * i, v))
    sum += weight * (r * r - 0.42)
    const t = 1.78 * u - 0.88 * v
    v = 1.78 * v + 0.88 * u
    u = t
    weight *= 0.52
  }
  return sum
}
function centre(degrees, d) {
  const a = (degrees * PI) / 180 - sun
  return [d * sin(a), d * cos(a)]
}
// Look under the dust fountain, along the eastern fins. Across the
// opposite gorge a smoking cone is framed by the lift bridge.
const fins = [
  // bearing, distance, horizontal and radial half-widths, height
  [61, 2610, 290, 116, 172],
  [67, 2240, 75, 139, 198],
  [70, 2500, 80, 131, 280],
  [72, 2250, 73, 140, 305],
  [74, 2350, 55, 114, 281],
  [76, 2340, 36, 89, 223],
  [82, 2490, 131, 82, 219],
  [95, 2780, 197, 172, 177],
  [110, 3010, 217, 265, 208],
  [114, 2960, 70, 99, 309],
  [119, 3200, 319, 203, 285],
  [143, 2540, 506, 161, 232],
  [189, 2940, 338, 160, 275],
  [197, 2890, 147, 130, 346],
  [235, 2200, 193, 128, 132],
  [297, 2260, 207, 126, 225],
  [302, 2080, 144, 114, 305],
  [11, 2740, 640, 238, 220],
  [23, 2940, 195, 129, 282],
  [31, 2660, 158, 131, 178]
].map(([angle, d, w, l, h]) => {
  const [u, v] = centre(angle, d)
  return { u, v, dx: u / d, dz: v / d, w, l, h }
})
const crater = (-111 * PI) / 180
const [ventU, ventV] = centre(-111, 2580)
function altitude(u, v) {
  const d = sqrt(u * u + v * v)
  if (d < 830 || d > 4900) return -420
  const shear = 32 * noise(u / 157, v / 195) + 9 * noise(u / 45, v / 77)
  const px = u + shear,
    pz = v + 31 * noise(u / 270 + 12, v / 145)
  const rough = ridges(px / 276, pz / 368)
  const valley = smooth((d - 945) / 880)
  const far = smooth((d - 2700) / 1300)
  const massif = noise(u / 865, v / 790 + 121)
  let h =
    -200 * (1 - valley) + valley * (24 + rough * 89 + massif * 62) + far * (154 + massif * 150 + rough * 138)
  // Crown a steep scarp with a table and a debris fan at its foot.
  if (d > 1550 && d < 3930)
    for (const f of fins) {
      const a = px - f.u,
        b = pz - f.v
      if (abs(a) > f.w * 2 + 390 || abs(b) > f.w * 2 + 390) continue
      const p = (a * f.dz - b * f.dx) / f.w,
        q = (a * f.dx + b * f.dz) / f.l
      const radial = sqrt(p * p + q * q) + rough * 0.75 + noise(a / 28, b / 52) * 0.125
      if (radial > 3) continue
      const outcrop =
        f.h *
        (0.25 * smooth((3 - radial) / 2.5) +
          0.58 * smooth((1.18 - radial) / 0.32) +
          0.17 * smooth((1.45 - radial) / 0.92))
      h = max(h, outcrop + rough * 44 + shear * 0.4)
    }
  // The dark shoulders collect material in radial runnels. Leave a
  // broken rim and a shallow bowl so the plume emerges from behind it.
  const a = u - ventU,
    b = v - ventV
  if (abs(a) < 1570 && abs(b) < 1570) {
    const r = sqrt(a * a + b * b)
    const u = a / max(r, 1),
      v = b / max(r, 1)
    const flank =
      noise(11 * u + r / 620, 11 * v + r / 720) * 21 +
      19 * noise(22 * u + r / 472, 22 * v + r / 308) +
      9 * noise(65 * u, 65 * v + r / 217)
    const bowl = 121 * smooth((128 - r) / 58)
    const cone = 348 - 0.455 * max(r - 116, 0) + 0.000137 * r * r
    h = mix(h, max(h, cone + flank + rough * 101 - bowl), smooth((1510 - r) / 470))
  }
  return mix(-390, h, smooth((d - 838) / 160) * smooth((4880 - d) / 406))
}
const half = 1024,
  size = half * 2,
  step = 4.86
function terrain() {
  const field = new Float32Array(size * size),
    lit = new Uint8Array(size * size)
  const horizon = new Float32Array(size).fill(-1000)
  for (let j = size - 1; j >= 0; j--) {
    for (let i = 0; i < size; i++) {
      const p = j * size + i
      const y = altitude((i - half) * step, (j - half) * step)
      field[p] = y
      const rim = horizon[i] - tilt * step
      lit[p] = 255 * clamp(1 + (y - rim) * 0.135)
      horizon[i] = max(y, rim)
    }
  }
  return { field, lit }
}
// Paint each angular column from bottom to top, retaining the exact
// fractional area of each rock edge. Rows below the near rim receive
// darker bounce for the lower hemisphere of the reflection probe.
export function ridgePainter(width, height, lens) {
  const { field, lit } = terrain()
  const out = new Float32Array(height * 4)
  const zero = lens.offset * height
  const scale = lens.elevation * height
  return column => {
    out.fill(0)
    for (const tap of [0.25, 0.75]) {
      const a = ((column + tap) / width - lens.rotation) * tau
      const dx = sin(a - sun),
        dz = cos(a - sun)
      const glare = clamp(dz)
      const axis = sin(a - crater)
      let top = 0
      for (let d = 842; d < 4860; d += 2.32) {
        const x = (dx * d) / step + half,
          z = (dz * d) / step + half
        const k = floor(z) * size + floor(x),
          l = k + size
        const h = mix(mix(field[k], field[k + 1], x % 1), mix(field[l], field[l + 1], x % 1), z % 1)
        const row = zero + scale * atan2(h, d)
        if (row <= top) continue
        const nx = field[k - 1] - field[k + 1],
          nz = field[k - size] - field[l],
          ny = step * 2
        const length = sqrt(nx * nx + ny * ny + nz * nz)
        const ambient = ny / length
        const sunlit = (clamp((nz + ny * tilt) / length) * lit[k]) / 255
        const steam = smooth((0.13 - h / d) / 0.16)
        const dust = clamp(1 - exp(-d * (0.000126 + 0.000074 * glare) * (0.84 + steam * 0.94)))
        const strata = h + 11 * noise(x / 97, z / 73) + 0.3 * noise(x, z)
        const grade = clamp(
          0.41 +
            0.34 * noise(strata * 0.09, x / 132) +
            0.18 * noise(strata * 0.24, x / 56) +
            0.25 * noise(x / 23, z / 24)
        )
        const ledge = smooth((grade - 0.52) / 0.22)
        const fissure = smooth((1430 - hypot(d * dx - ventU, d * dz - ventV)) / 620)
        const slope = 0.045 + 0.156 * ambient + 1.14 * sunlit
        // Cool skylight between burnt umber bands and brighter cap rock.
        const exposure = (0.8 + grade * 0.38) * slope * (1 - 0.45 * fissure)
        const r = (0.61 + 0.14 * ledge) * exposure + 0.062
        const g = (0.185 + 0.135 * ledge) * exposure + 0.049
        const b = (0.081 + 0.08 * ledge) * exposure + 0.084
        for (let i = max(0, floor(top)); i < min(row, height); i++) {
          const weight = (min(row, i + 1) - max(i, top)) * 0.5
          const at = i * 4
          const v = (i - zero) / scale
          const tint = smooth((v + 0.27) / 0.35)
          const haze = clamp(dust * (1.15 - 0.24 * tint))
          const blue = smooth((d - 2860) / 1290)
          const dusk = 0.042 * noise(i / 3 + z / 5, x / 5 + i / 6) + 0.057 * noise((i + z) / 14, x / 9)
          const bounce = smooth((-v - 0.025) / 0.174)
          const flame = fissure > 0 && v > 0.024 && v < 0.145 ? lava(axis, v) * fissure : 0
          out[at] +=
            weight *
            mix(
              mix(r + flame * 2.9, 0.465 + 0.21 * steam + 0.085 * glare - 0.26 * blue, haze),
              0.288 + dusk,
              bounce
            )
          out[at + 1] +=
            weight *
            mix(
              mix(g + flame * 0.36, 0.22 + 0.103 * steam + 0.118 * glare - 0.037 * blue, haze),
              0.13 + dusk * 0.46,
              bounce
            )
          out[at + 2] +=
            weight *
            mix(mix(b + flame * 0.04, 0.31 + 0.046 * glare + 0.116 * blue, haze), 0.102 + dusk * 0.12, bounce)
          out[at + 3] += weight
        }
        top = row
      }
    }
    return out
  }
}
function lava(axis, h) {
  let value = 0
  const route =
    noise(63 * h, 18 * axis) * 0.012 + noise(237 * h, 75 * axis) * 0.004 + noise(537 * h, 158 * axis) * 0.002
  for (const [centre, slope] of [
    [-0.032, -0.78],
    [-0.021, -0.35],
    [-0.023, -0.21],
    [0.032, 0.37]
  ]) {
    const d = abs(axis - centre - (0.14 - h) * slope - route)
    value = max(
      value,
      smooth((h - 0.056 - 0.037 * sin(13 * slope)) / 0.039) *
        (smooth((0.0032 - d) / 0.0032) + 0.11 * smooth((0.011 - d) / 0.011))
    )
  }
  return value * smooth((h - 0.031) / 0.075) * (0.78 + 0.38 * noise(188 * h, 660 * axis))
}

export function smoke(rgb, angle, height) {
  const x = sin(angle - crater),
    h = height - 0.132
  if (cos(angle - crater) < 0 || h < -0.022 || h > 0.33 || abs(x) > 0.48) return
  // The rising ash turns towards the west, backlit along the sunward edge.
  const drift = -0.045 * h - 2.94 * h * h + 0.009 * noise(23 * h, 19)
  const extent = 0.018 + 0.56 * h + 0.007 * noise(35 * h, 187)
  const dx = (x - drift) / extent
  if (abs(dx) > 1.94) return
  const u = 7 * x,
    v = 7 * h
  const warp = 0.036 * noise(8 * u, 10 * v)
  const billows =
    0.61 * noise(3 * u, 0.4 + 4 * v) +
    0.34 * noise(7 * u + 0.12, 7 * v) +
    0.19 * noise(16 * u, 13 * v) +
    0.098 * noise(32 * u, 32 * v) +
    0.05 * noise(64 * u, 64 * v)
  const density = 1 - dx * dx + billows + warp
  const alpha = 0.91 * smooth((0.316 - h) / 0.172) * smooth((h + 0.021) / 0.025) * smooth(density / 0.58)
  if (alpha <= 0) return
  const light = smooth(
    0.47 * dx +
      0.57 * billows +
      0.42 * (1 - density) +
      0.25 +
      noise(12 * u, 12 * v) * 0.165 +
      noise(28 * u, 28 * v) * 0.092
  )
  const fire = exp(-h * h * 960 - dx * dx * 2.8)
  rgb[0] = mix(rgb[0], 0.072 + 0.57 * light + 1.26 * fire, alpha)
  rgb[1] = mix(rgb[1], 0.046 + 0.374 * light + 0.25 * fire, alpha)
  rgb[2] = mix(rgb[2], 0.083 + 0.241 * light + 0.052 * fire, alpha)
}
