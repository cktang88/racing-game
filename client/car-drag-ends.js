import { black, deep, deckRail, doorPoint, lensTint, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'

const { sin, cos, PI } = Math
export const outlet = {
  banks: [0.597],
  y: 0.259,
  z: 2.36,
  width: 1.014,
  height: 1.014,
  plate: [0.566, 2.357],
  glow: [0.762, 2.361]
}

// A sealed beam and a return through the chromed housing. The rear uses
// the same pressed buckets with concentric stop and running lamp optics.
function head(m, p, x, y, rear, fine) {
  const r = rear ? 0.117 : 0.109
  const ring = range(fine ? 32 : 13, 0, tau)
  const a = (q, k, d) => p(x + cos(q) * k * r, y + sin(q) * k * r, d)
  const band = (kind, rows, tint) =>
    m.patch(
      kind,
      ring.map(q => rows.map(([k, d]) => a(q, k, d))),
      tint
    )
  band(
    'trim',
    [
      [1.12, 0.048],
      [1.03, 0.088],
      [0.94, 0.092],
      [0.73, 0.078],
      [0, 0.104]
    ],
    black
  )
  band(
    'trim',
    [
      [1.046, 0.086],
      [1.004, 0.102],
      [0.941, 0.107],
      [0.903, 0.092]
    ],
    silver
  )
  if (rear) {
    band('lamp', [
      [0.88, 0.092],
      [0.812, 0.107],
      [0.758, 0.111],
      [0.68, 0.112],
      [0.62, 0.102]
    ])
    band(
      'trim',
      [
        [0.63, 0.098],
        [0.34, 0.115],
        [0, 0.117]
      ],
      0x65101e
    )
    band('lamp', [
      [0.466, 0.113],
      [0.389, 0.117],
      [0.317, 0.116]
    ])
    if (fine)
      band(
        'canopy',
        [
          [0.911, 0.103],
          [0.78, 0.117],
          [0.47, 0.121],
          [0, 0.125]
        ],
        lensTint
      )
  } else {
    band('light', [
      [0.868, 0.091],
      [0.82, 0.104],
      [0.745, 0.106]
    ])
    band(
      'trim',
      [
        [0.723, 0.107],
        [0.512, 0.091],
        [0.413, 0.103]
      ],
      0x85abbd
    )
    band('light', [
      [0.447, 0.111],
      [0.314, 0.124],
      [0, 0.129]
    ])
    band(
      'trim',
      [
        [0.715, 0.108],
        [0.607, 0.106],
        [0.493, 0.102]
      ],
      silver
    )
    if (fine) {
      band('canopy', [
        [0.943, 0.105],
        [0.87, 0.114]
      ])
      for (let i = -2; i <= 2; i++) {
        const arc = range(6, 0, PI).map(t => {
          const z = 0.108 + sin(t) * 0.009
          const h = y + r * cos(t) * 0.68
          return [p(x + 0.025 * i, h, z), p(x + 0.025 * i + 0.0024, h, z)]
        })
        m.patch('trim', arc, steel)
      }
    }
  }
}

// Roll both ends of the body into the inset steel surround. A common
// cross-section keeps arch, waist and corners joined at both detail levels.
export function face(m, s, fine, row, rear) {
  const dir = rear ? 1 : -1
  const p = (x, h, d) => [s * x, h, row.z + dir * d]
  const w = row.w
  const top = rear ? 0.925 : 0.763
  const base = rear ? 0.483 : 0.451
  const end = w - 0.045
  const rail = deckRail(row, fine)
  const lid = rail.map(q => {
    const x = Math.abs(q[0])
    return [
      q,
      p(x * 0.996, mix(q[1], top, 0.23), 0.065),
      p(x * 0.992, mix(q[1], top, 0.55), 0.094),
      p(x * 0.98, top, 0.094),
      p(x * 0.975, top - 0.023, 0.08),
      p(x * 0.974, top - 0.042, 0.022)
    ]
  })
  m.patch('paint', lid)
  const levels = range(fine ? 7 : 4)
  const cheek = levels.map(t => {
    const outer = doorPoint(row, t)
    const x = Math.abs(outer[0])
    const y = outer[1]
    const curl = mix(w, x, 0.19)
    return [
      outer,
      p(mix(x, curl, 0.56), y, 0.045),
      p(curl - 0.007, y, 0.077),
      p(curl - 0.022, y, 0.092),
      p(curl - 0.045, y, 0.091),
      p(curl - 0.078, y, 0.032)
    ]
  })
  m.patch('paint', cheek)
  m.patch('paint', [lid.at(-1), cheek[0]])
  const section = range(fine ? 28 : 11, 0, end)
  const arch = (x, h, z) => p(x, h + 0.012 * (x / end) ** 4, z)
  const cross = (kind, profile, color, strip = section) =>
    m.patch(
      kind,
      strip.map(x => profile.map(([y, d]) => arch(x, y, d))),
      color
    )
  cross(
    'trim',
    [
      [top - 0.002, 0.035],
      [top, 0.048],
      [base, 0.047],
      [0.165, 0.018]
    ],
    black
  )
  cross('paint', [
    [base, 0.051],
    [base - 0.054, 0.067],
    [0.236, 0.033],
    [0.167, 0.01],
    [0.161, -0.166]
  ])
  cross(
    'trim',
    [
      [top - 0.012, 0.098],
      [top, 0.102],
      [top + 0.011, 0.094]
    ],
    silver
  )
  // Full-width polished bumper folds back around each corner.
  const beam = section.map(x => {
    const corner = 0.015 * (x / end) ** 8
    const a = (y, z) => arch(x, base + y, z - corner)
    return [
      a(0, 0.026),
      a(0.008, 0.087),
      a(-0.003, 0.127),
      a(-0.024, 0.144),
      a(-0.075, 0.142),
      a(-0.094, 0.127),
      a(-0.104, 0.066),
      a(-0.09, 0.016)
    ]
  })
  m.patch('trim', beam, silver)
  const tip = beam.at(-1)
  const sweep = [
    [0, 0, 0],
    [0.032, -0.014, 0.36],
    [0.048, -0.043, 0.78],
    [0.067, -0.108, 1],
    [0.088, -0.207, 1],
    [0.092, -0.261, 1],
    [0.058, -0.278, 1]
  ]
  m.patch(
    'trim',
    sweep.map(([dx, dz, turn]) =>
      tip.map(([x, y, z]) => {
        const inset = (dir * (z - row.z) - 0.128) * turn
        return [x + s * (dx + 0.53 * inset), y, z + dir * (dz - inset)]
      })
    ),
    silver
  )
  m.patch(
    'paint',
    cheek.map(edge => [edge.at(-1), p(end - 0.099, edge[0][1], 0.002)])
  )
  m.patch('trim', [cheek.at(-1), cheek.at(-1).map(() => p(end - 0.157, 0.155, -0.107))], black)
  if (fine) {
    const anchors = range(10, 0, tau)
    m.patch(
      'trim',
      anchors.map(a => [
        p(0.51 + 0.014 * sin(a), base - 0.046 + 0.014 * cos(a), 0.143),
        p(0.51 + 0.009 * sin(a), base - 0.046 + 0.009 * cos(a), 0.148),
        p(0.51, base - 0.046, 0.15)
      ]),
      silver
    )
  }
  if (fine) {
    m.patch(
      'trim',
      beam.map(r => [r[3], [r[3][0], r[3][1] - 0.009, r[3][2] + 0.002 * dir]]),
      steel
    )
    // Rubber overriders sit below the inner pair of lights.
    const stop = [0.348, 0.359, 0.388, 0.399].map(x => {
      const z = x === 0.348 || x === 0.399 ? 0.142 : 0.156
      return [
        p(x, base + 0.04, 0.049),
        p(x, base + 0.024, z),
        p(x, base - 0.112, z),
        p(x, base - 0.152, 0.051)
      ]
    })
    m.patch('trim', stop, deep)
    for (const edge of [stop[0], stop.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], deep)
  }
  if (!rear) {
    const centre = range(fine ? 9 : 4, 0, 0.425)
    for (const y of range(fine ? 9 : 4, base + 0.027, top - 0.036))
      cross(
        'trim',
        [
          [y, 0.068],
          [y + 0.006, 0.088],
          [y + 0.012, 0.064]
        ],
        steel,
        centre
      )
    cross(
      'trim',
      [
        [0.594, 0.094],
        [0.606, 0.102],
        [0.614, 0.092]
      ],
      silver,
      centre
    )
    cross(
      'trim',
      [
        [0.331, 0.078],
        [0.212, 0.074]
      ],
      black,
      range(10, 0, 0.541)
    )
    cross(
      'trim',
      [
        [0.307, 0.082],
        [0.311, 0.085],
        [0.321, 0.08]
      ],
      steel,
      centre
    )
    const marker = range(5, 0.641, 0.818)
    cross(
      'trim',
      [
        [0.315, 0.063],
        [0.305, 0.098],
        [0.244, 0.1],
        [0.233, 0.063]
      ],
      silver,
      marker
    )
    cross(
      'trim',
      [
        [0.299, 0.103],
        [0.255, 0.103]
      ],
      0xffb506,
      range(5, 0.65, 0.809)
    )
    for (const y of [0.282, 0.255, 0.228])
      cross(
        'trim',
        [
          [y, 0.077],
          [y + 0.004, 0.09],
          [y + 0.009, 0.08]
        ],
        0x34373c,
        range(10, 0, 0.54)
      )
    cross('weave', [
      [0.178, 0.025],
      [0.151, 0.131],
      [0.122, 0.137],
      [0.129, -0.113]
    ])
    cross(
      'trim',
      [
        [0.153, 0.131],
        [0.132, 0.14],
        [0.12, 0.129]
      ],
      black
    )
    if (fine) {
      bar(m, p(0.55, 0.336, 0.078), p(0.599, 0.159, 0.114), 0.007, silver)
      const peg = range(9, 0, tau)
      for (const y of range(6, 0.552, 0.667))
        cross(
          'trim',
          [
            [y, 0.082],
            [y + 0.016, 0.047]
          ],
          deep,
          range(6, 0.41, 0.868)
        )
      for (const y of [0.191, 0.337])
        m.patch(
          'trim',
          peg.map(t => [p(0.551 + 0.013 * cos(t), y + 0.013 * sin(t), 0.087), p(0.551, y, 0.089)]),
          steel
        )
    }
  } else {
    // Stamped plate pocket. The player name sits just proud of the bezel.
    cross(
      'trim',
      [
        [0.661, 0.071],
        [0.646, 0.091],
        [0.483, 0.091]
      ],
      deep,
      [0, 0.231]
    )
    cross(
      'trim',
      [
        [0.656, 0.069],
        [0.647, 0.108],
        [0.64, 0.107]
      ],
      silver,
      [0, 0.237]
    )
    cross(
      'trim',
      [
        [0.859, 0.071],
        [0.867, 0.079],
        [0.869, 0.072]
      ],
      steel,
      [0, 0.374]
    )
    const reverse = range(5, 0.673, 0.847)
    cross(
      'trim',
      [
        [0.548, 0.072],
        [0.556, 0.083],
        [0.589, 0.083],
        [0.596, 0.072]
      ],
      steel,
      reverse
    )
    cross(
      'trim',
      [
        [0.558, 0.089],
        [0.587, 0.089]
      ],
      0x85abbd,
      [0.682, 0.838]
    )
    cross(
      'lamp',
      [
        [0.526, 0.072],
        [0.532, 0.078],
        [0.538, 0.076]
      ],
      undefined,
      [0.443, 0.858]
    )
    cross(
      'trim',
      [
        [0.395, 0.077],
        [0.294, 0.073],
        [0.167, 0.033]
      ],
      black
    )
    cross(
      'trim',
      [
        [0.484, 0.061],
        [0.49, 0.082],
        [0.5, 0.062]
      ],
      steel
    )
    if (fine) {
      // Brushed horizontal ribs and a narrow trim line continue into the
      // pressed recess between the exhausts.
      const run = range(10, 0, 0.391)
      for (const y of range(5, 0.203, 0.347))
        cross(
          'trim',
          [
            [y, 0.066],
            [y + 0.007, 0.082],
            [y + 0.013, 0.06]
          ],
          0x34373c,
          run
        )
      cross(
        'trim',
        [
          [0.693, 0.062],
          [0.699, 0.068],
          [0.705, 0.061]
        ],
        steel,
        range(7, 0.145, 0.372)
      )
    }
  }
  // Half of the shallow V cast into the centre of the grille and the
  // black rear panel. Narrow red enamel inset in the polished surround.
  const h = rear ? 0.763 : 0.604
  m.patch(
    'trim',
    [
      [p(0, h - 0.058, 0.116), p(0, h - 0.014, 0.117)],
      [p(0.119, h + 0.059, 0.107), p(0.128, h + 0.083, 0.105)]
    ],
    silver
  )
  m.patch(
    'trim',
    [
      [p(0, h - 0.038, 0.12), p(0, h - 0.02, 0.12)],
      [p(0.093, h + 0.051, 0.11), p(0.093, h + 0.06, 0.11)]
    ],
    0xd31a0e
  )
  for (const x of rear ? [0.529, 0.802] : [0.533, 0.781]) head(m, p, x, rear ? 0.75 : 0.609, rear, fine)
}

// Final-space tips line up with the flame emitters even when the four
// corners of the rear valance have been pulled in by the body loft.
export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const circles = range(fine ? 28 : 12, 0, tau)
    const tubes = circles.map(q => {
      const a = (r, z) => [s * (0.597 + cos(q) * r), 0.259 + r * sin(q), z]
      return [
        a(0.105, 2.255),
        a(0.105, 2.314),
        a(0.094, 2.348),
        a(0.089, 2.351),
        a(0.082, 2.343),
        a(0.078, 2.305),
        a(0, 2.304)
      ]
    })
    m.patch(
      'trim',
      tubes.map(r => r.slice(0, 5)),
      silver
    )
    m.patch(
      'trim',
      tubes.map(r => r.slice(4)),
      black
    )
    m.patch(
      'weave',
      range(fine ? 10 : 4, 0, 0.903).map(x => {
        const z = 2.32 - 0.104 * x ** 3.8
        return [
          [s * x, 0.173, z - 0.008],
          [s * x, 0.152, z],
          [s * x, 0.145, z - 0.224]
        ]
      })
    )
  }
}

// Three throttle butterflies, a rounded injector hat, ribbed Roots case
// and wide toothed belt. Everything remains in the existing trim draws.
export function blower(m, fine) {
  const around = range(fine ? 34 : 16, 0, tau)
  const power = a => Math.sign(a) * Math.sqrt(Math.abs(a))
  const cover = (z0, z1, y, w, h) =>
    around.map(a => {
      const x = w * power(cos(a)),
        u = h * power(sin(a))
      const p = (k, z) => [k * x, y + k * u, z]
      return [p(0, z0), p(0.9, z0), p(1, z0 + 0.03), p(1, z1 - 0.046), p(0.87, z1), p(0, z1)]
    })
  m.patch('trim', cover(-1.856, -0.963, 0.878, 0.305, 0.024), black)
  m.patch('trim', cover(-1.784, -1.005, 0.897, 0.267, 0.012), silver)
  m.patch('trim', cover(-1.682, -1.073, 0.955, 0.242, 0.113), steel)
  m.patch('trim', cover(-1.523, -1.124, 1.044, 0.18, 0.092), black)
  m.patch('trim', cover(-1.789, -1.118, 1.185, 0.297, 0.126), silver)
  // A thick rolled cap and a gasket finish the joint on the suction side.
  m.patch('trim', cover(-1.783, -1.694, 1.185, 0.302, 0.13), steel)
  m.patch('trim', cover(-1.78, -1.717, 1.185, 0.306, 0.132), silver)
  const circle = range(fine ? 23 : 11, 0, tau)
  for (const i of [-1, 0, 1]) {
    const throat = circle.map(a => {
      const p = (r, z) => [0.178 * i + r * cos(a), 1.185 + r * sin(a), -1.789 - z]
      return [
        p(0.097, -0.011),
        p(0.092, 0.004),
        p(0.087, 0.012),
        p(0.081, 0.009),
        p(0.074, 0.003),
        p(0.069, 0.004),
        p(0.06, 0.005),
        p(0, 0.005)
      ]
    })
    m.patch(
      'trim',
      throat.map(r => r.slice(0, 4)),
      silver
    )
    m.patch(
      'trim',
      throat.map(r => r.slice(3, 6)),
      black
    )
    m.patch(
      'trim',
      throat.map(r => r.slice(5)),
      0xd31a0e
    )
    if (fine) {
      const x = 0.178 * i
      bar(m, [x - 0.07, 1.185, -1.799], [x + 0.07, 1.185, -1.799], 0.006, steel)
    }
  }
  const drive = circle.map(q => {
    const p = (r, z) => [r * cos(q), 0.965 + r * sin(q), z]
    return [
      p(0.081, -1.677),
      p(0.081, -1.785),
      p(0.075, -1.795),
      p(0.042, -1.795),
      p(0.032, -1.801),
      p(0, -1.799)
    ]
  })
  m.patch(
    'trim',
    drive.map(r => r.slice(0, 3)),
    black
  )
  m.patch(
    'trim',
    drive.map(r => r.slice(2)),
    silver
  )
  if (fine) {
    m.patch(
      'trim',
      circle.map(a => [
        [0.056 * sin(a), 0.965 + 0.056 * cos(a), -1.797],
        [0.042 * sin(a), 0.965 + 0.042 * cos(a), -1.798]
      ]),
      deep
    )
    m.patch(
      'trim',
      range(6, 0, tau).map(t => [
        [0.018 * cos(t), 0.965 + 0.018 * sin(t), -1.8],
        [0.015 * cos(t), 0.965 + 0.015 * sin(t), -1.811],
        [0, 0.965, -1.811]
      ]),
      steel
    )
  }
  for (const s of [-1, 1]) {
    m.patch(
      'trim',
      [0.85, 0.966].map(y => [
        [s * 0.081, y, -1.783],
        [s * 0.081, y, -1.684]
      ]),
      black
    )
    if (!fine) continue
    // The ribs wrap over the case, with exposed bolt heads along the
    // mounting flange and three narrow heat slots on each intake cheek.
    for (const z of range(8, -1.622, -1.133)) {
      const rib = range(5, 0, PI / 2).map(q => {
        const x = s * (0.25 * power(cos(q)))
        const y = 0.955 + 0.124 * power(sin(q))
        return [
          [x, y, z],
          [x + s * 0.004, y + 0.003, z + 0.007],
          [x, y, z + 0.014]
        ]
      })
      m.patch('trim', rib, silver)
      m.patch(
        'trim',
        range(6, 0, tau).map(t => [
          [s * (0.268 + 0.012 * cos(t)), 0.902, z + 0.012 * sin(t)],
          [s * (0.268 + 0.011 * cos(t)), 0.914, z + 0.011 * sin(t)],
          [s * 0.268, 0.914, z]
        ]),
        steel
      )
    }
    for (let i = 0; i < 3; i++) {
      const y = 1.159 + i * 0.025
      const blade = range(7, -1.589, -1.246).map(z => {
        const v = sin((PI * (z + 1.589)) / 0.343)
        return [
          [s * 0.298, y, z],
          [s * 0.3, y + 0.012 * v, z]
        ]
      })
      m.patch('trim', blade, deep)
    }
    bar(m, [s * 0.229, 0.965, -1.596], [s * 0.239, 1.129, -1.211], 0.012, 0xb32e1d)
    bar(m, [s * 0.183, 1.064, -1.647], [s * 0.184, 1.063, -1.122], 0.012, silver)
  }
}
