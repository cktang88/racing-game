import { firebreak } from './caldera-firebreak.js'
import { basalt } from './caldera-basalt.js'
import { lava } from './caldera-lava.js'
import { springs, pools } from './caldera-geology.js'
import { randomSource } from './caldera-materials.js'

const { min, max, cos, sin, hypot, PI, ceil } = Math
const tau = 2 * PI

// Use the same rings for the shallow water, mineral shelves and their
// foundations. The spilled lip is a little steeper on the downhill side.
function spring({ batch, ground }, [cx, cz, y, w, h, angle], random) {
  const water = batch('brine', cx, cz),
    lip = batch('earth', cx, cz)
  const n = ceil(max(w, h) * 2.45),
    points = []
  const c = cos(angle),
    s = sin(angle)
  const phase = random() * tau
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    const r =
      0.92 +
      0.063 * sin(a * 3 + phase) +
      0.071 * cos(a * 5 - phase) +
      0.044 * sin(a * 11 + phase) +
      0.023 * random()
    const u = cos(a) * w * r,
      v = sin(a) * h * r
    const x = cx + u * c - v * s,
      z = cz + u * s + v * c
    const d = hypot(u, v)
    points.push({
      x,
      z,
      dx: (x - cx) / d,
      dz: (z - cz) / d,
      stain: sin(a * 7 + phase) + 0.41 * cos(a * 19) + 0.24 * random(),
      t: 0.72 + 0.28 * random(),
      drop: min(ground(x, z) - 5.61, y - 2.54)
    })
  }
  const deep = random() > 0.46 ? 0x156985 : 0x178583
  const center = water.vertex([cx, y, cz], deep, 0.79, cx * 0.053, cz * 0.12)
  let prev
  for (const [r, tone] of [
    [0.54, deep],
    [0.78, 0x42aaab],
    [0.93, 0x98d7b2],
    [1.03, 0xdeb773]
  ]) {
    const row = []
    for (const p of points) {
      const f = r < 1 ? r + 0.027 * p.stain : r
      const x = cx + (p.x - cx) * f,
        z = cz + (p.z - cz) * f
      row.push(water.vertex([x, y, z], tone, 0.95 + 0.056 * p.stain, x * 0.053, z * 0.12))
    }
    row.push(row[0])
    if (prev) water.join(prev, row)
    else for (let i = 0; i < n; i++) water.triangle(center, row[i + 1], row[i])
    prev = row
  }
  // Unroll each terrace by the true length of its ledges. Projecting
  // world coordinates onto the vertical runs stretched individual grains
  // along the lip. Close the chart on a whole number of repeats.
  let circumference = 0
  for (let i = 0; i < n; i++) {
    const p = points[i],
      q = points[(i + 1) % n]
    p.arc = circumference
    p.uv = 0
    circumference += hypot(p.x - q.x, p.z - q.z)
  }
  const repeats = Math.round(circumference / 6.8)
  let last
  for (const [run, rise, color, k] of [
    [-0.51, -0.36, 0x75bdac, 0.72],
    [-0.08, 0.035, 0xe7b449, 1.17],
    [0.24, 0.11, 0xd38433, 1.13],
    [0.48, 0.144, 0xfff0d6, 1.4],
    [0.93, 0.108, 0xfff7de, 1.23],
    [1.27, -0.12, 0xcd9978, 0.95],
    [1.38, -0.25, 0xe8bd91, 0.69],
    [1.64, -0.29, 0xfff2cd, 1.18],
    [1.93, -0.64, 0xe8cab5, 0.98],
    [2.24, -0.91, 0xaf8369, 0.71],
    [2.27, -1.25, 0xe6c295, 1.12],
    [2.08, -1.38, 0xf7ce99, 0.67],
    [2.53, -1.58, 0xedc594, 1],
    [2.78, null, 0xb28468, 0.43]
  ]) {
    const row = []
    for (const p of points) {
      const d = run * (0.97 + 0.32 * p.stain)
      const x = p.x + p.dx * d,
        z = p.z + p.dz * d
      const level =
        rise == null ? p.drop : y + rise * (rise > 0 ? 1 : 0.95 + p.stain * 0.16) + 0.057 * p.stain
      if (last) p.uv += hypot(d - p.d, level - p.level) / 6.8
      p.d = d
      p.level = level
      const shade = p.stain < -0.98 && rise < 0.05 ? 0xb77c4d : color
      row.push(lip.vertex([x, level, z], shade, p.t * k, (p.arc * repeats) / circumference, p.uv))
    }
    row.push(lip.repeat(row[0], repeats, points[0].uv))
    if (last) lip.join(row, last)
    last = row
  }
}

function lake({ batch }, [cx, cz, y, w, h, angle], random) {
  const mesh = batch('incandescent', cx, cz)
  const c = cos(angle),
    s = sin(angle)
  const n = 68,
    phase = random() * tau
  const center = mesh.vertex([cx, y, cz], 0xf18745, 0.4, cx / 29 + 0.0043 * cz, cz / 33)
  let prev
  for (const r of [0.24, 0.53, 0.72, 0.92, 1.03]) {
    const row = []
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        q = r * (1 + 0.062 * cos(a * 5 - phase) + 0.037 * sin(a * 17 + phase))
      const x = cx + w * cos(a) * q * c - h * sin(a) * q * s,
        z = cz + w * cos(a) * q * s + h * sin(a) * q * c
      const u = x / 29 + 0.0043 * z + 0.011 * sin(i * 0.71)
      const v = z / 33 + 0.011 * sin(x * 0.19)
      row.push(
        mesh.vertex([x, y + 0.31 * random(), z], r > 1 ? 0xf67029 : 0xb8c2e9, 1.72 + 1.37 * random(), u, v)
      )
    }
    row.push(row[0])
    if (prev) mesh.join(prev, row)
    else for (let i = 0; i < n; i++) mesh.triangle(center, row[i + 1], row[i])
    prev = row
  }
}

export function* fireFields(context) {
  const random = randomSource(368231)
  for (const s of springs) {
    spring(context, s, random)
    yield
  }
  for (const p of pools) lake(context, p, random)
  yield
  yield* lava(context)
  yield
  basalt(context)
  yield
  firebreak(context)
  const stream = context.materials.current.emissiveMap
  const surface = context.materials.incandescent.emissiveMap
  return time => {
    // Stream V grows in elevation, so positive scroll flows downward.
    stream.offset.y = (time * 0.387) % 1
    stream.offset.x = 0.014 * sin(time * 1.4)
    surface.offset.x = 0.032 * sin(time * 0.19)
    surface.offset.y = (time * 0.0074) % 1
  }
}
