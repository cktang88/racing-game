// Only the car on the inspection stand uses these dies. They still stamp
// into the normal wheel batch, including the two atlas channels and the
// independently paintable strips. No additional draw calls or materials.
import { black, carbon, deep, steel, silver, radius, range, tau } from './car-curves.js'
import { forge } from './car-rims.js'
import { castings } from './car-castings.js'

// Interpolate in cylindrical coordinates. Cutting across a wide spoke in a
// straight line leaves a polygonal gap where the tip should meet the barrel.
// Limit each tangent to its neighbours to keep the lip, brake clearance and
// shared boundaries between two different finishes exactly on the die.
const slope = (u, v) => (u * v > 0 ? (2 * u * v) / (u + v) : 0)
function sweep(points, steps) {
  const path = []
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1],
      before = points[i - 1],
      after = points[i + 2]
    path.push(a)
    for (let j = 1; j < steps[i]; j++) {
      const t = j / steps[i],
        s = 1 - t
      path.push(
        a.map((v, k) => {
          const d = b[k] - v
          const start = before ? slope(v - before[k], d) : d
          const end = after ? slope(d, after[k] - b[k]) : d
          return v + d * t * t * (1 + 2 * s) + s * t * (s * start - t * end)
        })
      )
    }
  }
  path.push(points.at(-1))
  return path
}

const transpose = grid => grid[0].map((_, i) => grid.map(row => row[i]))
function blades(rows, polar, wire) {
  const [, y, z] = rows[0][0]
  const base = Math.atan2(y, z)
  const grid = rows.map(row =>
    row.map(([x, y, z]) => {
      const a = Math.atan2(y, z)
      return [x, Math.hypot(y, z), a + tau * Math.round((base - a) / tau)]
    })
  )
  const steps = grid[0].slice(1).map((_, i) => {
    const arc = Math.max(...grid.map(row => Math.abs(row[i + 1][2] - row[i][2])))
    return Math.max(grid[0].length > 2 ? 2 : 1, Math.ceil(arc / 0.104))
  })
  const path = wire ? grid : grid.map(row => sweep(row, steps))
  const stations = Array(rows.length - 1).fill(rows.length >= 8 ? 2 : 3)
  const smooth = transpose(transpose(path).map(edge => sweep(edge, stations)))
  return smooth.map(row => {
    if (!wire) return row.map(p => polar(...p))
    // Fine round wire instead of a two-sided strip. Staggered crossings
    // use the original hub offsets, so the two layers remain distinct.
    const [x, r, a] = row[1]
    return range(8, 0, tau).map(t =>
      polar(x - 0.003 + 0.0018 * Math.cos(t), r, a + (0.0036 * Math.sin(t)) / r)
    )
  })
}

function finishFace(m, style, polar, lathe) {
  // Through-holes and spinner details use small local grids. Only the
  // turned sections and the spoke rails share the axle as their centre.
  function rim(rows, paint, tone) {
    const first = rows[0]
    const last = rows.at(-1)
    const closed = first.every((p, i) => p.every((v, k) => Math.abs(v - last[i][k]) < 1e-7))
    if (closed && rows.length >= 13 && first.every(([, y, z]) => Math.abs(y) < 1e-7 && z >= 0)) {
      const path = first.map(([x, , r]) => [x, r])
      return lathe(path, paint, Math.max(...first.map(p => p[2])) < 0.105 ? 56 : 96, '', tone)
    }
    if (!closed && rows.length >= 3) rows = blades(rows, polar, false)
    m.rim(rows, paint, tone)
  }
  const stand = {
    rim,
    sidewall: m.sidewall,
    patch: (_, rows, paint) => rim(rows, paint),
    fastener: (...args) => fastener(m, ...args),
    socket: (sides, paint) => socket(m, lathe, sides, paint),
    wire: (rows, paint, tone) => m.rim(blades(rows, polar, true), paint, tone)
  }
  if (style === 'factory' && m.modelId === 'prototype') forkedSpokes(stand, polar, lathe)
  else if (style === 'factory') m.spokes(stand, polar)
  else
    forge(stand, polar, style, (rows, paint, n, uv, tone) => lathe(rows, paint, n >= 40 ? 96 : 56, uv, tone))
}

// The endurance wheel branches from one forged stem. Its two halves
// share a centre rail until the opening, with a bevel inside the fork.
function forkedSpokes(stand, polar, lathe) {
  const shape = [
    [0.071, -0.026, 0, 0.194],
    [0.117, -0.012, 0, 0.119],
    [0.157, -0.005, 0, 0.084],
    [0.183, -0.001, 0, 0.078],
    [0.195, 0.001, 0, 0.082],
    [0.206, 0.002, 0.011, 0.089],
    [0.232, 0.005, 0.046, 0.112],
    [0.256, 0.006, 0.076, 0.144],
    [0.275, 0.004, 0.081, 0.181]
  ]
  for (let i = 0; i < 10; i++)
    for (const sign of [-1, 1]) {
      const rows = shape.map(([r, x, inside, outer]) => {
        const point = (t, d) => polar(x + d, r, (tau * i) / 10 + sign * (inside + t * (outer - inside)))
        return [
          point(0, inside ? -0.017 : 0.001),
          point(0, inside ? -0.002 : 0.001),
          point(0.18, 0.001),
          point(0.72, 0.001),
          point(0.94, -0.001),
          point(1, -0.016)
        ]
      })
      stand.rim(rows, 0xa4aaab, 0.805)
    }
  lathe(
    [
      [0.003, 0.286],
      [0.009, 0.281],
      [0.011, 0.274],
      [0.01, 0.27],
      [0.008, 0.268],
      [-0.009, 0.267]
    ],
    0xd7c795,
    96,
    '',
    1.06
  )
}

// Six-, eight- or twelve-sided lock. Keep true flats between the soft
// corners, then cut the centre back to the dark bore of the spindle.
function socket(m, lathe, sides, paint) {
  lathe(
    [
      [0.002, 0.047],
      [0.004, 0.045],
      [0.004, 0.038],
      [0.002, 0]
    ],
    deep,
    48
  )
  for (let i = 0; i < sides; i++) {
    const rows = [0.04, 0.96].map(t => {
      const a = (tau * i) / sides,
        b = (tau * (i + 1)) / sides
      const point = (r, d) => [
        d,
        r * ((1 - t) * Math.sin(a) + t * Math.sin(b)),
        r * ((1 - t) * Math.cos(a) + t * Math.cos(b))
      ]
      return [
        point(0.044, 0.003),
        point(0.044, 0.008),
        point(0.041, 0.011),
        point(0.026, 0.011),
        point(0.023, 0.008)
      ]
    })
    const next = rows[0].map(([x, y, z]) => {
      const a = tau / sides
      return [x, y * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - y * Math.sin(a)]
    })
    m.patch('trim', rows, paint)
    m.patch('trim', [rows.at(-1), next], paint)
  }
  lathe(
    [
      [0.007, 0.025],
      [0.008, 0.022],
      [0.008, 0.019],
      [0.007, 0.017]
    ],
    steel,
    32
  )
  lathe(
    [
      [0.007, 0.017],
      [0.004, 0.016],
      [0.004, 0]
    ],
    black,
    32
  )
}

function casing(lathe, single, axle, rubber) {
  if (!single)
    lathe(
      [
        [-0.31, 0],
        [-0.31, 0.291],
        [-0.308, 0.319],
        [-0.302, 0.343],
        [-0.295, 0.354],
        [-0.286, 0.361],
        [-0.276, 0.364]
      ],
      rubber,
      96
    )
  // Match the four continuous drainage channels in the tread chart.
  const tread = [
    [single ? -0.31 : -0.276, single ? radius : 0.364],
    [-0.268, 0.365]
  ]
  for (const d of [-0.257, -0.2, -0.113, -0.056])
    tread.push(
      [d - 0.008, radius],
      [d - 0.005, radius - 0.0045],
      [d + 0.005, radius - 0.0045],
      [d + 0.008, radius]
    )
  tread.push([-0.037, 0.365], [-0.029, 0.363])
  lathe(tread, rubber, 96, 'tread')
  lathe(
    [
      [-0.029, 0.363],
      [-0.018, 0.358],
      [-0.011, 0.353],
      [-0.006, 0.347],
      [-0.005, 0.345],
      [-0.003, 0.344],
      [-0.003, 0.343],
      [-0.0035, 0.342],
      [-0.003, 0.341],
      [-0.001, 0.334],
      [0.001, 0.318],
      ...(axle
        ? [
            [0.003, 0.312],
            [0.004, 0.307]
          ]
        : []),
      [0.001, 0.304],
      [0.001, 0.303],
      [0, 0.302],
      [0, 0.301],
      [-0.001, 0.298],
      [-0.005, 0.293],
      [-0.009, 0.289]
    ],
    rubber,
    96,
    'polar'
  )
}

// Recessed circular seats, a six-sided nut with a turned shoulder and
// a smaller dark hex socket. Leave all hardware out of the repaint mask.
function fastener(m, a, centre, size, x, metal) {
  const y = centre * Math.sin(a),
    z = centre * Math.cos(a)
  const ring = (n, profile, paint) =>
    m.patch(
      'trim',
      range(n, 0, tau).map(q =>
        profile.map(([r, d]) => [x + d * size, y + r * size * Math.sin(q), z + r * size * Math.cos(q)])
      ),
      paint
    )
  ring(
    size < 0.012 ? 10 : 16,
    [
      [1, -0.13],
      [1, 0],
      [0.92, 0.06],
      [0.8, 0.06],
      [0.76, 0.01],
      [0, 0.01]
    ],
    black
  )
  ring(
    size < 0.012 ? 8 : 12,
    [
      [0.72, 0],
      [0.71, 0.12],
      [0.6, 0.16]
    ],
    steel
  )
  ring(
    6,
    [
      [0.64, 0.09],
      [0.64, 0.41],
      [0.54, 0.52],
      [0.32, 0.52]
    ],
    metal
  )
  ring(
    6,
    [
      [0.32, 0.52],
      [0.245, 0.41],
      [0.245, 0.26],
      [0, 0.26]
    ],
    deep
  )
}

function centre(m, lathe, style, lock, badge) {
  const factory = style === 'factory'
  if (factory && (m.modelId === 'formula' || m.modelId === 'touring')) return
  lathe(
    [
      [-0.045, 0.079],
      [-0.013, 0.079],
      [-0.007, 0.077],
      [-0.003, 0.073],
      [0, 0.067],
      [0, 0.046],
      [-0.002, 0.04],
      [-0.003, 0]
    ],
    0x1e212a,
    56
  )
  lathe(
    [
      [0, 0.071],
      [0.0005, 0.069],
      [0, 0.067]
    ],
    steel,
    56
  )
  if (factory && m.modelId === 'prototype') {
    lathe(
      [
        [0, 0.061],
        [0.002, 0.058],
        [0.002, 0.05],
        [0.003, 0.043],
        [0.002, 0]
      ],
      steel,
      56
    )
    return socket(m, lathe, 6, 0xe4a10e)
  }
  lathe(
    [
      [-0.002, 0.041],
      [0.001, 0.039],
      [0.002, 0.037],
      [0.002, 0.032]
    ],
    lock,
    48
  )
  lathe(
    [
      [0.001, 0.033],
      [0.005, 0.032],
      [0.008, 0.03],
      [0.009, 0.028],
      [0.01, 0]
    ],
    0x17191d,
    48
  )
  badge(m)
  for (let i = 0; i < 5; i++)
    fastener(m, (tau * i) / 5, 0.055, 0.015, 0.002, factory && m.modelId === 'estate' ? 0xb07e47 : lock)
}

export function studioWheel(m, single, style, axle, polar, lathe, { rubber, rotor, alloy, lock, badge }) {
  casing(lathe, single, axle, rubber)
  // A rolled bead seat and turned inner barrel, with the same brake
  // and axle clearances as the moving wheel.
  lathe(
    [
      [-0.01, 0.295],
      [-0.002, 0.296],
      [0.001, 0.294],
      [0.001, 0.286],
      [-0.012, 0.277],
      [-0.1, 0.265],
      [-0.118, 0]
    ],
    0x12141b,
    96
  )
  lathe(
    [
      [-0.001, 0.294],
      [0.002, 0.294],
      [0.004, 0.292],
      [0.004, 0.29],
      [0.003, 0.288],
      [0.001, 0.285]
    ],
    alloy,
    96,
    '',
    0.97
  )
  lathe(
    [
      [0.003, 0.294],
      [0.0046, 0.293],
      [0.0046, 0.292]
    ],
    silver,
    96
  )
  lathe(
    [
      [-0.091, 0.243],
      [-0.075, 0.247],
      [-0.071, 0.247],
      [-0.069, 0.242],
      [-0.069, 0.233],
      [-0.069, 0.107],
      [-0.046, 0.092]
    ],
    rotor,
    88,
    'polar'
  )
  lathe(
    [
      [-0.047, 0.103],
      [-0.042, 0.089],
      [-0.038, 0.054]
    ],
    carbon,
    56
  )
  finishFace(m, style, polar, lathe)
  if (!castings[style]) centre(m, lathe, style, lock, badge)
}
