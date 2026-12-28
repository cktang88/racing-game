// Sirena R. A front-mounted motor, narrow two-seat cabin and a low,
// cut-back boot between raised rear shoulders. Lengths are in metres.
import { MathUtils } from 'three'
import {
  black,
  carbon,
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
import { interior } from './car-interior.js'
import { nose } from './car-flow-nose.js'
import { tail, outlet, apron } from './car-flow-tail.js'
import { blades, spokes } from './car-flow-parts.js'

const { smoothstep } = MathUtils
const { sin, cos, min, max, abs, PI } = Math
const alloy = 0x91a1b2

// Z, half width, bonnet or deck, fender and belt line.
const panels = [
  [-2.315, 0.933, 0.506, 0.566, 0.451],
  [-2.21, 0.977, 0.562, 0.635, 0.489],
  [-2.026, 1.016, 0.628, 0.764, 0.595],
  [-1.763, 1.048, 0.689, 0.877, 0.703],
  [-1.435, 1.057, 0.739, 0.935, 0.798],
  [-1.189, 1.044, 0.766, 0.925, 0.787],
  [-0.923, 1.008, 0.791, 0.889, 0.752],
  [-0.734, 0.982, 0.805, 0.866, 0.718],
  [-0.273, 0.953, 0.815, 0.843, 0.684],
  [0.176, 0.946, 0.812, 0.852, 0.698],
  [0.516, 0.96, 0.815, 0.891, 0.721],
  [0.829, 1.004, 0.829, 0.965, 0.772],
  [1.117, 1.066, 0.853, 1.023, 0.804],
  [1.409, 1.092, 0.895, 1.063, 0.821],
  [1.673, 1.085, 0.945, 1.071, 0.81],
  [1.94, 1.061, 0.987, 1.047, 0.782],
  [2.128, 1.031, 1.004, 1.018, 0.751],
  [2.254, 1.007, 1.009, 0.993, 0.713]
]
panels.doorRelief = 0.68

const cabin = [
  // Z, crown, cant rail, glass sill width and sill height
  [-0.936, 0.777, 0.702, 0.818, 0.872],
  [-0.803, 0.865, 0.733, 0.845, 0.867],
  [-0.587, 0.995, 0.715, 0.871, 0.855],
  [-0.303, 1.157, 0.663, 0.86, 0.844],
  [-0.04, 1.291, 0.627, 0.855, 0.847],
  [0.105, 1.339, 0.621, 0.852, 0.853],
  [0.367, 1.365, 0.63, 0.852, 0.87],
  [0.636, 1.354, 0.647, 0.865, 0.915],
  [0.827, 1.324, 0.651, 0.88, 0.964],
  [1.085, 1.25, 0.636, 0.87, 1.012],
  [1.43, 1.116, 0.606, 0.845, 1.05],
  [1.683, 1.012, 0.549, 0.802, 1.043],
  [1.848, 0.954, 0.491, 0.769, 1.008]
]
const header = 0.042,
  hinge = 0.743

// Slight double crown, with a more abrupt roll into the side glass.
// The backlight is narrower than the cabin, leaving space for a flying
// buttress and a small heat outlet in each rear haunch.
function roof(z, s, u, d = 0) {
  const [h, w, , base] = profile(cabin, z)
  const drop = max(0.003, (h - base) * 0.122)
  const ridge = smoothstep(z, -0.101, 0.123) * (1 - smoothstep(z, 0.573, 0.837))
  return [s * w * u, h - drop * (0.69 * u * u + 0.31 * u ** 6) + 0.012 * ridge * sin(PI * u) ** 2 + d, z]
}

function sidePoint(z, s, t, d = 0) {
  const [h, w, l, b] = profile(cabin, z)
  const a = h - max(0.003, (h - b) * 0.122)
  const f = smoothstep(z, 0.764, 1.501)
  const curve = sin(PI * t)
  const x = mix(w, l, t) + curve * (0.027 + 0.014 * f)
  // The flying buttress folds into the deck below the two wing shoes.
  const land = smoothstep(z, 1.614, 1.804)
  const y = mix(a, b - 0.035, t) + curve * (0.021 + 0.019 * f - 0.04 * land)
  return [s * (x + d), y + d * 0.51, z]
}

function cockpit(m, s, fine) {
  const span = range(fine ? 10 : 5)
  const top = range(fine ? 10 : 4, header, hinge)
  m.patch(
    'paint',
    top.map(z => span.map(t => roof(z, s, t))),
    carbon,
    true
  )
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      top.map(z => [a, b].map(x => roof(z, s, x / profile(cabin, z)[1], 0.003)))
    )

  const screen = range(fine ? 16 : 6, -0.936, header)
  const hatch = range(fine ? 16 : 7, hinge, 1.848)
  for (const zs of [screen, hatch]) {
    m.patch(
      'canopy',
      zs.map(z => span.map(u => roof(z, s, u))),
      undefined,
      true
    )
    const rear = zs === hatch
    m.patch(
      'trim',
      zs.map(z => [rear ? 0.899 : 0.937, 1.005].map(u => roof(z, s, u, -0.004))),
      black
    )
    for (const [a, b] of [
      [zs[0], zs[0] + (rear ? 0.062 : 0.117)],
      [zs.at(-1) - (rear ? 0.164 : 0.035), zs.at(-1)]
    ])
      m.patch(
        'trim',
        range(fine ? 3 : 1, a, b).map(z => span.map(u => roof(z, s, u, -0.006))),
        black
      )
  }
  const side = (z, t, d) => sidePoint(z, s, t, d)
  const front = t => 0.064 - 0.762 * t - 0.033 * t * t
  const back = t => 0.712 + 0.554 * t - 0.061 * t * t
  const window = (t, u, d) => side(mix(front(t), back(t), u), t, d)
  const path = range(fine ? 9 : 4)
  // End the quarter light in a narrow, raked point rather than an upright.
  m.patch(
    'paint',
    path.map(t => range(fine ? 10 : 4, -0.936, front(t)).map(z => side(z, t))),
    carbon,
    true
  )
  m.patch(
    'canopy',
    path.map(t => range(fine ? 22 : 8).map(u => window(t, u))),
    undefined,
    true
  )
  m.patch(
    'paint',
    path.map(t => range(fine ? 19 : 7, back(t), 1.848).map(z => side(z, t))),
    carbon,
    true
  )
  const edge = (ts, kind, color) =>
    m.patch(
      kind,
      range(fine ? 20 : 7).map(u => ts.map(([t, d]) => window(t, u, d))),
      color
    )
  edge(
    [
      [0, 0],
      [0.045, 0.013],
      [0.092, 0.012]
    ],
    'paint'
  )
  edge(
    [
      [0.092, 0.012],
      [0.13, 0.009],
      [0.161, 0.003]
    ],
    'glass'
  )
  edge(
    [
      [0.782, 0.003],
      [0.876, 0.01],
      [0.934, -0.003]
    ],
    'glass'
  )
  if (fine) {
    edge(
      [
        [0.097, 0.013],
        [0.108, 0.013],
        [0.117, 0.009]
      ],
      'trim',
      alloy
    )
    edge(
      [
        [0.838, 0.011],
        [0.851, 0.013],
        [0.866, 0.009]
      ],
      'trim',
      silver
    )
  }
  for (const [curve, l, r] of [
    [front, -0.012, 0.034],
    [t => 0.59 + 0.102 * t, -0.054, 0.051],
    [back, -0.038, 0.008]
  ]) {
    const points = range(fine ? 10 : 4, 0.12, 0.837)
    m.patch(
      'glass',
      points.map(t => [
        side(curve(t) + l, t, 0.007),
        side(curve(t) + (l + r) / 2, t, 0.012),
        side(curve(t) + r, t, 0.007)
      ])
    )
    if (fine)
      m.patch(
        'trim',
        points.map(t => [l - 0.005, l + 0.006].map(x => side(curve(t) + x, t, 0.01))),
        steel
      )
  }
  // The rear shelf masks the hidden deck beneath the glass.
  m.patch(
    'trim',
    range(fine ? 14 : 5, 0.624, 1.799).map(z => {
      const [h, , w] = profile(cabin, z)
      const [, base, shoulder] = profile(panels, z)
      return [0, 0.53, 0.754, 0.886, 0.987].map(t => [
        s * w * t,
        min(h - 0.014, mix(base, shoulder, t * t) + 0.023),
        z
      ])
    }),
    black
  )
  if (s === 1) interior(m, cabin, header, fine)
  if (fine) {
    // Tin-bronze heater traces and fitted wiper blades.
    for (const z of range(8, 0.909, 1.59))
      m.patch(
        'trim',
        [z, z + 0.0034].map(a => span.slice(0, -1).map(u => roof(a, s, u, -0.009))),
        0x896760
      )
    const blade = (t, z, d) =>
      roof(-0.787 + 0.093 * t * t + (s < 0 ? 0.061 * t : 0.046 * (1 - t)) + z, s, 0.037 + t * 0.867, d)
    const sweep = range(13)
    m.patch(
      'trim',
      sweep.map(t => [
        blade(t, 0, 0.003),
        blade(t, 0.007, 0.016),
        blade(t, 0.017, 0.012),
        blade(t, 0.021, 0.002)
      ]),
      deep
    )
    m.patch(
      'trim',
      sweep.map(t => [blade(t, 0.007, 0.016), blade(t, 0.011, 0.016)]),
      steel
    )
    m.patch(
      'trim',
      range(6).map(t =>
        [-0.007, 0.007].map(q => blade(mix(0.831, 0.424, t), mix(-0.047, 0.006, t) + q, 0.026 - 0.015 * t))
      ),
      black
    )
  }
  const stop = (z, d) => range(fine ? 8 : 3, 0, 0.21).map(u => roof(z, s, u / 0.638, d))
  m.patch('glass', [stop(0.727, 0.003), stop(0.769, 0.007), stop(0.819, 0.002)])
  m.patch('lamp', [stop(0.764, 0.008), stop(0.791, 0.007)])
}

function shoulder(m, s, z, x, d = 0.005) {
  const { w, arc } = section(z, s, panels, m.trike)
  const y = profile(
    arc.map(([a, b]) => [abs(a), b]),
    min(x, w)
  )[0]
  return [s * x, y + d, z]
}

function flanks(m, s, fine) {
  const skin = (z, t, d) => doorPoint(section(z, s, panels, m.trike), t, d)
  const rocker = range(fine ? 20 : 7, -0.974, 0.973).map(z => {
    const f = smoothstep(z, 0.148, 0.973)
    const x = profile(panels, z)[0]
    const at = (w, y) => [s * (x + w), y, z]
    return [
      skin(z, 0.796 - 0.241 * f, -0.006),
      skin(z, 0.823 - 0.232 * f, 0.014),
      at(-0.041, 0.213 + 0.127 * f),
      at(0.004, 0.174 + 0.047 * f),
      at(0.026, 0.161 + 0.015 * f),
      at(0.037, 0.134),
      at(0.026, 0.113),
      at(-0.144, 0.126)
    ]
  })
  m.patch(
    'paint',
    rocker.map(r => r.slice(0, 4))
  )
  m.patch(
    'weave',
    rocker.map(r => r.slice(3))
  )
  if (fine)
    m.patch(
      'trim',
      rocker.map(r => r.slice(4, 6).map(([x, y, z], i) => [x + s * (i ? 0.001 : 0.003), y + 0.002, z])),
      steel
    )
  // The trailing extraction slot vents the front wheel into the sill.
  const lip = t => -0.953 + 0.117 * t + 0.041 * t * t
  const vent = (t, v, d = 0) => skin(lip(t) + v * (0.204 - 0.137 * t), 0.018 + t * 0.706, d)
  const points = range(fine ? 9 : 4)
  m.patch(
    'glass',
    points.map(t => [0, 0.45, 1].map(u => vent(t, u, 0.008)))
  )
  const rail = (path, k, c) =>
    m.patch(
      k,
      points.map(t => path.map(([u, d]) => vent(t, u, d * (1 - 0.4 * t)))),
      c
    )
  rail(
    [
      [-0.061, -0.013],
      [0.01, 0.029],
      [0.056, 0.036],
      [0.116, 0.017],
      [0.159, 0.003]
    ],
    'weave'
  )
  rail(
    [
      [0.836, 0.008],
      [0.935, 0.031],
      [0.989, 0.029],
      [1.067, -0.005]
    ],
    'trim',
    deep
  )
  if (fine) {
    rail(
      [
        [0.872, 0.03],
        [0.909, 0.034]
      ],
      'trim',
      silver
    )
    for (const t of range(7, 0.09, 0.88))
      m.patch(
        'trim',
        [0.155, 0.53, 0.901].map(v => [
          vent(t, v, 0.024),
          vent(t + 0.019, v, 0.023),
          vent(t + 0.022, v, 0.011)
        ]),
        steel
      )
    // Continue each shut line around both bottom corners while the sill
    // rises over the rear haunch. Both sides of a join use the same points.
    const door = loft(
      [
        [-0.714, 0],
        [-0.711, 0.302],
        [-0.696, 0.538],
        [-0.684, 0.691],
        [-0.673, 0.737],
        [-0.616, 0.74],
        [-0.273, 0.74],
        [0.149, 0.74],
        [0.392, 0.69],
        [0.56, 0.622],
        [0.623, 0.596],
        [0.641, 0.548],
        [0.642, 0.321],
        [0.626, 0]
      ],
      4
    )
    m.patch(
      'trim',
      door.map(([z, t], i) => {
        const [a, b] = door[max(0, i - 1)]
        const [c, e] = door[min(i + 1, door.length - 1)]
        const dz = c - a,
          dy = 0.53 * (e - b)
        const scale = 0.0034 / Math.hypot(dz, dy)
        return [-scale, scale].map(u => skin(z - dy * u, t + (dz * u) / 0.53, 0.007))
      }),
      deep
    )
    const handle = range(12, 0, PI)
    const socket = (t, w, d) => skin(0.436 + 0.108 * cos(t), 0.07 + w * sin(t), d)
    m.patch(
      'glass',
      handle.map(t => [socket(t, -0.059, 0.006), socket(t, 0, 0.01), socket(t, 0.056, 0.006)])
    )
    m.patch(
      'trim',
      handle.map(t => [
        socket(t, -0.033, 0.015),
        socket(t, -0.019, 0.026),
        socket(t, 0.027, 0.025),
        socket(t, 0.036, 0.012)
      ]),
      alloy
    )
    for (const [z, tip, tint] of [
      [-1.908, -0.073, 0xffb506],
      [1.898, 0.069, 0xd31a0e]
    ]) {
      const stripe = (t, w, d) => skin(z + tip * t + w, 0.284 + 0.379 * t, d + 0.011)
      m.patch(
        'trim',
        range(9).map(t => [
          stripe(t, -0.015, 0.003),
          stripe(t, -0.011, 0.01),
          stripe(t, 0.01, 0.007),
          stripe(t, 0.015, 0.003)
        ]),
        deep
      )
      m.patch(
        'trim',
        range(9, 0.08, 0.92).map(t => [stripe(t, -0.007, 0.019), stripe(t, 0.008, 0.019)]),
        tint
      )
    }
  }
  // Air channel on top of the rear quarter, outside the hatch edge.
  const post = (t, u, h) => {
    const x = 0.846 + 0.053 * t + u * (0.076 - 0.028 * t)
    return shoulder(m, s, 1.013 + 0.597 * t + 0.086 * u, x, h)
  }
  const path = range(fine ? 12 : 5)
  m.patch(
    'glass',
    path.map(t => [post(t, 0, 0.006), post(t, 0.5, 0.014), post(t, 1, 0.006)])
  )
  m.patch(
    'weave',
    path.map(t => [post(t, 0.872, 0.009), post(t, 1, 0.024), post(t, 1.132, -0.002)])
  )
  if (fine) {
    for (const t of range(5, 0.14, 0.869))
      m.patch(
        'trim',
        [0.006, 0.903].map(u => [post(t, u, 0.019), post(t + 0.03, u, 0.022), post(t + 0.055, u, 0.012)]),
        carbon
      )
    if (s < 0) {
      const cap = (a, r, d) => skin(0.841 + 0.093 * r * cos(a), 0.18 + 0.155 * r * sin(a), d)
      m.patch(
        'trim',
        range(26, 0, tau).map(a => [cap(a, 1, 0.006), cap(a, 0.941, 0.007)]),
        deep
      )
    }
  }
}

function mirror(m, s, fine) {
  const at = (x, y, z) => [s * x, y, z]
  const sections = range(fine ? 7 : 3)
  m.patch(
    'weave',
    sections.map(t => {
      const root = 0.802 + 0.182 * t
      const z = -0.406 + 0.154 * t
      const y = 0.813 + 0.135 * t
      const w = 0.055 - 0.024 * sin(PI * t)
      return [
        at(root, y, z - w),
        at(root + 0.017, y - 0.021, z - w),
        at(root + 0.035, y - 0.023, z + w),
        at(root, y + 0.008, z + w),
        at(root, y, z - w)
      ]
    })
  )
  const lens = (a, r, z) => {
    const x = 1.038 + 0.127 * r * cos(a)
    return at(x, 0.973 + 0.052 * r * sin(a) + 0.079 * (x - 1), z - 0.179 * (x - 1))
  }
  const q = range(fine ? 20 : 8, 0, tau)
  const face = (r, z) => q.map(a => lens(a, r, z))
  m.patch('paint', [face(0, -0.39), face(0.519, -0.372), face(0.897, -0.329), face(1, -0.294)])
  m.patch('trim', [face(1, -0.294), face(0.986, -0.258), face(0.959, -0.242), face(0.838, -0.244)], deep)
  m.patch('trim', [face(0.838, -0.244), face(0.59, -0.246), face(0, -0.244)], 0x85abbd)
  if (fine)
    m.patch(
      'light',
      range(9, 0.307, PI - 0.41).map(a => [lens(a, 1.008, -0.307), lens(a, 1.008, -0.296)])
    )
}

function body(m, s, fine, skin) {
  cockpit(m, s, fine)
  flanks(m, s, fine)
  mirror(m, s, fine)
  nose(m, s, fine, skin)
  tail(m, s, fine, skin.at(-1))
}

export const flow = {
  profile: panels,
  roof: cabin,
  shadowWing: { fin: [1.492, 1.094, 0.227], sport: [1.163, 1.002, 0.21] },
  bow: 0.177,
  stern: 0.131,
  square: true,
  body,
  mount(frame, aero, trike) {
    // Match the shortened tail exactly on the three-wheel conversion.
    if (!trike) return
    frame.scale.set(0.69, 0.565, 0.745)
    frame.position.set(0, 0.715, 0.153)
  },
  apron,
  spokes,
  aero: blades,
  outlet,
  sills: true,
  printHeight: 0.482,
  decal: 'flow',
  stripes: [
    [0.096, 0.173],
    [0.19, 0.202]
  ]
}
