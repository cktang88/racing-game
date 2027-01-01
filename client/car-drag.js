// Ruggito 440. A pillarless hardtop with a long bonnet and raised rear
// quarters. The sill and arches use the common running gear dimensions.
import { MathUtils } from 'three'
import {
  black,
  deep,
  doorPoint,
  loft,
  mix,
  profile,
  range,
  section,
  silver,
  steel,
  tau
} from './car-curves.js'
import { bar, interior } from './car-interior.js'
import { apron, blower, face, outlet } from './car-drag-ends.js'

const { sin, cos, PI } = Math
const { smoothstep } = MathUtils
const shell = [
  // longitudinal position, half-width, hood, wing peak, belt
  [-2.315, 0.953, 0.809, 0.837, 0.762],
  [-2.226, 0.998, 0.826, 0.866, 0.788],
  [-2.051, 1.016, 0.837, 0.897, 0.801],
  [-1.875, 1.037, 0.844, 0.916, 0.808],
  [-1.405, 1.057, 0.867, 0.934, 0.819],
  [-1.036, 1.023, 0.881, 0.927, 0.816],
  [-0.745, 0.992, 0.888, 0.919, 0.807],
  [-0.203, 0.967, 0.898, 0.912, 0.792],
  [0.271, 0.972, 0.905, 0.925, 0.803],
  [0.521, 0.986, 0.914, 0.958, 0.821],
  [0.842, 1.043, 0.939, 1.029, 0.876],
  [1.173, 1.099, 0.957, 1.073, 0.895],
  [1.411, 1.108, 0.965, 1.069, 0.896],
  [1.791, 1.083, 0.976, 1.041, 0.889],
  [2.083, 1.037, 0.99, 1.02, 0.883],
  [2.254, 0.998, 0.995, 1.004, 0.87]
]
shell.doorRelief = 0.21
shell.flute = (z, t) => (0.011 - 0.005 * t) * Math.exp(-54 * (t - 0.135) ** 2)

// Crown, drip rail, bright belt, bottom of the window. The hidden first
// stations carry the common cockpit liner under the long steel bonnet.
const roof = [
  [-1.31, 0.783, 0.711, 0.841, 0.785],
  [-0.86, 0.846, 0.753, 0.868, 0.851],
  [-0.73, 0.913, 0.775, 0.878, 0.905],
  [-0.54, 1.061, 0.733, 0.873, 0.915],
  [-0.19, 1.342, 0.661, 0.861, 0.918],
  [-0.126, 1.381, 0.649, 0.858, 0.919],
  [-0.035, 1.399, 0.65, 0.856, 0.922],
  [0.42, 1.423, 0.654, 0.857, 0.94],
  [0.784, 1.406, 0.653, 0.867, 0.982],
  [0.919, 1.382, 0.644, 0.886, 1.006],
  [1.012, 1.329, 0.639, 0.898, 1.027],
  [1.446, 1.023, 0.684, 0.916, 1.043],
  [1.57, 0.941, 0.708, 0.918, 1.037]
]

function hardtop(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  const row = z => {
    const [h, w, b, sill] = profile(roof, z)
    const k = Math.min(1, Math.max(0.06, (h - sill) * 4))
    const dy = k * 0.046
    const a = (x, y) => p(x, y, z)
    return [
      a(0, h),
      a(w * 0.42, h - 0.003),
      a(w * 0.8, h - 0.011),
      a(w, h - 0.021),
      a(w + 0.044, h - 0.024 - 0.08 * dy),
      a(w + 0.071, h - 0.024 - 0.4 * dy),
      a(w + 0.083, h - 0.024 - dy),
      a(mix(w + 0.083, b, 0.42) + 0.012 * k, mix(h - 0.024 - dy, sill, 0.42)),
      a(b, sill),
      a(b + 0.016, sill - 0.028),
      a(b + 0.022, sill - 0.105)
    ]
  }
  const n = fine ? 15 : 6
  const front = range(n, -0.788, -0.143).map(row)
  const top = range(n, -0.143, 0.941).map(row)
  const rear = range(n, 0.941, 1.551).map(row)
  function skin(kind, rows, from, to, dye) {
    m.patch(
      kind,
      rows.map(r => loft(r.slice(from, to + 1), fine ? 2 : 1)),
      dye,
      true
    )
  }
  skin('canopy', front, 0, 3)
  skin('paint', top, 0, 6)
  skin('hatch', rear, 0, 3)
  for (const rows of [front, rear]) {
    skin('paint', rows, 3, 6)
    m.patch(
      'trim',
      rows.map(r => {
        const [x, y, z] = r[3]
        return [
          [x - 0.019 * s, y, z],
          [x, y + 0.008, z],
          [x + 0.023 * s, y + 0.001, z]
        ]
      }),
      black
    )
    m.patch(
      'trim',
      rows.map(r => {
        const [x, y, z] = r[3]
        return [
          [x - 0.005 * s, y + 0.008, z],
          [x, y + 0.013, z],
          [x + 0.012 * s, y + 0.007, z]
        ]
      }),
      silver
    )
  }
  for (const z of [-0.708, -0.143, 0.941, 1.482]) {
    const crossing = (t, dy) => loft(row(t).slice(0, 4), fine ? 2 : 1).map(([x, y, v]) => [x, y + dy, v])
    m.patch('trim', [crossing(z - 0.021, 0.003), crossing(z, 0.01), crossing(z + 0.021, 0.003)], black)
    m.patch('trim', [crossing(z - 0.01, 0.008), crossing(z, 0.014), crossing(z + 0.011, 0.007)], silver)
  }
  const outline = [...front.slice(0, -1), ...top, ...rear.slice(1)]
  skin('paint', outline, 8, 10)
  skin('canopy', front, 6, 8)
  skin('canopy', top, 6, 8)
  skin('paint', rear, 6, 8)
  // The wide sail panel kicks forward as the belt rises. Its leading
  // edge is bright metal, like the rain channel above the frameless door.
  const rearPillar = range(fine ? 12 : 5).map(t => {
    const z = mix(0.7, 0.941, t)
    const r = row(z)
    const edge = r[6].map((v, i) => mix(v, r[8][i], 1 - t ** 3))
    const push = (q, d) => [q[0] + s * d, q[1], q[2]]
    return [push(r[6], 0.01), push(edge, 0.021), push(r[8], 0.01)]
  })
  m.patch('paint', rearPillar)
  const drip = [...front.slice(1, -1), ...top, ...rear.slice(1, -1)]
  for (const index of [6, 8]) {
    const rail = drip.map(r => {
      const [x, y, z] = r[index]
      const a = (u, v) => [x + s * u, y + v, z]
      return [a(-0.008, 0.014), a(0.013, 0.012), a(0.022, 0.006), a(0.02, -0.009), a(-0.004, -0.018)]
    })
    m.patch(
      'trim',
      rail.map(r => r.slice(0, 4)),
      silver
    )
    m.patch(
      'trim',
      rail.map(r => r.slice(3)),
      black
    )
  }
  const rearWell = range(fine ? 12 : 5, 0.489, 1.55).map(z => {
    const [h, , b] = profile(roof, z)
    const [, centre, peak] = profile(shell, z)
    return [
      p(0, Math.min(h - 0.021, centre + 0.023), z),
      p(b * 0.57, centre + 0.019, z),
      p(b, peak - 0.009, z)
    ]
  })
  m.patch('trim', rearWell, black)
  // Polished diagonal cage tubes are visible through the rear screen.
  bar(m, p(0.54, 1.3, 0.729), p(-0.42, 1.005, 1.187), 0.019, steel)
  bar(m, p(0.54, 1.3, 0.729), p(0.633, 1.019, 1.263), 0.018, silver)
  if (fine) {
    const wiper = range(9).map(t => {
      const z = -0.681 + 0.078 * t
      const [h] = profile(roof, z)
      return [
        p(0.046 + 0.582 * t, h + 0.014 - 0.012 * t * t, z),
        p(0.046 + 0.582 * t, h + 0.023 - 0.012 * t * t, z + 0.013)
      ]
    })
    m.patch('trim', wiper, black)
  }
  if (s < 0) {
    // Tuck the leading edge of the shared dashboard below the steeper
    // screen. Keep the gauges, wheel and two bucket seats at stock height.
    const trim = m.batches.get('trim').points
    const start = trim.length
    interior(m, roof, -0.143, fine)
    for (let i = start; i < trim.length; i += 3) {
      const z = trim[i + 2]
      if (z < -0.43) trim[i + 1] = Math.min(trim[i + 1], profile(roof, z)[0] - 0.057 - 0.035 * trim[i] ** 2)
    }
  }
}

function flanks(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  const at = (z, t, d = 0) => doorPoint(section(z, s, shell, m.trike), t, d)
  const n = fine ? 22 : 8
  const sill = range(n, -0.964, m.trike ? 1.711 : 0.968)
  m.patch(
    'trim',
    sill.map(z => [at(z, 0.887, 0.002), at(z, 0.944, 0.032), at(z, 1, 0.049), at(z, 1, -0.127)]),
    deep
  )
  m.patch(
    'trim',
    sill.map(z => [at(z, 0.911, 0.024), at(z, 0.927, 0.033)]),
    silver
  )
  const contour = range(fine ? 41 : 17, -2.254, 2.207)
  m.patch(
    'trim',
    contour.map(z => [at(z, 0.042, 0.003), at(z, 0.058, 0.004)]),
    steel
  )
  if (fine) {
    for (const z of [-0.695, 0.534]) {
      const gap = range(14, 0, 0.849).map(t => {
        const x = z - Math.sign(z) * 0.09 * t ** 5
        return [at(x, t, 0.002), at(x + 0.008, t, 0.002)]
      })
      m.patch('trim', gap, deep)
    }
    m.patch(
      'trim',
      range(14, -0.65, 0.496).map(z => [at(z, 0.847, 0.002), at(z, 0.86, 0.002)]),
      deep
    )
    // Amber and red quarter markers with a polished frame.
    for (const z of [-2.086, 2.035]) {
      const marker = range(5, z - 0.089, z + 0.089)
      const lens = marker.map(t => [
        at(t, 0.277, 0.003),
        at(t, 0.291, 0.01),
        at(t, 0.336, 0.01),
        at(t, 0.346, 0.002)
      ])
      m.patch('trim', lens, steel)
      m.patch(
        'trim',
        marker.map(t => [at(t, 0.293, 0.013), at(t, 0.332, 0.013)]),
        z < 0 ? 0xffb506 : 0xd31a0e
      )
    }
    const sideSlots = [-0.918, -0.855, -0.792]
    for (const base of sideSlots) {
      const vent = range(7, 0, PI).map(q => {
        const t = 0.483 + 0.193 * cos(q)
        const z = base - 0.026 * cos(q)
        return [at(z + 0.029 * sin(q), t, 0.005), at(z, t, 0.013), at(z - 0.007 * sin(q), t, 0.001)]
      })
      m.patch(
        'trim',
        vent.map(r => r.slice(0, 2)),
        black
      )
      m.patch(
        'trim',
        vent.map(r => r.slice(1)),
        steel
      )
    }
    // Quarter-turn bonnet catches on steel washers.
    const catchRing = range(13, 0, tau).map(q => {
      const pt = (r, h) => p(0.408 + r * cos(q), 0.825 + h + 0.002 * sin(q), -2.119 + r * sin(q))
      return [
        pt(0.046, -0.02),
        pt(0.043, 0.003),
        pt(0.037, 0.006),
        pt(0.016, 0.006),
        pt(0.014, 0.016),
        pt(0, 0.017)
      ]
    })
    m.patch('trim', catchRing, silver)
    bar(m, p(0.391, 0.838, -2.137), p(0.444, 0.84, -2.086), 0.006, steel)
    // Recessed pull with a chrome tongue.
    const pull = range(9, 0.325, 0.491).map(z => {
      const d = Math.sin((PI * (z - 0.325)) / 0.166)
      return [
        at(z, 0.084, 0.006),
        at(z, 0.091, 0.015 + 0.012 * d),
        at(z, 0.116, 0.018 + 0.012 * d),
        at(z, 0.13, 0.002)
      ]
    })
    m.patch('trim', pull, silver)
    m.patch(
      'trim',
      range(8, 0.331, 0.483).map(z => [at(z, 0.095, 0.006), at(z, 0.15, 0.006)]),
      black
    )
  }
  // Compact bullet mirror with a polished surround and a darker lens.
  bar(m, p(0.924, 0.894, -0.498), p(1.028, 1.017, -0.471), 0.021, silver)
  const mirror = range(fine ? 22 : 9, 0, tau).map(q => {
    const a = (k, z) => p(1.056 + 0.089 * k * cos(q), 1.037 + 0.062 * k * sin(q), z)
    return [
      a(0, -0.612),
      a(0.65, -0.584),
      a(0.973, -0.509),
      a(1, -0.442),
      a(0.963, -0.423),
      a(0.847, -0.427),
      a(0.786, -0.438),
      a(0, -0.427)
    ]
  })
  m.patch(
    'paint',
    mirror.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    mirror.map(r => r.slice(3, 6)),
    silver
  )
  m.patch(
    'trim',
    mirror.map(r => r.slice(5)),
    0x85abbd
  )
}

function body(m, s, fine, skin) {
  hardtop(m, s, fine)
  flanks(m, s, fine)
  face(m, s, fine, skin[0], false)
  face(m, s, fine, skin.at(-1), true)
  if (s < 0) blower(m, fine)
}

function aero(m, style, fine) {
  if (style === 'clean') return
  for (const side of [-1, 1]) {
    const lip = range(fine ? 20 : 10, 0, 0.936).map(x => {
      const z = 2.254 - 0.086 * x ** 3.8
      const h = 1.093 - 0.093 * smoothstep(x, 0.69, 0.95)
      const p = (y, d) => [side * x, h + y, z + d]
      return [
        p(-0.136, -0.151),
        p(-0.021, -0.019),
        p(0, 0.015),
        p(-0.009, 0.031),
        p(-0.023, 0.029),
        p(-0.11, 0.003),
        p(-0.15, -0.039)
      ]
    })
    m.patch(
      'paint',
      lip.map(r => r.slice(0, 3))
    )
    m.patch(
      'weave',
      lip.map(r => r.slice(2))
    )
    m.patch('trim', [lip.at(-1), lip.at(-1).map(() => lip.at(-1)[0])], deep)
    if (style === 'fin') {
      const at = (z, h) => [side * (0.812 + (h - 1) * 0.24), h, z]
      m.solid(
        'paint',
        [at(1.525, 0.926), at(1.787, 1.064), at(2.14, 1.386), at(2.236, 1.377), at(2.118, 0.921)],
        [0.041 * side, 0, 0]
      )
    }
  }
}

// Deep-dish slotted mags. Rounded windows open up through the pressed
// centre. The rear of the turned edge clears the caliper at -30 mm.
function spokes(m, polar, traffic) {
  const count = 5,
    half = PI / count
  const detailed = !traffic
  for (let i = 0; i < count; i++) {
    const axis = (i * tau) / count
    const row = (r, x, w) => {
      const a = (t, d) => polar(x + d, r, axis + w * t)
      if (traffic) return [a(-1, 0), a(1, 0)]
      return [a(-1, -0.013), a(-1, -0.005), a(-0.91, 0), a(0, 0.003), a(0.91, 0), a(1, -0.005), a(1, -0.013)]
    }
    if (traffic === 'far') {
      m.rim([row(0.061, 0.002, half), row(0.264, -0.01, 0.291)], silver, 1.1)
      continue
    }
    const centre = [
      row(0.062, -0.006, half),
      row(0.099, 0.001, half),
      row(0.113, -0.001, 0.381),
      row(0.139, -0.004, 0.257),
      row(0.172, -0.009, 0.216),
      row(0.213, -0.012, 0.211),
      row(0.225, -0.013, 0.244),
      row(0.233, -0.013, 0.367),
      row(0.235, -0.013, half)
    ]
    if (!detailed) {
      m.rim([centre[0], centre[2], centre[4], centre[6], centre[8]], silver, 1.1)
      continue
    }
    m.rim(
      centre.map(r => r.slice(2, 5)),
      0xcbd3d7,
      0.9
    )
    for (const side of [0, 4]) {
      const edge = side === 0 ? 0 : 5
      m.patch(
        'trim',
        centre.map(r => r.slice(edge, edge + 2)),
        steel
      )
      const line = side === 0 ? 1 : 4
      m.rim(
        centre.map(r => r.slice(line, line + 2)),
        silver,
        1.23
      )
    }
    // Two recessed socket-head fasteners per window.
    for (const offset of [-0.22, 0.22]) {
      const rivet = range(7, 0, tau).map(q => {
        const p = (r, x) => polar(x, 0.259 + r * cos(q), axis + offset + (r / 0.259) * sin(q))
        return [p(0.012, 0.001), p(0.011, 0.009), p(0.005, 0.009), p(0.004, 0.005), p(0, 0.005)]
      })
      m.patch(
        'trim',
        rivet.map(r => r.slice(0, 3)),
        0xe2ad4d
      )
      m.patch(
        'trim',
        rivet.map(r => r.slice(2)),
        deep
      )
    }
  }
  if (traffic === 'far') return
  const lip = range(detailed ? 50 : 20, 0, tau).map(a => [
    polar(-0.014, 0.22, a),
    polar(-0.013, 0.233, a),
    polar(-0.025, 0.24, a),
    polar(-0.024, 0.249, a),
    polar(0.003, 0.251, a),
    polar(0.003, 0.267, a),
    polar(-0.012, 0.27, a),
    polar(0.004, 0.278, a),
    polar(0, 0.289, a)
  ])
  if (!detailed)
    m.rim(
      lip.map(r => [r[0], r[4], r[8]]),
      silver,
      1.19
    )
  else {
    m.patch(
      'trim',
      lip.map(r => r.slice(0, 5)),
      deep
    )
    m.rim(
      lip.map(r => r.slice(4, 6)),
      0x34373c,
      0.31
    )
    m.patch(
      'trim',
      lip.map(r => r.slice(5)),
      silver
    )
  }
}

export const drag = {
  profile: shell,
  roof,
  bow: 0.071,
  stern: 0.086,
  square: true,
  shadowWing: { wing: [1.95, 1.247, 0.311], fin: [1.389, 0.911, 0.061], sport: [1.093, 0.903, 0.075] },
  apron,
  body,
  aero,
  trikeSpan: 0.68,
  spokes,
  printHeight: 0.523,
  decal: 'none',
  stripes: [
    [0.045, 0.215],
    [0.226, 0.238]
  ],
  outlet
}
