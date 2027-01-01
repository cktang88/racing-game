// Sirena R. A front-engined two-seat GT. The long hood rises to the
// cowl, running into a high waist and a fastback pinched at its tail.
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
  [-2.315, 0.973, 0.714, 0.722, 0.621],
  [-2.217, 0.992, 0.746, 0.774, 0.663],
  [-2.047, 1.018, 0.777, 0.856, 0.734],
  [-1.774, 1.049, 0.802, 0.922, 0.824],
  [-1.405, 1.061, 0.817, 0.962, 0.841],
  [-1.179, 1.049, 0.824, 0.941, 0.821],
  [-0.933, 1.022, 0.828, 0.92, 0.786],
  [-0.735, 1.002, 0.833, 0.906, 0.765],
  [-0.231, 0.971, 0.827, 0.883, 0.732],
  [0.23, 0.964, 0.826, 0.901, 0.751],
  [0.55, 0.979, 0.837, 0.948, 0.789],
  [0.88, 1.029, 0.847, 1.016, 0.847],
  [1.184, 1.086, 0.867, 1.074, 0.891],
  [1.424, 1.109, 0.899, 1.094, 0.901],
  [1.663, 1.103, 0.943, 1.08, 0.885],
  [1.942, 1.08, 0.977, 1.038, 0.844],
  [2.106, 1.055, 1.004, 1.013, 0.802],
  [2.254, 1.023, 1.044, 0.982, 0.751]
]
panels.doorRelief = 1.16

const cabin = [
  // Z, crown, cant rail, glass sill width and sill height
  [-0.936, 0.788, 0.716, 0.808, 0.896],
  [-0.799, 0.867, 0.742, 0.849, 0.892],
  [-0.581, 1.016, 0.733, 0.881, 0.892],
  [-0.329, 1.165, 0.688, 0.878, 0.887],
  [-0.062, 1.294, 0.657, 0.874, 0.889],
  [0.118, 1.349, 0.655, 0.872, 0.891],
  [0.397, 1.377, 0.655, 0.871, 0.903],
  [0.632, 1.368, 0.651, 0.875, 0.947],
  [0.827, 1.336, 0.632, 0.891, 0.984],
  [1.052, 1.274, 0.596, 0.91, 1.026],
  [1.349, 1.168, 0.522, 0.887, 1.071],
  [1.639, 1.047, 0.483, 0.841, 1.057],
  [1.848, 0.943, 0.46, 0.808, 1.019]
]
const header = 0.092,
  hinge = 0.826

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
  const front = t => 0.114 - 0.812 * t - 0.029 * t * t
  const back = t => 0.796 + 0.533 * t - 0.076 * t * t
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
        [0.084, 0.012],
        [0.101, 0.016],
        [0.112, 0.015],
        [0.124, 0.01]
      ],
      'trim',
      alloy
    )
    edge(
      [
        [0.823, 0.01],
        [0.841, 0.014],
        [0.861, 0.014],
        [0.874, 0.01]
      ],
      'trim',
      silver
    )
  }
  for (const [curve, l, r] of [
    [front, -0.012, 0.034],
    [t => 0.625 + 0.081 * t, -0.032, 0.026],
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
  const stop = (z, d) => range(fine ? 8 : 3, 0, 0.208).map(u => roof(z, s, u / 0.638, d))
  m.patch('glass', [stop(0.799, 0.003), stop(0.832, 0.007), stop(0.871, 0.002)])
  m.patch('lamp', [stop(0.828, 0.008), stop(0.855, 0.007)])
  // Two continuous ribs carry the outboard feet of the louvers. Their
  // lower edges sink beneath the painted shoulder of the backlight.
  const rib = range(fine ? 21 : 8, 1.035, 1.729).map(z => {
    const k = smoothstep(z, 1.031, 1.099) * (1 - smoothstep(z, 1.641, 1.73))
    const p = (u, h) => roof(z, s, u, k * h - 0.005 * (1 - k))
    return [
      p(0.954, -0.016),
      p(0.964, 0.025),
      p(0.986, 0.032),
      p(1.016, 0.029),
      p(1.037, 0.013),
      p(1.036, -0.019)
    ]
  })
  m.patch('trim', rib, deep)
  if (fine)
    m.patch(
      'trim',
      rib.map(r => r.slice(2, 4).map(([x, y, z]) => [x, y + 0.001, z])),
      steel
    )
  // Floating carbon louvers shade the parcel shelf and widen into the buttresses.
  for (const start of [1.088, 1.306, 1.517]) {
    const rails = range(fine ? 16 : 7)
    const wing = rails.map(t => {
      const end = smoothstep(t, 0.81, 1)
      const z = start + 0.043 * t * t
      const p = (u, h) => {
        const [x, y] = roof(z, s, t * 1.021)
        return [x, y + h - 0.019 * end + 0.006 * (1 - t * t), z + u * (1 - 0.154 * end)]
      }
      return [
        p(-0.005, 0.007),
        p(0.031, 0.021),
        p(0.082, 0.022),
        p(0.13, 0.012),
        p(0.131, 0.002),
        p(0.047, -0.007),
        p(-0.005, 0.007)
      ]
    })
    m.patch(
      'weave',
      wing.map(r => r.slice(0, 4))
    )
    m.patch(
      'trim',
      wing.map(r => r.slice(3, 5)),
      alloy
    )
    m.patch(
      'trim',
      wing.map(r => r.slice(4)),
      deep
    )
    const cap = wing.at(-1)
    m.patch('trim', [cap, cap.map(() => cap[0])], deep)
  }
}

function shoulder(m, s, z, x, d = 0.005) {
  const { w, arc } = section(z, s, panels, m.trike)
  const y = profile(
    arc.map(([a, b]) => [abs(a), b]),
    min(x, w)
  )[0]
  return [s * x, y + d, z]
}

// Roll a second shoulder below the sill line. The flare and door hollow
// live in the main door skin so the decals wrap with the metal.
function flankRelief(z, t) {
  const gate = smoothstep(z, -1.072, -0.809) * (1 - smoothstep(z, 0.18, 0.838))
  const fold = smoothstep(t, 0.027, 0.294) * (1 - smoothstep(t, 0.564, 0.819))
  return gate * (0.009 * sin(PI * t * 3) - 0.033 * fold)
}

function flanks(m, s, fine) {
  const paint = m.batches.get('paint')
  const { offset, width, height } = paint.lofts.find(l => l.door === s)
  for (let j = 0; j < height; j++) {
    const start = 3 * (offset + j * width)
    const z = paint.points[start + 2]
    const belt = paint.points[start]
    const base = paint.points[start + (width - 1) * 3]
    const lower = paint.points[start + (width - 1) * 3 + 1]
    const arch = smoothstep(abs(z), 0.944, 1.218) * (1 - smoothstep(abs(z), 1.751, 2.101))
    for (let i = 1; i < width - 1; i++) {
      const k = start + 3 * i
      // Keep the upper surface continuous as the arch climbs the side.
      // Measuring the return from the road keeps the belt from pulling
      // inward at a different rate on either side of a wheel opening.
      const pull = max(0, 0.627 - paint.points[k + 1]) / max(0.001, 0.627 - lower)
      const x = mix(belt, base, pull ** 1.66)
      paint.points[k] = mix(paint.points[k], x, arch) + s * flankRelief(z, i / (width - 1))
    }
  }
  // Lay the shut lines on the actual triangles. Sampling the ideal curve
  // here leaves breaks in the lower corners of the stamped door.
  const zs = Array.from({ length: height }, (_, j) => paint.points[(offset + j * width) * 3 + 2])
  const skin = (z, t, d = 0) => {
    const row = zs.findIndex(q => q >= z) - 1
    const column = min(width - 2, Math.floor(t * (width - 1)))
    const u = (z - zs[row]) / (zs[row + 1] - zs[row])
    const v = t * (width - 1) - column
    const k = 3 * (offset + row * width + column)
    const w = 3 * width
    const x = paint.points
    const at = i =>
      x[k + i] * (1 - max(u, v)) + x[k + i + w + 3] * min(u, v) + x[k + i + (u > v ? w : 3)] * abs(u - v)
    return [at(0) + s * d, at(1), z]
  }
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
  for (const r of [rocker[0], rocker.at(-1)]) {
    m.patch('weave', [r.slice(2), r.slice(2).map(() => r[0])])
    m.patch('paint', [r.slice(0, 3), r.slice(0, 3).map(() => r[2])])
  }
  // A swept cooling outlet behind each front wheel. It empties into
  // the door hollow under a floating blade that runs into the waist.
  const outlet = [
    [0.038, -0.927, -0.897],
    [0.05, -0.946, -0.723],
    [0.093, -0.954, -0.479],
    [0.129, -0.947, -0.337],
    [0.153, -0.932, -0.422],
    [0.18, -0.92, -0.668],
    [0.222, -0.904, -0.765],
    [0.369, -0.871, -0.758],
    [0.512, -0.838, -0.755],
    [0.604, -0.815, -0.755],
    [0.637, -0.792, -0.759],
    [0.646, -0.772, -0.767]
  ]
  const cut = (rail, v, d = 0) => {
    const [t, a, b] = rail
    const z = mix(a, b, v)
    return skin(z, t, d + 0.008 + 0.011 * smoothstep(z, -0.98, -0.737))
  }
  const rows = fine ? loft(outlet, 2) : outlet
  const edge = (a, b, c, k) => {
    m.patch(
      k,
      rows.map(r => [cut(r, a[0], a[1]), cut(r, b[0], b[1]), cut(r, c[0], c[1])]),
      deep
    )
  }
  m.patch(
    'glass',
    rows.map(r => [0, 0.227, 0.557, 0.796, 1].map(v => cut(r, v)))
  )
  edge([-0.055, -0.034], [0, 0.005], [0.029, 0.001], 'paint')
  edge([0.93, 0.002], [1, 0.007], [1.047, -0.047], 'weave')
  if (fine)
    for (const t of range(5, 0.206, 0.542)) {
      const [a, b] = profile(outlet, t)
      const vane = (v, h, d) => cut([t + h, a, b], v, d)
      m.patch(
        'trim',
        [0.061, 0.371, 0.737, 0.942].map(v => [
          vane(v, 0.007, 0.002),
          vane(v, 0.011, 0.011),
          vane(v, 0.022, 0.011),
          vane(v, 0.033, 0.003)
        ]),
        steel
      )
    }
  // The polished upper knife edge visually continues the light guide.
  const blade = loft(
    [
      [-0.968, 0.129, 0.004, 0.001],
      [-0.936, 0.134, 0.022, 0.023],
      [-0.86, 0.133, 0.031, 0.041],
      [-0.691, 0.122, 0.029, 0.053],
      [-0.517, 0.112, 0.023, 0.043],
      [-0.283, 0.109, 0.018, 0.025],
      [-0.124, 0.107, 0.014, 0.016],
      [0.123, 0.094, 0.002, -0.008]
    ],
    fine ? 3 : 1
  )
  const slat = blade.map(([z, t, w, d]) => {
    const p = (h, x) => skin(z, t + w * h, d + x)
    return [
      p(-1, -0.043),
      p(-1, 0.005),
      p(-0.778, 0.018),
      p(-0.598, 0.018),
      p(0.743, 0.019),
      p(1, 0.01),
      p(1, -0.043)
    ]
  })
  m.patch(
    'trim',
    slat.map(q => q.slice(0, 2)),
    deep
  )
  m.patch(
    'trim',
    slat.map(q => q.slice(1, 4)),
    silver
  )
  m.patch(
    'glass',
    slat.map(q => q.slice(3, 5))
  )
  m.patch(
    'trim',
    slat.map(q => q.slice(4)),
    alloy
  )
  if (fine) {
    // Continue each shut line around both bottom corners while the sill
    // rises over the rear haunch. Both sides of a join use the same points.
    const door = loft(
      [
        [-0.734, 0],
        [-0.74, 0.302],
        [-0.74, 0.538],
        [-0.735, 0.691],
        [-0.706, 0.736],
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
        const scale = 0.00286 / Math.hypot(dz, dy)
        return [-scale, scale].map(u => skin(z - dy * u, max(0, t + (dz * u) / 0.53), 0.0046))
      }),
      deep
    )
    const handle = range(12, 0, PI)
    const socket = (t, w, d) => skin(0.436 + 0.102 * cos(t), 0.062 + w * sin(t) ** 0.67, d)
    m.patch(
      'glass',
      handle.map(t => [socket(t, -0.041, 0.006), socket(t, 0, 0.01), socket(t, 0.049, 0.006)])
    )
    m.patch(
      'trim',
      handle.map(t => [
        socket(t, -0.026, 0.015),
        socket(t, -0.019, 0.02),
        socket(t, 0.016, 0.022),
        socket(t, 0.027, 0.012)
      ]),
      alloy
    )
    // Flush amber and ruby repeaters in the returns of the fenders.
    for (const [z, r, tint] of [
      [-2.106, 0.061, 0xffb506],
      [2.026, 0.071, 0xd31a0e]
    ]) {
      const line = range(11)
      const marker = (u, v, d) =>
        skin(z + r * (2 * u - 1), 0.231 + v * 0.027 * sin(PI * u) ** 0.526 - 0.049 * u, d)
      m.patch(
        'trim',
        line.map(u => [
          marker(u, -1, 0.002),
          marker(u, -0.78, 0.008),
          marker(u, 0.78, 0.008),
          marker(u, 1, 0.002)
        ]),
        deep
      )
      m.patch(
        'trim',
        line.map(u => [marker(u, -0.614, 0.009), marker(u, 0.563, 0.009)]),
        tint
      )
    }
  }
  // Air channel on top of the rear quarter, outside the hatch edge.
  const post = (t, u, h) => {
    const x = 0.937 + 0.028 * sin(PI * t) + u * (0.014 + 0.041 * sin(PI * t))
    return shoulder(m, s, 1.124 + 0.505 * t + 0.039 * u, x, h)
  }
  const path = range(fine ? 12 : 5)
  m.patch(
    'glass',
    path.map(t => [post(t, 0, 0.004), post(t, 0.5, 0.006), post(t, 1, 0.004)])
  )
  m.patch(
    'weave',
    path.map(t => [post(t, 0.882, 0.006), post(t, 1, 0.012), post(t, 1.132, -0.002)])
  )
  if (fine) {
    for (const t of range(5, 0.14, 0.869))
      m.patch(
        'trim',
        [0.006, 0.903].map(u => [post(t, u, 0.008), post(t + 0.03, u, 0.013), post(t + 0.042, u, 0.007)]),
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
    const u = cos(a),
      v = sin(a)
    const x = 1.051 + 0.139 * r * (u - 0.115 * v)
    const y = 0.981 + 0.054 * r * (v + 0.119 * u - 0.13 * u * u)
    return at(x, y, z + 0.048 * u * r - 0.007 * v * r)
  }
  const q = range(fine ? 24 : 9, 0, tau)
  const face = (r, z) => q.map(a => lens(a, r, z))
  m.patch(
    'paint',
    [face(0, -0.389), face(0.429, -0.383), face(0.764, -0.364), face(0.938, -0.328), face(1, -0.284)],
    carbon,
    true
  )
  m.patch('weave', [face(1, -0.284), face(1.006, -0.263), face(0.946, -0.244), face(0.824, -0.246)])
  m.patch('trim', [face(0.824, -0.246), face(0.591, -0.251), face(0, -0.249)], 0x85abbd)
  if (fine) {
    const line = range(12, -0.414, 1.357)
    m.patch(
      'trim',
      line.map(a => [lens(a, 0.982, -0.314), lens(a, 1.001, -0.302), lens(a, 1.003, -0.281)]),
      deep
    )
    m.patch(
      'light',
      line.map(a => [lens(a, 1.003, -0.301), lens(a, 1.004, -0.29)])
    )
    m.patch('trim', [face(0.953, -0.244), face(0.911, -0.243)], steel)
  }
}

function body(m, s, fine, skin) {
  const { lofts } = m.batches.get('paint')
  const deck = lofts.find(l => l.deck === s)
  const door = lofts.find(l => l.door === s)
  for (let i = 0; i < deck.height; i++) {
    // Continue specular bands over both wheel arches, stopping at the
    // crisp break below the side glazing.
    const z = skin[i].z
    if (z < -0.715 || z > 0.635)
      m.stitch(deck.offset + (i + 1) * deck.width - 1, door.offset + i * door.width)
  }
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
  bow: 0.157,
  stern: 0.167,
  square: true,
  trikeSpan: 0.67,
  body,
  apron,
  spokes,
  aero: blades,
  outlet,
  printCenter: -0.232,
  printHeight: 0.485,
  printWidth: 0.808,
  printDepth: 0.288,
  decal: 'none',
  stripes: [
    [0.149, 0.174],
    [0.187, 0.195]
  ]
}
