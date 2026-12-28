// Rear screen grille, light guides and flat-six exhaust.
import { MathUtils } from 'three'
import {
  lensTint,
  profile,
  range,
  tau,
  mix,
  section,
  doorPoint,
  deep,
  black,
  silver,
  steel,
  carbon
} from './car-curves.js'
import { cabin, shell, blends, deck, join } from './car-vespro-shape.js'

const { smoothstep } = MathUtils
const { PI, sin, cos, abs } = Math
export const outlet = {
  banks: [0.563],
  y: 0.266,
  z: 2.341,
  width: 1.46,
  height: 1.006,
  plate: [0.52, 2.326],
  glow: [0.78, 2.341]
}

function engineCover(m, s, detailed) {
  const rake = (x, t, d = 0) => [
    s * x,
    0.995 - 0.086 * t - 0.013 * (x / 0.572) ** 2 + d,
    1.748 + 0.301 * t - 0.032 * (x / 0.57) ** 2
  ]
  const ribs = range(detailed ? 18 : 8, 0, 0.506)
  const ledge = ribs.map(x => [
    deck(s, x, 1.599, -0.008),
    rake(x, -0.029, 0.003),
    rake(x, 0.983, 0.006),
    deck(s, x, 2.116, -0.009)
  ])
  m.patch('paint', ledge)
  const edge = ledge.at(-1)
  const arc = range(detailed ? 7 : 3).map(t =>
    edge.map(([x, y, z], i) => {
      const end = deck(s, abs(x) + [0.055, 0.109, 0.075, 0.053][i], z, -0.006)
      const p = blends([x, y, z], end, t)
      p[1] += sin(t * PI) * [0, 0.008, 0.004, 0][i]
      return p
    })
  )
  m.patch('paint', arc, carbon, true)
  // Run the factory stripes under the opening lip. Use its actual
  // break line so neither side of the crease clips the vinyl.
  for (const [a, b] of m.stripes) {
    const track = x => {
      const screen = range(3, 1.634, 1.709).map(z => {
        const [h, w, , l] = profile(cabin, z)
        return [x * s, h - (0.122 * (h - l) * 0.15 * x) / (w * 0.534) + 0.003, z]
      })
      return [...screen, rake(x, -0.029, 0.007), rake(x, 0.06, 0.008)]
    }
    m.patch('stock', [track(a), track(b)])
  }
  const cut = x => smoothstep(x, 0.454, 0.509)
  const grate = ribs.map(x => [
    rake(x, 0.036 + 0.107 * cut(x), 0.008),
    rake(x, 0.052 + 0.098 * cut(x), 0.017),
    rake(x, 0.946 - 0.062 * cut(x), 0.017),
    rake(x, 0.973 - 0.088 * cut(x), 0.004)
  ])
  m.patch('trim', grate, black)
  for (const x of range(detailed ? 11 : 6, 0.045, 0.491)) {
    const w = detailed ? 0.0095 : 0.014
    m.patch(
      'trim',
      [0.089 + 0.09 * cut(x), 0.899 - 0.077 * cut(x)].map(t => [
        rake(x - w, t, 0.017),
        rake(x - w, t, 0.031),
        rake(x - 0.004, t, 0.033),
        rake(x + w, t, 0.032),
        rake(x + w, t, 0.016)
      ]),
      carbon
    )
    if (detailed)
      m.patch(
        'trim',
        [0.093 + 0.085 * cut(x), 0.897 - 0.082 * cut(x)].map(t => [
          rake(x - w, t, 0.032),
          rake(x - 0.004, t, 0.034)
        ]),
        steel
      )
  }
  m.patch(
    'lamp',
    [0.063, 0.964].map(t => [0.007, 0.012, 0.02, 0.025, 0.031].map(x => rake(x, t, 0.027)))
  )
}

export function tail(m, s, detailed, row) {
  engineCover(m, s, detailed)
  const edge = x => smoothstep(x, 0.762, 0.96)
  const centre = x => smoothstep(x, 0.378, 0.838)
  const lift = x => 0.025 * centre(x) - 0.043 * edge(x)
  const p = (x, h, d) => [s * x, h, 2.294 - 0.032 * edge(x) + d]
  const spans = [...range(detailed ? 25 : 12, 0, 0.858), ...range(detailed ? 6 : 3, 0.867, 0.925)]
  const rear = spans.map(x => {
    const e = edge(x),
      f = centre(x)
    const arc = smoothstep(x, 0.867, 0.928)
    const a = (h, d) => p(x - 0.055 * e * smoothstep(0.63 - h, 0, 0.32), h, mix(d, 0.019, arc))
    const lamp = 0.79 + lift(x)
    const c = smoothstep(x, 0.232, 0.362)
    return [
      a(0.876 - 0.05 * e, -0.007 + 0.018 * e),
      a(lamp + 0.049 - 0.012 * e, 0.001),
      a(lamp + 0.039 - 0.013 * e, 0.005),
      a(lamp - 0.042, -0.014),
      a(lamp - 0.064 - 0.017 * f, -0.002),
      a(0.627 + 0.038 * f, 0.021 + 0.009 * c),
      a(0.579 + 0.042 * f, 0.019 + 0.031 * c),
      a(0.496 + 0.049 * f, 0.016 + 0.036 * c),
      a(0.433 + 0.047 * f, 0.026 + 0.018 * c),
      a(0.409 + 0.042 * f, 0.028 + 0.009 * c),
      a(0.39 + 0.033 * f, -0.018)
    ]
  })
  m.patch('paint', rear, carbon, true)
  join(m, row, rear, detailed)
  // Continue the lower lip into the curved flank. The valance follows
  // the same section samples on both sides of the bumper joint.
  function corner(u) {
    const r = section(1.854 + 0.4 * u, s, shell, m.trike)
    const h = 0.211 + 0.209 * smoothstep(u, 0.03, 1.019)
    const point = (q, d = 0) => doorPoint(r, (r.h - q) / (r.h - r.bottom), d)
    return [
      point(h + 0.005, -0.021),
      point(h, 0.006),
      point(h - 0.011, 0.015),
      point(mix(h, 0.153, 0.37), 0.019),
      point(mix(h, 0.153, 0.784), 0.028),
      point(0.163, 0.031),
      point(0.133, 0.024),
      point(0.145, -0.065)
    ]
  }
  const bumper = rear.map((r, i) => {
    const x = spans[i],
      f = centre(x),
      e = edge(x)
    const h = 0.408 + 0.035 * f
    const z = 0.029 + 0.006 * smoothstep(x, 0.226, 0.351)
    const t = (y, d, w) => p(x - w * e, y, z + d - 0.008 * e)
    return [
      r.at(-1),
      t(h - 0.003, -0.006, 0.033),
      t(h - 0.017, -0.004, 0.036),
      t(0.302 + 0.041 * f, -0.022, 0.048),
      t(0.21 + 0.021 * f, -0.018, 0.052),
      t(0.156 + 0.019 * f, 0.001, 0.054),
      t(0.116 + 0.031 * f, -0.004, 0.062),
      t(0.147, -0.134, 0.062)
    ]
  })
  const seam = bumper.at(-1),
    anchor = corner(1)
  const fillet = range(detailed ? 6 : 3, 1 / 6, 1).map(u =>
    anchor.map((v, i) => {
      const [x, y, z] = blends(seam[i], v, u)
      return [x + s * sin(u * PI) * 0.016, y, z + 0.006 * sin(u * PI)]
    })
  )
  const surround = [...bumper, ...fillet, ...range(detailed ? 14 : 7, 0.96, 0).map(corner)]
  m.patch('weave', surround)
  m.patch(
    'trim',
    surround.map(r => r.slice(2, 6).map(([x, y, z]) => [x + s * 0.001 * edge(abs(x)), y, z + 0.001])),
    deep
  )
  const brakeVent = range(detailed ? 16 : 6, 0, 0.379)
  const grille = (x, h, d) => {
    const e = smoothstep(x, 0.298, 0.382)
    return p(x, h + 0.018 * e, 0.033 + d - 0.011 * e)
  }
  const bars = brakeVent.map(x => {
    const e = smoothstep(x, 0.296, 0.379)
    return [
      [0.378, 0.001],
      [0.369, 0.003],
      [0.351, -0.009],
      [0.256 + 0.041 * e, -0.008],
      [0.233 + 0.048 * e, 0.003],
      [0.228 + 0.05 * e, -0.003]
    ].map(([h, d]) => grille(x, h, d))
  })
  m.patch('trim', bars, black)
  m.patch(
    'weave',
    bars.map(r => r.slice(0, 2))
  )
  m.patch(
    'weave',
    bars.map(r => r.slice(4))
  )
  if (detailed) {
    for (const x of range(14, 0.013, 0.359)) {
      const t = smoothstep(x, 0.296, 0.385)
      m.patch(
        'trim',
        [0.254 + 0.036 * t, 0.359].map(h => [
          grille(x - 0.003, h, -0.008),
          grille(x, h, -0.001),
          grille(x + 0.003, h, 0.001),
          grille(x + 0.005, h, -0.007)
        ]),
        carbon
      )
    }
    for (const h of [0.299, 0.334])
      m.patch(
        'trim',
        brakeVent.map(x => [grille(x, h, -0.004), grille(x, h + 0.004, 0.002)]),
        carbon
      )
  }
  // A shallow black plinth hides the edge of the fog light.
  m.patch(
    'trim',
    [
      [p(0, 0.174, 0.031), p(0.094, 0.174, 0.031), p(0.107, 0.189, 0.02)],
      [p(0, 0.224, 0.034), p(0.094, 0.224, 0.034), p(0.106, 0.22, 0.026)]
    ],
    black
  )
  const end = surround.at(-1)
  m.patch('trim', [end, end.map(() => end[0])], deep)
  // The lights taper to a single ribbon over the boot latch.
  const paths = range(detailed ? 37 : 17, 0, 0.914)
  const ray = (x, v, d) => {
    const g = smoothstep(x, 0.444, 0.754)
    const f = 1 - 0.908 * smoothstep(x, 0.838, 0.914)
    return p(x, 0.79 + lift(x) + v * (0.042 + 0.024 * g) * f, 0.018 + d - 0.017 * v * v * f + 0.005 * g)
  }
  m.patch(
    'trim',
    paths.map(x => [-1.1, -0.97, -0.74, 0.667, 1, 1.08].map(v => ray(x, v, 0.004))),
    black
  )
  m.patch(
    'trim',
    paths.map(x => [-0.866, -0.521, 0.482, 0.896].map(v => ray(x, v, 0.011))),
    0x430414
  )
  m.patch(
    'lamp',
    paths.map(x => [-0.17, -0.08, 0.04, 0.174, 0.246].map(v => ray(x, v + 0.109 * centre(x), 0.016)))
  )
  m.patch(
    'lamp',
    range(detailed ? 17 : 7, 0.443, 0.899).map(x => {
      const g = smoothstep(x, 0.443, 0.732)
      return [-0.053, 0.017, 0.134].map(v => ray(x, v - 0.034 - 0.51 * g, 0.018))
    })
  )
  if (detailed) {
    for (const x of range(15, 0.602, 0.868)) {
      const row = range(3).map(t => [0, 0.009].map(u => ray(x + u + 0.019 * t, 0.074 - 0.562 * t, 0.02)))
      m.patch('trim', row, 0x922623)
    }
    m.patch(
      'canopy',
      paths.map(x => [-0.96, -0.763, 0.019, 0.66, 0.986].map(v => ray(x, v, 0.026 - 0.014 * v * v))),
      lensTint
    )
    // Two tiny registration lamps under a curved boot shut line.
    m.patch(
      'trim',
      range(14, 0, 0.737).map(x => [
        p(x, 0.652 + 0.038 * centre(x), 0.022 + 0.0095 * smoothstep(x, 0.232, 0.362)),
        p(x, 0.659 + 0.038 * centre(x), 0.021 + 0.0095 * smoothstep(x, 0.232, 0.362))
      ]),
      deep
    )
    m.patch(
      'light',
      [0.131, 0.176].map(x => [p(x, 0.606, 0.025), p(x, 0.614, 0.023)])
    )
    // Countersunk fittings and inset parking sensors below the lamp band.
    for (const [x, y, d, r] of [
      [0.212, 0.454, 0.031, 0.005],
      [0.212, 0.587, 0.03, 0.005],
      [0.361, 0.557, 0.052, 0.012],
      [0.856, 0.597, 0.053, 0.011]
    ]) {
      const ring = (v, q) => range(10, 0, tau).map(a => p(x + r * v * cos(a), y + r * v * sin(a), d + q))
      m.patch('trim', [ring(1.11, 0.001), ring(0.791, 0.004), ring(0, 0.002)], steel)
    }
    if (s === 1) script(m)
  }
  const rim = (x, h, z) => [s * x, h, z]
  m.patch(
    'trim',
    [0.441, 0.601].map(h => [rim(0, h, 2.323), rim(0.211, h, 2.323), rim(0.221, h, 2.32)]),
    black
  )
  const reflector = range(detailed ? 16 : 8, -PI * 0.5, PI * 0.5)
  const bezels = reflector.map(a => {
    const x = 0.719 + 0.149 * sin(a)
    const h = 0.499 + 0.017 * sin(a)
    const q = 0.017 * Math.max(0, 1 - sin(a) ** 8) ** 0.5
    const pt = (v, d) => p(x + v * q * 0.27, h + q * v, 0.056 + d)
    return [
      pt(-1.27, -0.012),
      pt(-1.022, 0.002),
      pt(-0.399, 0.003),
      pt(0, 0.004),
      pt(0.428, 0.003),
      pt(1, 0.002),
      pt(1.255, -0.011)
    ]
  })
  m.patch('trim', bezels, black)
  m.patch(
    'lamp',
    bezels.map(r => r.slice(2, 5))
  )
}

// Raised lettering centred above the registration recess.
function script(m) {
  const marque = [
    [
      [0, 1],
      [0.37, 0],
      [0.967, 1]
    ],
    [[1, 1], [0.1, 1], [0, 0], [0.913, 0], null, [0.028, 0.521], [0.771, 0.521]],
    [
      [1, 1],
      [0.23, 1],
      [0.03, 0.865],
      [0.104, 0.57],
      [0.888, 0.43],
      [0.942, 0.225],
      [0.741, 0],
      [0, 0]
    ],
    [
      [0, 0],
      [0.113, 1],
      [0.863, 1],
      [1, 0.863],
      [0.939, 0.615],
      [0.725, 0.5],
      [0.085, 0.5]
    ],
    [
      [0, 0],
      [0.106, 1],
      [0.848, 1],
      [1, 0.839],
      [0.949, 0.628],
      [0.73, 0.498],
      [0.061, 0.498],
      null,
      [0.546, 0.498],
      [0.936, 0]
    ],
    [
      [0.09, 0.188],
      [0.17, 0.835],
      [0.38, 1],
      [0.898, 1],
      [1, 0.774],
      [0.912, 0.151],
      [0.694, 0],
      [0.282, 0],
      [0.09, 0.188]
    ]
  ]
  for (const [i, letter] of marque.entries()) {
    const point = ([a, b]) => {
      const x = (i - 2.5) * 0.099 + 0.06 * (a - 0.5)
      const h = 0.683 + 0.028 * b + 0.012 * x * x
      return [x, h, 2.318 - 0.036 * x * x - 0.017 * b * 0.15]
    }
    for (let j = 1; j < letter.length; j++) {
      if (!letter[j] || !letter[j - 1]) continue
      const a = point(letter[j - 1]),
        b = point(letter[j])
      const u = a[0] - b[0],
        v = a[1] - b[1],
        r = 0.0024 / Math.hypot(u, v)
      m.patch(
        'trim',
        [a, b].map(([x, y, z]) => [
          [x + v * r, y - u * r, z - 0.005],
          [x + v * r, y - u * r, z],
          [x - v * r, y + u * r, z],
          [x - v * r, y + u * r, z - 0.005]
        ]),
        silver
      )
    }
  }
}

export function apron(m, detailed) {
  for (const s of [-1, 1]) {
    const p = (x, h, z) => [s * x, h, z]
    for (const x of [0.119, 0.254, 0.366]) {
      const z = 2.34 - 0.124 * x
      const y = 0.089 + 0.046 * x
      m.solid(
        'weave',
        [
          p(x, 0.177, z - 0.24),
          p(x, 0.118, z - 0.22),
          p(x, y, z),
          p(x, 0.181, z + 0.014),
          p(x, 0.254, z - 0.028)
        ],
        [s * 0.015, 0, 0]
      )
      if (detailed)
        m.patch(
          'trim',
          [0, 0.015].map(u => [
            p(x + u, y + 0.008, z + 0.002),
            p(x + u, 0.181, z + 0.016),
            p(x + u, 0.208, z + 0.001)
          ]),
          steel
        )
    }
    m.patch(
      'lamp',
      [0, 0.084].map(x => [p(x, 0.186, 2.33), p(x, 0.196, 2.333), p(x, 0.206, 2.331)])
    )
    const t = range(detailed ? 32 : 14, 0, tau)
    const pipe = (a, r, z) =>
      p(outlet.banks[0] + r * 0.118 * cos(a), outlet.y + r * 0.079 * sin(a), outlet.z + z - 0.02 * r * cos(a))
    const shell = (col, knots) =>
      m.patch(
        'trim',
        t.map(a => knots.map(([r, z]) => pipe(a, r, z))),
        col
      )
    shell(black, [
      [1.341, -0.136],
      [1.304, -0.042],
      [1.193, -0.024],
      [1.077, -0.031],
      [0, -0.039]
    ])
    shell(steel, [
      [1.079, -0.07],
      [1.066, -0.017],
      [1, -0.004],
      [0.927, -0.019]
    ])
    shell(silver, [
      [1.044, -0.009],
      [1.014, 0.003],
      [0.943, 0.005],
      [0.92, -0.006]
    ])
    shell(black, [
      [0.933, -0.001],
      [0.887, -0.019],
      [0.807, -0.033],
      [0.733, -0.041],
      [0, -0.039]
    ])
    if (detailed) {
      shell(carbon, [
        [0.864, -0.026],
        [0.83, -0.024],
        [0.806, -0.032]
      ])
      for (const a of range(18, 0, tau).slice(1))
        m.patch(
          'trim',
          [
            [pipe(a, 0.951, -0.009), pipe(a + 0.063, 0.951, -0.009)],
            [pipe(a, 0.871, -0.023), pipe(a + 0.063, 0.871, -0.023)]
          ],
          carbon
        )
    }
  }
}
