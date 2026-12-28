import { randomSource } from './caldera-materials.js'

const { min, max, cos, hypot } = Math

// Signed distance from the nearest levee. Precompute line equations
// once. Both the terrain and the plant scatter query these boundaries.
function basin(level, path) {
  const bounds = path.map(([x, z], i) => {
    const [a, b] = path[(i + 1) % path.length]
    const len = hypot(x - a, z - b)
    const u = (z - b) / len,
      v = (a - x) / len
    return { u, v, c: -x * u - z * v }
  })
  return (x, z, base) => {
    let d = Infinity
    for (const { u, v, c } of bounds) {
      d = min(d, u * x + v * z + c)
      if (d < -7) return base ?? false
    }
    if (base == null) return d > -3.5
    const w = min(1, max(0, (d + 7) * 0.125))
    const gravel = 0.09 * cos(0.34 * x - 0.27 * z) + 0.17 * cos(0.45 * z)
    return base + (level + gravel - base) * (w * w * (3 - 2 * w))
  }
}
const inner = basin(12.4, [
  [225, -15],
  [241, -39],
  [274, -55],
  [338, -53],
  [359, -26],
  [356, 26],
  [322, 52],
  [278, 52],
  [245, 35],
  [230, 17]
])
const lower = basin(14.3, [
  [148, 96],
  [180, 39],
  [208, 28],
  [241, 49],
  [267, 84],
  [254, 111],
  [226, 135],
  [176, 143],
  [155, 121]
])
const flats = basin(12.14, [
  [19, 270],
  [66, 239],
  [170, 212],
  [218, 218],
  [238, 254],
  [215, 297],
  [42, 305]
])

export function saltFloor(x, z, base) {
  if (x < 8 || x > 372 || z < -72 || z > 330) return base
  if (z > 168) return flats(x, z, base)
  const first = inner(x, z, base)
  return lower(x, z, first)
}

export function inBrine(x, z) {
  if (x < 8 || x > 372 || z < -72 || z > 330) return false
  return z > 168 ? flats(x, z) : inner(x, z) || lower(x, z)
}

// Separate cells follow the basin rim like the terraced evaporation
// pans below the Colorado Plateau. A shallow salt beach brightens before
// the lip of each levee. Adjacent pans have different mineral colors.
function pan(batch, path, hue, level, rand) {
  let x = 0,
    z = 0
  for (const p of path) {
    x += p[0]
    z += p[1]
  }
  x /= path.length
  z /= path.length
  const bed = batch('brine', x, z)
  const berm = batch('earth', x, z)
  const points = []
  let [a, b] = path.at(-1)
  for (const [u, v] of path) {
    const n = Math.ceil(hypot(u - a, v - b) / 3.5)
    for (let i = 0; i < n; i++) {
      const t = i / n,
        q = a + t * (u - a),
        r = b + t * (v - b)
      const radius = hypot(q - x, r - z)
      points.push({
        q,
        r,
        dx: (q - x) / radius,
        dz: (r - z) / radius,
        noise: rand() - 0.5,
        shade: 0.92 + 0.16 * rand()
      })
    }
    a = u
    b = v
  }
  const water = (u, v, tone, value) =>
    bed.vertex([u, level, v], tone, value, 0.14 * u + 0.05 * v, 0.018 * u - 0.34 * v)
  const center = water(x, z, hue, 1.24)
  const pools = [],
    beach = []
  for (const { q, r, dx, dz, noise, shade } of points) {
    const u = q - dx * (0.76 + noise * 0.61),
      v = r - dz * (0.76 + noise * 0.61)
    pools.push(water(u, v, hue, shade * 1.64))
    beach.push(water(q, r, 0xbdf7fc, 1.2 * shade))
  }
  pools.push(pools[0])
  beach.push(beach[0])
  for (let i = 0; i < points.length; i++) bed.triangle(center, pools[i + 1], pools[i])
  bed.join(pools, beach)
  let last
  for (const [d, h, rgb, light] of [
    [0, 0, 0xe7ffff, 1.85],
    [0.35, 0.13, 0xffffff, 2.35],
    [0.67, 0.36, 0xfff7e4, 1.88],
    [1.17, 0.53, 0xfff3d0, 1.5],
    [1.75, 0.39, 0xe4c6ad, 1.1],
    [2.47, -1.34, 0xc88a64, 0.75]
  ]) {
    const row = []
    for (const { q, r, dx, dz, noise, shade } of points) {
      const u = q + dx * d,
        v = r + dz * d,
        y = level + h + noise * min(0.25, d * 0.41)
      row.push(berm.vertex([u, y, v], rgb, shade * light, u / 4.4, v / 4.4))
    }
    row.push(row[0])
    if (last) berm.join(row, last)
    last = row
  }
}

export function evaporationPonds(batch) {
  const random = randomSource(27456)
  const pools = [
    [
      13.24,
      0x0089a2,
      [
        [235, -15],
        [243, -33],
        [260, -43],
        [269, -41],
        [251, 33],
        [239, 21]
      ]
    ],
    [
      13.16,
      0x129eaa,
      [
        [258, 19],
        [275, -46],
        [301, -49],
        [304, -38],
        [282, 30]
      ]
    ],
    [
      13.19,
      0x24b29f,
      [
        [288, 45],
        [311, -46],
        [337, -45],
        [342, -38],
        [319, 45]
      ]
    ],
    [
      13.26,
      0x0050ac,
      [
        [326, 39],
        [345, -32],
        [355, -24],
        [351, 24]
      ]
    ],
    [
      15.16,
      0x0085b1,
      [
        [184, 48],
        [206, 35],
        [225, 46],
        [235, 57],
        [161, 104],
        [159, 91]
      ]
    ],
    [
      15.12,
      0x009e90,
      [
        [167, 108],
        [238, 62],
        [248, 73],
        [187, 128],
        [175, 127]
      ]
    ],
    [
      13.02,
      0x138dc4,
      [
        [128, 233],
        [158, 222],
        [184, 223],
        [188, 267],
        [142, 271]
      ]
    ],
    [
      12.98,
      0x36b5ac,
      [
        [191, 222],
        [210, 226],
        [216, 249],
        [195, 254]
      ]
    ]
  ]
  for (const [y, color, path] of pools) pan(batch, path, color, y, random)
}

// The bridge frames the drying tower, a cluster of sugar-white silos
// ringed by stained enamel. A smaller pump skid sits beside the high cut.
export function refiningYard({ batch, frame }, beam, turnedShell, plate) {
  const steel = 0x505a62,
    teal = 0x286364,
    warm = 0x984932,
    frost = 0xd9d7cf,
    honey = 0xffb344,
    ash = 0x232936
  const tower = batch('hardware', 243, 95),
    paint = batch('print', 243, 95)
  const f = frame({ x: 236, y: 14.3, z: 99, heading: Math.PI - 0.69 })
  const bar = (a, b, w, d, c) => beam(tower, f(...a), f(...b), w, d, c)
  const rod = (a, b, w, c) => bar(a, b, w, w, c)
  for (const [x, h] of [
    [-10, 21],
    [0, 26],
    [10, 19]
  ]) {
    turnedShell(
      tower,
      f,
      x,
      0,
      [
        [-2.3, 4.56, steel],
        [1.88, 4.56, ash],
        [2.16, 4.31, teal],
        [h - 10.24, 4.27, teal],
        [h - 10.22, 4.32, frost],
        [h - 9.91, 4.32, frost],
        [h - 9.88, 4.29, warm],
        [h - 7.48, 4.29, warm],
        [h - 7.41, 4.27, frost],
        [h - 0.87, 4.27, frost],
        [h - 0.74, 4.48, ash],
        [h - 0.21, 4.48, teal],
        [h, 4.33, teal],
        [h + 1.18, 0.65, frost],
        [h + 1.6, 0.65, ash],
        [h + 1.65, 0.01, steel]
      ],
      20
    )
    const u = x - 3.13
    for (const dx of [-0.35, 0.35]) rod([u + dx, 2, -3.67], [u + dx, h + 0.76, -3.67], 0.135, steel)
    for (let j = 2; j < h + 0.76; j += 0.68) rod([u - 0.35, j, -3.67], [u + 0.35, j, -3.67], 0.08, honey)
    bar([x - 1.15, h + 1.45], [x + 1.15, h + 1.45], 2.3, 0.42, teal)
    for (const z of [-0.97, 0.97]) {
      rod([x, h + 1.54, z], [x, 29.15, z], 0.49, ash)
      const n = x === 0 ? 1 : 3
      for (let i = 0; i < n; i++) {
        const y = h + 1.54 + ((27.61 - h) * i) / n
        rod([x, y, z], [x, y + (27.61 - h) / n, -z], 0.16, warm)
      }
    }
  }
  bar([-12.18, 29.28], [12.15, 29.28], 2.96, 0.6, steel)
  for (const side of [-1, 1]) {
    const z = side * 1.41
    for (let j = -12; j <= 12; j += 2) rod([j, 29.38, z], [j, 30.78, z], 0.13, teal)
    rod([-12, 30.71, z], [12, 30.71, z], 0.12, honey)
    bar([-11.91, 30.16, z * 0.51], [11.98, 30.16, z * 0.51], 0.62, 0.8, warm)
  }
  bar([-4.21, 29.7], [3.84, 29.7], 3.28, 2.2, ash)
  plate(paint, f, 1, -0.17, 29.67, -1.67, 7.74, 1.97)
  // A pair of pump stacks rises to the high deck. A single low gallery
  // crosses between them. Amber inspection piping traces its outer wall.
  const near = frame({ x: 264, y: 12.4, z: 34, heading: 2.54 })
  const pipe = (a, b, w, h, c) => beam(tower, near(...a), near(...b), w, h, c)
  for (const x of [-5.2, 4.1]) {
    const h = x < 0 ? 19.5 : 23.6
    turnedShell(
      tower,
      near,
      x,
      0,
      [
        [-1.6, 2.26, ash],
        [4.2, 2.26, steel],
        [7.22, 2.12, teal],
        [h - 7.78, 2.12, teal],
        [h - 7.74, 2.21, frost],
        [h - 7.56, 2.21, frost],
        [h - 7.52, 2.12, warm],
        [h - 4.81, 2.12, warm],
        [h - 4.73, 2.14, frost],
        [h - 1.78, 2.14, frost],
        [h - 1.51, 2.33, steel],
        [h - 0.86, 2.28, ash],
        [h, 1.14, teal],
        [h + 0.37, 0.01, teal]
      ],
      22
    )
    for (const sign of [-1, 1]) {
      const u = x + sign * 2.46
      pipe([u, -1.2], [u, h - 0.9], 0.32, 0.32, warm)
      pipe([u, h - 0.9], [x, h - 0.9], 0.35, 0.36, warm)
      for (const v of [6, 12, h - 1.5]) pipe([u, v], [u, v + 0.29], 0.52, 0.5, honey)
    }
    pipe([x - 2.82, h - 1.69], [x + 2.82, h - 1.69], 5.42, 0.37, steel)
    // Rungs, rails and a raised horizontal seam are large enough to read
    // at the cut's closest point. The shells carry the same oxide scan as
    // the upper galleries, with folded lips around the flanges.
    const u = x + 1.32
    for (const dx of [-0.42, 0.42]) pipe([u + dx, 11.83, -2.09], [u + dx, h - 0.38, -2.09], 0.12, 0.13, ash)
    for (let i = 12.12; i < h - 0.42; i += 0.57)
      pipe([u - 0.45, i, -2.08], [u + 0.45, i, -2.08], 0.09, 0.1, honey)
    for (const i of [-1, 1]) {
      const a = x + i * 2.54
      pipe([a, 12.37], [a, h - 3.32], 0.5, 0.52, teal)
      pipe([a, h - 3.29], [a, h - 2.98], 0.69, 0.73, steel)
      pipe([a, 12.79], [a, 13.09], 0.62, 0.71, steel)
    }
    turnedShell(
      tower,
      near,
      x,
      0,
      [
        [h - 5.17, 2.15, ash],
        [h - 5.12, 2.19, ash],
        [h - 5.02, 2.19, steel],
        [h - 4.96, 2.14, teal]
      ],
      22
    )
    for (let j = -2; j <= 2; j++)
      pipe([x + j * 1.39, h - 1.65, -2.71], [x + j * 1.39, h - 0.32, -2.71], 0.097, 0.104, honey)
    for (const v of [0.38, 1]) pipe([x - 2.82, h - v, -2.71], [x + 2.82, h - v, -2.71], 0.104, 0.09, honey)
  }
  pipe([-8.2, 11.65], [7.24, 11.65], 5.65, 0.48, ash)
  pipe([-2.79, 14.65], [1.64, 14.65], 0.62, 1.81, teal)
  pipe([-8.2, 12.36, -2.61], [7.24, 12.36, -2.61], 0.33, 0.36, honey)
  for (const z of [-1, 1]) {
    pipe([-3, 17.11, z], [2.14, 17.11, z], 0.38, 0.3, steel)
    for (let i = 0; i < 4; i++) {
      const x = -2.96 + i * 1.28,
        y = i % 2 ? 14.44 : 17.08
      pipe([x, y, z], [x + 1.28, 31.52 - y, z], 0.14, 0.14, warm)
    }
  }
  for (let i = 0; i <= 9; i++) {
    const x = -8 + i * 1.69
    pipe([x, 11.79, -2.75], [x, 13.39, -2.75], 0.088, 0.11, steel)
  }
  pipe([-8.1, 13.32, -2.75], [7.3, 13.32, -2.75], 0.16, 0.12, teal)
  plate(paint, near, 3, -0.62, 14.64, -0.34, 4.1, 0.99)
}
