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
  banks: [0.112],
  y: 0.252,
  z: 2.354,
  width: 1.016,
  height: 1.018,
  plate: [0.52, 2.326],
  glow: [0.803, 2.341]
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
  const lift = x => 0.014 - 0.01 * centre(x) - 0.027 * edge(x)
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
      a(lamp - 0.08 - 0.002 * f, -0.002),
      a(0.644 + 0.012 * f, 0.033 + 0.015 * c),
      a(0.611 + 0.009 * f, 0.018 + 0.018 * c),
      a(0.554 + 0.01 * f, 0.008 + 0.013 * c),
      a(0.453 + 0.026 * f, 0.008 + 0.019 * c),
      a(0.424 + 0.032 * f, 0.017 + 0.012 * c),
      a(0.39 + 0.033 * f, -0.018)
    ]
  })
  m.patch('paint', rear, carbon, true)
  join(m, row, rear, detailed)
  // Continue the lower lip into the curved flank. The valance follows
  // the same section samples on both sides of the bumper joint.
  function corner(u) {
    const r = section(1.854 + 0.4 * u, s, shell, m.trike)
    const h = 0.227 + 0.197 * smoothstep(u, 0.03, 1.019)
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
    const h = 0.416 + 0.029 * f
    const z = 0.029 + 0.006 * smoothstep(x, 0.226, 0.351)
    const t = (y, d, w) => p(x - w * e, y, z + d - 0.008 * e)
    return [
      r.at(-1),
      t(h - 0.003, -0.006, 0.033),
      t(h - 0.017, -0.004, 0.036),
      t(0.304 + 0.037 * f, -0.052 + 0.022 * e, 0.048),
      t(0.198 + 0.016 * f, -0.063 + 0.027 * e, 0.052),
      t(0.139 + 0.022 * f, 0.01, 0.054),
      t(0.116 + 0.031 * f, -0.004, 0.062),
      t(0.147, -0.134, 0.062)
    ]
  })
  const seam = bumper.at(-1),
    anchor = corner(1)
  const fillet = range(detailed ? 6 : 3, 1 / 6, 1).map(u =>
    anchor.map((v, i) => {
      const [x, y, z] = blends(seam[i], v, u)
      return [x + s * sin(u * PI) * 0.017, y, z + 0.019 * sin(u * PI)]
    })
  )
  const surround = [...bumper, ...fillet, ...range(detailed ? 14 : 7, 0.96, 0).map(corner)]
  m.patch(
    'weave',
    surround.map(r => r.slice(0, 3))
  )
  m.patch(
    'weave',
    surround.map(r => r.slice(5))
  )
  m.patch(
    'trim',
    surround.map(r => r.slice(2, 6)),
    deep
  )
  // Split airflow around a central pair of low exhausts. The shadow
  // beneath the painted brow sweeps back around the plate and flares
  // across a pair of pressure outlets at the corners of the bumper.
  const valance = range(detailed ? 28 : 12, 0, 0.822)
  const vee = x => smoothstep(x, 0.223, 0.342)
  const cap = x => smoothstep(x, 0.704, 0.839)
  const channel = (x, h, d = 0) => p(x, h, 0.031 + 0.008 * vee(x) + d - 0.009 * cap(x))
  const recess = valance.map(x => {
    const b = vee(x),
      e = cap(x),
      t = centre(x)
    const pt = (h, d) => channel(x, h, d)
    return [
      pt(0.637 + 0.012 * t - 0.037 * e, -0.02),
      pt(0.625 + 0.013 * t - 0.048 * e, 0.007),
      pt(0.609 + 0.012 * t - 0.041 * e, 0.005),
      pt(0.592 + 0.005 * t - 0.042 * e, -0.006 - 0.002 * b),
      pt(0.473 + 0.012 * t + 0.029 * e, -0.007),
      pt(0.426 + 0.025 * t + 0.032 * e, 0.006),
      pt(0.415 + 0.023 * t + 0.026 * e, 0.004),
      pt(0.411 + 0.019 * t + 0.017 * e, -0.033)
    ]
  })
  // Leave the top and bottom bevels to the woven insert. Doubling
  // those faces with black trim made the thin lip sparkle at a distance.
  m.patch('trim', recess.map(r => r.slice(2, 6)), deep)
  m.patch(
    'weave',
    recess.map(r => r.slice(0, 3))
  )
  m.patch(
    'weave',
    recess.map(r => r.slice(5))
  )
  const endcap = recess.at(-1)
  m.patch('weave', [endcap, endcap.map(([x, y, z]) => [x + s * 0.016, y, z - 0.044])])
  const vents = range(detailed ? 19 : 8, 0.28, 0.816)
  const opening = vents.map(x => {
    const turn = 1 - smoothstep(x, 0.281, 0.403),
      e = cap(x)
    const a = (y, d) => channel(x, y, d)
    return [
      a(0.55 - 0.036 * turn - 0.016 * e, 0.002),
      a(0.542 - 0.036 * turn - 0.02 * e, 0.01),
      a(0.528 - 0.031 * turn - 0.022 * e, 0.004),
      a(0.461 + 0.023 * turn + 0.031 * e, 0.001),
      a(0.446 + 0.023 * turn + 0.029 * e, 0.01),
      a(0.432 + 0.03 * turn + 0.03 * e, -0.019)
    ]
  })
  m.patch('trim', opening, black)
  m.patch(
    'weave',
    opening.map(r => r.slice(0, 2))
  )
  if (detailed)
    for (const x of range(19, 0.321, 0.783)) {
      const tip = 1 - smoothstep(x, 0.298, 0.411) + cap(x)
      m.patch(
        'trim',
        [0.464 + 0.012 * tip, 0.531 - 0.029 * tip].map(h => [
          channel(x - 0.004, h, 0.002),
          channel(x, h, 0.005),
          channel(x + 0.005, h, 0.003)
        ]),
        carbon
      )
    }
  const lip = range(detailed ? 22 : 10, 0.231, 0.83).map(x => {
    const t = smoothstep(x, 0.22, 0.446),
      e = cap(x)
    const p = (h, d) => channel(x, h + 0.024 * t + 0.022 * e, d - 0.024 * e)
    return [
      p(0.358, -0.05),
      p(0.352, 0.009),
      p(0.341, 0.014),
      p(0.318, 0.013),
      p(0.293, 0.006),
      p(0.214, -0.033),
      p(0.179, -0.028),
      p(0.149, 0.005)
    ]
  })
  m.patch(
    'weave',
    lip.map(row => row.slice(0, 5))
  )
  m.patch(
    'trim',
    lip.map(row => row.slice(4)),
    black
  )
  for (const r of [lip[0], lip.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], black)
  for (const t of [0, 1]) {
    const fins = range(detailed ? 14 : 5, 0.251, 0.788).map(x => {
      const h = 0.194 + 0.073 * t + 0.013 * smoothstep(x, 0.233, 0.453)
      return [
        channel(x, h, -0.04),
        channel(x, h + 0.008, 0.001),
        channel(x, h + 0.016, 0.002),
        channel(x, h + 0.02, -0.035)
      ]
    })
    m.patch('trim', fins, carbon)
  }
  const end = surround.at(-1)
  m.patch('trim', [end, end.map(() => end[0])], deep)
  // Single light guide with recessed lower blades in the corners.
  const paths = range(detailed ? 37 : 17, 0, 0.914)
  const ray = (x, v, d) => {
    const g = smoothstep(x, 0.444, 0.754)
    const f = 1 - 0.51 * smoothstep(x, 0.868, 0.914)
    return p(
      x,
      0.79 + lift(x) + v * (0.044 + 0.009 * g) * f - 0.015 * g,
      0.023 + d - 0.014 * v * v * f + 0.005 * g
    )
  }
  m.patch(
    'trim',
    paths.map(x => [-1.1, -0.97, -0.74, 0.667, 1, 1.08].map(v => ray(x, v, 0.004))),
    black
  )
  m.patch(
    'trim',
    paths.map(x => [-0.866, -0.521, 0.482, 0.896].map(v => ray(x, v, 0.011))),
    0x270512
  )
  m.patch(
    'lamp',
    paths.map(x => [-0.17, -0.08, 0.04, 0.174, 0.246].map(v => ray(x, v + 0.291 + 0.204 * centre(x), 0.017)))
  )
  m.patch(
    'lamp',
    range(detailed ? 21 : 8, 0.468, 0.876).map(x => {
      const e = smoothstep(x, 0.778, 0.877)
      return [-0.132, -0.045, 0.138].map(v => ray(x, v - 0.481 + 0.058 * centre(x) + 0.36 * e * e, 0.016))
    })
  )
  if (detailed) {
    for (const x of range(7, 0.508, 0.83)) {
      const row = range(5).map(t => [0, 0.007].map(u => ray(x + u - 0.009 * t, 0.12 - 0.764 * t, 0.014)))
      m.patch('trim', row, 0x661321)
    }
    m.patch(
      'canopy',
      paths.map(x =>
        [-1, -0.856, -0.61, -0.219, 0.18, 0.58, 0.8, 0.996].map(v => ray(x, v, 0.036 - 0.008 * v * v))
      ),
      lensTint
    )
    // Follow the actual paint stations so the return under the boot
    // stays continuous even at a single pixel in the chase camera.
    m.patch(
      'trim',
      rear.filter(r => abs(r[5][0]) < 0.74).map(r =>
        [0, 1 / 6].map(t => {
          const [x, y, z] = blends(r[5], r[4], t)
          return [x, y, z + 0.0015]
        })
      ),
      carbon
    )
    m.patch(
      'light',
      [0.131, 0.176].map(x => [p(x, 0.606, 0.04), p(x, 0.614, 0.041)])
    )
    // Countersunk fittings and inset parking sensors below the lamp band.
    for (const [x, y, d, r] of [
      [0.212, 0.454, 0.031, 0.005],
      [0.212, 0.587, 0.03, 0.005],
      [0.361, 0.571, 0.041, 0.012],
      [0.751, 0.572, 0.043, 0.011]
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
    const x = 0.642 + 0.112 * sin(a)
    const h = 0.493 + 0.004 * sin(a)
    const q = 0.024 * Math.max(0, 1 - sin(a) ** 8) ** 0.5
    const pt = (v, d) => p(x + v * q * 0.27, h + q * v, 0.053 + d)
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
  // Wider raised letters fill the panel above the shut line. Seat the
  // backs in the sloping paint so the outer strokes don't sink into it.
  function mount(x, y, depth) {
    const edge = 0.033 + 0.015 * smoothstep(abs(x), 0.232, 0.362)
    return [x, y, 2.294 + mix(edge, -0.002, (y - 0.644) / 0.08) + depth]
  }
  for (const [i, letter] of marque.entries()) {
    const point = ([a, b]) => {
      const x = (i - 2.5) * 0.11 + 0.064 * (a - 0.5)
      return [x, 0.67 + 0.047 * b + 0.012 * x * x]
    }
    for (let j = 1; j < letter.length; j++) {
      if (!letter[j] || !letter[j - 1]) continue
      const a = point(letter[j - 1]),
        b = point(letter[j])
      const u = a[0] - b[0],
        v = a[1] - b[1],
        r = 0.0055 / Math.hypot(u, v)
      m.patch(
        'trim',
        [a, b].map(([x, y]) => [
          mount(x + v * r, y - u * r, -0.001),
          mount(x + v * r, y - u * r, 0.005),
          mount(x - v * r, y + u * r, 0.005),
          mount(x - v * r, y + u * r, -0.001)
        ]),
        silver
      )
    }
  }
}

export function apron(m, detailed) {
  for (const s of [-1, 1]) {
    const p = (x, h, z) => [s * x, h, z]
    // A curved edge finishes the tray. Three short fences each side
    // emerge from the shadow below it, then tuck in at the road.
    const rail = range(detailed ? 26 : 12, 0.204, 0.829).map(x => {
      const a = MathUtils.smoothstep(x, 0.606, 0.846)
      const h = 0.133 + 0.022 * x + 0.016 * a
      const z = 2.354 - 0.248 * x ** 3.86
      return [
        p(x, h + 0.05, z - 0.056),
        p(x, h + 0.018, z - 0.004),
        p(x, h + 0.005, z + 0.001),
        p(x, h - 0.009, z),
        p(x, h - 0.013, z - 0.017),
        p(x, h - 0.018, z - 0.145)
      ]
    })
    m.patch('weave', rail)
    for (const end of [rail[0], rail.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], deep)
    for (const x of [0.247, 0.469, 0.698]) {
      const z = 2.352 - 0.252 * x ** 3.82
      const y = 0.091 + 0.039 * x
      m.solid(
        'weave',
        [
          p(x, 0.227, z - 0.218),
          p(x, 0.122, z - 0.24),
          p(x, y, z - 0.151),
          p(x, y + 0.006, z - 0.047),
          p(x, 0.16, z + 0.016),
          p(x, 0.202, z + 0.018),
          p(x, 0.314, z - 0.025)
        ],
        [s * 0.012, 0, 0]
      )
    }
    const t = range(detailed ? 42 : 18, 0, tau)
    const pipe = (a, r, z) =>
      p(
        outlet.banks[0] + r * 0.077 * cos(a),
        outlet.y + r * 0.076 * sin(a),
        outlet.z + z - 0.004 * r * cos(a)
      )
    const shell = (col, knots) =>
      m.patch(
        'trim',
        t.map(a => knots.map(([r, z]) => pipe(a, r, z))),
        col
      )
    shell(black, [
      [1.427, -0.126],
      [1.368, -0.048],
      [1.233, -0.051],
      [1.077, -0.059],
      [0, -0.114]
    ])
    shell(0x34373c, [
      [1.079, -0.07],
      [1.066, -0.017],
      [1, -0.004],
      [0.927, -0.019]
    ])
    shell(0x91a1b2, [
      [1.044, -0.009],
      [1.014, 0.003],
      [0.943, 0.005],
      [0.92, -0.006]
    ])
    shell(black, [
      [0.933, -0.001],
      [0.887, -0.019],
      [0.807, -0.033],
      [0.705, -0.082],
      [0, -0.114]
    ])
    if (detailed) {
      shell(0x896760, [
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
