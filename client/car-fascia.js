// Cross sections for the two specialist cars. X runs from the spine to the
// quarter panel, Y values describe the lamp and vent apertures, Z sets rake.
// Both tails meet the existing wheel wells and undertray at the same station.
import { MathUtils } from 'three'
import {
  section,
  doorPoint,
  deckRail,
  black,
  carbon,
  deep,
  steel,
  silver,
  mix,
  tau,
  range,
  profile,
  loft
} from './car-curves.js'

const rearRails = {
  pursuit: [
    [0, 0.837, 0.662, 0.632, 0.422, 0.293, -0.01],
    [0.162, 0.842, 0.672, 0.643, 0.425, 0.288, -0.009],
    [0.387, 0.858, 0.673, 0.649, 0.405, 0.272, -0.002],
    [0.547, 0.872, 0.653, 0.626, 0.335, 0.224, 0.002],
    [0.717, 0.902, 0.594, 0.562, 0.282, 0.191, 0.031],
    [0.818, 0.894, 0.593, 0.548, 0.319, 0.21, 0.044],
    [0.889, 0.87, 0.646, 0.556, 0.381, 0.226, 0.034],
    [0.943, 0.824, 0.686, 0.531, 0.465, 0.237, 0.008],
    [0.972, 0.764, 0.717, 0.51, 0.491, 0.247, -0.023],
    [0.988, 0.73, 0.719, 0.496, 0.494, 0.264, -0.051]
  ],
  flow: [
    [0, 0.906, 0.666, 0.608, 0.394, 0.363, 0.005],
    [0.182, 0.91, 0.665, 0.606, 0.4, 0.352, 0.004],
    [0.282, 0.91, 0.664, 0.574, 0.421, 0.327, 0.004],
    [0.348, 0.911, 0.654, 0.519, 0.463, 0.325, 0.003],
    [0.417, 0.916, 0.645, 0.498, 0.481, 0.323, 0.001],
    [0.659, 0.934, 0.638, 0.491, 0.479, 0.36, 0.011],
    [0.788, 0.928, 0.636, 0.486, 0.476, 0.365, 0.016],
    [0.891, 0.899, 0.64, 0.481, 0.471, 0.331, 0.008],
    [0.958, 0.813, 0.672, 0.464, 0.459, 0.244, -0.015],
    [0.988, 0.719, 0.7, 0.46, 0.458, 0.221, -0.051]
  ]
}

// Local outlet centres after rounding the bumper corners. Turbo plumes and
// light spill use these same positions, including on the shortened trike.
export const outlet = {
  pack: { banks: [0.521, 0.668], y: 0.363, z: 2.319, width: 1, height: 1, plate: [0.526, 2.223] },
  pursuit: { banks: [0.341], y: 0.532, z: 2.336, width: 1.79, height: 1.08, plate: [0.307, 2.314] },
  flow: { banks: [0.613], y: 0.305, z: 2.317, width: 1.4, height: 1.4, plate: [0.503, 2.224] }
}

export const lensTint = 0x530815
// A hot light pipe behind a convex smoked lens. Both use existing batches.
// The shoulders stay dark enough to distinguish the lit core under braking.
function guide(m, rows, detailed) {
  if (!detailed) {
    m.patch('lamp', rows)
    return
  }
  const offset = (p, d) => [p[0], p[1], p[2] + d]
  const middle = (a, b) => a.map((v, i) => mix(v, b[i], 0.5))
  m.patch(
    'lamp',
    rows.map(([a, b, c, d]) => [a, b, offset(middle(b, c), 0.003), c, d])
  )
  m.patch(
    'canopy',
    rows.map(([a, b, c, d]) => [offset(a, 0.004), offset(middle(b, c), 0.019), offset(d, 0.004)]),
    lensTint
  )
}

function frame(m, s, jet) {
  const [h, z] = outlet[m.modelId].plate
  const at = (x, y, d) => [s * x, h + y, z + d]
  // Cast returns above and below the registration recess, with a light above.
  for (const d of [-1, 1]) {
    const chamfer = [
      [0, 0],
      [0.192, 0],
      [0.21, 0.001],
      [0.219, 0.006],
      [0.225, 0.015]
    ]
    m.patch(
      'trim',
      chamfer.map(([x, c]) => [
        at(x, (0.082 - c) * d, -0.033),
        at(x, (0.078 - c) * d, 0.001),
        at(x, (0.071 - c) * d, 0.004),
        at(x, (0.065 - c) * d, -0.005)
      ]),
      deep
    )
  }
  m.patch(
    'trim',
    [-1, 1].map(d => [
      at(0.216, d * 0.067, 0.001),
      at(0.223, d * 0.066, 0.002),
      at(0.227, d * 0.064, -0.021)
    ]),
    deep
  )
  m.patch(
    'trim',
    [
      [at(0.063, 0.078, 0.006), at(0.138, 0.078, 0.006)],
      [at(0.066, 0.07, 0.009), at(0.13, 0.07, 0.009)]
    ],
    jet ? steel : 0xdcd7bc
  )
}

// High central, double-skinned titanium outlets on Falco. The contrasting
// rolled lip on Sirena wraps the lower slash-cut circular exhausts instead.
function exhaust(m, p, jet, detailed) {
  // Machine the castings in local coordinates before the bumper turns in.
  const x = jet ? 0.341 : 0.734
  const y = jet ? 0.532 : 0.235
  const lip = jet ? 2.348 : 2.402
  const shape = jet
    ? [
        [-0.131, 0.045],
        [-0.116, 0.069],
        [0.112, 0.081],
        [0.136, 0.061],
        [0.1, -0.057],
        [0.077, -0.076],
        [-0.092, -0.076],
        [-0.111, -0.061],
        [-0.131, 0.045]
      ]
    : range(detailed ? 31 : 14, 0, tau).map(t => [0.102 * Math.cos(t), 0.102 * Math.sin(t)])
  const wall = (steps, tint) =>
    m.patch(
      'trim',
      shape.map(([u, v]) =>
        steps.map(([r, d]) => {
          const at = x + r * u
          const roll = (jet ? 0.322 : 0.18) * (at ** 3.8 - x ** 3.8)
          return p(at, y + r * v, lip + roll + d + 0.218 * v * r)
        })
      ),
      tint
    )
  wall(
    [
      [1.41, -0.221],
      [1.36, -0.137],
      [1.226, -0.055],
      [1.135, -0.044],
      [1.067, -0.055]
    ],
    carbon
  )
  wall(
    [
      [1.12, -0.072],
      [1.067, -0.021]
    ],
    jet ? 0x665950 : 0x3e4974
  )
  wall(
    [
      [1.067, -0.021],
      [1.045, -0.009]
    ],
    jet ? 0xaab6bf : 0x896760
  )
  wall(
    [
      [1.045, -0.009],
      [1.023, 0.001],
      [0.958, 0.001],
      [0.923, -0.008]
    ],
    0x91a1b2
  )
  wall(
    [
      [0.923, -0.008],
      [0.886, -0.026]
    ],
    0x393740
  )
  wall(
    [
      [0.886, -0.026],
      [0.866, -0.03],
      [0.84, -0.026]
    ],
    jet ? 0x997f6e : steel
  )
  wall(
    [
      [0.84, -0.026],
      [0.808, -0.077]
    ],
    0x13141a
  )
  wall(
    [
      [0.808, -0.077],
      [0, -0.085]
    ],
    black
  )
  if (jet && detailed) {
    for (let i = 0; i < 4; i++) {
      const u = x - 0.072 + 0.048 * i
      const v = lip - 0.067
      m.patch(
        'trim',
        [
          [p(u, y - 0.044, v), p(u + 0.004, y - 0.044, v + 0.003)],
          [p(u + 0.013, y + 0.044, v), p(u + 0.016, y + 0.044, v + 0.003)]
        ],
        0x29232b
      )
    }
  }
  if (!jet && detailed) {
    for (const angle of range(20, 0, tau).slice(1)) {
      const spot = (r, a) => p(x + r * Math.cos(a), y + r * Math.sin(a), lip + 0.037 * Math.sin(a) - 0.018)
      m.patch(
        'trim',
        [angle - 0.042, angle + 0.042].map(a => [spot(0.09, a), spot(0.094, a)]),
        steel
      )
    }
  }
}

// Two separate light guides fold into the shoulder above a ribbed radiator.
function interceptor(m, p, detailed) {
  const sweep = x => profile(rearRails.pursuit, x)[5]
  const blade = (path, depth) => {
    const strip = loft(path, detailed ? 4 : 2)
    m.patch(
      'trim',
      strip.map(([x, y, r]) => {
        const z = depth + sweep(x)
        return [
          p(x, y + r * 1.5, z - 0.076),
          p(x, y + r * 1.24, z),
          p(x, y - r * 1.24, z),
          p(x, y - r * 1.6, z - 0.073)
        ]
      }),
      0x370a13
    )
    guide(
      m,
      strip.map(([x, y, r]) => {
        const z = depth + sweep(x)
        return [p(x, y + r, z), p(x, y + r * 0.56, z + 0.008), p(x, y - r * 0.6, z + 0.009), p(x, y - r, z)]
      }),
      detailed
    )
  }
  blade(
    [
      [0.109, 0.728, 0.003],
      [0.246, 0.71, 0.012],
      [0.355, 0.722, 0.014],
      [0.47, 0.782, 0.019],
      [0.581, 0.836, 0.019],
      [0.76, 0.848, 0.018],
      [0.876, 0.824, 0.013],
      [0.938, 0.778, 0.004]
    ],
    2.284
  )
  blade(
    [
      [0.504, 0.756, 0.002],
      [0.607, 0.699, 0.012],
      [0.706, 0.639, 0.018],
      [0.751, 0.643, 0.019],
      [0.86, 0.754, 0.017],
      [0.917, 0.811, 0.002]
    ],
    2.263
  )
  for (let i = 0; i < 4; i++) {
    const x = 0.575 + 0.061 * i
    const z = 2.264 + sweep(x)
    m.patch(
      'trim',
      [
        [p(x + 0.042, 0.794, z), p(x + 0.071, 0.794, z)],
        [p(x, 0.733, z + 0.003), p(x + 0.025, 0.735, z + 0.003)]
      ],
      0x991b21
    )
  }
  // A reduced centre telltale above the horizontal cooling fins.
  m.patch('lamp', [
    [p(0, 0.782, 2.283), p(0.071, 0.782, 2.283)],
    [p(0, 0.759, 2.284), p(0.054, 0.759, 2.284)]
  ])
  for (const t of range(detailed ? 6 : 3, 0.1, 0.91)) {
    m.patch(
      'trim',
      range(detailed ? 13 : 6, 0.467, 0.939).map(x => {
        const [, , top, base, , d] = profile(rearRails.pursuit, x)
        const y = mix(base, top, t)
        return [p(x, y - 0.008, 2.187 + d), p(x, y, 2.214 + d), p(x, y + 0.006, 2.213 + d)]
      }),
      carbon
    )
  }
}

// Sirena's paired optics have concentric nacelles, a recessed red light pipe,
// and alternating polished and smoked reflector facets behind each lens.
function coupe(m, p, detailed) {
  for (const [x, y, size] of [
    [0.485, 0.782, 0.097],
    [0.746, 0.786, 0.126]
  ]) {
    const at = (q, radius, d) => {
      const u = x + size * radius * Math.cos(q)
      const z = 2.284 + 0.18 * (u ** 3.8 - x ** 3.8)
      return p(u, y + size * radius * Math.sin(q), z + d)
    }
    const angles = range(detailed ? 32 : 14, 0, tau)
    const ring = (kind, bands, tint) =>
      m.patch(
        kind,
        angles.map(q => bands.map(([r, d]) => at(q, r, d))),
        tint
      )
    ring(
      'trim',
      [
        [1.15, -0.097],
        [1.09, -0.005],
        [1.05, 0.007]
      ],
      black
    )
    ring(
      'trim',
      [
        [1.05, 0.007],
        [1.027, 0.012],
        [0.998, 0.009]
      ],
      steel
    )
    ring(
      'trim',
      [
        [0.998, 0.009],
        [0.944, 0.003],
        [0.918, -0.011]
      ],
      0x630d15
    )
    guide(
      m,
      angles.map(q =>
        [
          [0.919, -0.011],
          [0.888, 0],
          [0.752, 0],
          [0.682, -0.014]
        ].map(([r, d]) => at(q, r, d))
      ),
      detailed
    )
    ring(
      'trim',
      [
        [0.682, -0.014],
        [0.557, -0.033],
        [0.296, -0.014]
      ],
      0x350510
    )
    if (!detailed)
      ring(
        'trim',
        [
          [0.296, -0.014],
          [0, -0.006]
        ],
        0x47111e
      )
    else {
      ring(
        'trim',
        [
          [0.296, -0.014],
          [0.26, -0.009],
          [0.206, -0.011]
        ],
        0x8c1223
      )
      ring(
        'trim',
        [
          [0.206, -0.011],
          [0.146, -0.009],
          [0, -0.006]
        ],
        0x47111e
      )
      ring(
        'trim',
        [
          [0.132, -0.008],
          [0.094, -0.003],
          [0, -0.004]
        ],
        0xdd3d3f
      )
      for (const q of range(18, 0, tau).slice(1)) {
        m.patch(
          'trim',
          [
            [at(q, 0.622, -0.018), at(q + 0.142, 0.616, -0.019)],
            [at(q + 0.116, 0.36, -0.014), at(q + 0.179, 0.357, -0.015)]
          ],
          0xb92a37
        )
      }
    }
  }
  const tag = loft(
    [
      [0, 0.766, 0.022],
      [0.028, 0.779, 0.02],
      [0.054, 0.799, 0.014],
      [0.123, 0.808, 0.002]
    ],
    detailed ? 4 : 2
  )
  m.patch(
    'trim',
    tag.map(([x, y, w]) => [p(x, y + w, 2.279), p(x, y + 0.26 * w, 2.285), p(x, y - w, 2.277)]),
    0xadb4c3
  )
  m.patch(
    'trim',
    tag.map(([x, y, w]) => [p(x, y - w, 2.277), p(x, y - w, 2.239)]),
    carbon
  )
  // Recessed retroreflector in the return of the bumper.
  const corner = loft(
    [
      [0.613, 0.429, 2.305, 0.001],
      [0.687, 0.43, 2.315, 0.012],
      [0.788, 0.438, 2.324, 0.016],
      [0.869, 0.446, 2.32, 0.01],
      [0.891, 0.448, 2.319, 0.001]
    ],
    detailed ? 3 : 1
  )
  m.patch(
    'trim',
    corner.map(([x, y, z, h]) => [
      p(x, y + h + 0.009, z - 0.054),
      p(x, y + h + 0.005, z + 0.003),
      p(x, y - h - 0.005, z + 0.003),
      p(x, y - h - 0.015, z - 0.064)
    ]),
    black
  )
  m.patch(
    'trim',
    corner.map(([x, y, z, h]) => [p(x, y + h, z + 0.004), p(x, y, z + 0.008), p(x, y - h, z + 0.004)]),
    0xb91223
  )
}

function rearDetail(m, s, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  const jet = m.modelId === 'pursuit'
  if (jet) interceptor(m, p, detailed)
  else coupe(m, p, detailed)
  exhaust(m, p, jet, detailed)

  // A recessed number plate in the diffuser on the interceptor, mounted
  // in the central painted bumper on the coupe.
  const {
    plate: [height, z]
  } = outlet[m.modelId]
  m.patch(
    'trim',
    [
      [p(0, height + 0.101, z - 0.087), p(0.216, height + 0.101, z - 0.087)],
      [p(0, height + 0.079, z - 0.005), p(0.235, height + 0.079, z - 0.005)],
      [p(0, height - 0.077, z - 0.005), p(0.235, height - 0.077, z - 0.005)],
      [p(0, height - 0.091, z - 0.114), p(0.25, height - 0.091, z - 0.114)]
    ],
    deep
  )
  // Shorter inboard fences keep the lettering above the diffuser unobstructed.
  for (const x of jet ? [0.128, 0.281, 0.455, 0.648, 0.907] : [0.158, 0.335, 0.532, 0.91]) {
    const end = 2.408 - 0.081 * x
    const h = jet && x < 0.27 ? 0.197 : 0.253
    m.solid(
      'trim',
      [p(x, 0.109, 1.981), p(x, 0.084, end - 0.063), p(x, h - 0.045, end), p(x, h, 2.147)],
      [s * 0.017, 0, 0],
      deep
    )
  }
}

export function rear(m, s, detailed, deck) {
  const p = (x, y, z) => [s * x, y, z]
  const row = (x, a) => a.map(([h, z]) => p(x, h, z))
  // Each station cuts vertically through the trailing edge, lens recess,
  // painted waist, cooling outlet, lower valance, and diffuser.
  const jet = m.modelId === 'pursuit'
  const coupe = m.modelId === 'flow'
  const rails = rearRails[m.modelId] || [
    // x, upper lip, bottom of lamp, throat, sill, diffuser, depth correction
    [0, 0.844, 0.714, 0.647, 0.405, 0.293, 0],
    [0.22, 0.847, 0.716, 0.65, 0.392, 0.29, 0.002],
    [0.448, 0.852, 0.724, 0.662, 0.394, 0.275, 0.003],
    [0.625, 0.869, 0.704, 0.642, 0.395, 0.227, 0.02],
    [0.733, 0.881, 0.676, 0.604, 0.412, 0.213, 0.04],
    [0.827, 0.871, 0.664, 0.578, 0.46, 0.22, 0.038],
    [0.894, 0.848, 0.679, 0.561, 0.505, 0.225, 0.011],
    [0.932, 0.799, 0.693, 0.549, 0.54, 0.26, -0.017],
    [0.961, 0.731, 0.697, 0.533, 0.527, 0.265, -0.035],
    [0.988, 0.681, 0.666, 0.529, 0.527, 0.276, -0.051]
  ]
  const slices = loft(rails, detailed ? 4 : 2)
  const surface = slices.map(([x, top, mid, inlet, foot, base, d]) => {
    const fade = 1 - MathUtils.smoothstep(x, 0.812, 0.988)
    const l = 2.305 + d
    const tip = row(x, [
      [top + 0.042, l - 0.022],
      [top + 0.029, l + 0.009],
      [top + 0.012, l + 0.021],
      [top, l + 0.016],
      [top - 0.006, l - 0.012 * fade]
    ])
    const lens = row(x, [
      [top - 0.006, l - 0.012 * fade],
      [top - 0.018, l - 0.062 * fade],
      [mid + 0.008, l - 0.075 * fade],
      [mid, l - 0.033 * fade]
    ])
    const waist = row(x, [
      [mid, l - 0.033 * fade],
      [mid - 0.003, l - 0.006 * fade],
      [mid - 0.014, l + 0.002 * fade],
      [Math.min(mid - 0.02, inlet + 0.016), l - 0.009 * fade],
      [inlet, l - 0.031 * fade]
    ])
    const recess = 1 - MathUtils.smoothstep(x, 0.213, 0.398)
    const vent = coupe
      ? row(x, [
          [inlet, l - 0.031 * fade],
          [mix(inlet, foot, 0.176), l - 0.031 * fade - 0.094 * recess],
          [mix(inlet, foot, 0.857), l - 0.033 * fade - 0.088 * recess],
          [foot, l - 0.057 * fade]
        ])
      : row(x, [
          [inlet, l - 0.031 * fade],
          [inlet - 0.021 * fade, l - 0.11 * fade],
          [inlet - 0.063 * fade, l - 0.17 * fade],
          [foot + 0.042 * fade, l - 0.174 * fade],
          [foot + 0.018 * fade, l - 0.111 * fade],
          [foot, l - 0.057 * fade]
        ])
    const lower = row(x, [
      [foot, l - 0.057 * fade],
      [mix(foot, base, 0.104), l - 0.024 * fade],
      [mix(foot, base, 0.34), l - 0.005 * fade],
      [mix(foot, base, 0.73), l - 0.036 * fade],
      [base, l - 0.085 * fade]
    ])
    const diffuser = row(x, [
      [base, l - 0.085 * fade],
      [base - 0.015, l - 0.11 * fade],
      [0.179, l - 0.057 * fade],
      [0.127, l + 0.054 * fade],
      [0.102, l + 0.042 * fade],
      [0.137, 2.075]
    ])
    return { tip, lens, waist, vent, lower, diffuser }
  })
  // Roll the upper deck out into the spoiler lip.
  const crown = deckRail(deck, detailed).map(([x, y, z]) => {
    const u = Math.abs(x)
    const [height, , , , , d] = profile(rails, Math.min(0.988, u))
    return [[x, y, z], p(u, mix(y, height + 0.042, 0.45), mix(z, 2.283 + d, 0.61))]
  })
  m.patch('paint', crown)
  m.bridge(
    crown.map(row => row[1]),
    surface.map(r => r.tip[0])
  )
  const patch = (kind, field, color) =>
    m.patch(
      kind,
      surface.map(r => r[field]),
      color
    )
  patch('paint', 'tip')
  patch('glass', 'lens')
  patch(jet ? 'weave' : 'paint', 'waist')
  patch(coupe ? 'paint' : 'trim', 'vent', black)
  patch('paint', 'lower')
  patch('weave', 'diffuser', deep)
  // Turn the corners into the sill rather than ending in a vertical slab.
  const outer = surface.at(-1)
  const seam = ['tip', 'lens', 'waist', 'vent', 'lower', 'diffuser'].flatMap(k => outer[k])
  m.patch(
    'paint',
    seam.map(v => [v, doorPoint(deck, MathUtils.clamp((deck.h - v[1]) / (deck.h - 0.165), 0, 1))])
  )
  if (detailed) frame(m, s, jet)
  if (jet || coupe) return rearDetail(m, s, detailed)

  // Independently formed LED guides, with a dark channel behind each lens.
  const ribbon = (points, mat, depth, color) => {
    const trail = loft(points, detailed && mat === 'lamp' ? 5 : 2)
    if (mat === 'lamp')
      m.patch(
        'trim',
        trail.map(([x, h, r]) => {
          const z = 2.305 + profile(rails, x)[5] + depth
          return [
            p(x, h + r + 0.003, z - 0.066),
            p(x, h + r, z - 0.005),
            p(x, h - r, z - 0.005),
            p(x, h - r - 0.003, z - 0.066)
          ]
        }),
        black
      )
    const rows = trail.map(([x, h, r]) => {
      const d = profile(rails, x)[5]
      const z = 2.305 + d + depth
      return [p(x, h + r, z - 0.008), p(x, h + 0.67 * r, z), p(x, h - 0.64 * r, z), p(x, h - r, z - 0.009)]
    })
    if (mat === 'lamp') guide(m, rows, detailed)
    else m.patch(mat, rows, color)
  }
  ribbon(
    [
      [0, 0.788, 0.008],
      [0.31, 0.788, 0.009],
      [0.49, 0.797, 0.014],
      [0.702, 0.824, 0.019],
      [0.844, 0.815, 0.018],
      [0.911, 0.79, 0.012],
      [0.936, 0.764, 0.004]
    ],
    'lamp',
    -0.011
  )
  ribbon(
    [
      [0.461, 0.753, 0.002],
      [0.578, 0.738, 0.009],
      [0.729, 0.712, 0.014],
      [0.825, 0.714, 0.015],
      [0.902, 0.736, 0.01],
      [0.936, 0.764, 0.006]
    ],
    'lamp',
    -0.018
  )
  if (detailed)
    for (let i = 0; i < 8; i++) {
      const x = 0.575 + 0.032 * i
      ribbon(
        [
          [x, 0.769, 0.002],
          [x + 0.012, 0.762 - 0.003 * i, 0.006],
          [x + 0.026, 0.753 - 0.003 * i, 0.004]
        ],
        'trim',
        -0.036,
        0x8c1921
      )
    }

  // Radiator matrix sits at the back of a recessed, body-coloured opening.
  for (let i = 0; i < (detailed ? 7 : 4); i++) {
    const t = (i + 1) / (detailed ? 8 : 5)
    m.patch(
      'trim',
      slices
        .filter(a => a[0] < 0.91)
        .map(([x, , , hi, lo, , d]) => {
          const y = mix(lo, hi, t)
          return row(x, [
            [y, 2.166 + d],
            [y + 0.006, 2.181 + d],
            [y + 0.012, 2.169 + d]
          ])
        }),
      carbon
    )
  }
  if (detailed)
    for (const x of range(24, 0.237, 0.89)) {
      const [, , hi, lo, , d] = profile(rails, x)
      m.patch(
        'trim',
        [
          [p(x, hi - 0.031, 2.172 + d), p(x + 0.006, hi - 0.032, 2.173 + d)],
          [p(x, lo + 0.025, 2.17 + d), p(x + 0.006, lo + 0.024, 2.171 + d)]
        ],
        deep
      )
    }
  m.patch(
    'trim',
    [
      [p(0, 0.621, 2.205), p(0.211, 0.621, 2.205)],
      [p(0, 0.427, 2.219), p(0.243, 0.427, 2.219)]
    ],
    black
  )
  for (const x of [0.175, 0.333, 0.485, 0.886]) {
    const z = 2.416 - 0.121 * x
    m.solid(
      'trim',
      [p(x, 0.112, 2), p(x, 0.092, z - 0.045), p(x, 0.187, z), p(x, 0.288, 2.149)],
      [s * 0.018, 0, 0],
      deep
    )
  }
  m.patch('lamp', [
    [p(0, 0.219, 2.294), p(0.106, 0.219, 2.291)],
    [p(0, 0.195, 2.308), p(0.091, 0.195, 2.304)]
  ])
  // A sculpted shroud turns up from the undertray around the exhausts.
  m.patch(
    'weave',
    loft(
      [
        [0.296, 0.198, 0.106],
        [0.413, 0.224, 0.104],
        [0.502, 0.334, 0.095],
        [0.563, 0.418, 0.09],
        [0.671, 0.443, 0.09],
        [0.812, 0.445, 0.093],
        [0.914, 0.399, 0.099],
        [0.994, 0.249, 0.123]
      ],
      detailed ? 5 : 2
    ).map(([x, y, b]) =>
      row(x, [
        [y - 0.003, 2.257],
        [y, 2.316],
        [y - 0.019, 2.356],
        [mix(y, b, 0.38), 2.372],
        [b + 0.032, 2.34],
        [b, 2.303],
        [b + 0.01, 2.055]
      ])
    )
  )
  m.patch('lamp', [
    [p(0.71, 0.424, 2.344), p(0.718, 0.413, 2.354)],
    [p(0.832, 0.42, 2.337), p(0.826, 0.41, 2.352)]
  ])
  // Burnished rolled exhaust rims and heat-shielded surrounds.
  for (const x of [0.637, 0.788]) {
    const tube = (rings, tint) =>
      m.patch(
        'trim',
        range(detailed ? 26 : 11, 0, tau).map(q =>
          rings.map(([r, z]) => {
            const u = x + Math.cos(q) * r
            return p(
              u,
              0.294 + Math.sin(q) * r,
              z + 0.023 + 0.012 * Math.sin(q) + 0.245 * (u ** 3.8 - x ** 3.8)
            )
          })
        ),
        tint
      )
    tube(
      [
        [0.092, 2.205],
        [0.089, 2.32],
        [0.081, 2.371],
        [0.079, 2.372]
      ],
      black
    )
    tube(
      [
        [0.084, 2.315],
        [0.081, 2.352],
        [0.08, 2.367]
      ],
      steel
    )
    tube(
      [
        [0.08, 2.367],
        [0.078, 2.389]
      ],
      0x5c5876
    )
    tube(
      [
        [0.078, 2.389],
        [0.074, 2.402],
        [0.064, 2.402],
        [0.062, 2.391]
      ],
      silver
    )
    tube(
      [
        [0.062, 2.391],
        [0.059, 2.381]
      ],
      0x423836
    )
    tube(
      [
        [0.059, 2.381],
        [0.055, 2.362],
        [0, 2.347]
      ],
      black
    )
  }
}

export function nose(m, s, detailed, front) {
  const p = (x, y, z) => [x * s, y, z]
  const jet = m.modelId === 'pursuit'
  const coupe = m.modelId === 'flow'
  const main = coupe ? 0.527 : jet ? 0.337 : 0.365
  const width = coupe ? 0.461 : jet ? 0.302 : 0.423
  const cheek = coupe ? 0.407 : jet ? 0.378 : 0.329
  const inlet = coupe ? 0.581 : jet ? 0.436 : 0.56
  const exit = 0.817
  const shoulder = jet ? 0.657 : 0.738
  const crest = front.arc.map(([x, h]) => [Math.abs(x), h])
  const z = x => -2.381 + 0.066 * MathUtils.smoothstep(x, 0.512, 0.895)
  // The two air intakes share a continuous sill and upper lip. Each is
  // returned inwards where the body turns toward its recessed grille.
  const stations = [
    [0, main, 0.186, 1],
    [width * 0.591, main - (coupe ? 0.004 : 0.023), 0.185, 1],
    [width - 0.059, main - (coupe ? 0.014 : 0.044), 0.188, 1],
    [width - 0.012, main - (coupe ? 0.034 : 0.047), 0.198, 0.82],
    [width, main - (coupe ? 0.057 : 0.063), 0.215, 0.432],
    [width + 0.014, main - 0.073, 0.226, 0.04],
    [inlet - 0.011, cheek - 0.065, 0.211, 0.049],
    [inlet, cheek - 0.056, 0.202, 0.432],
    [inlet + 0.033, cheek - 0.017, 0.196, 0.861],
    [shoulder, cheek, 0.213, 1],
    [exit - 0.032, cheek - 0.005, 0.234, 0.89],
    [exit, cheek - 0.014, 0.247, 0.432],
    [exit + 0.018, cheek - 0.049, 0.249, 0.051],
    [0.86, 0.299, 0.208, 0],
    [0.895, 0.271, 0.184, 0]
  ]
  const stride = detailed ? 3 : 1
  const sections = range((stations.length - 1) * stride, 0, stations.length - 1).map(t => {
    const i = Math.min(stations.length - 2, Math.floor(t))
    const x = mix(stations[i][0], stations[i + 1][0], t - i)
    const [high, low, u] = profile(stations, x)
    const top = profile(crest, x)[0]
    const bottom = Math.max(0.181, Math.min(high - 0.039, low))
    const h = Math.min(high, top - 0.041)
    const v = MathUtils.clamp((u - 0.384) / 0.616, 0, 1)
    const end = z(x)
    const entry = end + 0.011 + 0.019 * v
    const floor = end + 0.025 * v - 0.012
    const lip = [
      p(x, top, -2.315),
      p(x, top - 0.008, Math.min(-2.316, end + 0.014)),
      p(x, top - 0.025, end - 0.002),
      p(x, h + 0.012, end),
      p(x, h, entry)
    ]
    const mouth = [
      lip[4],
      p(x, mix(h, bottom, 0.184), entry + 0.113 * v),
      p(x, mix(h, bottom, 0.848), floor + 0.145 * v),
      p(x, bottom, floor)
    ]
    const apron = [mouth[3], p(x, 0.169 + 0.028 * x, end - 0.008), p(x, 0.152 + 0.015 * x, end - 0.018)]
    const splitter = [
      apron[2],
      p(x, 0.153, end - 0.061),
      p(x, 0.114, end - 0.066),
      p(x, 0.105, end - 0.039),
      p(x, 0.126, -2.123)
    ]
    return { lip, mouth, apron, splitter }
  })
  m.bridge(
    deckRail(front, detailed),
    sections.map(r => r.lip[1])
  )
  m.patch(
    'paint',
    sections.map(r => r.lip.slice(1))
  )
  for (const field of ['apron', 'splitter'])
    m.patch(
      field === 'splitter' ? 'weave' : 'paint',
      sections.map(k => k[field])
    )
  const ends = [0, 4, 7, 11, 14]
  for (let i = 1; i < ends.length; i++) {
    const region = sections.slice(ends[i - 1] * stride, ends[i] * stride + 1)
    m.patch(
      i % 2 ? 'trim' : 'paint',
      region.map(row => row.mouth),
      black
    )
  }
  const outer = sections.at(-1)
  const seam = [...outer.lip, ...outer.mouth.slice(1), ...outer.apron.slice(1)]
  m.patch(
    'paint',
    seam.map(v => [v, doorPoint(front, MathUtils.clamp((front.h - v[1]) / (front.h - 0.165), 0, 1))])
  )
  m.patch(
    'weave',
    outer.splitter.map(v => [v, p(0.853, 0.14, -2.301)])
  )
  // Louvered side ducts and the recessed central radiator.
  for (const t of range(coupe ? 4 : 2, 0.2, 0.85)) {
    const rows = range(detailed ? 7 : 4, inlet + 0.026, exit - 0.017).map(x => {
      const [h, b] = profile(stations, x)
      const y = mix(h, b, t)
      const at = z(x) + 0.061
      return [p(x, y, at + 0.045), p(x, y + 0.008, at), p(x, y + 0.015, at + 0.004)]
    })
    m.patch('trim', rows, carbon)
  }
  for (const x of range(detailed ? 15 : 7, 0.011, width - 0.023)) {
    const [h, b] = profile(stations, x)
    m.patch(
      'trim',
      [
        [p(x, h - 0.014, -2.263), p(x + 0.007, h - 0.014, -2.251)],
        [p(x, b + 0.014, -2.274), p(x + 0.007, b + 0.014, -2.266)]
      ],
      carbon
    )
  }
  if (coupe) {
    for (const t of range(detailed ? 7 : 4, 0.127, 0.894))
      m.patch(
        'trim',
        range(7, 0, width - 0.019).map(x => {
          const [h, b] = profile(stations, x)
          const y = mix(h, b, t)
          return [p(x, y, -2.261), p(x, y + 0.006, -2.296), p(x, y + 0.014, -2.291)]
        }),
        t < 0.3 ? steel : carbon
      )
  } else if (jet) {
    m.solid(
      'weave',
      [
        p(0.03, 0.337, -2.369),
        p(0.032, 0.297, -2.393),
        p(0.081, 0.147, -2.427),
        p(0.113, 0.157, -2.392),
        p(0.059, 0.336, -2.343)
      ],
      [0, 0, 0.083]
    )
  }

  // Trace the headlamp apertures along the rising, rounded wings.
  const crossSections = new Map()
  const bonnet = (z, f, d) => {
    if (!crossSections.has(z)) {
      const sec = section(z, s, m.body)
      crossSections.set(z, { w: sec.w, curve: sec.arc.map(([x, y]) => [Math.abs(x) / sec.w, y]) })
    }
    const { w, curve } = crossSections.get(z)
    return p(f * w, profile(curve, f)[0] + d, z)
  }
  const lens = loft(
    coupe
      ? [
          [-2.299, 0.521, 0.571],
          [-2.264, 0.487, 0.756],
          [-2.172, 0.532, 0.87],
          [-2.068, 0.623, 0.897],
          [-1.945, 0.762, 0.893],
          [-1.877, 0.846, 0.871]
        ]
      : jet
        ? [
            [-2.29, 0.542, 0.554],
            [-2.232, 0.579, 0.715],
            [-2.171, 0.635, 0.878],
            [-2.095, 0.748, 0.912],
            [-1.997, 0.8, 0.913],
            [-1.875, 0.902, 0.91]
          ]
        : [
            [-2.304, 0.492, 0.52],
            [-2.284, 0.533, 0.741],
            [-2.211, 0.689, 0.916],
            [-2.091, 0.838, 0.945],
            [-1.997, 0.912, 0.922]
          ],
    detailed ? 5 : 3
  )
  const housing = (a, b, l, mat, col) =>
    m.patch(
      mat,
      lens.map(([z, v, w]) =>
        range(detailed ? (mat === 'light' ? 2 : 4) : 2, a, b).map(t => bonnet(z, mix(v, w, t), l))
      ),
      col
    )
  housing(-0.06, 1.043, 0.011, 'trim', steel)
  housing(0, 1, 0.016, 'glass')
  if (detailed) {
    // The outer shield bulges over the projectors and lamp guides.
    m.patch(
      'canopy',
      lens.map(([z, v, w]) =>
        range(4).map(t => bonnet(z, mix(v, w, t), 0.026 + (coupe ? 0.035 : 0.009) * Math.sin(t * Math.PI)))
      ),
      lensTint
    )
    if (!jet && !coupe)
      for (const z of [-2.259, -2.213, -2.166]) {
        const [a, b] = profile(lens, z)
        const strip = (t, d) => [
          bonnet(z + d, mix(a, b, t), 0.026),
          bonnet(z + d + 0.009, mix(a, b, t + 0.043), 0.029)
        ]
        m.patch('trim', [strip(0.281, -0.013), strip(0.677, 0.014)], silver)
      }
  }
  if (coupe) {
    housing(0.012, 0.111, 0.021, 'light')
    housing(0.885, 0.962, 0.023, 'light')
    for (const [z, f, h, w] of [
      [-2.2, 0.64, 0.076, 0.069],
      [-2.092, 0.79, 0.052, 0.049]
    ]) {
      const angles = range(detailed ? 19 : 9, 0, tau)
      const optic = (finish, bands, color) =>
        m.patch(
          finish,
          angles.map(a => bands.map(([r, d]) => bonnet(z + r * h * Math.sin(a), f + w * r * Math.cos(a), d))),
          color
        )
      optic(
        'trim',
        [
          [1, 0.021],
          [0.918, 0.03],
          [0.735, 0.028]
        ],
        silver
      )
      optic(
        'trim',
        [
          [0.735, 0.028],
          [0.518, 0.036],
          [0, 0.042]
        ],
        0x486079
      )
      if (detailed)
        optic('light', [
          [0.44, 0.04],
          [0.32, 0.046],
          [0, 0.049]
        ])
    }
  } else if (jet) {
    housing(0.012, 0.147, 0.023, 'light')
    for (const start of [-2.212, -2.151, -2.092])
      m.patch(
        'light',
        range(7, 0, 1).map(t => {
          const z = start + 0.083 * t
          const [a, b] = profile(lens, z)
          const f = mix(a, b, 0.302 + 0.492 * t)
          return [bonnet(z, f, 0.022), bonnet(z - 0.017 * Math.sin(t * Math.PI), f + 0.009, 0.024)]
        })
      )
  } else {
    housing(0.055, 0.242, 0.02, 'light')
    housing(0.775, 0.942, 0.021, 'light')
  }
  if (coupe || jet) {
    if (detailed)
      m.patch(
        'trim',
        range(26, -2.301, coupe ? -0.876 : -1.36).map(z => {
          const f = coupe ? 0.475 - 0.103 * Math.sin((z + 2.301) * 2.57) : 0.418 + 0.016 * (z + 2.301)
          return [bonnet(z, f, 0.004), bonnet(z, f + 0.006, 0.004)]
        }),
        carbon
      )
    return
  }
  const duct = loft(
    [
      [-1.979, 0.316, 0.325],
      [-1.876, 0.274, 0.412],
      [-1.739, 0.293, 0.449],
      [-1.516, 0.412, 0.476],
      [-1.463, 0.459, 0.461]
    ],
    5
  )
  m.patch(
    'trim',
    duct.map(([z, a, b]) => range(4, a, b).map(u => bonnet(z, u, 0.007))),
    deep
  )
  m.patch(
    'paint',
    duct.map(([z, a]) => [bonnet(z, a, 0.01), bonnet(z, a - 0.021, 0.023), bonnet(z, a - 0.072, 0.002)])
  )
  if (detailed) {
    for (let i = 0; i < 4; i++) {
      const z = -1.856 + 0.071 * i
      const a = 0.297 + i * 0.027
      m.patch(
        'trim',
        [
          [bonnet(z, a, 0.01), bonnet(z, 0.408 + i * 0.014, 0.01)],
          [bonnet(z + 0.019, a + 0.016, 0.029), bonnet(z + 0.012, 0.402 + i * 0.014, 0.032)]
        ],
        steel
      )
    }
    m.patch(
      'trim',
      range(28, -2.27, -1.123).map(z => [bonnet(z, 0.49, 0.003), bonnet(z, 0.496, 0.003)]),
      carbon
    )
  }
}
