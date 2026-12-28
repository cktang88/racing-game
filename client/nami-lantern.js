import { signUV } from './nami-graphics.js'
import { at, frame, tau } from './nami-batch.js'

const { PI, sin, cos } = Math
const ink = 0x0b2647,
  slate = 0x2f7291,
  cold = 0x43e4f4,
  frost = 0xb3ffff,
  pearl = 0xffeddc
const lacquer = 0xa32725,
  brass = 0xeb9b41,
  persimmon = 0xff5931,
  gold = 0xffb248

// The ribbed paper shell wraps around a pair of dark lacquered caps.
// Most lamps are under twenty pixels high at the first readable distance.
export function lantern(b, position, h, height, pale = false, detail = true) {
  const p = frame(position, h)
  const n = detail ? 8 : 6
  const profile = detail
    ? [
        [-0.44, 0.174],
        [-0.32, 0.275],
        [-0.12, 0.31],
        [0.12, 0.31],
        [0.32, 0.275],
        [0.44, 0.174]
      ]
    : [
        [-0.43, 0.16],
        [-0.25, 0.27],
        [0.25, 0.27],
        [0.43, 0.16]
      ]
  const uv = signUV('lantern')
  const ring = profile.map(([y, r]) =>
    Array.from({ length: n }, (_, i) => {
      const a = tau * (i / n - 0.25)
      return p(r * height * sin(a), height * y, r * height * cos(a))
    })
  )
  for (let i = 0; i < n; i++) {
    const width = n / 2
    const offset = (uv[2] - uv[0]) / width
    const u = uv[0] + (i % width) * offset
    for (let j = 1; j < profile.length; j++) {
      const lo = ring[j - 1],
        hi = ring[j],
        k = (i + 1) % n
      const v = l => uv[1] + (uv[3] - uv[1]) * (l / (profile.length - 1))
      const light = j === 1 || j === profile.length - 1 ? 0.79 : 1.34
      const colour = pale ? 0xffdc9c : 0xff6126
      // Shared atlas, separate batch. A lantern is a curved light source
      // and should never be treated as a vertical planar mirror.
      b.face(
        [lo[i], lo[k], hi[k], hi[i]],
        colour,
        'paper',
        [u, v(j - 1), u + offset, v(j)],
        0.77,
        light * 1.41
      )
    }
  }
  if (detail) {
    for (const sign of [-1, 1]) {
      b.drum(
        p(0, sign * height * 0.45 - height * 0.045, 0),
        height * 0.159,
        height * 0.09,
        height * 0.159,
        ink,
        6
      )
    }
  } else {
    for (const sign of [-1, 1]) {
      b.face(ring[sign > 0 ? ring.length - 1 : 0], ink)
    }
  }
  b.halo(p(0, 0, height * 0.28), height * 2.45, height * 2.07, pale ? gold : persimmon, h, 0.46)
}

// Each sample is a station along the carp's curved centreline in the
// plane of the hanging frame. Height, depth and taper use separate radii.
const spine = [
  [-15.18, 12.22, 0.22, 0.45, 0.67],
  [-14.85, 12.42, 0.31, 0.73, 1.03],
  [-14.53, 12.61, 0.32, 0.67, 1.11],
  [-13.74, 12.87, 0.54, 1.52, 1.89],
  [-12.69, 13.06, 0.89, 2.19, 2.36],
  [-11.41, 13.35, 1.13, 2.74, 2.82],
  [-9.6, 13.94, 1.34, 3.19, 3.12],
  [-7.92, 14.57, 1.53, 3.62, 3.41],
  [-5.98, 15.06, 1.79, 3.87, 3.54],
  [-3.84, 15.41, 1.96, 3.94, 3.46],
  [-1.75, 15.57, 1.91, 3.71, 3.23],
  [0.17, 15.41, 1.64, 3.27, 2.94],
  [2.27, 14.91, 1.08, 2.73, 2.51],
  [3.79, 14.17, 0.46, 2.29, 1.97],
  [5.04, 13.15, -0.27, 1.72, 1.45],
  [6.18, 12.08, -1.16, 1.36, 1.01],
  [7.34, 11.18, -1.94, 1.18, 0.72],
  [7.82, 10.93, -2.16, 0.81, 0.48]
]
const interpolation = (a, b, t) => a + (b - a) * t
function sample(s) {
  const i = Math.min(Math.floor(s), spine.length - 2)
  const a = spine[i],
    b = spine[i + 1]
  return a.map((x, k) => interpolation(x, b[k], s - i))
}
function tube(b, f, curve, width, colour, material = 'flat', intensity = 1) {
  let p
  for (const [x, y, z] of curve) {
    const q = f(x, y, z)
    if (p) b.cable(p, q, width, colour, material, intensity)
    p = q
  }
}

// A midrib and a fan of thin lit vanes follow each quadratic boundary.
// Subdivide only the rays, letting the glass colour fade out to the rim.
function fin(b, f, rows, colour) {
  let last
  for (let k = 0; k < rows.length; k++) {
    const [root, mid, tip] = rows[k]
    const ray = []
    for (let j = 0; j <= 4; j++) {
      const q = j / 4,
        v = 1 - q
      const point = f(...root.map((x, l) => x * v * v + 2 * v * q * mid[l] + q * q * tip[l]))
      if (j) {
        const p = ray[j - 1]
        const outer = k === rows.length - 1 || k === 0
        b.cable(
          p,
          point,
          outer ? 0.173 : 0.081,
          outer ? frost : gold,
          outer ? 'flat' : 'pulse' + (k % 4),
          1.72
        )
        if (last)
          b.face([last[j - 1], p, point, last[j]], k % 2 ? colour : 0xff8751, 'flat', undefined, 0.64, 1.28)
      }
      ray.push(point)
    }
    if (last) b.cable(last[4], ray[4], 0.157, frost, 'flat', 1.44)
    last = ray
  }
}

function head(b, f) {
  const { face, cable } = b
  // The near side has a round gold iris behind an enamel lid.
  for (const side of [-1, 1]) {
    const near = (x, y, z) => f(x, y, side * z + 0.96)
    const eye = (a, r, z = 0) =>
      near(-12.23 + r * cos(a), 13.5 + sin(a) * r * 0.94, 2.94 + 0.43 * r * cos(a) + z)
    const disc = (r, lift, colour, gain = 1) => {
      const points = Array.from({ length: 20 }, (_, j) => eye((tau * j) / 20, r, lift))
      face(points, colour, 'flat', undefined, 0.79, gain)
    }
    disc(1.24, 0.01, ink)
    disc(1.03, 0.083, gold, 1.87)
    disc(0.72, 0.131, 0xb5581a)
    disc(0.62, 0.166, ink)
    const gleam = []
    for (let j = 0; j < 12; j++)
      gleam.push(near(-12.5 + cos((j * tau) / 12) * 0.26, 13.84 + sin((j * tau) / 12) * 0.26, 3.35))
    face(gleam, pearl, 'flat', undefined, 1, 3.4)
    tube(
      b,
      near,
      [
        [-13.3, 14.17, 3.05],
        [-12.94, 14.83, 3.11],
        [-11.93, 15, 2.82],
        [-10.75, 14.72, 2.48]
      ],
      0.19,
      frost,
      'flat',
      1.98
    )
    tube(
      b,
      near,
      [
        [-10.56, 15.83, 1.97],
        [-9.23, 14.95, 3.15],
        [-9.08, 13.42, 3.42],
        [-9.56, 12, 2.69],
        [-10.68, 11.33, 1.53]
      ],
      0.24,
      ink
    )
    tube(
      b,
      near,
      [
        [-10.45, 15.85, 1.98],
        [-9.03, 14.96, 3.23],
        [-8.83, 13.39, 3.58],
        [-9.38, 11.96, 2.77],
        [-10.41, 11.25, 1.54]
      ],
      0.13,
      pearl,
      'flat',
      1.92
    )
    // The two long barbels double back in the wind.
    tube(
      b,
      near,
      [
        [-14.63, 12.31, 1.11],
        [-15.78, 12.54, 1.91],
        [-16.54, 13.36, 2.37],
        [-16.72, 14.11, 2.53],
        [-16.42, 14.88, 2.46],
        [-15.49, 15.33, 2.31],
        [-14.28, 15.29, 2.13]
      ],
      0.13,
      gold,
      'flat',
      2
    )
    tube(
      b,
      near,
      [
        [-14.21, 12.11, 1.08],
        [-13.52, 11.16, 2.22],
        [-12.35, 10.94, 2.96],
        [-11.01, 11.2, 3.44]
      ],
      0.11,
      frost,
      'flat',
      1.56
    )
    fin(
      b,
      near,
      [
        [
          [-8.76, 13.54, 3.18],
          [-9.42, 11.84, 4.65],
          [-9.05, 10.87, 5.62]
        ],
        [
          [-8.45, 13.45, 3.34],
          [-8.99, 11.46, 5.49],
          [-8.58, 10.74, 6.19]
        ],
        [
          [-8.18, 13.46, 3.46],
          [-8.14, 11.49, 5.53],
          [-7.85, 10.68, 6.63]
        ],
        [
          [-7.87, 13.52, 3.56],
          [-7.06, 11.45, 5.67],
          [-6.85, 10.75, 6.64]
        ],
        [
          [-7.64, 13.56, 3.64],
          [-6.43, 11.47, 5.73],
          [-5.95, 10.87, 6.52]
        ],
        [
          [-7.34, 13.74, 3.76],
          [-5.72, 11.72, 5.48],
          [-4.94, 11.22, 6.14]
        ],
        [
          [-7.08, 13.91, 3.76],
          [-5.12, 12.14, 5.29],
          [-4.05, 11.69, 5.84]
        ],
        [
          [-6.86, 14.17, 3.83],
          [-4.11, 12.96, 5.08],
          [-2.94, 12.29, 5.53]
        ]
      ],
      persimmon
    )
  }
  const lip = (a, r) => f(-15.21 + 0.19 * r * sin(a), 12.24 + 0.59 * r * sin(a), 0.22 + r * 0.89 * cos(a))
  const mouth = []
  for (let i = 0; i < 20; i++) {
    const a = (tau * i) / 20
    const p = lip(a, 1)
    mouth.push(p)
    cable(p, lip(a + tau / 20, 1), 0.27, gold, 'flat', 1.44)
  }
  face(mouth, ink, 'flat')
}

function outline(b, f) {
  fin(
    b,
    f,
    [
      [
        [-6.91, 18.18, 1.45],
        [-6.05, 20.79, 0.84],
        [-3.68, 21.13, 0.1]
      ],
      [
        [-5.89, 18.32, 1.63],
        [-5.02, 20.33, 0.57],
        [-2.69, 20.91, 0]
      ],
      [
        [-4.58, 18.52, 1.77],
        [-3.83, 20.28, 0.51],
        [-1.46, 20.5, -0.06]
      ],
      [
        [-3.41, 18.63, 1.81],
        [-2.07, 19.91, 0.49],
        [-0.08, 20.18, -0.01]
      ],
      [
        [-1.86, 18.38, 1.87],
        [-0.05, 19.62, 0.5],
        [1.42, 19.74, 0.05]
      ],
      [
        [-0.44, 18.18, 1.73],
        [1.78, 18.97, 0.7],
        [3.18, 18.99, -0.1]
      ],
      [
        [1.11, 17.62, 1.61],
        [2.87, 18.32, 0.66],
        [4.77, 17.79, -0.45]
      ],
      [
        [2.55, 16.96, 0.77],
        [4.36, 17, -0.36],
        [5.85, 16.63, -1.47]
      ]
    ],
    persimmon
  )
  fin(
    b,
    f,
    [
      [
        [6.15, 12.62, -1.73],
        [9.47, 12.14, -3.71],
        [12.85, 16.51, -3.38]
      ],
      [
        [6.6, 12.43, -1.69],
        [9.54, 11.84, -3.58],
        [13.06, 15.19, -3.11]
      ],
      [
        [6.84, 12.21, -1.68],
        [10.01, 11.76, -3.35],
        [12.91, 13.83, -2.63]
      ],
      [
        [7.06, 11.89, -1.71],
        [10.1, 11.24, -3.02],
        [12.77, 12.26, -2.29]
      ],
      [
        [7.16, 11.53, -1.83],
        [10.01, 10.83, -2.68],
        [12.04, 11.47, -1.63]
      ],
      [
        [7.18, 11.19, -1.86],
        [10.06, 10.44, -2.37],
        [11.81, 10.57, -1.22]
      ],
      [
        [7.18, 10.93, -1.97],
        [9.56, 10.23, -2.13],
        [12.32, 9.79, -0.63]
      ],
      [
        [7.12, 10.76, -1.84],
        [9.08, 9.52, -1.81],
        [13.11, 8.66, -0.22]
      ],
      [
        [7.1, 10.51, -1.71],
        [8.8, 9.19, -1.31],
        [13.67, 7.22, 0.31]
      ],
      [
        [6.9, 10.32, -1.64],
        [8.41, 8.61, -1.13],
        [13.87, 5.81, 0.63]
      ],
      [
        [6.61, 10.31, -1.6],
        [7.41, 7.86, -0.86],
        [13.79, 4.35, 0.83]
      ],
      [
        [6.31, 10.4, -1.56],
        [6.82, 7.14, -0.62],
        [13.46, 2.46, 0.91]
      ]
    ],
    persimmon
  )
}

function carp(b, f) {
  const { face, cable } = b
  const n = 24
  const point = (s, a, raise = 0) => {
    const [x, y, z, r, d] = sample(s)
    return f(x, y + sin(a) * (r + raise), z + cos(a) * (d + raise))
  }
  const steps = spine.length - 1
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < n; j++) {
      const a = (j / n) * tau,
        g = ((j + 1) / n) * tau
      const y = sin((a + g) / 2)
      const spot =
        (i > 2 && i < 7 && y > 0.38 - Math.cos(i * 1.4) * 0.37) ||
        (i > 9 && i < 14 && y > 0.49 + 0.36 * sin(i * 1.1)) ||
        (i === 15 && y < -0.38)
      const tint = spot ? persimmon : i < 7 || y < -0.56 ? frost : y > 0.64 ? slate : cold
      const k = 0.61 + 0.49 * (y + 1) * 0.5 + 0.15 * cos(a * 4 + i * 2)
      const p = point(i, a),
        q = point(i, g),
        r = point(i + 1, a),
        u = point(i + 1, g)
      face([p, r, u, q], tint, 'flat', undefined, 0.94, k)
      if (j % 6 === 0) cable(p, r, 0.067, ink)
      if (i % 3 === 1) cable(p, q, 0.081, ink)
      if (j === 6 || j === 18) cable(p, r, 0.173, frost, 'flat', 1.75)
    }
  }
  // Lit seams follow the convex surface and chase towards the tail.
  for (let i = 0; i < 16; i++) {
    const s = 6.7 + 0.59 * i
    for (const side of [0, 1])
      for (let j = -2; j <= 2; j++) {
        const a = side * PI + j * 0.42 + (i % 2 ? 0.21 : 0)
        let last
        for (let k = 0; k <= 4; k++) {
          const angle = (k - 2) * 0.68
          const p = point(s + 0.48 * cos(angle), a + 0.215 * sin(angle), 0.074)
          if (k) {
            cable(last, p, 0.112, ink, 'flat', 0.8)
            const g = point(s + 0.51 * cos(angle), a + 0.225 * sin(angle), 0.17)
            const e = point(s + 0.51 * cos(angle - 0.68), a + 0.225 * sin(angle - 0.68), 0.17)
            cable(e, g, 0.068, pearl, 'pulse' + (i % 4), 1.63)
          }
          last = p
        }
      }
  }
  outline(b, f)
  head(b, f)
}

export function lanternCarp(b, track) {
  const { box, beam, halo, cable, panel } = b
  b.zone('Star carp', true)
  const s = 850
  const h = -1.74
  const base = at(track, s, 17.61)
  const f = frame(base, h)
  carp(b, f)
  // A procession float with a raised timber carrier and crossed hangers.
  const bottom = -base[1] - 0.25
  b.block(f(5.15, (bottom + 3.24) * 0.5, -0.46), 18.4, 3.24 - bottom, 9.21, ink, h)
  b.block(f(5.15, 3.52, -0.46), 18.93, 0.7, 9.61, lacquer, h)
  box(f(5.15, 3.89, -0.46), 19.2, 0.17, 9.79, gold, h, 'flat', 1.13)
  for (const side of [-1, 1]) {
    const x = 5.15 + side * 9.18
    const angle = h - side * PI * 0.5
    panel(f(x + side * 0.08, 1.92, -0.46), 8.93, 2.63, angle, 'signs', signUV('shoji'), 0xffead1, 1.18)
    box(f(x + side * 0.09, 0.58, -0.46), 0.36, 0.18, 9.4, lacquer, h)
    for (let j = -2; j <= 2; j++) box(f(x + side * 0.16, 2.06, j * 2.27 - 0.46), 0.34, 2.66, 0.24, brass, h)
  }
  for (let k = 0; k < 3; k++) {
    const x = 5.16 + (k - 1) * 6.01
    panel(f(x, 1.87, 4.2), 5.82, 2.72, h, 'signs', signUV(k === 1 ? 'noren' : 'shoji'), 0xffe5c3, 1.31)
    for (const side of [-1, 1]) box(f(x + side * 2.91, 1.95, 4.28), 0.35, 2.84, 0.37, brass, h)
    for (let j = 0; j <= 3; j++) {
      const x1 = x + (j - 1.5) * 1.48
      if (k !== 1) box(f(x1, 1.78, 4.35), 0.083, 2.48, 0.21, lacquer, h)
      const y = 5.28 + Math.abs(x1 - 5.12) * 0.05
      if (x1 < 9.3) {
        box(f(x1, 4.36, 3.17), 0.1, 1.02, 0.1, brass, h)
        lantern(b, f(x1, y, 3.17), h, 1.78, j % 3 === 1)
      }
    }
  }
  for (const [x, y] of [
    [-1.87, 3.73],
    [4.96, 4.61],
    [11.15, 2.73]
  ])
    halo(f(x, y, 4.61), 9.6, 8.1, gold, h, 0.48)
  for (const x of [-2.08, 5.89]) {
    box(f(x, 6.41, -1.98), 0.87, 6.12, 0.78, lacquer, h)
    box(f(x, 6.7, -1.97), 1.03, 0.54, 0.95, brass, h)
    beam(f(x, 4.13, 2.66), f(x - 1.46, 8.31, -1.98), 0.64, slate)
    beam(f(x, 4.13, 2.66), f(x + 1.46, 8.31, -1.98), 0.64, slate)
  }
  box(f(1.97, 8.32, -1.98), 11.11, 0.59, 1.16, lacquer, h)
  box(f(1.97, 8.58, -1.96), 11.11, 0.12, 1.31, gold, h, 'flat', 1.64)
  for (const x of [-2.08, 5.89]) {
    beam(f(x, 8.46, -1.98), f(x - 2, 14.61, 1.41), 0.62, slate)
    beam(f(x, 8.46, -1.98), f(x + 1.2, 12.22, -0.33), 0.61, ink)
    cable(f(x, 4.51, 1.75), f(x - 4.35, 12.71, 0.56), 0.15, ink)
  }
  halo(f(-8, 14.52, 5.15), 22, 13, cold, h, 0.46)
  halo(f(0.3, 14.74, 5.38), 19, 11, cold, h, 0.35)
  halo(f(9.64, 11.36, 0.66), 14, 14, persimmon, h, 0.53)
  // Lower glints under the glass are reflected off the carrier.
  halo(f(-5.12, 8.67, 3.63), 9.6, 6, cold, h, 0.71)
  halo(f(10.51, 5.97, 3.69), 9.3, 6, gold, h, 0.64)
}
