import {
  black,
  steel,
  silver,
  carbon,
  deep,
  mix,
  loft,
  range,
  deckRail,
  profile,
  section,
  doorPoint,
  tau
} from './car-curves.js'
import { point, upper, fan, shift, bend, blend, emblem, panels } from './car-pursuit-panels.js'

const { sin, cos } = Math
const amber = 0xff9a16

// Both sides use the actual fender rail. A dark ceramic perimeter, three
// optical cells and a separate daytime guide sit under a tinted cover.
function headlight(m, s, fine) {
  const path = [
    [0.361, -2.28, -2.246],
    [0.434, -2.277, -2.186],
    [0.553, -2.245, -2.086],
    [0.719, -2.19, -1.992],
    [0.82, -2.153, -1.916],
    [0.901, -2.113, -1.891],
    [0.942, -2.047, -1.886],
    [0.956, -1.963, -1.883],
    [0.961, -1.906, -1.867]
  ]
  const at = (x, t, h) => {
    const [a, b] = profile(path, x)
    return upper(s, x, mix(a, b, t), fine, h)
  }
  const stations = loft(path, fine ? 3 : 1).map(r => r[0])
  const lamp = stations.map(x => [
    at(x, -0.069, -0.013),
    at(x, -0.019, 0.006),
    at(x, 0, 0.011),
    at(x, 0.246, 0.018),
    at(x, 0.63, 0.016),
    at(x, 0.992, 0.011),
    at(x, 1.05, 0.006),
    at(x, 1.146, -0.029)
  ])
  m.patch(
    'trim',
    lamp.map(r => r.slice(0, 3)),
    steel
  )
  m.patch(
    'trim',
    lamp.map(r => r.slice(2, 6)),
    black
  )
  m.patch(
    'trim',
    lamp.map(r => r.slice(5)),
    deep
  )
  // An illuminated hook at the lower corner turns into a thin blade.
  const edge = stations.map(x => {
    const tip = bend(x, 0.853, 0.961)
    const w = 0.164 + 0.009 * bend(x, 0.36, 0.682)
    const u = 0.04 + 0.482 * tip * tip
    return [at(x, u, 0.026), at(x, u + w, 0.036), at(x, u + w + 0.033, 0.026)]
  })
  m.patch('light', edge)
  if (!fine) {
    // Preserve all three white projector cores on the approaching car.
    // The near headlight uses an individual lens and a reflector for each.
    for (const x of [0.604, 0.716, 0.824]) {
      const ring = range(5, 0, tau).map(a => at(x + 0.027 * cos(a), 0.566 + 0.182 * sin(a), 0.039))
      fan(m, 'light', ring, at(x, 0.566, 0.043))
    }
    return
  }
  const glass = stations.map(x => [
    at(x, 0.243, 0.016),
    at(x, 0.347, 0.039),
    at(x, 0.731, 0.039),
    at(x, 1, 0.014)
  ])
  m.patch('hatch', glass)
  m.patch(
    'trim',
    stations.map(x => [at(x, 0.214, 0.022), at(x, 0.242, 0.022)]),
    silver
  )
  m.patch(
    'light',
    stations.slice(4, -5).map(x => [at(x, 0.846, 0.023), at(x, 0.891, 0.027)])
  )
  for (const x of [path[0][0], path.at(-1)[0]]) {
    const seal = range(4).map(t => [at(x, t, 0.031), at(x, t, -0.01)])
    m.patch('trim', seal, black)
  }
  for (const x0 of [0.562, 0.674, 0.782]) {
    const rows = range(5).map(t => {
      const x = x0 + 0.086 * t
      const k = 0.338 + 0.135 * t
      return [
        at(x, k - 0.091, 0.018),
        at(x, k, 0.024),
        at(x, k + 0.158, 0.034),
        at(x, k + 0.246, 0.038),
        at(x, k + 0.356, 0.026),
        at(x, k + 0.392, 0.015)
      ]
    })
    m.patch('trim', rows, steel)
    m.patch(
      'trim',
      rows.map(r => [shift(r[1], 0, 0.002, -0.003), shift(r[4], 0, 0.002, -0.001)]),
      deep
    )
    const optic = range(10, 0, tau).map(a => {
      const x = x0 + 0.042 + 0.031 * cos(a)
      const u = 0.563 + 0.171 * sin(a)
      return [
        at(x, u, 0.035),
        at(mix(x, x0 + 0.042, 0.22), mix(u, 0.563, 0.22), 0.044),
        at(x0 + 0.042, 0.563, 0.047)
      ]
    })
    m.patch(
      'trim',
      optic.map(r => r.slice(0, 2)),
      silver
    )
    m.patch(
      'light',
      optic.map(r => r.slice(1))
    )
  }
  m.patch(
    'trim',
    range(5).map(t => [
      at(0.903 + 0.026 * t, 0.348 + 0.25 * t, 0.021),
      at(0.925 + 0.011 * t, 0.361 + 0.359 * t, 0.027)
    ]),
    amber
  )
}

function bonnet(m, s, fine) {
  // A progressively deeper scoop above the front dampers. The leading
  // shoulder sits on the hardware bonnet. A raised rear edge shadows
  // the two vents as the front rises over a crest.
  const station = range(fine ? 10 : 5, -2.121, -1.452)
  const lip = station.map(z => {
    const t = (z + 2.121) / 0.669
    const x = 0.133 + 0.097 * t
    const w = 0.034 + 0.133 * t
    const at = (dx, h) => upper(s, x + w * dx, z, fine, h)
    return [
      at(-0.159, -0.01),
      at(-0.046, 0.014),
      at(0.019, 0.019),
      at(0.109, 0.008),
      at(0.884, 0.013),
      at(0.954, 0.019 + 0.035 * t),
      at(1, 0.017 + 0.044 * t),
      at(1.134, 0.009),
      at(1.364, -0.014)
    ]
  })
  m.patch(
    'paint',
    lip.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    lip.map(r => r.slice(2, 6)),
    black
  )
  m.patch(
    'paint',
    lip.map(r => r.slice(5))
  )
  for (const r of [lip[0], lip.at(-1)]) fan(m, 'trim', r, r[3], deep)
  for (const t of fine ? [0.526, 0.689, 0.846] : [0.721]) {
    const path = range(fine ? 3 : 1).map(u => {
      const x = 0.141 + 0.105 * t + u * (0.011 + 0.1 * t)
      const z = -2.121 + 0.669 * t + u * 0.024
      const at = (h, d) => upper(s, x, z + d, fine, h)
      return [at(0.011, -0.031), at(0.024, 0), at(0.027, 0.008), at(0.014, 0.024)]
    })
    m.patch('trim', path, carbon)
    if (fine)
      m.patch(
        'trim',
        path.map(r => [shift(r[1], 0, 0.001, -0.001), shift(r[2], 0, 0.002, 0)]),
        steel
      )
  }
  if (!fine) return
  const seam = loft(
    [
      [0.352, -2.316],
      [0.347, -2.261],
      [0.349, -2.199],
      [0.446, -1.931],
      [0.513, -1.743],
      [0.56, -1.532],
      [0.588, -1.38],
      [0.647, -1.348]
    ],
    4
  )
  m.patch(
    'trim',
    seam.map(([x, z]) => [upper(s, x, z, fine, 0.005), upper(s, x + 0.007, z + 0.001, fine, 0.005)]),
    black
  )
  const port = range(10, -1.765, -1.371).map(z => {
    const t = bend(z, -1.765, -1.371)
    const at = (u, d) => upper(s, 0.768 + 0.073 * t + u, z, fine, d)
    return [
      at(-0.04, -0.006),
      at(-0.027, 0.009),
      at(-0.018, 0.011),
      at(0.068, 0.013),
      at(0.083, 0.008),
      at(0.092, -0.01)
    ]
  })
  m.patch('trim', port, deep)
  for (const z of [-1.716, -1.633, -1.55, -1.467]) {
    const x = 0.768 + 0.073 * bend(z, -1.765, -1.371)
    const slat = range(4).map(t => {
      const at = (d, v) => upper(s, x - 0.014 + t * 0.074, z + d + 0.026 * t, fine, v)
      return [at(-0.027, 0.01), at(0, 0.029), at(0.012, 0.033), at(0.021, 0.011)]
    })
    m.patch('weave', slat)
    m.patch(
      'trim',
      slat.map(r => [shift(r[1], 0, 0.002, 0.003), shift(r[2], 0, 0.002, 0.001)]),
      steel
    )
  }
  const badge = (x, v, d) => upper(s, x, -2.221 + v, fine, 0.017 + d)
  emblem(m, badge, fine)
}

// The chin scissors outward around the intercooler ducts. Use a single
// set of control rails for the top return, aperture and pressure fence.
const fascia = [
  [0, 0.383, 0.155, -2.366],
  [0.135, 0.382, 0.154, -2.369],
  [0.267, 0.384, 0.154, -2.368],
  [0.339, 0.369, 0.172, -2.364],
  [0.421, 0.345, 0.187, -2.348],
  [0.562, 0.369, 0.202, -2.339],
  [0.697, 0.413, 0.196, -2.345],
  [0.819, 0.443, 0.189, -2.339],
  [0.886, 0.427, 0.197, -2.327],
  [0.914, 0.379, 0.212, -2.32],
  [0.919, 0.346, 0.235, -2.315]
]
// The pressure fence wraps onto the bumper. Build its leading edge off
// the splitter rail and roll the top over the face of the side duct.
function canard(m, s, fine, ribs) {
  const p = point(s)
  const cheek = ribs.at(-1)
  const edge = (z, y, h) => {
    const row = section(z, s, panels)
    const t = (row.h - y) / (row.h - row.bottom)
    return doorPoint(row, t, h)
  }
  const strip = loft(
    [
      [-2.315, 0.341, 0.232, 0.001],
      [-2.278, 0.346, 0.196, 0.014],
      [-2.209, 0.347, 0.18, 0.023],
      [-2.108, 0.319, 0.178, 0.026],
      [-2.036, 0.265, 0.192, 0.02],
      [-2.012, 0.224, 0.207, 0.008]
    ],
    fine ? 3 : 1
  ).map(([z, h, l, x]) => {
    const t = (d, w) => edge(z, mix(h, l, d), x * w)
    return [
      edge(z, h + 0.016, -0.008),
      t(-0.046, 0.732),
      t(0, 1.05),
      t(0.055, 0.298),
      t(0.717, 0.184),
      t(0.914, 0.33),
      t(1, 0.892),
      edge(z, l - 0.014, -0.009)
    ]
  })
  m.patch(
    'paint',
    strip.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    strip.map(r => r.slice(2, 6)),
    black
  )
  m.patch(
    'weave',
    strip.map(r => r.slice(5))
  )
  const end = strip[0]
  const start = [cheek[0], cheek[1], cheek[2], cheek[3], cheek[4], cheek[5], cheek[6], cheek[7]]
  m.patch('trim', [start, end], deep)
  const cornerWeb = range(fine ? 2 : 1).map(t => {
    const z = -2.311 + 0.156 * t
    const x = profile(panels, z)[0]
    return [p(x - 0.115, 0.183, z), p(x - 0.028, 0.19, z), p(x - 0.02, 0.319, z), p(x - 0.161, 0.306, z)]
  })
  m.patch('weave', cornerWeb)
  fan(m, 'trim', cheek, p(0.884, 0.261, -2.242), black)
  if (fine) {
    // Three air strakes in the side duct sit behind a fine amber marker.
    for (const f of [0.268, 0.47, 0.673]) {
      const louvre = strip.slice(1, -1).map((r, i) => {
        const a = blend(r[2], r[6], f - (0.083 * i) / strip.length)
        return [
          shift(a, -0.017 * s, 0.008, 0),
          shift(a, 0.001 * s, 0.003, 0),
          shift(a, 0.002 * s, -0.002, 0),
          shift(a, -0.016 * s, -0.013, 0)
        ]
      })
      m.patch('weave', louvre)
      m.patch(
        'trim',
        louvre.map(r => [shift(r[1], s * 0.001, 0, 0.001), shift(r[2], s * 0.001, 0, 0.001)]),
        f > 0.6 ? deep : steel
      )
    }
    const marker = range(8).map(t => {
      const z = -2.223 + 0.192 * t
      const y = 0.385 + 0.043 * t
      const w = 0.004 + 0.007 * Math.sin(t * Math.PI)
      return [
        edge(z, y - w - 0.006, -0.006),
        edge(z, y - w, 0.006),
        edge(z, y + w, 0.007),
        edge(z, y + w + 0.008, -0.005)
      ]
    })
    m.patch('trim', marker, deep)
    m.patch(
      'trim',
      marker.slice(1, -1).map(r => [shift(r[1], 0.001 * s, 0, 0), shift(r[2], s * 0.002, 0, 0)]),
      amber
    )
  }
  const corner = range(fine ? 8 : 3).map(t => {
    const z = -2.303 + 0.509 * t
    const x = profile(panels, z)[0]
    const k = bend(t, 0.48, 1)
    const at = (u, h) => p(x + u, h, z)
    return [
      at(-0.214, 0.161),
      at(-0.083, 0.112),
      at(0.029 - 0.013 * k, 0.121),
      at(0.045 - 0.026 * k, 0.136),
      at(0.046 - 0.028 * k, 0.164 + 0.021 * k),
      at(-0.048, 0.203 + 0.008 * k)
    ]
  })
  m.patch('weave', corner)
  for (const r of [corner[0], corner.at(-1)]) fan(m, 'trim', r, r[2], black)
  const fin = loft(
    [
      [0.799, 0.143, -2.398, -0.004],
      [0.895, 0.163, -2.394, 0.001],
      [0.932, 0.176, -2.369, 0.004],
      [0.961, 0.188, -2.327, 0.012],
      [0.99, 0.202, -2.251, 0.018],
      [1.026, 0.224, -2.159, 0.024],
      [1.046, 0.24, -2.084, 0.026],
      [1.059, 0.247, -2.04, 0.016]
    ],
    fine ? 2 : 1
  ).map(([x, y, z, h]) => {
    const at = (u, v, d) => p(x + u, y + v, z + d)
    return [
      at(-0.079, 0.031, 0.066),
      at(-0.009, h, 0.014),
      at(0.008, h - 0.005, -0.004),
      at(0.012, h - 0.021, -0.009),
      at(0.011, -0.041, 0.009),
      at(-0.064, -0.059, 0.109)
    ]
  })
  m.patch('weave', fin)
  m.patch(
    'trim',
    fin.map(r => [shift(r[2], 0.001 * s, 0.001, -0.002), shift(r[3], 0.001 * s, 0.003, -0.001)]),
    steel
  )
  for (const r of [fin[0], fin.at(-1)]) fan(m, 'trim', r, r[2], deep)
  // A tie plate turns the rocker upwards into the rolled arch lip.
  const lip = loft(
    [
      [-1.991, 1.061, 0.127, 0.172],
      [-1.893, 1.077, 0.121, 0.187],
      [-1.829, 1.079, 0.118, 0.22],
      [-1.788, 1.079, 0.129, 0.246],
      [-1.763, 1.064, 0.167, 0.198]
    ],
    fine ? 2 : 1
  ).map(([z, x, l, h]) => [
    p(x - 0.17, l + 0.023, z),
    p(x - 0.084, l, z),
    p(x - 0.014, l + 0.005, z),
    p(x, l + 0.018, z),
    p(x - 0.001, h, z),
    p(x - 0.077, h + 0.031, z)
  ])
  m.patch('weave', lip)
  for (const r of [lip[0], lip.at(-1)]) fan(m, 'trim', r, r[3], deep)
  if (fine)
    m.patch(
      'trim',
      lip.map(r => [shift(r[3], s * 0.002, 0.002, 0), shift(r[3], s * 0.002, 0.007, 0)]),
      steel
    )
}

export function face(m, s, fine, row) {
  const p = point(s)
  const ribs = loft(fascia, fine ? 3 : 1).map(([x, h, base, z]) => {
    const at = (v, d) => p(x, v, z + d)
    return [
      at(h + 0.029, 0.004),
      at(h + 0.021, -0.008),
      at(h, -0.002),
      at(h - 0.013, 0.022),
      at(h - 0.027, 0.102),
      at(base + 0.023, 0.119),
      at(base + 0.01, -0.006),
      at(base - 0.016, -0.061),
      at(base - 0.032, -0.065),
      at(base - 0.054, -0.056),
      at(base - 0.064, 0.061)
    ]
  })
  m.bridge(
    deckRail(row, fine),
    ribs.map(r => r[0])
  )
  m.patch(
    'paint',
    ribs.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    ribs.map(r => r.slice(2, 5)),
    deep
  )
  m.patch(
    'trim',
    ribs.map(r => r.slice(4, 6)),
    black
  )
  m.patch(
    'weave',
    ribs.map(r => r.slice(5))
  )
  m.patch(
    'trim',
    ribs.map(r => [shift(r[7], 0, 0, -0.001), shift(r[8], 0, 0, -0.002)]),
    steel
  )
  canard(m, s, fine, ribs)
  // The Y shaped blade rises from the floor to meet the bumper shoulder.
  const blade = range(fine ? 8 : 3).map(t => {
    const x = 0.267 + 0.23 * t ** 0.83
    const y = 0.374 - 0.212 * t
    const z = -2.373 - 0.023 * t
    const at = (u, d, h) => p(x + u, y + h, z + d)
    return [
      at(-0.037, 0.156, 0.039),
      at(-0.04, 0.019, 0.03),
      at(-0.019, 0.004, 0.016),
      at(0.018, 0, -0.001),
      at(0.041, 0.006, -0.006),
      at(0.062, 0.026, -0.004),
      at(0.093, 0.158, 0.012)
    ]
  })
  m.patch(
    'weave',
    blade.map(r => r.slice(0, 3))
  )
  m.patch(
    'paint',
    blade.map(r => r.slice(2, 6))
  )
  m.patch(
    'trim',
    blade.map(r => r.slice(5)),
    deep
  )
  for (const b of [blade[0], blade.at(-1)]) fan(m, 'trim', b, b[4], deep)
  if (fine) {
    for (const v of [0.157, 0.296, 0.435, 0.574, 0.713, 0.852]) {
      const rows = range(7, 0.485, 0.898).map(x => {
        const [h, b, z] = profile(fascia, x)
        const y = mix(b, h, v)
        const d = 0.049 + 0.015 * bend(x, 0.757, 0.89)
        return [
          p(x, y - 0.005, z + 0.094),
          p(x, y - 0.004, z + d),
          p(x, y + 0.003, z + d + 0.004),
          p(x, y + 0.011, z + 0.108)
        ]
      })
      m.patch('trim', rows, black)
    }
    for (const x of range(14, 0.004, 0.278)) {
      const [h, b, z] = profile(fascia, x)
      m.patch(
        'trim',
        [b + 0.006, h - 0.018].map(y => {
          const u = x * (1.527 - ((y - b) / (h - b)) * 0.697)
          return [
            p(u, y, z + 0.111),
            p(u + 0.006, y, z + 0.079),
            p(u + 0.012, y, z + 0.078),
            p(u + 0.02, y, z + 0.103)
          ]
        }),
        deep
      )
    }
    for (const u of [0.104, 0.347, 0.59, 0.834]) {
      m.patch(
        'trim',
        range(6, 0, 0.406 - 0.142 * u).map(x => {
          const [h, b, z] = profile(fascia, x)
          const y = mix(b, h, u)
          return [p(x, y - 0.005, z + 0.088), p(x, y + 0.001, z + 0.061), p(x, y + 0.006, z + 0.079)]
        }),
        carbon
      )
    }
    for (const x of [0.587, 0.794]) {
      m.patch(
        'weave',
        range(6).map(t => {
          const u = x + 0.104 * (1 - t) - 0.023 * t * t
          const [h, b, z] = profile(fascia, u)
          const y = mix(b - 0.034, h + 0.009, t)
          return [
            p(u - 0.026, y, z + 0.139),
            p(u - 0.013, y, z + 0.007),
            p(u + 0.002, y, z - 0.002),
            p(u + 0.013, y, z + 0.004),
            p(u + 0.026, y, z + 0.087)
          ]
        })
      )
    }
    for (const t of [0.296, 0.713]) {
      m.patch(
        'trim',
        range(7, 0.583, 0.812).map(x => {
          const [h, b, z] = profile(fascia, x)
          const y = mix(b, h, t)
          return [p(x, y - 0.004, z + 0.047), p(x, y, z + 0.046), p(x, y + 0.004, z + 0.05)]
        }),
        steel
      )
    }
  }
  if (!fine) {
    const brace = range(2).map(t => {
      const x = 0.781 - 0.097 * t
      const [h, b, z] = profile(fascia, x)
      const y = mix(b - 0.021, h, t)
      return [p(x - 0.013, y, z + 0.042), p(x, y, z + 0.003), p(x + 0.013, y, z + 0.038)]
    })
    m.patch('trim', brace, carbon)
    for (const v of [0.34, 0.68]) {
      const path = range(4, 0.47, 0.88).map(x => {
        const [h, b, z] = profile(fascia, x)
        const y = mix(b, h, v)
        return [p(x, y, z + 0.053), p(x, y + 0.008, z + 0.039)]
      })
      m.patch('trim', path, deep)
    }
  }
  headlight(m, s, fine)
  bonnet(m, s, fine)
}
