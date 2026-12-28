import {
  lensTint,
  black,
  carbon,
  deep,
  steel,
  silver,
  range,
  profile,
  mix,
  section,
  doorPoint,
  deckRail,
  loft,
  tau
} from './car-curves.js'
import { interior, windscreenTrim } from './car-interior.js'
import { turbines } from './car-volt-wheels.js'

const { sin, cos, sqrt, PI, abs, max, min } = Math
const pinch = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)))
const edge = (a, b, t) => a.map((v, i) => mix(v, b[i], t))

// Nivale E. A long roof on a high shoulder, flush rear doors and
// a short upward flick to the trailing edge of the boot.
const shape = [
  [-2.315, 0.904, 0.606, 0.607, 0.489],
  [-2.23, 0.962, 0.667, 0.691, 0.562],
  [-2.027, 0.998, 0.727, 0.769, 0.627],
  [-1.814, 1.016, 0.768, 0.852, 0.678],
  [-1.425, 1.032, 0.786, 0.897, 0.748],
  [-1.03, 1.01, 0.827, 0.868, 0.709],
  [-0.662, 0.994, 0.839, 0.86, 0.688],
  [-0.271, 0.981, 0.845, 0.859, 0.689],
  [0.193, 0.988, 0.85, 0.879, 0.708],
  [0.608, 1.003, 0.868, 0.918, 0.768],
  [0.957, 1.038, 0.893, 0.974, 0.812],
  [1.424, 1.067, 0.91, 1.022, 0.827],
  [1.71, 1.057, 0.936, 1.01, 0.804],
  [1.995, 1.03, 0.969, 0.987, 0.769],
  [2.13, 1.019, 0.984, 0.975, 0.752],
  [2.254, 0.993, 1.003, 0.969, 0.729]
]

shape.doorRelief = 0.59

// Crown, edge of the panoramic glass, window width and belt height.
const roof = [
  [-1.25, 0.783, 0.643, 0.851, 0.829],
  [-1.081, 0.877, 0.657, 0.855, 0.844],
  [-0.879, 0.991, 0.647, 0.857, 0.859],
  [-0.516, 1.206, 0.592, 0.85, 0.866],
  [-0.271, 1.339, 0.568, 0.845, 0.868],
  [-0.058, 1.409, 0.565, 0.843, 0.879],
  [0.241, 1.431, 0.562, 0.842, 0.895],
  [0.576, 1.409, 0.552, 0.836, 0.925],
  [0.821, 1.36, 0.532, 0.831, 0.953],
  [1.079, 1.269, 0.504, 0.829, 0.988],
  [1.293, 1.164, 0.496, 0.825, 1.008],
  [1.512, 1.048, 0.504, 0.818, 1.017],
  [1.722, 0.923, 0.531, 0.806, 0.995]
]

function cabin(m, s, fine) {
  const front = -0.205,
    back = 0.639
  function cross(z) {
    const [h, w, b, l] = profile(roof, z)
    const d = max(0.007, (h - l) * 0.129),
      at = (x, y) => [s * x, y, z]
    const low = at(b, l - 0.024)
    const e = h - 1.84 * d
    const seam = at(w + 0.103, e)
    return [
      at(0, h),
      at(w * 0.483, h - d * 0.129),
      at(w * 0.819, h - d * 0.48),
      at(w, h - d),
      at(w + 0.054, h - d * 1.25),
      at(w + 0.087, h - d * 1.56),
      seam,
      at(mix(w + 0.103, b, 0.34) + 0.01, mix(e, low[1], 0.31)),
      at(mix(w + 0.103, b, 0.756) + 0.003, mix(e, low[1], 0.72)),
      low
    ]
  }
  const screen = range(fine ? 19 : 7, -1.136, front).map(cross)
  const top = range(fine ? 15 : 6, front, back).map(cross)
  const hatch = range(fine ? 21 : 8, back, 1.722).map(cross)
  const body = screen.slice(0, -1).concat(top.slice(0, -1), hatch)
  const glass = rows => rows.map(r => loft(r.slice(0, 4), fine ? 3 : 1))
  if (s > 0) interior(m, roof, front, fine)
  windscreenTrim(m, s, screen, cross, front, fine)
  // The front edge seals against the curved bonnet around the wiper
  // pivots. Carry the black return into the paint at every sample.
  const base = glass([screen[0]])[0].map(p => {
    const x = abs(p[0])
    const z = p[2] - 0.061 + 0.052 * (x / 0.652) ** 2
    const lip = hoodPoint(m, s, x, z, fine)
    return [[lip[0], lip[1] - 0.016, z], [lip[0], lip[1] + 0.007, z + 0.006], [p[0], p[1] + 0.004, p[2]], p]
  })
  m.patch('trim', base, deep)
  m.patch('canopy', glass(screen))
  m.patch('glass', glass(top))
  m.patch('canopy', glass(hatch))
  // A smoked return hides the floor under the sloping rear screen.
  m.patch(
    'trim',
    hatch.map(row => row.slice(0, 4).map(([x, y, z]) => [x, y - 0.041, z])),
    deep
  )
  // The rear cabin stretches past the shared safety tub. A fitted
  // parcel shelf keeps the painted boot out of the quarter windows.
  const shelf = range(fine ? 14 : 6, 0.477, 1.304).map(z => {
    const [h, w, b, l] = profile(roof, z)
    const [, y] = profile(shape, z)
    const at = (x, d) => [s * x, d, z]
    return [
      at(0, min(h - 0.064, y + 0.063)),
      at(0.431, min(h - 0.086, y + 0.082)),
      at(w + 0.066, l - 0.034),
      at(b - 0.063, l - 0.028),
      at(b - 0.036, l - 0.053)
    ]
  })
  m.patch('trim', shelf, deep)
  if (fine) {
    const cushion = range(8, -1, 1).map(t => {
      const y = 1.066 + 0.019 * (1 - t ** 4)
      const p = (h, z) => [s * (0.39 + 0.127 * t), h, z]
      return [p(0.891, 0.675), p(y - 0.022, 0.701), p(y, 0.733), p(y - 0.006, 0.78), p(0.885, 0.819)]
    })
    m.patch('trim', cushion, carbon)
    for (const edge of [cushion[0], cushion.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], black)
    m.patch(
      'trim',
      cushion.map(r => [r[1], edge(r[1], r[2], 0.086)].map(([x, y, z]) => [x, y + 0.002, z - 0.002])),
      steel
    )
  }
  for (const z of [front, back]) {
    m.patch(
      'trim',
      [z - 0.009, z + 0.009].map(zz => glass([cross(zz)])[0].map(([x, y, d]) => [x, y + 0.003, d])),
      black
    )
  }
  m.patch(
    'trim',
    body.map(r => [r[3], edge(r[3], r[4], 0.164)].map(([x, y, z]) => [x, y + 0.005, z])),
    black
  )
  m.patch(
    'paint',
    body.map(r => loft(r.slice(3, 7), fine ? 2 : 1)),
    carbon,
    true
  )
  const upper = body.map(r => {
    const z = r[0][2]
    const cut = pinch(z, 0.698, 1.307) ** 1.7
    return [r[6], edge(r[6], r[9], cut), r[9]]
  })
  m.patch(
    'paint',
    upper.map(row => row.slice(0, 2))
  )
  // The rear quarter window ends before the fender. A mild curvature in
  // the middle carries a highlight continuously past the black B post.
  const windows = upper.filter(r => r[0][2] <= 1.307)
  windows.push([null, cross(1.307)[9], cross(1.307)[9]])
  const sideGlass = ([, a, b], t, offset = 0) => {
    const [x, y, z] = edge(a, b, t)
    return [x + s * (offset + max(0, a[1] - b[1]) * 0.027 * sin(t * PI)), y, z]
  }
  m.patch(
    'canopy',
    windows.map(r => range(fine ? 5 : 2).map(t => sideGlass(r, t)))
  )
  const rear = windows.filter(row => row[1][2] >= 0.458)
  m.patch(
    'trim',
    rear.map(row => [
      sideGlass(row, 0.722, -0.137),
      sideGlass(row, 0.928, -0.074),
      sideGlass(row, 1, -0.006)
    ]),
    deep
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0, 0.004), sideGlass(row, 0.051, 0.004)]),
    black
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0.94, 0.005), sideGlass(row, 1, 0.005)]),
    black
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0.988, 0.008), sideGlass(row, 1, 0.008)]),
    silver
  )
  for (const [z, run, width] of [
    [0.063, 0.062, 0.103],
    [0.899, 0.1, 0.038]
  ]) {
    const post = range(fine ? 6 : 2).map(t =>
      [0, width].map(off => {
        const v = z + run * (1 - t) + off
        const a = cross(v)
        return sideGlass([null, edge(a[6], a[9], pinch(v, 0.698, 1.307) ** 1.7), a[9]], t, 0.006)
      })
    )
    m.patch('glass', post)
  }
  // Hairline heated traces beneath a high-mounted, faceted stop light.
  if (fine)
    for (const z of range(8, 0.843, 1.504)) {
      m.patch(
        'trim',
        [z, z + 0.003].map(d => glass([cross(d)])[0].map(([x, y, q]) => [x, y - 0.007, q])),
        0x896760
      )
    }
  const lens = (x, z, d) => {
    const [h] = profile(roof, z)
    return [s * x, h - 0.121 * x * x + d, z]
  }
  const jewel = (t, k, d) => {
    const z = 0.626 + 0.229 * t
    const r = 0.017 + 0.018 * sin(t * PI) ** 0.78 - 0.005 * t
    return lens(r * k, z, d)
  }
  const rows = range(fine ? 14 : 5)
  if (!fine) {
    m.patch(
      'lamp',
      rows.map(t => [jewel(t, 0, 0.017), jewel(t, 0.787, 0.01)])
    )
    return
  }
  m.patch(
    'trim',
    rows.map(t => [
      jewel(t, 0, 0.003),
      jewel(t, 0.927, 0.009),
      jewel(t, 1.08, 0.005),
      jewel(t, 1.17, -0.003)
    ]),
    deep
  )
  m.patch(
    'trim',
    rows.map(t => [jewel(t, 0.942, 0.009), jewel(t, 1.032, 0.008)]),
    steel
  )
  for (let i = 0; i < 4; i++) {
    const facet = range(4, 0.071 + i * 0.221, 0.263 + i * 0.221)
    m.patch(
      'lamp',
      facet.map(t => [jewel(t, 0, 0.017), jewel(t, 0.476, 0.014), jewel(t, 0.736, 0.01)])
    )
  }
  m.patch(
    'canopy',
    rows.map(t => [jewel(t, 0, 0.019), jewel(t, 0.561, 0.016), jewel(t, 0.915, 0.011)]),
    lensTint
  )
}

// Evaluate the painted surface rather than assuming a vertical door.
function sidePoint(m, s, z, y, out = 0.003) {
  const row = section(z, s, m.body, m.trike)
  if (y <= row.h) return doorPoint(row, (row.h - y) / (row.h - row.bottom), out)
  const arc = deckRail(row, true)
  let i = arc.length - 1
  while (i > 1 && arc[i - 1][1] < y && arc[i - 1][1] > arc[i][1]) i--
  const a = arc[i],
    b = arc[i - 1]
  const pos = edge(a, b, b[1] === a[1] ? 0 : pinch(y, a[1], b[1]))
  pos[1] += out * 0.46
  pos[0] += s * out
  return pos
}

function coachLines(m, s, fine) {
  const skin = (z, y, out) => sidePoint(m, s, z, y, out)
  for (const [z, run, h] of [
    [-0.862, 0.077, 0.859],
    [0.107, 0.042, 0.909],
    [1.11, -0.251, 0.991]
  ]) {
    const shut = range(fine ? 24 : 7).map(t => {
      const y = mix(h, 0.236, t)
      const d = z + run * (z > 1 ? sin(PI * t * 0.5) : t) + 0.014 * sin(PI * t)
      const out = fine ? 0.006 : 0.011
      return [skin(d, y, out), skin(d + 0.008, y, out)]
    })
    m.patch('trim', shut, black)
  }
  if (fine) {
    for (const [z, y] of [
      [-0.052, 0.756],
      [0.762, 0.801]
    ]) {
      const p = (t, r, off) => skin(z + 0.096 * t, y + sqrt(max(0, 1 - t ** 6)) * 0.019 * r + 0.004 * t, off)
      const steps = range(12, -1, 1)
      m.patch(
        'trim',
        steps.map(t => [p(t, -1, 0.007), p(t, 1, 0.007)]),
        deep
      )
      m.patch(
        'paint',
        steps.map(t => [p(t, -0.65, 0.008), p(t, 0.13, 0.014), p(t, 0.64, 0.011)])
      )
      m.patch(
        'trim',
        steps.map(t => [p(t, 0.53, 0.013), p(t, 0.68, 0.013)]),
        silver
      )
    }
  }
  // Door-mounted teardrop mirrors. The rear faces sit in a dark bezel.
  const p = (x, y, z) => [s * x, y, z]
  m.patch(
    'trim',
    [
      [p(0.835, 0.867, -0.857), p(0.862, 0.883, -0.838), p(0.861, 0.907, -0.706), p(0.834, 0.882, -0.705)],
      [p(0.992, 0.935, -0.766), p(0.989, 0.941, -0.742), p(0.987, 0.948, -0.69), p(0.972, 0.912, -0.698)]
    ],
    black
  )
  const oval = (q, x, r, z) =>
    p(x + 0.115 * r * cos(q), 0.982 + 0.063 * r * sin(q) + 0.014 * cos(q), z + 0.032 * cos(q))
  const rows = range(fine ? 18 : 8, 0, tau)
  m.patch(
    'glass',
    rows.map(q => [
      oval(q, 1.03, 0, -0.845),
      oval(q, 1.047, 0.65, -0.808),
      oval(q, 1.056, 1, -0.739),
      oval(q, 1.057, 0.95, -0.68),
      oval(q, 1.057, 0.794, -0.676)
    ])
  )
  m.patch(
    'trim',
    rows.map(q => [oval(q, 1.057, 0.793, -0.68), oval(q, 1.057, 0, -0.679)]),
    0x91a1b2
  )
  m.patch(
    'paint',
    range(fine ? 13 : 5, 0.045, PI - 0.045).map(q => [
      oval(q, 1.036, 0.142, -0.845),
      oval(q, 1.048, 0.78, -0.816),
      oval(q, 1.057, 1.052, -0.74),
      oval(q, 1.057, 1, -0.707)
    ])
  )
}

// The painted battery box swells into a carbon ledge at each end. A
// brushed accent spans both doors and fades out before the wheel liner.
function sill(m, s, fine) {
  const strip = range(fine ? 24 : 12, -1, 1).map(t => {
    const z = 0.987 * t
    const row = section(z, s, m.body, m.trike)
    const p = (d, h) => [s * (row.w + d), h, z]
    const rise = 0.042 * t ** 4 + 0.017 * t ** 6
    const low = 0.114 + 0.026 * t ** 6
    const y = 0.234 + rise
    const v = (row.h - y) / (row.h - row.bottom)
    return [
      doorPoint(row, v - 0.067, -0.014),
      doorPoint(row, v - 0.049, 0.007),
      p(-0.037, y + 0.012),
      p(-0.018, y - 0.006),
      p(-0.012, y - 0.014),
      p(-0.009, y - 0.035),
      p(0.011, low + 0.06),
      p(0.021, low + 0.043),
      p(0.03, low + 0.026),
      p(0.023, low),
      p(-0.177, low + 0.012),
      p(-0.197, 0.188)
    ]
  })
  const seam = (mat, a, b, c) =>
    m.patch(
      mat,
      strip.map(r => r.slice(a, b + 1)),
      c,
      true
    )
  seam('paint', 0, 3)
  seam('trim', 3, 5, deep)
  seam('weave', 5, 11)
  for (const rim of [strip[0], strip.at(-1)]) m.patch('trim', [rim, rim.map(() => rim[3])], black)
  const line = range(fine ? 20 : 8, -1, 1).map(t => {
    const z = 0.919 * t
    const row = section(z, s, m.body, m.trike)
    const y = 0.17 + 0.038 * t ** 4
    const q = 0.015 * (1 - t ** 4)
    const p = (out, h) => [s * (row.w + out), y + h, z]
    return [p(0.008, -q), p(0.021, -q * 0.66), p(0.021, q * 0.04), p(0.01, q)]
  })
  m.patch('trim', line, steel)
  m.patch(
    'trim',
    line.map(r => r.slice(1, 3).map(([x, y, z]) => [x + s * 0.001, y, z])),
    silver
  )
}

function port(m, s) {
  const sample = (t, r, d) => {
    const root = v => Math.sign(v) * abs(v) ** 0.48
    return sidePoint(
      m,
      s,
      -0.939 + 0.091 * r * root(cos(t)) - 0.008 * sin(t),
      0.709 + 0.058 * r * root(sin(t)),
      d
    )
  }
  const ring = range(20, 0, tau)
  m.patch(
    'trim',
    ring.map(t => [sample(t, 1, 0.01), sample(t, 0.941, 0.01)]),
    deep
  )
  // A single hinged lid and a matching camera pod on the other fender.
  if (s > 0) {
    m.patch(
      'trim',
      range(8, -1, 1).map(t => [
        sidePoint(m, s, -0.943 + 0.058 * t, 0.693, 0.014),
        sidePoint(m, s, -0.943 + 0.058 * t, 0.701, 0.016)
      ]),
      steel
    )
  } else {
    m.patch(
      'glass',
      ring.map(t => [sample(t, 0.969, 0.008), sample(t, 0.881, 0.017), sample(t, 0, 0.019)])
    )
    m.patch(
      'trim',
      ring.map(t => [sample(t, 0.913, 0.014), sample(t, 0.866, 0.022)]),
      steel
    )
    const lens = (t, r, d) => sidePoint(m, s, -0.979 + 0.022 * r * cos(t), 0.702 + 0.022 * r * sin(t), d)
    m.patch(
      'trim',
      ring.map(t => [lens(t, 1, 0.021), lens(t, 0.881, 0.025), lens(t, 0.701, 0.023)]),
      carbon
    )
    m.patch(
      'glass',
      ring.map(t => [lens(t, 0.701, 0.022), lens(t, 0, 0.026)])
    )
    m.patch(
      'light',
      range(8, -1, 1).map(t => [
        sidePoint(m, s, -0.939 + 0.064 * t, 0.728, 0.019),
        sidePoint(m, s, -0.939 + 0.064 * t, 0.736, 0.021)
      ])
    )
  }
}

// Close the two folded bumper returns to the exact sill and shoulder
// rails used by the common shell. Keep the cap behind the light units.
function closeEnds(m, row, fine, sections, lip) {
  m.bridge(
    deckRail(row, fine),
    sections.map(r => r[0])
  )
  const end = sections.at(-1)
  const rim = end.map(p => [p, doorPoint(row, pinch(p[1], row.h, row.bottom))])
  m.patch('paint', rim.slice(0, lip + 1))
  m.patch('weave', rim.slice(lip))
}

function jewelled(m, path, detail) {
  m.patch(
    'lamp',
    path.map(([a, b]) => {
      const p = (u, r) => {
        const v = edge(a, b, u)
        v[2] += r
        return v
      }
      return detail ? [a, p(0.25, 0.004), p(0.5, 0.007), p(0.75, 0.004), b] : [a, b]
    })
  )
  if (detail)
    m.patch(
      'canopy',
      path.map(([a, b]) => {
        const v = edge(a, b, 0.5)
        v[2] += 0.018
        return [[a[0], a[1] - 0.002, a[2] + 0.008], v, [b[0], b[1] + 0.002, b[2] + 0.008]]
      }),
      lensTint
    )
}

// The return lip spirals down toward the rear wheels. On the inner
// half, two separate optical guides meet under a single smoked lens.
function stern(m, s, fine, last) {
  const p = (x, y, z) => [s * x, y, z]
  const heights = x => {
    const u = pinch(x, 0.32, 0.78),
      edge = pinch(x, 0.87, 0.992)
    const spread = 0.155 * (0.5 - 0.5 * cos(u * PI))
    const center = 0.809 + 0.026 * x * x - 0.068 * edge * edge
    return [center + 0.028 + 0.48 * spread, center - 0.028 - 0.52 * spread + 0.054 * edge]
  }
  const depth = x => 2.309 + 0.027 * sin(PI * x) - 0.042 * pinch(x, 0.78, 0.99)
  const stations = loft(
    [
      [0, 0.996, 0.603, 0.463, 0.378],
      [0.208, 0.991, 0.603, 0.463, 0.38],
      [0.238, 0.989, 0.6, 0.466, 0.384],
      [0.279, 0.987, 0.57, 0.49, 0.396],
      [0.348, 0.982, 0.544, 0.508, 0.433],
      [0.492, 0.975, 0.545, 0.506, 0.46],
      [0.69, 0.962, 0.56, 0.516, 0.462],
      [0.789, 0.956, 0.583, 0.532, 0.437],
      [0.891, 0.926, 0.586, 0.506, 0.344],
      [0.956, 0.887, 0.586, 0.47, 0.275],
      [0.993, 0.755, 0.572, 0.443, 0.261]
    ],
    fine ? 4 : 2
  )
  const rows = stations.map(([x, h, up, down, low]) => {
    const [top, btm] = heights(x)
    const z = depth(x),
      d = pinch(x, 0.22, 0.42),
      corner = pinch(x, 0.81, 0.993)
    const v = (y, shift = 0) => p(x, y, z + shift)
    return [
      v(h, -0.044),
      v(mix(h, top, 0.158), -0.014),
      v(top + 0.013, 0.008),
      v(top, 0.005),
      v(top - 0.009, -0.014),
      v(btm + 0.008, -0.012),
      v(btm, 0.004),
      v(btm - 0.012, 0.013),
      v(mix(btm, up, 0.674), 0.018),
      v(up, 0.012),
      v(mix(up, down, 0.26), mix(-0.054, 0.009, d)),
      v(mix(up, down, 0.81), mix(-0.055, 0.011, d)),
      v(down, mix(-0.042, 0.017, d)),
      v(down - 0.027, 0.019),
      v(low, 0.009),
      v(low - 0.026, -0.024),
      v(0.23 - 0.035 * corner, -0.047),
      v(0.139, -0.017),
      v(0.118, 0.012),
      v(0.097, -0.003),
      v(0.097, -0.31)
    ]
  })
  closeEnds(m, last, fine, rows, 15)
  const band = (mat, a, b, c) =>
    m.patch(
      mat,
      rows.map(r => r.slice(a, b + 1)),
      c,
      true
    )
  band('paint', 0, 4)
  band('glass', 4, 5)
  band('paint', 5, 10)
  const lip = rows.slice(0, (fine ? 4 : 2) * 3 + 1)
  m.patch(
    'trim',
    lip.map(row => row.slice(10, 13)),
    deep
  )
  m.patch(
    'paint',
    rows.slice(lip.length - 1).map(row => row.slice(10, 13))
  )
  band('paint', 12, 15)
  band('trim', 15, 17, black)
  band('weave', 17, 20)
  // Horizontal light blade turns back over a comb of short prisms.
  const samples = range(fine ? 39 : 16, 0, 0.954)
  const blade = samples.map(x => {
    const [top, bottom] = heights(x),
      drop = pinch(x, 0.741, 0.954)
    const y = top - 0.027 - (top - bottom - 0.054) * drop * drop
    const width = (0.011 + 0.009 * pinch(x, 0.46, 0.71) - 0.009 * drop) * (1 - 0.71 * pinch(x, 0.899, 0.954))
    return [p(x, y - width, depth(x) + 0.008), p(x, y + width, depth(x) + 0.008)]
  })
  jewelled(m, blade, fine)
  const second = range(fine ? 28 : 9, 0.431, 0.954).map(x => {
    const y = heights(x)[1] + 0.027
    return [p(x, y - 0.006, depth(x) + 0.003), p(x, y + 0.006, depth(x) + 0.003)]
  })
  jewelled(m, second, fine)
  for (let i = 0; i < 7; i++) {
    const x = 0.559 + i * 0.046,
      v = i / 6
    const h = heights(x)[1] + 0.043
    const rise = 0.026 + 0.063 * sin(0.21 + PI * v * 0.89)
    const rib = range(fine ? 3 : 1).map(t => {
      const x0 = x + 0.045 * t - 0.007 * t * t
      const a = p(x0, h + rise * t, depth(x0) + 0.002)
      const b = p(x0 + 0.018, h + rise * t, depth(x0 + 0.018) + 0.002)
      return [a, b]
    })
    m.patch('lamp', rib)
  }
  if (fine) {
    crest(m, s, 0.9, x => depth(x) + 0.011, 1)
    if (s > 0) lettering(m, depth)
    // Raised gasket and camera above the registration recess.
    for (const side of [-1, 1]) {
      const t = range(5, 0, 0.223)
      m.patch(
        'trim',
        t.map(x => [
          p(x, 0.533 + side * 0.076, 2.252),
          p(x, 0.533 + side * 0.079, 2.301),
          p(x, 0.533 + side * 0.072, 2.307),
          p(x, 0.533 + side * 0.064, 2.301)
        ]),
        carbon
      )
    }
    m.patch(
      'trim',
      [
        [p(0.213, 0.46, 2.302), p(0.224, 0.458, 2.307)],
        [p(0.213, 0.604, 2.302), p(0.224, 0.604, 2.307)]
      ],
      deep
    )
  }
  if (fine) {
    const ring = range(12, 0, tau)
    const cam = (t, r, d) => p(0.012 * cos(t) * r, 0.632 + 0.011 * sin(t) * r, 2.326 + d)
    if (s > 0) {
      m.patch(
        'trim',
        ring.map(t => [cam(t, 1.18, 0), cam(t, 1, 0.009), cam(t, 0.825, 0.013)]),
        carbon
      )
      m.patch(
        'glass',
        ring.map(t => [cam(t, 0.824, 0.012), cam(t, 0, 0.016)])
      )
    }
    m.patch('light', [
      [p(0.131, 0.611, 2.307), p(0.17, 0.611, 2.307)],
      [p(0.131, 0.614, 2.316), p(0.17, 0.614, 2.316)]
    ])
  }
  diffuser(m, s, fine)
}

// Cast double-chevron crest. Opposing bevels catch two distinct bands
// of the environment even under very dark or very bright paint.
function crest(m, s, y, base, face) {
  for (const h of [y, y + 0.024]) {
    const plate = range(6, 0, 0.053).map(x => {
      const z = base(x)
      const p = (v, w) => [s * x, h + v + 0.39 * x, z + face * w]
      return [p(-0.004, -0.013), p(-0.001, 0.002), p(0.008, 0.006), p(0.015, 0.002), p(0.016, -0.013)]
    })
    m.patch('trim', plate, black)
    for (const [j, c] of [
      [1, silver],
      [2, 0xaab6bf]
    ]) {
      m.patch(
        'trim',
        plate.map(r => r.slice(j, j + 2).map(([x, y, z]) => [x, y, z + 0.001 * face])),
        c
      )
    }
  }
}

// Satin, spaced NIVALE lettering milled into the lower tail pressing.
function lettering(m, depth) {
  const strokes = [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1]
    ],
    [
      [0.5, 0],
      [0.5, 1]
    ],
    [
      [0, 1],
      [0.5, 0],
      [1, 1]
    ],
    [[0, 0], [0.5, 1], [1, 0], null, [0.234, 0.38], [0.77, 0.38]],
    [
      [0, 1],
      [0, 0],
      [1, 0]
    ],
    [[1, 0], [0, 0], [0, 1], [1, 1], null, [0, 0.5], [0.799, 0.5]]
  ]
  strokes.forEach((letter, i) => {
    const ox = (i - 2.5) * 0.084 - 0.019
    for (let j = 1; j < letter.length; j++) {
      const a = letter[j - 1],
        b = letter[j]
      if (!a || !b) continue
      const theta = Math.atan2(b[1] - a[1], b[0] - a[0])
      const rows = [a, b].map(([u, v]) => {
        const x = ox + 0.039 * u,
          y = 0.685 + 0.036 * v
        const point = (q, d) => {
          const px = x + q * sin(theta)
          return [px, y - q * cos(theta), depth(abs(px)) + d]
        }
        return [
          point(-0.004, 0.011),
          point(-0.0034, 0.022),
          point(0.002, 0.024),
          point(0.004, 0.022),
          point(0.004, 0.011)
        ]
      })
      m.patch('trim', rows, black)
      m.patch(
        'trim',
        rows.map(r => r.slice(1, 4).map(([x, y, z]) => [x, y, z + 0.001])),
        0xffffff
      )
    }
  })
}

function diffuser(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  // Wide racetrack nozzles with a cyan slit recessed behind a machined rim.
  const ellipse = (q, k, z) => {
    const root = x => Math.sign(x) * sqrt(abs(x))
    return p(0.654 + root(cos(q)) * 0.158 * k, 0.247 + root(sin(q)) * 0.077 * k + 0.012 * cos(q), z)
  }
  const steps = range(fine ? 36 : 12, 0, tau)
  m.patch(
    'trim',
    steps.map(q => [
      ellipse(q, 1.23, 2.252),
      ellipse(q, 1.134, 2.35),
      ellipse(q, 1.029, 2.367),
      ellipse(q, 0.954, 2.361)
    ]),
    carbon
  )
  m.patch(
    'trim',
    steps.map(q => [ellipse(q, 1.034, 2.368), ellipse(q, 0.948, 2.361)]),
    steel
  )
  m.patch(
    'trim',
    steps.map(q => [ellipse(q, 0.948, 2.361), ellipse(q, 0.884, 2.329), ellipse(q, 0, 2.325)]),
    black
  )
  m.patch(
    'blue',
    range(fine ? 11 : 4, -1, 1).map(v => [
      p(0.654 + v * 0.121, 0.243 + 0.012 * v, 2.343),
      p(0.654 + v * 0.121, 0.252 + 0.012 * v, 2.343)
    ])
  )
  if (fine) {
    for (let j = 0; j < 5; j++) {
      const x = 0.567 + j * 0.044
      m.patch(
        'trim',
        [
          [p(x, 0.2, 2.341), p(x + 0.006, 0.2, 2.341)],
          [p(x, 0.292, 2.341), p(x + 0.006, 0.292, 2.341)]
        ],
        steel
      )
    }
  }
  for (const [x, y] of [
    [0.142, 0.176],
    [0.334, 0.212],
    [0.448, 0.265]
  ]) {
    const path = [
      p(x, 0.146, 1.81),
      p(x, 0.087, 2.289),
      p(x + 0.014, 0.107, 2.4),
      p(x + 0.005, y, 2.338),
      p(x, 0.307, 2.211)
    ]
    m.solid('weave', path, [s * 0.024, 0.006, 0])
  }
  m.patch('lamp', [
    [p(0, 0.254, 2.315), p(0.074, 0.254, 2.315)],
    [p(0, 0.272, 2.313), p(0.096, 0.272, 2.313)]
  ])
}

// Final-space turn-in meets the bottom of the bumper behind the
// outboard turbine nozzles, leaving both rectangular recesses clear.
function apron(m, fine) {
  if (m.trike) return
  for (const s of [-1, 1]) {
    const rows = loft(
      [
        [1.813, 1.019, 0.273, 0.199],
        [1.858, 0.988, 0.251, 0.207],
        [1.933, 0.933, 0.227, 0.201],
        [2.016, 0.875, 0.203, 0.171],
        [2.082, 0.802, 0.193, 0.135],
        [2.131, 0.734, 0.191, 0.09],
        [2.162, 0.669, 0.182, 0.075],
        [2.184, 0.571, 0.181, 0.077],
        [2.189, 0.406, 0.168, 0.048]
      ],
      fine ? 2 : 1
    ).map(([z, x, y, h]) => {
      const p = (d, e) => [s * (x + d), y + e, z]
      return [
        [s * 0.322, 0.156, z],
        p(-0.092, -0.016),
        p(-0.038, -0.01),
        p(-0.008, 0.008),
        p(0, 0.031),
        p(-0.023, h * 0.622),
        p(-0.08, h)
      ]
    })
    m.patch(
      'trim',
      rows.map(r => r.slice(0, 3)),
      black
    )
    m.patch(
      'weave',
      rows.map(r => r.slice(2))
    )
    m.patch(
      'trim',
      rows.map(r => [r[0], r[6]]),
      black
    )
    for (const rim of [rows[0], rows.at(-1)]) m.patch('trim', [rim, rim.map(() => rim[1])], carbon)
    if (fine) {
      const accent = rows.slice(1, -5).map(r =>
        [0.136, 0.268].map(t => {
          const p = edge(r[4], r[5], t)
          p[0] += s * 0.002
          return p
        })
      )
      m.patch('trim', accent, steel)
    }
  }
}

// Narrow central opening feeds the battery cooler. Downturned corner
// slots vent through the painted cheeks, just ahead of the front tyres.
function bow(m, s, fine, first) {
  const p = (x, y, z) => [s * x, y, z]
  // The upper and lower arcs meet along the swept inboard ends of
  // the outboard vents. Each wall recedes into the body.
  const n = fine ? 3 : 1
  const rows = loft(
    [
      // x, hood, cooler lip, splitter, rake, slot top, slot bottom
      [0, 0.57, 0.337, 0.137, 0, 0.492, 0.401],
      [0.134, 0.569, 0.339, 0.138, 0, 0.494, 0.4],
      [0.285, 0.57, 0.329, 0.139, 0.004, 0.492, 0.391],
      [0.382, 0.572, 0.327, 0.144, 0.007, 0.491, 0.391],
      [0.511, 0.578, 0.351, 0.148, 0.008, 0.484, 0.4],
      [0.563, 0.586, 0.363, 0.154, 0.011, 0.477, 0.413],
      [0.632, 0.603, 0.347, 0.158, 0.017, 0.461, 0.425],
      [0.687, 0.605, 0.306, 0.166, 0.021, 0.446, 0.44],
      [0.72, 0.606, 0.261, 0.175, 0.027, 0.457, 0.455],
      [0.746, 0.605, 0.223, 0.181, 0.03, 0.475, 0.411],
      [0.763, 0.604, 0.212, 0.182, 0.033, 0.487, 0.369],
      [0.786, 0.603, 0.21, 0.183, 0.036, 0.495, 0.282],
      [0.803, 0.6, 0.209, 0.183, 0.04, 0.503, 0.262],
      [0.818, 0.599, 0.213, 0.182, 0.043, 0.508, 0.259],
      [0.833, 0.596, 0.217, 0.179, 0.046, 0.514, 0.265],
      [0.85, 0.593, 0.223, 0.174, 0.049, 0.519, 0.303],
      [0.874, 0.583, 0.232, 0.167, 0.054, 0.523, 0.39],
      [0.889, 0.56, 0.251, 0.161, 0.058, 0.514, 0.459],
      [0.892, 0.546, 0.263, 0.161, 0.06, 0.493, 0.491],
      [0.904, 0.493, 0.294, 0.16, 0.064, 0.44, 0.437]
    ],
    n
  ).map(([x, y, b, a, d, h, l]) => {
    const v = (ht, bias = 0) => p(x, ht, -2.389 + d + bias)
    const corner = pinch(x, 0.681, 0.756)
    const recess = 0.058 * pinch(h - l, 0, 0.068) * pinch(x, 0.718, 0.753)
    return [
      v(y, 0.035),
      v(y - 0.023, 0.01),
      v(h + 0.011, 0.001),
      v(h, -0.003),
      v(h - 0.008, 0.009 * pinch(h - l, 0.02, 0.12)),
      v(mix(h, l, 0.273), recess),
      v(mix(h, l, 0.746), recess + 0.003),
      v(l + 0.006, 0.009 * pinch(h - l, 0.02, 0.12)),
      v(l, -0.002),
      v(mix(l, b, 0.614), -0.006),
      v(b + 0.006, -0.009),
      v(b, 0.002),
      v(b - 0.009, 0.026),
      v(b - 0.022, 0.11 * (1 - corner) + 0.026),
      v(a + 0.021, 0.109 * (1 - corner) + 0.028),
      v(a + 0.008, 0.028),
      v(a, -0.009),
      v(a - 0.014, -0.036),
      v(0.106, -0.041),
      v(0.093, -0.021),
      v(0.113, 0.304)
    ]
  })
  closeEnds(m, first, fine, rows, 16)
  const band = (mat, a, b, c, parts = rows) =>
    m.patch(
      mat,
      parts.map(r => r.slice(a, b + 1)),
      c,
      true
    )
  const vent = rows.slice(n * 8, n * 18 + 1)
  band('paint', 0, 3)
  band('paint', 3, 8, null, rows.slice(0, n * 8 + 1))
  band('paint', 3, 8, null, rows.slice(n * 18))
  band('trim', 4, 8, black, vent)
  band('trim', 3, 4, steel, vent)
  band('paint', 8, 12)
  band('trim', 12, 16, black, rows.slice(0, n * 9 + 1))
  band('paint', 12, 16, null, rows.slice(n * 9))
  band('weave', 16, 20)
  // Recessed outlet vanes split the vertical vent and keep a fine
  // reflection moving down the inside edge of the duct.
  const vertical = range(fine ? 9 : 5).map(t => {
    const x = 0.81 - 0.039 * t
    const z = -2.33 - 0.007 * t
    const y = 0.282 + 0.195 * t
    return [
      p(x, y, z + 0.014),
      p(x + 0.004, y, z - 0.002),
      p(x + 0.009, y, z - 0.002),
      p(x + 0.015, y, z + 0.019)
    ]
  })
  m.patch('trim', vertical, carbon)
  if (fine)
    m.patch(
      'trim',
      vertical.map(r => r.slice(1, 3).map(([x, y, z]) => [x, y, z - 0.001])),
      steel
    )
  // Duct lip curls up over each end of the splitter.
  const curl = range(fine ? 19 : 7).map(t => {
    const q = 0.034 + 0.923 * t
    const x = 0.263 + 0.481 * q
    const z = -2.396 + 0.044 * t * t
    const y = 0.125 + 0.203 * pinch(t, 0.015, 0.216) - 0.153 * pinch(t, 0.773, 1) + 0.02 * t * t
    return [
      p(x, y, z + 0.063),
      p(x, y + 0.003, z - 0.003),
      p(x, y + 0.011, z - 0.014),
      p(x, y + 0.022, z - 0.012),
      p(x, y + 0.027, z + 0.063)
    ]
  })
  m.patch('trim', curl, deep)
  m.patch(
    'paint',
    curl.map(r => r.slice(2, 4).map(([x, y, z]) => [x, y, z - 0.002]))
  )
  // Plan-view strips on the outer edge continue the silver finish
  // from the sills into both brake cooling slots.
  if (fine) {
    const rim = rows
      .slice(n * 3, n * 8 + 1)
      .map(row => [row[11], row[12]].map(([x, y, z]) => [x, y - 0.001, z - 0.005]))
    m.patch('trim', rim, steel)
    const corner = range(11, 0, 1).map(t => {
      const x = 0.755 + 0.064 * t,
        y = 0.476 + 0.031 * t
      return [p(x, y, -2.367 + 0.019 * t), p(x + 0.001, y - 0.004, -2.363 + 0.019 * t)]
    })
    m.patch('trim', corner, steel)
  }
  const splitter = range(fine ? 14 : 7, -2.335, -1.811).map(z => {
    const t = pinch(z, -2.335, -1.811)
    const w = profile(m.body, max(z, -2.315))[0]
    const d = (1 - t) ** 8 + 0.017 * pinch(t, 0.85, 1)
    const v = (dx, y) => p(w + dx - 0.059 * d, y, z)
    return [
      v(-0.189, 0.112),
      v(0.006, 0.099 + 0.008 * t),
      v(0.007, 0.124 + 0.008 * t),
      v(-0.046, 0.147 + 0.006 * sin(PI * t)),
      v(-0.109, 0.185)
    ]
  })
  m.patch('weave', splitter)
  m.patch('weave', winglet(rows, n))
  const rail = splitter.slice(1).map(r =>
    [0.126, 0.523].map(t => {
      const point = edge(r[1], r[2], t)
      point[0] += s * 0.001
      return point
    })
  )
  m.patch('trim', rail, steel)
  m.patch(
    'trim',
    splitter.map(r => [r[0], r[4]]),
    black
  )
  for (const edge of [splitter[0], splitter.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], carbon)
  for (const side of [1, -1]) {
    const shelf = range(fine ? 16 : 6, 0, 0.675).map(x => {
      const z = -2.333 + 0.034 * x * x
      const y = 0.229 + 0.033 * side
      return [p(x, y - 0.009, z + 0.04), p(x, y, z), p(x, y + 0.007, z), p(x, y + 0.011, z + 0.055)]
    })
    m.patch('trim', shelf, deep)
  }
  if (fine) {
    for (const x of range(23, 0.014, 0.65)) {
      const z = -2.313
      m.patch(
        'trim',
        [
          [p(x, 0.15, z), p(x + 0.007, 0.15, z + 0.007)],
          [p(x, 0.314, z + 0.014), p(x + 0.007, 0.314, z + 0.019)]
        ],
        black
      )
    }
    for (const [x, h] of [
      [0.127, 0.334],
      [0.383, 0.331],
      [0.595, 0.344]
    ]) {
      m.solid(
        'trim',
        [p(x, 0.137, -2.387), p(x + 0.014, 0.137, -2.384), p(x + 0.005, h, -2.348), p(x - 0.009, h, -2.353)],
        [0, 0.004, 0.064],
        deep
      )
    }
    crest(m, s, 0.426, () => -2.397, -1)
  }
  headlamps(m, s, fine)
}

function winglet(rows, n) {
  return rows
    .slice(9 * n)
    .map(row => [
      row[15].map((v, i) => (i === 2 ? v - 0.017 : v)),
      row[16].map((v, i) => (i === 2 ? v - 0.019 : v)),
      row[17].map((v, i) => (i === 2 ? v - 0.002 : v)),
      row[18].map((v, i) => (i === 2 ? v - 0.002 : v))
    ])
}

function hoodPoint(m, s, x, z, fine) {
  const deck = deckRail(section(max(-2.315, z), s, m.body), fine)
  let j = 1
  while (j < deck.length - 1 && abs(deck[j][0]) < x) j++
  const a = deck[j - 1],
    b = deck[j],
    f = pinch(x, abs(a[0]), abs(b[0]))
  const y = mix(a[1], b[1], f) + 0.56 * min(0, z + 2.315)
  return [s * x, y, z]
}

function headlamps(m, s, fine) {
  // The low tip of each projector extends over the bumper. Front-facing
  // light guides sit proud of the smoke lens that covers the jewel cups.
  const at = (u, v, d) => {
    const x = 0.399 + 0.517 * u
    const spread = u ** 0.762 * (1 - u) ** 0.385 * 2.134
    const z = -2.306 + 0.179 * u + 0.037 * u * u + 0.133 * spread * v
    const p = hoodPoint(m, s, x, z, fine)
    const lift = d + 0.005 * spread
    p[1] += lift * 0.656
    p[2] -= lift * 0.754
    return p
  }
  const steps = range(fine ? 30 : 13).map(t => 0.5 - 0.5 * cos(PI * t))
  m.patch(
    'trim',
    steps.map(u => range(fine ? 6 : 3, -1, 1).map(v => at(u, v, 0.004))),
    deep
  )
  m.patch(
    'glass',
    steps.map(u => range(fine ? 5 : 3, -0.931, 0.905).map(v => at(u, v, 0.009)))
  )
  m.patch(
    'trim',
    steps.map(u => [at(u, -0.987, 0.009), at(u, -0.891, 0.013)]),
    carbon
  )
  m.patch(
    'trim',
    steps.map(u => [at(u, 0.911, 0.015), at(u, 0.956, 0.014)]),
    steel
  )
  const brow = range(fine ? 21 : 9, 0.089, 0.924)
  m.patch(
    'light',
    brow.map(u => [
      at(u, -0.074 + 0.092 * u, 0.02 + 0.03 * pinch(u, 0.089, 0.32)),
      at(u, 0.061 + 0.115 * u, 0.022 + 0.029 * pinch(u, 0.089, 0.32))
    ])
  )
  m.patch(
    'light',
    range(fine ? 19 : 6, 0.115, 0.888).map(u => {
      const v = -0.047 - 0.624 * sin(0.5 * PI * pinch(u, 0.141, 0.528))
      const d = 0.018 + 0.025 * pinch(u, 0.16, 0.39)
      return [at(u, v - 0.076, d), at(u, v + 0.022, d)]
    })
  )
  if (fine) {
    for (const t of [0.508, 0.617, 0.727, 0.836]) {
      const p = (a, r, d) => at(t + r * 0.045 * cos(a), 0.523 + 0.263 * r * sin(a), d + 0.011)
      const xs = range(12, 0, tau)
      m.patch(
        'trim',
        xs.map(a => [p(a, 1, 0.011), p(a, 0.874, 0.026), p(a, 0.722, 0.024)]),
        silver
      )
      m.patch(
        'glass',
        xs.map(a => [p(a, 0.724, 0.022), p(a, 0, 0.019)])
      )
      m.patch(
        'light',
        xs.map(a => [p(a, 0.577, 0.03), p(a, 0, 0.034)])
      )
    }
    for (const t of [0.54, 0.643, 0.746, 0.849]) {
      m.patch(
        'trim',
        [-0.489, -0.237].map(v => [at(t - 0.032, v, 0.015), at(t + 0.032, v, 0.018)]),
        steel
      )
      m.patch(
        'light',
        [-0.418, -0.311].map(v => [at(t - 0.022, v, 0.041), at(t + 0.022, v, 0.043)])
      )
    }
    m.patch(
      'canopy',
      steps.map(u => range(8, -1, 1).map(v => at(u, v, 0.013 + 0.026 * sin(u * PI) * (1 - v * v))))
    )
    const shut = range(28, 0.021, 0.992).map(t => {
      const z = -2.139 + 1.044 * t
      const x = 0.374 + 0.223 * sin(t * PI * 0.65)
      const top = u => {
        const p = hoodPoint(m, s, u, z, true)
        p[1] += 0.003
        return p
      }
      return [top(x), top(x + 0.006)]
    })
    m.patch('trim', shut, deep)
  }
}

function aero(m, id, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    if (id === 'sport') {
      const path = range(fine ? 26 : 10, 0, 0.885).map(x => {
        const d = x * x
        const y = 1.123 - 0.027 * d + 0.052 * d * d * d
        const z = 2.181 - 0.152 * d
        return [
          p(x, y - 0.033, z - 0.16),
          p(x, y - 0.013, z - 0.181),
          p(x, y + 0.004, z - 0.116),
          p(x, y + 0.006, z - 0.023),
          p(x, y + 0.011, z + 0.053),
          p(x, y - 0.004, z + 0.054),
          p(x, y - 0.029, z - 0.018),
          p(x, y - 0.033, z - 0.16)
        ]
      })
      m.patch(
        'paint',
        path.map(r => r.slice(1, 5))
      )
      m.patch(
        'weave',
        path.map(r => r.slice(4).concat([r[1]]))
      )
      const cap = path.at(-1)
      m.patch('trim', [cap, cap.map(() => cap[2])], carbon)
      // Paired blade links lift out of a flush cassette. Captive pins
      // join the links to the underside of the foil, with a bright shaft
      // between the stationary links and their darker rubber seals.
      for (const x of [0.451, 0.524]) {
        m.solid(
          'trim',
          [p(x, 0.931, 1.942), p(x, 1.097, 2.031), p(x, 1.099, 2.104), p(x, 0.931, 2.116)],
          [s * 0.025, 0, 0.006],
          deep
        )
      }
      if (fine) {
        m.solid(
          'trim',
          [p(0.438, 0.982, 1.935), p(0.564, 0.982, 1.935), p(0.564, 1.01, 2.141), p(0.438, 1.01, 2.141)],
          [0, -0.081, 0],
          black
        )
        const ring = range(12, 0, tau)
        const pin = (a, x, r) => p(x, 1.061 + r * sin(a), 2.077 + r * cos(a))
        m.patch(
          'trim',
          ring.map(q => [
            pin(q, 0.444, 0),
            pin(q, 0.444, 0.013),
            pin(q, 0.456, 0.017),
            pin(q, 0.545, 0.017),
            pin(q, 0.554, 0.015),
            pin(q, 0.554, 0)
          ]),
          steel
        )
        const ram = (t, k, d) => p(0.5 + 0.014 * k * cos(t), 0.97 + d, 2.025 + 0.014 * k * sin(t) + d * 0.304)
        m.patch(
          'trim',
          ring.map(t => [ram(t, 1.34, 0), ram(t, 1.46, 0.046), ram(t, 1.21, 0.059), ram(t, 1.071, 0.061)]),
          carbon
        )
        m.patch(
          'trim',
          ring.map(t => [ram(t, 0.944, 0.058), ram(t, 0.944, 0.122)]),
          silver
        )
      }
    }
    if (id === 'fin') {
      const path = range(fine ? 21 : 8).map(t => {
        const x = 0.708 + 0.244 * t
        const y = 1.483 - 0.564 * (1 - t) ** 0.84
        const z = 1.536 + 0.522 * t
        const length = 0.527 - 0.399 * t
        return [
          p(x - 0.008, y, z),
          p(x + 0.014, y, z),
          p(x + 0.029, y, z + 0.22 * length),
          p(x + 0.021, y, z + 0.91 * length),
          p(x, y, z + length),
          p(x - 0.009, y, z + length),
          p(x - 0.022, y, z + 0.612 * length),
          p(x - 0.008, y, z)
        ]
      })
      m.patch(
        'paint',
        path.map(r => r.slice(0, 4))
      )
      m.patch(
        'weave',
        path.map(r => r.slice(3))
      )
      m.patch(
        'lamp',
        path.map(r => r.slice(4, 6))
      )
      const tip = path.at(-1)
      m.patch('trim', [tip, tip.map(() => tip[2])], deep)
    }
  }
}

export const volt = {
  profile: shape,
  roof,
  bow: 0.284,
  stern: 0.267,
  stripes: [
    [0.084, 0.104],
    [0.124, 0.131]
  ],
  outlet: {
    banks: [0.555],
    y: 0.317,
    z: 2.333,
    width: 2.12,
    height: 0.872,
    plate: [0.533, 2.302],
    glow: [0.82, 2.346]
  },
  // The front of each fin seats on the sloping part of the trike taper.
  trikeInset: { fin: 0.025 },
  decal: 'none',
  spokes: turbines,
  shadowWing: { sport: [1.123, 0.885, 0.166], fin: [1.483, 0.952, 0.268] },
  apron,
  body(m, s, detailed, skin) {
    cabin(m, s, detailed)
    sill(m, s, detailed)
    coachLines(m, s, detailed)
    if (detailed) port(m, s)
    stern(m, s, detailed, skin.at(-1))
    bow(m, s, detailed, skin[0])
  },
  aero
}
