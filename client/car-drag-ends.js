import { black, deep, doorPoint, lensTint, mix, range, section, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'
import { deckHeight } from './car-drag-shell.js'
const { abs, cos, sin, PI } = Math
export const outlet = {
  banks: [0.597],
  y: 0.259,
  z: 2.36,
  width: 1.014,
  height: 1.014,
  plate: [0.566, 2.357],
  glow: [0.762, 2.361]
}

// Each light is a recessed bucket with a stepped metal bezel. The sealed
// beams have a convex fluted diffuser, the rear lenses a red Fresnel core.
function head(m, p, x, y, rear, fine) {
  const radius = rear ? 0.107 : 0.103
  const ring = range(fine ? 44 : 12, 0, tau)
  function band(kind, rows, tint, flute = 0) {
    m.patch(
      kind,
      ring.map(q =>
        rows.map(([k, d]) => p(x + cos(q) * k * radius, y + sin(q) * k * radius, d + k * flute * cos(q * 22)))
      ),
      tint
    )
  }
  if (!fine) {
    band(
      'trim',
      [
        [1.117, 0.007],
        [1.06, 0.061],
        [0, 0.036]
      ],
      black
    )
    band(
      'trim',
      [
        [1.059, 0.057],
        [0.979, 0.076],
        [0.857, 0.056]
      ],
      silver
    )
    if (rear) {
      band('lamp', [
        [0.855, 0.067],
        [0.773, 0.081],
        [0.711, 0.084],
        [0.647, 0.083],
        [0.562, 0.071]
      ])
      band(
        'trim',
        [
          [0.588, 0.069],
          [0, 0.086]
        ],
        0x65101e
      )
    } else {
      band(
        'trim',
        [
          [0.863, 0.062],
          [0.586, 0.073],
          [0, 0.048]
        ],
        0x85abbd
      )
      band('light', [
        [0.846, 0.073],
        [0.671, 0.079],
        [0, 0.088]
      ])
    }
    return
  }
  band(
    'trim',
    [
      [1.117, 0.006],
      [1.097, 0.04],
      [1.066, 0.059],
      [0.98, 0.053],
      [0, 0.031]
    ],
    black
  )
  band(
    'trim',
    [
      [1.076, 0.053],
      [1.041, 0.068],
      [1.011, 0.072],
      [0.94, 0.075],
      [0.899, 0.072],
      [0.86, 0.058]
    ],
    silver
  )
  band(
    'trim',
    [
      [0.903, 0.068],
      [0.851, 0.071],
      [0.824, 0.062]
    ],
    deep
  )
  if (rear) {
    band('lamp', [
      [0.862, 0.067],
      [0.78, 0.081],
      [0.711, 0.084],
      [0.647, 0.083],
      [0.562, 0.071]
    ])
    band(
      'trim',
      [
        [0.599, 0.069],
        [0.556, 0.068],
        [0.522, 0.075],
        [0.438, 0.077],
        [0.37, 0.073],
        [0, 0.08]
      ],
      0x65101e,
      0.0008
    )
    band('lamp', [
      [0.487, 0.077],
      [0.4, 0.082],
      [0.309, 0.08]
    ])
    band(
      'trim',
      [
        [0.345, 0.079],
        [0.294, 0.084],
        [0.258, 0.087],
        [0.09, 0.089],
        [0, 0.09]
      ],
      0x910b16,
      0.0006
    )
    band(
      'canopy',
      [
        [0.87, 0.071],
        [0.795, 0.086],
        [0.552, 0.092],
        [0.302, 0.094],
        [0, 0.094]
      ],
      lensTint
    )
  } else {
    band('light', [
      [0.866, 0.064],
      [0.811, 0.074],
      [0.747, 0.069]
    ])
    band(
      'trim',
      [
        [0.769, 0.068],
        [0.693, 0.067],
        [0.613, 0.059],
        [0.468, 0.061]
      ],
      0x85abbd,
      0.003
    )
    band(
      'trim',
      [
        [0.678, 0.065],
        [0.58, 0.069],
        [0.467, 0.064]
      ],
      silver
    )
    band(
      'trim',
      [
        [0.468, 0.061],
        [0.384, 0.056],
        [0.254, 0.048],
        [0.172, 0.061]
      ],
      0xaab6bf,
      0.004
    )
    band(
      'trim',
      [
        [0.179, 0.062],
        [0.143, 0.075],
        [0, 0.079]
      ],
      0xc5c7c6
    )
    band('light', [
      [0.476, 0.065],
      [0.397, 0.076],
      [0.303, 0.087],
      [0, 0.09]
    ])
    band('canopy', [
      [0.873, 0.066],
      [0.769, 0.078],
      [0.541, 0.084],
      [0.294, 0.091],
      [0, 0.094]
    ])
    for (const t of range(8, -0.72, 0.72)) {
      const rib = range(8, -1, 1).map(v => {
        const d = v * Math.sqrt(0.832 ** 2 - t * t)
        const end = 0.094 - 0.031 * (t * t + d * d)
        return [
          p(x + t * radius, y + radius * d, end - 0.0017),
          p(x + t * radius + 0.0017, y + radius * d, end)
        ]
      })
      m.patch('trim', rib, 0x91a1b2)
    }
  }
}

// Turn the exact door and deck boundaries over a rolled lip into the
// shadow box. The cheek and lower apron share a full radius at the corner.
function surround(m, s, fine, row, p, base, top) {
  const { deck, door } = row
  const cut = door.findLastIndex(q => q[1] > base - 0.023)
  const span = abs(door[cut][0]) - 0.047
  const rail = y => top + 0.012 * y ** 2 - 0.048 * y ** 12
  const corner = rail(1)
  const curve = fine
    ? [
        [0, 0],
        [0.036, 0.036],
        [0.098, 0.061],
        [0.202, 0.081],
        [0.394, 0.099],
        [0.608, 0.105],
        [0.769, 0.101],
        [0.938, 0.085],
        [1, 0.064],
        [1, 0.021]
      ]
    : [
        [0, 0],
        [0.171, 0.072],
        [0.589, 0.105],
        [0.935, 0.085],
        [1, 0.021]
      ]
  const roll = (q, x, h, d = 1) => curve.map(([t, z]) => p(mix(abs(q[0]), x, t), mix(q[1], h, t), z * d))
  const lid = deck.map(q => {
    const t = abs(q[0]) / row.w
    return roll(q, t * span, rail(t))
  })
  const jamb = door.slice(1, cut + 1).map((q, i) => {
    const t = (i + 1) / cut
    return roll(q, span + 0.008 * sin(PI * t), mix(corner, base, t))
  })
  const outline = [...lid, ...jamb]
  const panel = m.batches.get('paint')
  const index = panel.points.length / 3
  m.patch('paint', outline, undefined, true)
  const hood = panel.lofts.find(l => l.deck === s)
  const flank = panel.lofts.find(l => l.door === s)
  const r = row.z > 0 ? hood.height - 1 : 0
  for (let i = 0; i < deck.length; i++) m.stitch(hood.offset + r * hood.width + i, index + i * curve.length)
  for (let i = 1; i <= cut; i++)
    m.stitch(flank.offset + r * flank.width + i, index + (deck.length - 1 + i) * curve.length)
  for (const [a, b] of m.stripes) {
    m.patch(
      'stock',
      [a, b].map(x =>
        roll([s * x, deckHeight(row, x), row.z], (x * span) / row.w, rail(x / row.w))
          .slice(0, -2)
          .map(([u, h, z], i) => [
            u,
            h + 0.002 * (1 - i / curve.length),
            z + (Math.sign(z) * 0.002 * i) / curve.length
          ])
      )
    )
  }
  // Reveal follows every inch of the cove and turns round both corners.
  const seal = outline.map(r => {
    const [x, h] = r.at(-1)
    const v = abs(x) / span
    const across = Math.min(1, Math.max(0, (v - 0.861) * 7.17)),
      up = Math.min(1, Math.max(0, (h - base) / 0.104))
    const a = (w, z) => p(abs(x) - w * across, h - w * (1 - across) * up, z)
    return [
      a(-0.009, 0.078),
      a(-0.005, 0.088),
      a(0.002, 0.092),
      a(0.009, 0.086),
      a(0.011, 0.068),
      a(0.017, 0.028),
      a(0.019, 0.014)
    ]
  })
  m.patch(
    'trim',
    seal.map(q => (fine ? q.slice(0, 5) : [q[0], q[2], q[4]])),
    silver
  )
  m.patch(
    'trim',
    seal.map(q => q.slice(4)),
    deep
  )
  const xs = range(fine ? 25 : 7, 0, span)
  m.patch(
    'trim',
    xs.map(x => [p(x, base - 0.019, 0.024), p(x, rail(x / span) + 0.004, 0.023)]),
    black
  )
  m.patch(
    'trim',
    jamb.map(r => [r.at(-1), p(span - 0.016, r.at(-1)[1], 0.023)]),
    black
  )
  const under = door.slice(cut).map((q, i) => {
    const t = i / (door.length - 1 - cut)
    const h = mix(base, 0.163, t)
    const x = abs(q[0]) - 0.047
    const d = (1 - t) ** 2
    const wing = roll(q, x, h, d)
    const front = xs.map(u => p((x * u) / span, h + 0.004 * t * (u / span) ** 5, d * 0.021))
    // The last curl is the exact corresponding return on the door.
    const lip = wing.slice().reverse()
    lip[0] = front.at(-1)
    return [...front, ...lip.slice(1)]
  })
  m.patch('paint', under, undefined, true)
  const floor = under.at(-1)
  m.patch('trim', [floor, floor.map(q => [q[0] * 0.817, 0.16, row.z])], black)
  return span
}

// Pressed chrome section with a pinched waist and a swept, closed return.
// At the wing the return rotates onto the curved side of the valance.
function bumper(m, s, p, row, base, fine) {
  const pattern = fine
    ? [
        [0.008, -0.068],
        [0.012, -0.035],
        [0.009, -0.012],
        [0.002, -0.003],
        [-0.009, 0.001],
        [-0.018, 0.002],
        [-0.025, 0.001],
        [-0.033, 0],
        [-0.039, -0.001],
        [-0.056, -0.005],
        [-0.069, -0.014],
        [-0.077, -0.034],
        [-0.081, -0.07]
      ]
    : [
        [0.011, -0.062],
        [0.007, -0.013],
        [-0.009, 0.001],
        [-0.059, -0.005],
        [-0.079, -0.043],
        [-0.081, -0.07]
      ]
  const bend = (x, d, a, h = 0, k = 1) =>
    pattern.map(([dy, dz]) => p(x + sin(a) * dz, base + dy * k + h, d + cos(a) * dz))
  const width = 0.797,
    reach = 0.139
  const beam = range(fine ? 24 : 8, 0, width).map(x => {
    const t = x / width
    return bend(x, 0.137 + 0.027 * (1 - t) ** 3 + 0.002 * t, 0, 0.007 * t * t, 0.987 + 0.156 * (1 - t) ** 3)
  })
  const side = u => {
    const z = row.z - Math.sign(row.z) * u
    const r = section(z, s, m.body)
    const t = (r.h - base + 0.035) / (r.h - r.bottom)
    return abs(doorPoint(r, t)[0]) + 0.027
  }
  const across = side(0) - width
  const turn = range(fine ? 13 : 3, 0, PI / 2)
    .slice(1)
    .map(a => bend(width + across * sin(a), reach * cos(a), a, 0.007, 1))
  const back = range(fine ? 11 : 3, 0, 0.225)
    .slice(1)
    .map(u => {
      const v = u / 0.225
      return bend(side(u) - 0.049 * v ** 6, -u, PI / 2, 0.007 + 0.006 * v, 1 - 0.427 * v ** 4)
    })
  const band = [...beam, ...turn, ...back]
  m.patch('trim', band, silver, true)
  const last = band.at(-1)
  m.patch('trim', [last, last.map(() => last[0])], steel)
  if (!fine) return
  // Rubber stops seated against the chrome rail, flanked by socket bolts.
  const stop = [-0.028, -0.023, -0.017, 0.017, 0.023, 0.028].map(dx => {
    const d = 0.158 - 0.019 * (dx / 0.028) ** 6
    const a = (h, z) => p(0.313 + dx, base + h, z)
    return [
      a(0.027, 0.04),
      a(0.029, d - 0.047),
      a(0.023, d - 0.011),
      a(0.014, d),
      a(-0.081, d),
      a(-0.102, d - 0.009),
      a(-0.118, d - 0.04),
      a(-0.123, 0.028)
    ]
  })
  m.patch('trim', stop, deep)
  for (const cap of [stop[0], stop.at(-1)]) m.patch('trim', [cap, cap.map(() => cap[0])], black)
  m.patch(
    'trim',
    range(14, 0, tau).map(q => {
      const a = (r, z) => p(0.506 + r * cos(q), base - 0.046 + r * sin(q), z)
      return [a(0.013, 0.129), a(0.012, 0.14), a(0.008, 0.144), a(0, 0.145)]
    }),
    silver
  )
}

// Auxiliary lights seated in a cast surround. Short vertical prisms on
// the lenses diffuse the light below the chrome bumper.
function marker(m, p, x, y, rear, fine) {
  const lens = range(fine ? 24 : 8, 0, tau).map(q => {
    const u = cos(q),
      v = sin(q)
    const a = (r, d) =>
      p(x + 0.114 * r * Math.sign(u) * abs(u) ** 0.58, y + 0.034 * r * Math.sign(v) * abs(v) ** 0.66, d)
    return [
      a(1.03, -0.013),
      a(1.012, 0.044),
      a(0.96, 0.052),
      a(0.879, 0.055),
      a(0.805, 0.049),
      a(0.76, 0.045),
      a(0.68, 0.05),
      a(0, 0.053)
    ]
  })
  if (!fine) {
    m.patch(
      'trim',
      lens.map(r => [r[0], r[2], r[5]]),
      silver
    )
    m.patch(
      'trim',
      lens.map(r => [r[5], r[7]]),
      rear ? 0x85abbd : 0xffb506
    )
    return
  }
  m.patch(
    'trim',
    lens.map(r => r.slice(0, 2)),
    black
  )
  m.patch(
    'trim',
    lens.map(r => r.slice(1, 5)),
    silver
  )
  m.patch(
    'trim',
    lens.map(r => r.slice(4, 6)),
    deep
  )
  m.patch(
    'trim',
    lens.map(r => r.slice(5)),
    rear ? 0x85abbd : 0xffb506
  )
  for (const u of range(8, -0.069, 0.069)) {
    const h = 0.021 - 0.007 * (u / 0.069) ** 4
    m.patch(
      'trim',
      [-h, h].map(t => [p(x + u, y + t, 0.051), p(x + u + 0.002, y + t, 0.054)]),
      rear ? 0xcbd3d7 : 0xe2ad4d
    )
  }
}

function intake(m, p, fine, rear) {
  const w = rear ? 0.399 : 0.505
  const h = rear ? 0.326 : 0.294
  const xs = range(fine ? 14 : 5, 0, w)
  const pocket = xs.map(x => {
    const end = (x / w) ** 8
    return [
      p(x, h + 0.016 - 0.016 * end, 0.001),
      p(x, h - 0.018 * end, 0.048),
      p(x, 0.193 + 0.017 * end, 0.045),
      p(x, 0.178 + 0.015 * end, 0.003)
    ]
  })
  m.patch('trim', pocket, black)
  const wall = pocket.at(-1)
  m.patch('trim', [wall, wall.map(() => wall[0])], black)
  const trim = [
    [-0.019, 0.003],
    [-0.014, 0.045],
    [-0.01, 0.067],
    [0.001, 0.066],
    [0.006, 0.026],
    [0.006, -0.007]
  ]
  m.patch(
    'trim',
    [0.197, h - 0.018].map(y => trim.map(([x, z]) => p(x + w, y, z))),
    deep
  )
  for (const y of range(fine ? (rear ? 5 : 4) : 2, 0.219, h - 0.026)) {
    m.patch(
      'trim',
      xs.map(x => [p(x * 0.986, y, 0.039), p(x * 0.986, y + 0.003, 0.061), p(x * 0.986, y + 0.012, 0.041)]),
      0x34373c
    )
  }
  if (fine)
    for (const x of range(rear ? 4 : 6, 0.034, w - 0.026))
      m.patch(
        'trim',
        [0.208, h - 0.019].map(y => [p(x, y, 0.044), p(x + 0.004, y, 0.052), p(x + 0.007, y, 0.052)]),
        deep
      )
  if (rear) return
  const splitter = range(fine ? 27 : 8, 0, 0.746).map(x => {
    const t = (x / 0.746) ** 7
    const a = (y, d) => p(x, y + 0.023 * t, d - 0.056 * t)
    return [
      a(0.166, -0.157),
      a(0.183, 0.006),
      a(0.162, 0.082),
      a(0.155, 0.103),
      a(0.145, 0.109),
      a(0.132, 0.102),
      a(0.133, 0.076),
      a(0.144, -0.157)
    ]
  })
  m.patch(
    'weave',
    splitter.map(r => r.slice(0, 5))
  )
  m.patch(
    'weave',
    splitter.map(r => r.slice(5))
  )
  m.patch(
    'trim',
    splitter.map(r => r.slice(4, 6)),
    black
  )
  const tip = splitter.at(-1)
  m.patch('trim', [tip, tip.map(() => tip[0])], black)
  if (fine) {
    bar(m, p(0.506, 0.335, 0.108), p(0.577, 0.162, 0.077), 0.006, silver, 9)
    for (const [x, y, d] of [
      [0.506, 0.335, 0.108],
      [0.577, 0.162, 0.077]
    ])
      m.patch(
        'trim',
        range(9, 0, tau).map(q => [
          p(x + 0.014 * cos(q), y + 0.011 * sin(q), d - 0.013),
          p(x + 0.009 * cos(q), y + 0.008 * sin(q), d + 0.008),
          p(x, y, d + 0.008)
        ]),
        steel
      )
  }
}

export function face(m, s, fine, row, rear) {
  const dir = rear ? 1 : -1
  const p = (x, h, d) => [s * x, h, row.z + dir * d]
  const top = rear ? 0.851 : 0.682
  const base = rear ? 0.464 : 0.407
  surround(m, s, fine, row, p, base, top)
  bumper(m, s, p, row, base, fine)
  intake(m, p, fine, rear)
  const centre = range(fine ? 11 : 4, 0, 0.383)
  const strip = (x0, x1, profile, color) =>
    m.patch(
      'trim',
      range(fine ? 8 : 3, x0, x1).map(x => profile.map(([h, d]) => p(x, h, d))),
      color
    )
  if (!rear) {
    for (const y of range(fine ? 10 : 4, base + 0.031, top - 0.034)) {
      const grille = centre.map(x => {
        const a = (h, d) => p(x, y + h - 0.006 * (x / 0.383) ** 2, d + 0.017 * (1 - x / 0.383))
        return [a(0, 0.02), a(0.005, 0.053), a(0.009, 0.054), a(0.014, 0.024)]
      })
      if (fine) {
        m.patch(
          'trim',
          grille.map(r => r.slice(0, 2)),
          deep
        )
        m.patch(
          'trim',
          grille.map(r => r.slice(2)),
          deep
        )
      } else m.patch('trim', grille, 0x34373c)
      if (fine)
        m.patch(
          'trim',
          grille.map(r => r.slice(1, 3)),
          steel
        )
    }
    if (fine)
      for (const x of range(10, 0.01, 0.375)) {
        m.patch(
          'trim',
          [0.417, 0.661].map(y => [p(x, y, 0.024), p(x + 0.004, y, 0.046), p(x + 0.008, y, 0.024)]),
          deep
        )
      }
    strip(
      0.095,
      0.387,
      [
        [0.541, 0.047],
        [0.542, 0.072],
        [0.546, 0.074],
        [0.551, 0.054]
      ],
      silver
    )
    marker(m, p, 0.633, 0.254, false, fine)
  } else {
    // Plate backing with rounded top rain channel and short return walls.
    strip(
      0,
      0.226,
      [
        [0.494, 0.012],
        [0.486, 0.076],
        [0.491, 0.091],
        [0.641, 0.091],
        [0.65, 0.076],
        [0.654, 0.015]
      ],
      deep
    )
    m.patch(
      'trim',
      [[0.491, 0.643].map(y => p(0.226, y, 0.089)), [0.491, 0.643].map(y => p(0.226, y, 0.011))],
      deep
    )
    strip(
      0,
      0.235,
      [
        [0.639, 0.085],
        [0.643, 0.109],
        [0.65, 0.108],
        [0.657, 0.071],
        [0.657, 0.012]
      ],
      silver
    )
    strip(
      0.124,
      0.361,
      [
        [0.725, 0.023],
        [0.728, 0.042],
        [0.733, 0.033]
      ],
      steel
    )
    strip(
      0.009,
      0.813,
      [
        [0.481, 0.019],
        [0.487, 0.047],
        [0.492, 0.037]
      ],
      steel
    )
    marker(m, p, 0.604, 0.544, true, fine)
    if (fine)
      for (const y of range(5, 0.676, 0.804))
        strip(
          0,
          0.359,
          [
            [y, 0.021],
            [y + 0.004, 0.038],
            [y + 0.008, 0.021]
          ],
          deep
        )
  }
  const h = rear ? 0.737 : 0.542
  const crest = range(fine ? 10 : 3).map(t => {
    const a = (x, y, d) => p(0.836 * t * x, h + 0.089 * t + y * (1 - 0.556 * t), d - 0.014 * t)
    return [
      a(0.104, -0.057, 0.033),
      a(0.104, -0.057, 0.086),
      a(0.104, -0.05, 0.098),
      a(0.104, -0.044, 0.1),
      a(0.113, -0.014, 0.1),
      a(0.116, -0.006, 0.096),
      a(0.116, 0, 0.088),
      a(0.116, 0, 0.03)
    ]
  })
  m.patch(
    'trim',
    crest.map(r => r.slice(0, 4)),
    silver
  )
  m.patch(
    'trim',
    crest.map(r => r.slice(4)),
    silver
  )
  m.patch(
    'trim',
    crest.map(r => r.slice(3, 5)),
    0xd31a0e
  )
  for (const x of rear ? [0.481, 0.727] : [0.485, 0.719]) head(m, p, x, rear ? 0.708 : 0.545, rear, fine)
}

// Final-space parts stay concentric with the flames after the rear body
// has been tapered. The rolled stainless lip encloses a dark inner tube.
export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const rear = (x, y, d) => [s * x, y, 2.254 - 0.186 * x ** 3.8 + d]
    const rolled = range(fine ? 36 : 11, 0, tau).map(q => {
      const a = (r, d) => [s * (0.597 + r * cos(q)), 0.259 + r * sin(q), d + 0.011 * sin(q)]
      return [
        a(0.119, 2.17),
        a(0.11, 2.296),
        a(0.102, 2.304),
        a(0.098, 2.305),
        a(0.092, 2.349),
        a(0.087, 2.354),
        a(0.081, 2.349),
        a(0.078, 2.341),
        a(0.078, 2.29),
        a(0, 2.282)
      ]
    })
    m.patch(
      'trim',
      rolled.map(r => r.slice(0, 3)),
      black
    )
    if (fine)
      m.patch(
        'trim',
        range(36, 0, tau).map(q => {
          const a = (r, z) => [s * (0.597 + r * cos(q)), 0.259 + r * sin(q), z + 0.011 * sin(q)]
          return [a(0.093, 2.322), a(0.099, 2.328), a(0.098, 2.334), a(0.092, 2.336)]
        }),
        steel
      )
    m.patch(
      'trim',
      rolled.map(r => r.slice(2, 8)),
      silver
    )
    m.patch(
      'trim',
      rolled.map(r => r.slice(7)),
      black
    )
    const lip = range(fine ? 23 : 7, 0, 0.747).map(x => {
      const d = Math.max(0, 1 - ((x - 0.597) / 0.168) ** 2)
      const end = (x / 0.747) ** 9
      const a = (y, z) => rear(x, mix(y - 0.017 * d, 0.163, end), z - 0.101 * end)
      return [
        a(0.177, -0.171),
        a(0.171, 0.013),
        a(0.167, 0.029),
        a(0.151, 0.05),
        a(0.138, 0.044),
        a(0.133, -0.037),
        a(0.15, -0.248)
      ]
    })
    m.patch('weave', lip)
    for (const x of fine ? [0.095, 0.247, 0.402] : [0.217, 0.402]) {
      const vanes = [-0.006, 0.006].map(w => {
        const a = (y, z) => rear(x + w, y, z)
        return [
          a(0.168, -0.128),
          a(0.199, 0.016),
          a(0.185, 0.047),
          a(0.121, 0.056),
          a(0.114, 0.032),
          a(0.138, -0.122)
        ]
      })
      m.patch('weave', vanes)
      for (const edge of vanes) m.patch('trim', [edge, edge.map(() => edge[0])], deep)
    }
  }
}
