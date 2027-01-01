import { black, carbon, deckRail, deep, doorPoint, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'

export const outlet = {
  banks: [0.611],
  y: 0.258,
  z: 2.332,
  width: 1.16,
  height: 0.985,
  plate: [0.468, 2.309],
  glow: [0.734, 2.314]
}

// The fronts of the lamps and the intake lips turn around the same plan
// radius as their housings. The exhaust shrouds use final-space stations.
function end(m, s, fine, row, rear) {
  const deck = deckRail(row, fine)
  const p = (x, y, z) => [s * x, y, rear ? z : -z]
  const arc = range(fine ? 24 : 10)
  const h = rear ? 0.872 : 0.739
  const root = rear ? 2.254 : 2.315
  const lip = deck.map(([x]) => p(Math.abs(x), h, root + 0.008))
  m.patch('paint', [deck, deck.map(([x, y]) => p(Math.abs(x), y - 0.016, root + 0.012)), lip])
  const back = arc.map(t => [
    p(t * row.w, h, root + 0.008),
    p(t * row.w, h - 0.016, root - 0.061),
    p(t * (row.w - 0.066), 0.142, root - 0.083)
  ])
  m.patch('trim', back, black)
  const side = range(fine ? 7 : 4).map(t => {
    const a = doorPoint(row, t)
    const y = mix(h, 0.135, t)
    return [
      a,
      p(row.w - 0.024 * t, y, root + 0.014),
      p(row.w - 0.051 - 0.024 * t, y, root + 0.004),
      p(row.w - 0.064, y, root - 0.077)
    ]
  })
  m.patch('paint', side)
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
  const ring = (q, r, z) => p(x + Math.sin(q) * rad * r, 0.631 + Math.cos(q) * rad * r, z)
  const arcs = range(fine ? 21 : 9, 0, tau)
  const band = (finish, color, rows) =>
    m.patch(
      finish,
      arcs.map(q => rows.map(([r, z]) => ring(q, r, z))),
      color
    )
  band('trim', black, [
    [1.08, 2.274],
    [1, 2.326],
    [0.938, 2.329]
  ])
  band('trim', silver, [
    [0.938, 2.329],
    [0.854, 2.33],
    [0.686, 2.309]
  ])
  band('glass', null, [
    [0.686, 2.309],
    [0.537, 2.321],
    [0, 2.329]
  ])
  band('light', null, [
    [0.69, 2.318],
    [0.584, 2.323]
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

export function fascia(m, s, fine, row, edge) {
  const p = end(m, s, fine, row, false)
  const stations = range(fine ? 22 : 10)
  // Black, full-width grille and rectangular sealed beam housings.
  m.patch(
    'glass',
    stations.map(u => [p(0.885 * u, 0.733, 2.294), p(0.885 * u, 0.528, 2.285)])
  )
  m.patch(
    'trim',
    stations.map(u => [p(0.896 * u, 0.741, 2.321), p(0.884 * u, 0.718, 2.322), p(0.884 * u, 0.716, 2.27)]),
    deep
  )
  for (const x of [0.453, 0.814]) {
    m.patch(
      'trim',
      [0.516, 0.731].map(y => [
        p(x - 0.018, y, 2.281),
        p(x - 0.01, y, 2.327),
        p(x + 0.006, y, 2.328),
        p(x + 0.013, y, 2.282)
      ]),
      deep
    )
  }
  for (const y of range(fine ? 5 : 2, 0.545, 0.705)) {
    const face = range(fine ? 7 : 3, 0, 0.454)
    m.patch(
      'trim',
      face.map(x => [p(x, y, 2.284), p(x, y + 0.005, 2.327), p(x, y + 0.012, 2.327), p(x, y + 0.022, 2.285)]),
      carbon
    )
    if (fine)
      m.patch(
        'trim',
        face.map(x => [p(x, y + 0.006, 2.328), p(x, y + 0.009, 2.328)]),
        steel
      )
  }
  crest(m, p, 0.635, 2.329)
  headlamp(m, p, fine, 0.551, 0.073)
  headlamp(m, p, fine, 0.721, 0.084)
  m.patch(
    'trim',
    range(fine ? 8 : 3, 0.539, 0.71).map(y => [
      p(0.823, y, 2.294),
      p(0.828, y, 2.326),
      p(0.872, y, 2.331),
      p(0.901, y, 2.312)
    ]),
    0xfd8014
  )
  if (fine)
    for (const y of range(8, 0.547, 0.702))
      m.patch(
        'trim',
        [y, y + 0.003].map(v => [p(0.833, v, 2.328), p(0.875, v, 2.332)]),
        0x9e3910
      )
  // The continuous impact beam is wrapped in a separate bumper skin.
  const upper = stations.map(u => {
    const x = u * 0.918
    return [
      p(x, 0.532, 2.274),
      p(x, 0.532, 2.326),
      p(x, 0.518, 2.352),
      p(x, 0.474, 2.36),
      p(x, 0.465, 2.355),
      p(x, 0.434, 2.354),
      p(x, 0.423, 2.36),
      p(x, 0.41, 2.344),
      p(x, 0.395, 2.265)
    ]
  })
  m.patch(
    'paint',
    upper.map(r => r.slice(0, 5))
  )
  m.patch(
    'trim',
    upper.map(r => r.slice(4, 6)),
    deep
  )
  m.patch(
    'paint',
    upper.map(r => r.slice(5))
  )
  // The pressed end return seats directly against the impact beam.
  m.bridge(edge.slice(0, 4), upper.at(-1).slice(1, 5), v => -v[1])
  m.patch('trim', [edge.slice(3, 6), upper.at(-1).slice(4, 7)], deep)
  m.bridge(
    edge.slice(5, 11),
    [...upper.at(-1).slice(6, 8), p(0.926, 0.344, 2.371), p(0.926, 0.144, 2.371)],
    v => -v[1]
  )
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
  const lower = stations.map(u => {
    const x = 0.931 * u
    return [p(x, 0.188, 2.284), p(x, 0.174, 2.377), p(x, 0.153, 2.389), p(x, 0.122, 2.396), p(x, 0.12, 2.255)]
  })
  m.patch('paint', lower)
  m.patch(
    'paint',
    range(4, 0.144, 0.441).map(y => [
      p(0.844, y, 2.256),
      p(0.872, y, 2.353),
      p(0.926, y, 2.371),
      p(0.936, y, 2.302),
      p(0.918, y, 2.258)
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
  const intake = range(fine ? 18 : 8, 0, tau)
  const duct = (q, r, z) => p(0.746 + r * Math.sin(q), 0.292 + r * Math.cos(q), z)
  m.patch(
    'trim',
    intake.map(q => [
      duct(q, 0.102, 2.282),
      duct(q, 0.096, 2.342),
      duct(q, 0.085, 2.344),
      duct(q, 0.07, 2.28)
    ]),
    carbon
  )
  m.patch(
    'trim',
    intake.map(q => [duct(q, 0.07, 2.28), duct(q, 0, 2.278)]),
    black
  )
  m.patch(
    'weave',
    stations.map(t => {
      const x = 1.021 * t,
        z = 2.484 - 0.11 * t ** 6
      return [
        p(x, 0.142, 2.027),
        p(x, 0.119, z - 0.004),
        p(x, 0.111, z),
        p(x, 0.087, z - 0.005),
        p(x, 0.093, 2.016)
      ]
    })
  )
  if (fine) {
    bar(m, p(0.436, 0.409, 2.337), p(0.503, 0.112, 2.454), 0.008, silver)
    bar(m, p(0.491, 0.169, 2.432), p(0.498, 0.132, 2.448), 0.013, steel)
  }
  if (s > 0) eye(m, p, fine, 0.318, 0.379, 2.415)
}

function signal(m, p, fine, x, radius) {
  const arc = range(fine ? 32 : 12, 0, tau)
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
  const p = end(m, s, fine, row, true)
  const stations = range(fine ? 24 : 9, 0, 0.911)
  const boot = stations.map(x => [
    p(x, 0.878, 2.262),
    p(x, 0.857, 2.282),
    p(x, 0.838, 2.284),
    p(x, 0.831, 2.251)
  ])
  m.patch('paint', boot)
  m.patch(
    'glass',
    stations.map(x => [p(x, 0.843, 2.259), p(x, 0.592, 2.265)])
  )
  crest(m, p, 0.699, 2.267)
  signal(m, p, fine, 0.714, 0.114)
  signal(m, p, fine, 0.474, 0.1)
  m.patch(
    'lamp',
    range(fine ? 9 : 3, 0, 0.226).map(x => [p(x, 0.803, 2.27), p(x, 0.78, 2.272)])
  )
  m.patch(
    'trim',
    range(fine ? 6 : 2, 0.848, 0.894).map(x => [p(x, 0.794, 2.278), p(x, 0.654, 2.277)]),
    0xe4741f
  )
  const lower = stations.map(x => {
    const cut = Math.min(1, Math.max(0, (x - 0.247) / 0.062))
    const z = 2.3 + cut * 0.027
    return [
      p(x, 0.613, 2.191),
      p(x, 0.615, 2.279),
      p(x, 0.602, 2.3),
      p(x, 0.577, 2.308),
      p(x, 0.564, z),
      p(x, 0.384, z - 0.007),
      p(x, 0.358, z - 0.016),
      p(x, 0.342, 2.206)
    ]
  })
  m.bridge(edge.slice(0, 4), lower.at(-1).slice(0, 4), v => -v[1])
  m.patch('trim', [edge.slice(3, 5), lower.at(-1).slice(3, 5)], deep)
  m.bridge(
    edge.slice(4, 11),
    [...lower.at(-1).slice(4, 7), p(0.907, 0.36, 2.267), p(0.907, 0.179, 2.296)],
    v => -v[1]
  )
  m.patch(
    'paint',
    lower.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    lower.map(r => r.slice(3, 5)),
    black
  )
  m.patch(
    'paint',
    lower.map(r => r.slice(4))
  )
  m.patch(
    'trim',
    [0, 0.228].map(x => [p(x, 0.543, 2.303), p(x, 0.391, 2.305)]),
    deep
  )
  m.patch(
    'trim',
    stations.map(x => [p(x, 0.354, 2.237), p(x, 0.147, 2.236)]),
    deep
  )
  m.patch(
    'weave',
    [0.769, 0.829, 0.907].map(x => [p(x, 0.36, 2.267), p(x, 0.179, 2.296), p(x, 0.167, 2.245)])
  )
  if (s < 0) eye(m, p, fine, 0.381, 0.312, 2.354)
}

export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    const stations = range(fine ? 17 : 6, 0, 0.901)
    m.patch(
      'weave',
      stations.map(x => {
        const sweep = 0.109 * x ** 3
        return [
          p(x, 0.148, 1.891),
          p(x, 0.177, 2.289 - sweep),
          p(x, 0.166, 2.344 - sweep),
          p(x, 0.139, 2.344 - sweep),
          p(x, 0.114, 1.978)
        ]
      })
    )
    for (const x of [0.073, 0.249, 0.422, 0.77])
      m.solid(
        'weave',
        [p(x, 0.149, 1.956), p(x, 0.196, 2.302), p(x, 0.137, 2.358), p(x, 0.089, 2.082)],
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
