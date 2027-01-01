import { MathUtils } from 'three'
import { flank } from './car-touring-shell.js'
import { black, carbon, deep, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'

export const outlet = {
  banks: [0.611],
  y: 0.258,
  z: 2.332,
  width: 1.16,
  height: 0.985,
  plate: [0.468, 2.336],
  glow: [0.734, 2.314]
}

// One swept return runs from the bonnet into the bumper and tucks in
// under the diffuser. Share exact end points with the flanks on each row.
function end(m, s, fine, row, skin, rear) {
  const root = Math.abs(row.z)
  const p = (x, y, z) => [s * x, y, rear ? z : -z]
  const map = rear
    ? [
        [0.883, 0.849, 2.278],
        [0.862, 0.819, 2.258],
        [0.829, 0.821, 2.236],
        [0.615, 0.838, 2.24],
        [0.597, 0.851, 2.275],
        [0.586, 0.867, 2.299],
        [0.562, 0.87, 2.305],
        [0.551, 0.87, 2.302],
        [0.535, 0.871, 2.304],
        [0.519, 0.871, 2.313],
        [0.453, 0.862, 2.318],
        [0.393, 0.854, 2.308],
        [0.358, 0.838, 2.29],
        [0.342, 0.828, 2.261],
        [0.288, 0.816, 2.222],
        [0.189, 0.804, 2.217],
        [0.152, 0.788, 2.205]
      ]
    : [
        [0.714, 0.84, 2.322],
        [0.701, 0.839, 2.299],
        [0.67, 0.841, 2.271],
        [0.521, 0.854, 2.267],
        [0.504, 0.873, 2.333],
        [0.491, 0.888, 2.357],
        [0.463, 0.889, 2.365],
        [0.453, 0.889, 2.361],
        [0.435, 0.887, 2.359],
        [0.421, 0.888, 2.365],
        [0.406, 0.888, 2.357],
        [0.394, 0.87, 2.306],
        [0.372, 0.848, 2.262],
        [0.231, 0.847, 2.272],
        [0.187, 0.873, 2.363],
        [0.17, 0.888, 2.381],
        [0.141, 0.884, 2.386]
      ]
  const rows = range(fine ? 27 : 10).map(t =>
    map.map(([y, w, z], i) => {
      const crown = (rear ? 0.008 : 0.012) * Math.sin(t * Math.PI * 0.871)
      const hollow = rear && i > 7 ? 0.021 * MathUtils.smoothstep(t, 0.282, 0.43) : 0
      return p(t * w, y + crown, z + hollow)
    })
  )
  const outer = rows.at(-1)
  const edge = outer.map(([, y], i) => {
    if (i === 0) return row.deck.at(-1)
    if (i === 16) return row.side.at(-1)
    return flank([row], row.z, mix(0.159, row.h, (y - outer.at(-1)[1]) / (outer[0][1] - outer.at(-1)[1])))
  })
  const corner = range(fine ? 7 : 3)
    .slice(1)
    .map(t =>
      outer.map((point, i) => {
        const target = edge[i]
        const control = [
          s * (Math.max(Math.abs(target[0]), Math.abs(point[0])) + 0.025),
          mix(point[1], target[1], 0.17),
          mix(point[2], row.z, 0.26)
        ]
        if ((i > 1 && i < 4) || (!rear && i > 10 && i < 14)) control[2] = point[2]
        return point.map((v, j) => mix(mix(v, control[j], t), mix(control[j], target[j], t), t))
      })
    )
  const span = rows.concat(corner)
  function panel(a, b, kind = 'paint', tint = deep) {
    m.patch(
      kind,
      span.map(r => r.slice(a, b + 1)),
      tint,
      true
    )
  }
  const top = row.deck.map(([x, y]) => {
    const t = Math.abs(x) / row.w
    const dz = (rear ? 0.021 : 0.009) * (1 - t ** 5)
    return p(Math.abs(x), y - 0.004 * (1 - t ** 3), root + dz)
  })
  m.patch('paint', [row.deck, top])
  m.bridge(
    top,
    span.map(r => r[0])
  )
  panel(0, 2)
  panel(2, 3, 'glass')
  panel(3, 6)
  panel(6, 9, 'trim')
  panel(9, rear ? 13 : 12)
  panel(rear ? 13 : 12, rear ? 16 : 13, 'trim', black)
  if (!rear) panel(13, 16)
  // The lower moulding follows the valance all the way back to the
  // wheel liner. Turn the edge under the carbon plate to hide the join.
  const turn = skin.filter(r => (rear ? r.z > 1.846 : r.z < -1.841))
  if (rear) turn.reverse()
  const lower = span.map(r => r.at(-1)).concat(turn.slice(1).map(r => r.side.at(-1)))
  m.patch(
    'weave',
    lower.map(([x, y, z]) => [
      [x, y, z],
      [x * 1.004, 0.143, z],
      [x * 1.007, 0.121, z],
      [x * 0.872, 0.116, z]
    ])
  )
  // One wrapped splitter on each end. The crown follows the corners
  // into a short winglet and the return closes against the wheel arch.
  const sections = range(fine ? 21 : 8).map(t => {
    const x = t * (rear ? 0.771 : 0.859)
    const z = rear ? 2.349 - 0.017 * t ** 4 : 2.476 - 0.013 * t ** 5
    return [x, z, 0, 1]
  })
  const outerArc = rear
    ? [
        [0.816, 2.328, 0.2, 0.998],
        [0.853, 2.294, 0.408, 0.885],
        [0.886, 2.266, 0.652, 0.734],
        [0.91, 2.238, 0.79, 0.521],
        [0.937, 2.183, 0.914, 0.312],
        [0.978, 2.067, 0.978, 0.223],
        [1.016, 1.962, 0.99, 0.11],
        [1.036, 1.892, 1, 0],
        [1.039, 1.853, 1, 0]
      ]
    : [
        [0.909, 2.45, 0.222, 0.969],
        [0.946, 2.411, 0.422, 0.877],
        [0.971, 2.357, 0.694, 0.722],
        [0.989, 2.274, 0.848, 0.533],
        [0.998, 2.139, 0.934, 0.311],
        [1.013, 1.987, 0.983, 0.119],
        [1.024, 1.888, 1, 0],
        [1.021, 1.845, 1, 0]
      ]
  const lip = sections.concat(outerArc).map(([x, z, dx, dz]) => {
    const a = (w, y) => p(x - w * dx, y, z - w * dz)
    const h = rear ? 0.136 : 0.124
    return [
      a(0.238, h),
      a(0.052, h + 0.005),
      a(0.014, h + 0.004),
      a(0.003, h),
      a(0, h - 0.007),
      a(0, h - 0.024),
      a(0.007, h - 0.029),
      a(0.238, h - 0.029),
      a(0.238, h)
    ]
  })
  m.patch('weave', fine ? lip : lip.map(r => [r[0], r[3], r[5], r[7], r[8]]))
  const cap = lip.at(-1)
  m.patch('weave', [cap, cap.map(() => cap[0])])
  if (fine)
    m.patch(
      'trim',
      lip.map(r => [r[3], r[4]].map(([x, y, z]) => [x * 1.0004, y + 0.0007, z])),
      steel
    )

  return p
}

function eye(m, p, fine, x, y, z) {
  // One red forged loop projects through a slot in the bumper.
  const arc = range(fine ? 22 : 9, 0, tau)
  const ring = (q, r, d) => p(x + r * Math.sin(q), y + r * Math.cos(q), z + d)
  m.patch(
    'trim',
    arc.map(q => [
      ring(q, 0.044, -0.014),
      ring(q, 0.044, 0),
      ring(q, 0.03, 0.004),
      ring(q, 0.029, -0.014),
      ring(q, 0.044, -0.014)
    ]),
    0xe42511
  )
  bar(m, p(x, y + 0.035, z + 0.002), p(x, y + 0.045, z - 0.114), 0.012, 0xe42511)
}

// A small enamel badge with a swept T. Both castings share the same
// profile, mirrored across the grille and the smoked centre panel.
function crest(m, p, y, z) {
  const trim = (u, v, h) => p(u, y + v, z + h)
  m.patch(
    'trim',
    [
      [trim(0, -0.054, 0), trim(0.045, -0.034, 0), trim(0.078, 0.042, 0)],
      [trim(0, -0.049, 0.01), trim(0.039, -0.03, 0.01), trim(0.068, 0.036, 0.01)]
    ],
    silver
  )
  m.patch(
    'trim',
    [
      [trim(0, -0.049, 0.01), trim(0.039, -0.03, 0.01), trim(0.068, 0.036, 0.01)],
      [trim(0, 0.036, 0.01), trim(0, 0.036, 0.01), trim(0, 0.036, 0.01)]
    ],
    black
  )
  m.patch(
    'trim',
    [
      [trim(0, 0.011, 0.014), trim(0.046, 0.016, 0.014)],
      [trim(0, 0.027, 0.014), trim(0.052, 0.027, 0.014)]
    ],
    silver
  )
  m.patch(
    'trim',
    [
      [trim(0, -0.033, 0.014), trim(0.006, -0.028, 0.014)],
      [trim(0, 0.012, 0.014), trim(0.012, 0.012, 0.014)]
    ],
    0xec2713
  )
}

function headlamp(m, p, fine, x, rad) {
  const ring = (q, r, z) => p(x + Math.sin(q) * rad * r, 0.612 + Math.cos(q) * rad * r, z)
  const arcs = range(fine ? 36 : 10, 0, tau)
  const band = (finish, color, rows) =>
    m.patch(
      finish,
      arcs.map(q => rows.map(([r, z]) => ring(q, r, z))),
      color
    )
  band('trim', black, [
    [1.08, 2.264],
    [1, 2.326],
    [0.938, 2.329]
  ])
  band('trim', silver, [
    [0.938, 2.329],
    [0.854, 2.33],
    [0.686, 2.336]
  ])
  band('glass', null, [
    [0.686, 2.336],
    [0.537, 2.321],
    [0, 2.329]
  ])
  band('light', null, [
    [0.784, 2.338],
    [0.647, 2.339]
  ])
  band('light', null, [
    [0.432, 2.329],
    [0, 2.337]
  ])
  if (fine) {
    for (const q of range(8, 0, tau).slice(1))
      m.patch(
        'trim',
        [q, q + 0.075].map(a => [ring(a, 0.938, 2.33), ring(a, 0.743, 2.321)]),
        steel
      )
  }
}

// Ribbed amber side light in a rolled rubber gasket. Round the corner
// of its housing into the wing along with the wrap of the lamp panel.
function indicator(m, p, fine, rear) {
  const point = (a, r, h) => {
    const u = Math.sin(a),
      v = Math.cos(a)
    const x = r * u * Math.pow(1 + v * v, 0.86),
      y = r * v * Math.pow(1 + u * u, 0.86)
    const z = (rear ? 2.266 : 2.317) + h
    return p(
      (rear ? 0.856 : 0.862) + 0.031 * x,
      (rear ? 0.727 : 0.609) + 0.072 * y,
      z - 0.016 * x * x - 0.007 * x
    )
  }
  const lens = range(fine ? 30 : 10, 0, tau).map(a => [
    point(a, 1.26, -0.059),
    point(a, 1.18, 0.009),
    point(a, 1.09, 0.014),
    point(a, 1, 0.014),
    point(a, 0.923, 0.02),
    point(a, 0.674, 0.024),
    point(a, 0, 0.027)
  ])
  m.patch(
    'trim',
    lens.map(r => r.slice(0, 4)),
    black
  )
  m.patch(
    'trim',
    lens.map(r => r.slice(3)),
    0xf5740c
  )
  if (fine)
    for (const v of range(6, -0.764, 0.764)) {
      const ribs = range(7, -0.742, 0.742).map(x =>
        [0, 0.0032].map(d =>
          p(
            (rear ? 0.856 : 0.862) + x * 0.031,
            (rear ? 0.727 : 0.609) + 0.072 * v + d,
            (rear ? 2.266 : 2.317) + 0.029 - 0.017 * x * x - 0.007 * x - 0.004 * v * v
          )
        )
      )
      m.patch('trim', ribs, 0xa74909)
    }
}

export function fascia(m, s, fine, row, edge) {
  const p = end(m, s, fine, row, edge, false)
  const stations = range(fine ? 18 : 7)
  // Black, full-width grille and rectangular sealed beam housings.
  m.patch(
    'glass',
    stations.map(u => [p(0.845 * u, 0.705, 2.294), p(0.851 * u, 0.516, 2.285)])
  )
  m.patch(
    'trim',
    stations.map(u => [
      p(0.829 * u, 0.715, 2.309),
      p(0.832 * u, 0.707, 2.328),
      p(0.835 * u, 0.702, 2.329),
      p(0.836 * u, 0.699, 2.27)
    ]),
    deep
  )
  for (const x of [0.437, 0.817]) {
    m.patch(
      'trim',
      [0.516, 0.706].map(y => [
        p(x - 0.018, y, 2.281),
        p(x - 0.01, y, 2.327),
        p(x + 0.006, y, 2.328),
        p(x + 0.013, y, 2.282)
      ]),
      deep
    )
  }
  for (const y of range(fine ? 6 : 3, 0.523, 0.674)) {
    const face = range(fine ? 7 : 3, 0, 0.438)
    m.patch(
      'trim',
      face.map(x => [p(x, y, 2.284), p(x, y + 0.005, 2.327), p(x, y + 0.012, 2.327), p(x, y + 0.018, 2.285)]),
      deep
    )
    if (fine)
      m.patch(
        'trim',
        face.map(x => [p(x, y + 0.006, 2.328), p(x, y + 0.009, 2.328)]),
        steel
      )
  }
  crest(m, p, 0.612, 2.329)
  headlamp(m, p, fine, 0.536, 0.074)
  headlamp(m, p, fine, 0.712, 0.088)
  indicator(m, p, fine, false)
  // Central charge cooler and two outboard brake ducts. Splay the
  // divider towards the floor to leave a visible return on both sides.
  const divider = range(fine ? 8 : 3).map(t => {
    const x = 0.511 + t * 0.054,
      y = mix(0.428, 0.147, t)
    return [
      p(x - 0.037, y, 2.248),
      p(x, y, 2.35),
      p(x + 0.022, y, 2.367),
      p(x + 0.078, y, 2.369),
      p(x + 0.097, y, 2.355),
      p(x + 0.126, y, 2.264)
    ]
  })
  m.patch('paint', divider)

  m.patch(
    'paint',
    range(fine ? 9 : 4, 0.156, 0.415).map(y => [
      p(0.829, y, 2.265),
      p(0.852, y, 2.326),
      p(0.87, y, 2.354),
      p(0.888, y, 2.342),
      p(0.898, y, 2.293),
      p(0.886, y, 2.264)
    ])
  )
  m.patch(
    'trim',
    range(8, 0, 0.526).map(x => [p(x, 0.183, 2.276), p(x, 0.407, 2.276)]),
    steel
  )
  for (const y of range(fine ? 12 : 4, 0.199, 0.383))
    m.patch(
      'trim',
      range(fine ? 10 : 3, 0, 0.503).map(x => [
        p(x, y, 2.277),
        p(x, y + 0.003, 2.282),
        p(x, y + 0.008, 2.282)
      ]),
      deep
    )
  for (const x of [0.122, 0.371])
    m.patch(
      'trim',
      [0.184, 0.408].map(y => [
        p(x, y, 2.281),
        p(x + 0.003, y, 2.303),
        p(x + 0.012, y, 2.304),
        p(x + 0.015, y, 2.281)
      ]),
      carbon
    )
  const intake = range(fine ? 32 : 8, 0, tau)
  const duct = (q, r, z) => p(0.746 + r * Math.sin(q), 0.292 + r * Math.cos(q), z)
  m.patch(
    'trim',
    intake.map(q => [
      duct(q, 0.097, 2.265),
      duct(q, 0.094, 2.344),
      duct(q, 0.089, 2.365),
      duct(q, 0.083, 2.367),
      duct(q, 0.075, 2.357),
      duct(q, 0.064, 2.321)
    ]),
    carbon
  )
  m.patch(
    'trim',
    intake.map(q => [duct(q, 0.064, 2.321), duct(q, 0, 2.319)]),
    black
  )
  if (fine) {
    bar(m, p(0.436, 0.409, 2.337), p(0.503, 0.112, 2.454), 0.008, silver)
    bar(m, p(0.491, 0.169, 2.432), p(0.498, 0.132, 2.448), 0.013, steel)
  }
  if (s > 0) eye(m, p, fine, 0.318, 0.379, 2.415)
}

function signal(m, p, fine, x, radius) {
  const arc = range(fine ? 40 : 12, 0, tau)
  const ring = (q, r, z) => p(x + Math.sin(q) * radius * r, 0.734 + Math.cos(q) * radius * r, z)
  const band = (finish, tint, rows) =>
    m.patch(
      finish,
      arc.map(q => rows.map(([r, z]) => ring(q, r, z))),
      tint
    )
  band('trim', deep, [
    [1.066, 2.263],
    [1, 2.292],
    [0.905, 2.294],
    [0.836, 2.289]
  ])
  band('trim', 0x7d0914, [
    [0.908, 2.292],
    [0.731, 2.291],
    [0.532, 2.281],
    [0, 2.285]
  ])
  band('lamp', null, [
    [0.856, 2.295],
    [0.795, 2.3],
    [0.743, 2.302],
    [0.676, 2.299],
    [0.636, 2.292]
  ])
  band('trim', 0x2e0911, [
    [0.572, 2.288],
    [0.488, 2.292],
    [0.43, 2.293],
    [0, 2.296]
  ])
  if (fine) {
    band('trim', 0x8d1723, [
      [0.383, 2.295],
      [0.307, 2.303],
      [0.28, 2.303],
      [0.206, 2.296]
    ])
    for (const q of range(16, 0, tau).slice(1))
      m.patch(
        'trim',
        [q, q + 0.027].map(a => [ring(a, 0.901, 2.304), ring(a, 0.621, 2.304)]),
        0x8d1114
      )
  }
}

export function tail(m, s, fine, row, edge) {
  const p = end(m, s, fine, row, edge, true)
  const stations = range(fine ? 19 : 7, 0, 0.829)
  m.patch(
    'glass',
    stations.map(x => [p(x, 0.848, 2.259), p(x, 0.622, 2.265)])
  )
  crest(m, p, 0.699, 2.267)
  signal(m, p, fine, 0.711, 0.11)
  signal(m, p, fine, 0.474, 0.097)
  m.patch(
    'lamp',
    range(fine ? 9 : 3, 0, 0.226).map(x => [p(x, 0.803, 2.27), p(x, 0.78, 2.272)])
  )
  indicator(m, p, fine, true)
  m.patch(
    'trim',
    [0, 0.228].map(x => [p(x, 0.546, 2.332), p(x, 0.386, 2.332)]),
    deep
  )
  m.patch(
    'weave',
    stations.map(x => [p(x, 0.355, 2.234), p(x, 0.146, 2.222)])
  )
  if (s < 0) eye(m, p, fine, 0.381, 0.303, 2.354)
}

export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    for (const x of [0.073, 0.249, 0.422, 0.753])
      m.solid(
        'weave',
        [
          p(x, 0.135, 1.956),
          p(x, 0.146, 2.225 - 0.17 * x ** 4),
          p(x, 0.115, 2.344 - 0.222 * x ** 4),
          p(x, 0.081, 2.304 - 0.222 * x ** 4),
          p(x, 0.095, 2.017)
        ],
        [s * 0.013, 0, 0]
      )
    const angle = range(fine ? 26 : 9, 0, tau)
    const pipe = (q, r, z) => p(outlet.banks[0] + Math.sin(q) * r, outlet.y + Math.cos(q) * r, z)
    const band = (color, rows) =>
      m.patch(
        'trim',
        angle.map(q => rows.map(([r, z]) => pipe(q, r, z))),
        color
      )
    band(black, [
      [0.105, 2.18],
      [0.099, 2.247],
      [0.071, 2.262]
    ])
    band(steel, [
      [0.071, 2.243],
      [0.077, 2.271],
      [0.077, 2.319]
    ])
    band(0x5785b5, [
      [0.077, 2.319],
      [0.077, 2.327]
    ])
    band(silver, [
      [0.077, 2.327],
      [0.075, 2.332],
      [0.067, 2.332],
      [0.066, 2.328]
    ])
    band(black, [
      [0.066, 2.328],
      [0.063, 2.263],
      [0, 2.261]
    ])
  }
}
