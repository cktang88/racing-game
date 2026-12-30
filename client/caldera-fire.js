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

// Use the actual molten perimeter, including its ripples. The crater
// overlaps the lower lake and the terrain can be 23 m below its lip.
function lavaBank({ batch, ground }, pool, rim, phase) {
  const [cx, cz] = pool
  const bank = batch('basalt', cx, cz)
  // Spill across the two saddles facing the next basin. These ranges
  // refer to the 68 shoreline sectors, before subdividing the rock.
  const falls =
    pool === pools[0]
      ? [
          [7, 9.5],
          [12, 13.5]
        ]
      : pool === pools[1]
        ? [[1, 3]]
        : []
  const stream = falls.length && batch('current', cx, cz)
  const steps = falls.length ? 2 : 1
  const wraps = Math.round((tau * pool[3]) / 8)
  let previous, lastFlow, start
  for (let i = 0; i <= rim.length * steps; i++) {
    const u = i / steps
    const left = Math.floor(u)
    const a = rim[left % rim.length],
      b = rim[(left + 1) % rim.length]
    const x = a[0] + (b[0] - a[0]) * (u - left),
      y = a[1] + (b[1] - a[1]) * (u - left),
      z = a[2] + (b[2] - a[2]) * (u - left)
    const radius = hypot(x - cx, z - cz)
    const dx = (x - cx) / radius,
      dz = (z - cz) / radius
    const angle = (tau * u) / rim.length
    const joint = sin(23 * angle + phase) * 0.42 + cos(51 * angle) * 0.33 + cos(9 * angle) * 0.25
    const spill = falls.find(([from, to]) => u >= from && u <= to)
    const t = spill && (u - spill[0]) / (spill[1] - spill[0])
    const cut = spill ? min(1, 5 * t, 5 - 5 * t) : 0
    // A broken fin of rock separates the two upper spillways.
    const spur = falls.length > 1 ? max(0, 1 - Math.abs(u - 10.5) * 0.8) : 0
    const crest = (0.96 + 0.85 * joint) * (1 - cut) - 0.09 + 3.6 * spur
    const height = max(2.7, y - ground(x, z))
    const toe = 2.7 + min(6.1, height * 0.32) + joint + 5 * spur
    const foot = min(y - height, ground(x + dx * toe, z + dz * toe)) - 2
    const ridge = 0.14 * joint + 0.07 * cos(44 * angle)
    const profile = [
      [-1.31, -0.51, 0xb84931, 0.8],
      [-0.39, 0.12 * crest, 0xef7741, 2],
      [0.07, crest, 0xd4a68d, 2.4],
      [1.11 + joint * 0.54 + 3.6 * spur, crest * 0.77, 0xc6b8ad, 3.1],
      [toe * (0.4 + ridge + 0.17 * spur), -height * (0.21 + ridge * 0.31), 0xbab4c7, 2.38],
      [toe * (0.55 + ridge + 0.11 * spur), -height * (0.39 + ridge * 0.68), 0x978e98, 1.69],
      [toe * (0.84 + ridge * 0.7), -height * (0.42 + ridge * 0.68), 0xd8c8bc, 3.32],
      [toe, foot - y, 0xca6947, 1.32]
    ]
    const rock = [],
      flow = []
    let travel = 0
    for (const [j, [out, rise, color, light]] of profile.entries()) {
      if (j) travel += hypot(out - profile[j - 1][0], rise - profile[j - 1][1])
      const point = [x + dx * out, y + rise, z + dz * out]
      rock.push(
        u === rim.length
          ? bank.repeat(start[j], wraps, -travel / 8)
          : bank.vertex(point, color, light * (0.94 + 0.5 * joint), (wraps * u) / rim.length, -travel / 8)
      )
      if (spill) {
        // Sink the margins into the notch. The moving texture follows
        // distance down the same broken wall as the basalt underneath.
        const lift = cut * 0.62 - 0.29
        flow.push(
          stream.vertex(
            [point[0] + dx * lift, point[1] + lift, point[2] + dz * lift],
            0xff6426,
            cut * (0.97 + joint * 0.34),
            t,
            -travel / 11 + 0.04 * joint
          )
        )
      }
    }
    if (previous) bank.join(rock, previous)
    else start = rock
    if (spill && lastFlow) stream.join(flow, lastFlow)
    previous = rock
    lastFlow = spill && flow
  }
}

function lake(context, pool, random) {
  const { batch } = context
  const [cx, cz, y, w, h, angle] = pool
  const mesh = batch('incandescent', cx, cz)
  const rim = []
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
      const p = [x, y + 0.31 * random(), z]
      if (r > 1) rim.push(p)
      row.push(mesh.vertex(p, r > 1 ? 0xf67029 : 0xb8c2e9, 1.72 + 1.37 * random(), u, v))
    }
    row.push(row[0])
    if (prev) mesh.join(prev, row)
    else for (let i = 0; i < n; i++) mesh.triangle(center, row[i + 1], row[i])
    prev = row
  }
  lavaBank(context, pool, rim, phase)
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
