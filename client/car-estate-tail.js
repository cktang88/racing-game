// Brina's rear opening runs from the front of each quarter lamp down to
// the boot sill. The lamp outer halves stay with the fenders as it opens.
import { MathUtils } from 'three'
import {
  section,
  deckRail,
  doorPoint,
  deep,
  black,
  silver,
  steel,
  carbon,
  mix,
  range,
  loft,
  tau
} from './car-curves.js'
import { lensTint } from './car-fascia.js'
import { crest } from './car-estate-face.js'

const { smoothstep } = MathUtils
const { sin, cos, abs } = Math
const oxblood = 0x510816

export const outlet = {
  banks: [0.593],
  y: 0.325,
  z: 2.318,
  width: 1.68,
  height: 1.07,
  plate: [0.596, 2.292],
  glow: [0.842, 2.327]
}

const drop = x => smoothstep(x, 0.792, 0.991)
const bumper = x => 2.307 + 0.014 * x - 0.046 * drop(x)

// Cast ledges run around the registration recess. A camera sits between
// two pale numberplate lamps. Their trim conducts the highlight into the
// curved corners of the surround.
function registration(m, s, detailed) {
  const [h, z] = outlet.plate
  const p = (x, y, d) => [s * x, h + y, z + d]
  for (const k of [-1, 1]) {
    const arc = detailed
      ? [
          [0, 0],
          [0.185, 0],
          [0.214, 0.002],
          [0.227, 0.008],
          [0.233, 0.018],
          [0.233, 0.043],
          [0.233, 0.08]
        ]
      : [
          [0, 0],
          [0.217, 0],
          [0.233, 0.018],
          [0.233, 0.08]
        ]
    const frame = arc.map(([x, y]) => {
      const t = smoothstep(x, 0.209, 0.232)
      const at = (w, d) => p(x - w * t, (0.08 - y - w * (1 - t)) * k, d)
      return [at(-0.011, -0.039), at(-0.006, -0.008), at(-0.002, 0.001), at(0.01, 0.001), at(0.016, -0.008)]
    })
    m.patch(
      'trim',
      frame.map(r => r.slice(0, 3)),
      deep
    )
    m.patch(
      'trim',
      frame.map(r => r.slice(2, 4)),
      steel
    )
    m.patch(
      'trim',
      frame.map(r => r.slice(3)),
      deep
    )
  }
  if (!detailed) return
  m.patch(
    'trim',
    [
      [p(0.069, 0.076, 0.002), p(0.132, 0.076, 0.002)],
      [p(0.075, 0.082, 0.004), p(0.13, 0.082, 0.004)]
    ],
    0xdcd7bc
  )
  const eye = (r, d) => range(9, -Math.PI / 2, Math.PI / 2).map(t => p(r * cos(t), 0.083 + r * sin(t), d))
  m.patch('glass', [eye(0.014, 0), eye(0.012, 0.013), eye(0.009, 0.016), eye(0, 0.012)])
  m.patch('trim', [eye(0.004, 0.015), eye(0, 0.017)], 0x85abbd)
}

// A slim centre guide splits into two heavier blades just beyond the
// badge. Neither lens bridges the cut in the boot lid.
function optics(m, s, detailed) {
  const at = (x, y, d) => [s * x, y - 0.131 * drop(x), bumper(x) + d]
  const light = (curve, subdivisions = 3) => {
    const path = loft(curve, detailed ? subdivisions : 1)
    m.patch(
      'lamp',
      path.map(([x, y, w]) =>
        (detailed ? [-1, -0.67, 0, 0.67, 1] : [-1, 0, 1]).map(t =>
          at(x, y + w * t, -0.003 + 0.004 * (1 - t * t))
        )
      )
    )
  }
  light([
    [0.079, 0.862, 0.006],
    [0.121, 0.87, 0.011],
    [0.284, 0.871, 0.012],
    [0.473, 0.874, 0.014],
    [0.659, 0.903, 0.016]
  ])
  light([
    [0.672, 0.904, 0.016],
    [0.772, 0.91, 0.016],
    [0.841, 0.905, 0.017],
    [0.929, 0.887, 0.024],
    [0.991, 0.887, 0.027]
  ])
  light([
    [0.323, 0.858, 0.006],
    [0.436, 0.79, 0.013],
    [0.483, 0.79, 0.017],
    [0.555, 0.798, 0.016],
    [0.662, 0.815, 0.013]
  ])
  light([
    [0.672, 0.816, 0.013],
    [0.792, 0.829, 0.015],
    [0.89, 0.845, 0.012],
    [0.991, 0.862, 0.011]
  ])
  if (detailed) {
    for (const xs of [range(18, 0, 0.683), range(15, 0.683, 0.969)]) {
      // Coupled horizontal flutes under the light guides.
      const line = (x, y) => at(x, y + 0.019 * smoothstep(x, 0.36, 0.848), -0.017)
      for (const y of [0.817, 0.829, 0.841]) {
        m.patch(
          'trim',
          xs.map(x => [line(x, y), line(x, y + 0.004)]),
          oxblood
        )
      }
      m.patch(
        'canopy',
        xs.map(x => [
          at(x, 0.945, -0.009),
          at(x, 0.933, 0.005),
          at(x, 0.873, 0.017),
          at(x, 0.811, 0.012),
          at(x, 0.756 + 0.03 * drop(x), -0.005)
        ]),
        lensTint
      )
    }
  }
  if (detailed)
    for (const [j, x] of [0.464, 0.533, 0.596, 0.691, 0.765].entries()) {
      const y = 0.828 + j * 0.008
      m.patch('lamp', [
        [at(x, y, -0.002), at(x + 0.025, y + 0.003, -0.002)],
        [at(x + 0.014, y + 0.023, -0.005), at(x + 0.04, y + 0.027, -0.005)]
      ])
    }
  crest(m, (x, h, d) => at(x, 0.853 + h, d + 0.033), 0, 0, 0.204)
}

function rearMarks(m, s, detailed) {
  const p = (x, y, d) => [s * x, y, bumper(x) + d]
  // Vented section and slim red reflectors set into the outer shoulders.
  const channel = range(detailed ? 10 : 5)
  const edge = channel.map(t => {
    const x = mix(0.669, 0.895, t)
    const y = 0.49 + 0.076 * t * t
    return [
      p(x, y + 0.035, -0.024),
      p(x, y + 0.033, -0.003),
      p(x, y + 0.028, 0.009),
      p(x, y, 0.019),
      p(x, y - 0.01, 0.011),
      p(x, y - 0.024, -0.031)
    ]
  })
  m.patch('weave', edge)
  for (const end of [edge[0], edge.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], black)
  m.patch(
    'trim',
    channel.map(t => {
      const x = mix(0.68, 0.884, t)
      const y = 0.49 + 0.076 * t * t
      return [p(x, y + 0.025, 0.015), p(x, y + 0.003, 0.025)]
    }),
    0xb32e1d
  )
  if (!detailed) return
  // Outer edges of the liftgate and its sill.
  const gap = [
    [0.731, 1.011, -0.045],
    [0.701, 0.986, -0.007],
    [0.679, 0.961, 0.009],
    [0.668, 0.93, 0.012],
    [0.665, 0.913, 0.021],
    [0.664, 0.86, 0.024],
    [0.664, 0.816, 0.02],
    [0.661, 0.763, 0.009],
    [0.657, 0.739, 0.007],
    [0.647, 0.698, 0.001],
    [0.635, 0.676, -0.008],
    [0.587, 0.545, -0.007],
    [0.575, 0.522, -0.004],
    [0.562, 0.515, -0.005],
    [0.548, 0.511, -0.003]
  ]
  m.patch(
    'trim',
    gap.map(([x, y, d]) => [p(x - 0.003, y + 0.001, d), p(x + 0.004, y - 0.001, d)]),
    deep
  )
  const lip = range(22, 0, 0.551)
  m.patch(
    'trim',
    lip.map(x => {
      const drop = smoothstep(x, 0.49, 0.551)
      const d = -0.006 - 0.029 * (1 - smoothstep(x, 0.226, 0.377))
      return [p(x, 0.512 + 0.003 * drop, d), p(x, 0.502 + 0.006 * drop, d + 0.004)]
    }),
    deep
  )
  for (const x of [0.348, 0.752]) {
    const circle = (r, d) => range(13, 0, tau).map(t => p(x + r * cos(t), 0.463 + r * sin(t), d))
    m.patch('trim', [circle(0.017, 0.021), circle(0.016, 0.032), circle(0.012, 0.032)], carbon)
    m.patch('trim', [circle(0.012, 0.032), circle(0, 0.032)], steel)
  }
}

export function tail(m, s, detailed, row) {
  const points = range(detailed ? 34 : 15, 0, 0.991)
  const ribs = points.map(x => {
    const edge = drop(x)
    const plate = 1 - smoothstep(x, 0.232, 0.367)
    const notch = smoothstep(x, 0.308, 0.467) * (1 - 0.48 * smoothstep(x, 0.74, 0.957))
    const z = bumper(x)
    const y = 0.951 - 0.131 * edge
    const lower = 0.75 - 0.089 * edge + 0.009 * x
    const at = (h, d) => [x * s, h, z + d]
    return [
      at(1.003 - 0.168 * edge, -0.042),
      at(y + 0.037, -0.014),
      at(y + 0.012, 0.005),
      at(y, 0),
      at(y - 0.008, -0.014),
      at(y - 0.019, -0.043),
      at(lower + 0.017, -0.041),
      at(lower, -0.009),
      at(lower - 0.015, 0.001),
      at(0.693 - 0.067 * edge, -0.006 - 0.021 * plate),
      at(0.677 - 0.077 * edge, -0.013 - 0.045 * plate),
      at(0.512, -0.011 - 0.041 * plate),
      at(0.5, -0.011 - 0.031 * plate),
      at(0.486, 0.012),
      at(0.463, 0.029),
      at(0.402 + 0.055 * notch, 0.027),
      at(0.378 + 0.071 * notch, 0.019),
      at(0.354 + 0.089 * notch, 0.002),
      at(0.326 + 0.103 * notch, -0.015),
      at(0.297 + 0.103 * notch, -0.052),
      at(0.253 + 0.058 * notch, -0.106),
      at(0.147, -0.078)
    ]
  })
  const band = (material, start, end, dye) =>
    m.patch(
      material,
      ribs.map(r => r.slice(start, end + 1)),
      dye
    )
  band('paint', 0, 3)
  if (detailed) band('glass', 3, 7)
  else
    m.patch(
      'glass',
      ribs.map(r => [r[3], r[5], r[7]])
    )
  band('paint', 7, 12)
  band('paint', 12, 17)
  band('weave', 17, 19)
  band('trim', 19, 21, black)
  const cap = ribs.at(-1)
  m.bridge(
    deckRail(row, detailed),
    ribs.map(r => r[0])
  )
  const returnAt = cap.map(([, y]) =>
    doorPoint(row, MathUtils.clamp((row.h - y) / (row.h - row.bottom), 0, 1))
  )
  m.patch('paint', [cap.slice(0, 17), returnAt.slice(0, 17)])
  m.patch('weave', [cap.slice(16), returnAt.slice(16)])
  quarter(m, s, detailed)
  if (detailed) badge(m, s)
  optics(m, s, detailed)
  registration(m, s, detailed)
  rearMarks(m, s, detailed)
}

// Follow the folded flank when the light guide wraps around the corner.
// Crossing the shoulder changes which panel provides the outside surface.
function quarter(m, s, detailed) {
  const skin = (z, y, out = 0) => {
    const row = section(z, s, m.body, m.trike)
    if (y <= row.h) return doorPoint(row, (row.h - y) / (row.h - row.bottom), out)
    const i = Math.max(
      0,
      row.arc.findLastIndex(p => p[1] > y)
    )
    const [a, u] = row.arc[i],
      [b, v] = row.arc[i + 1]
    return [mix(a, b, MathUtils.clamp((y - u) / (v - u), 0, 1)) + s * out, y, z]
  }
  const zs = range(detailed ? 12 : 6, 2.251, 2.047)
  const end = (z, t, d = 0) => {
    const k = (2.251 - z) / 0.204
    const w = 1 - k ** 2
    const y = 0.747 + 0.152 * k + (0.089 * t - 0.016) * w
    return skin(z, y, d)
  }
  const housing = zs.map(z => [
    end(z, 1, -0.011),
    end(z, 0.99, 0.009),
    end(z, 0.894, 0.016),
    end(z, -0.772, 0.013),
    end(z, -0.86, 0.007),
    end(z, -0.96, -0.013)
  ])
  const x = 0.991
  const join = (y, d) => [s * x, y, bumper(x) + d]
  housing.unshift([
    join(0.837, -0.011),
    join(0.82, 0),
    join(0.809, 0.001),
    join(0.677, 0),
    join(0.67, -0.009),
    join(0.656, 0.002)
  ])
  m.patch('glass', housing)
  const feed = zs.map(z => [-1, -0.543, 0, 0.543, 1].map(t => end(z, 0.176 + 0.217 * t, 0.019)))
  feed.unshift([-1, -0.543, 0, 0.543, 1].map(t => join(0.748 + 0.033 * t, 0.002)))
  m.patch('lamp', feed)
  if (detailed) {
    m.patch(
      'canopy',
      zs.map(z => [end(z, 0.943, 0.013), end(z, 0.206, 0.025), end(z, -0.849, 0.013)]),
      lensTint
    )
    m.patch(
      'trim',
      zs.map(z => [end(z, 0.8, 0.017), end(z, 0.848, 0.017)]),
      steel
    )
  }
}

// The badge is built from short folded metal strokes. Read the inlaid
// lettering left to right when looking at the car from behind.
function badge(m, s) {
  const letters = {
    B: [
      [
        [0, 0],
        [0, 1],
        [0.66, 1],
        [0.811, 0.859],
        [0.811, 0.637],
        [0.662, 0.51],
        [0.032, 0.51]
      ],
      [
        [0.659, 0.51],
        [0.844, 0.37],
        [0.844, 0.16],
        [0.67, 0],
        [0, 0]
      ]
    ],
    R: [
      [
        [0, 0],
        [0, 1],
        [0.68, 1],
        [0.84, 0.847],
        [0.84, 0.625],
        [0.672, 0.493],
        [0, 0.493]
      ],
      [
        [0.374, 0.485],
        [0.839, 0]
      ]
    ],
    I: [
      [
        [0, 0],
        [0, 1]
      ]
    ],
    N: [
      [
        [0, 0],
        [0, 1],
        [0.826, 0],
        [0.826, 1]
      ]
    ],
    A: [
      [
        [0, 0],
        [0.349, 1],
        [0.524, 1],
        [0.873, 0]
      ],
      [
        [0.138, 0.354],
        [0.726, 0.354]
      ]
    ],
    S: [
      [
        [0.823, 0.938],
        [0.72, 1],
        [0.154, 1],
        [0, 0.857],
        [0, 0.631],
        [0.132, 0.519],
        [0.718, 0.483],
        [0.826, 0.387],
        [0.826, 0.126],
        [0.686, 0],
        [0.11, 0],
        [0, 0.084]
      ]
    ]
  }
  const lettering = (name, x, y, size) => {
    let left = x
    const p = (u, v, z) => [
      left + size * (u + 0.205 * v),
      y + v * size,
      bumper(abs(left + size * (u + 0.205 * v))) + z
    ]
    for (const glyph of name) {
      for (const path of letters[glyph]) {
        for (let i = 1; i < path.length; i++) {
          const [a, b] = path[i - 1],
            [c, d] = path[i]
          const length = Math.hypot(d - b, c - a)
          const shape = (w, z) => [
            [
              p(a + (w * (d - b)) / length, b - (w * (c - a)) / length, z),
              p(a - (w * (d - b)) / length, b + (w * (c - a)) / length, z)
            ],
            [
              p(c + (w * (d - b)) / length, d - (w * (c - a)) / length, z),
              p(c - (w * (d - b)) / length, d + (w * (c - a)) / length, z)
            ]
          ]
          m.patch('trim', shape(0.153, -0.002), deep)
          m.patch('trim', shape(0.091, 0.002), silver)
        }
      }
      left += size * (glyph === 'I' ? 0.457 : 1.189)
    }
  }
  if (s < 0) lettering('BRINA', -0.533, 0.579, 0.041)
  else {
    lettering('RS', 0.42, 0.575, 0.052)
    for (let i = 0; i < 3; i++) {
      const x = 0.325 + 0.024 * i
      const p = (u, v) => [x + u + 0.024 * v, 0.572 + 0.05 * v, bumper(x + u + 0.024 * v)]
      m.patch(
        'trim',
        [
          [p(0, 0), p(0.019, 0)],
          [p(0, 1), p(0.019, 1)]
        ],
        [0x510816, 0xb32e1d, 0xd31a0e][i]
      )
    }
  }
}

// The exhaust, heat shield and lower vane pack are one assembly in final
// chassis space. The plume outlet and rolled lip share the same centre.
function exhaust(m, s, detailed) {
  const {
    banks: [x],
    y,
    z
  } = outlet
  const angles = range(detailed ? 32 : 11, 0, tau)
  const at = (a, r, d) => {
    const u = 0.137 * r * cos(a),
      v = 0.081 * r * sin(a)
    return [s * (x + u), y + v, z + d + 0.187 * v - 0.143 * u]
  }
  const wall = (finish, steps, c) =>
    m.patch(
      finish,
      angles.map(a => steps.map(([r, d]) => at(a, r, d))),
      c
    )
  wall(
    'weave',
    detailed
      ? [
          [1.345, -0.213],
          [1.32, -0.12],
          [1.26, -0.064],
          [1.137, -0.041],
          [1.08, -0.049],
          [1.035, -0.086]
        ]
      : [
          [1.39, -0.172],
          [1.137, -0.041],
          [1.035, -0.086]
        ]
  )
  if (detailed) {
    wall(
      'trim',
      [
        [1.087, -0.075],
        [1.048, -0.025]
      ],
      0x435580
    )
    wall(
      'trim',
      [
        [1.048, -0.025],
        [1.043, -0.01]
      ],
      0x896760
    )
  }
  wall(
    'trim',
    detailed
      ? [
          [1.043, -0.01],
          [1.016, 0],
          [0.94, 0],
          [0.919, -0.006]
        ]
      : [
          [1.087, -0.075],
          [1.016, 0],
          [0.919, -0.006]
        ],
    silver
  )
  if (detailed) {
    wall(
      'trim',
      [
        [0.919, -0.006],
        [0.88, -0.017]
      ],
      carbon
    )
    wall(
      'trim',
      [
        [0.88, -0.017],
        [0.849, -0.015],
        [0.829, -0.02]
      ],
      steel
    )
    for (const a of range(24, 0, tau).slice(1)) {
      m.patch(
        'trim',
        [a - 0.047, a + 0.047].map(t => [at(t, 0.894, -0.014), at(t, 0.918, -0.007)]),
        deep
      )
    }
  }
  wall(
    'trim',
    [
      [detailed ? 0.829 : 0.919, detailed ? -0.02 : -0.006],
      [0.776, -0.071],
      [0, -0.079]
    ],
    black
  )
}

function tray(m, s, detailed) {
  const stations = range(detailed ? 14 : 6, 0, 0.809)
  const profile = stations.map(x => {
    const edge = smoothstep(x, 0.716, 0.809)
    const rise = smoothstep(x, 0.266, 0.433)
    const z = 2.37 - 0.04 * rise - 0.087 * edge
    const at = (y, d) => [s * x, y, z + d]
    const h = 0.162 + 0.052 * rise + 0.011 * edge
    return [
      at(0.333 + 0.094 * rise, -0.174),
      at(0.282, -0.156),
      at(h + 0.026, -0.068),
      at(h + 0.007, -0.021),
      at(h, -0.008),
      at(h - 0.021, 0),
      at(h - 0.033, -0.012),
      at(h - 0.045, -0.05),
      at(0.144, -0.475)
    ]
  })
  m.patch(
    'trim',
    profile.map(r => r.slice(0, 3)),
    black
  )
  m.patch(
    'weave',
    profile.map(r => (detailed ? r.slice(2, 5) : [r[2], r[4]]))
  )
  m.patch(
    'weave',
    profile.map(r => (detailed ? r.slice(5) : [r[5], r[6], r[8]]))
  )
  m.patch(
    'trim',
    profile.map(r => r.slice(4, 6)),
    steel
  )
  m.patch('weave', [profile.at(-1), profile.at(-1).map(() => profile.at(-1)[0])])

  for (const x of [0.105, 0.286, 0.389]) {
    const t = smoothstep(x, 0.298, 0.403)
    const at = (k, y, z) => [s * (x + 0.013 * t * k), y, z]
    const fin = [
      at(0, 0.186, 2.069),
      at(0, 0.323 + 0.054 * t, 2.257),
      at(0.09, 0.308 + 0.066 * t, 2.316 - 0.017 * t),
      at(0.64, 0.179 + 0.041 * t, 2.389 - 0.043 * t),
      at(1, 0.117 + 0.031 * t, 2.407 - 0.043 * t),
      at(1, 0.096 + 0.023 * t, 2.378 - 0.042 * t),
      at(1, 0.1 + 0.013 * t, 2.281),
      at(0, 0.147, 2.026)
    ]
    if (detailed) m.solid('weave', fin, [s * 0.015, 0, 0])
    else
      m.patch('weave', [
        [fin[1], fin[2], fin[3], fin[4]],
        [fin[7], fin[7], fin[6], fin[5]]
      ])
    if (detailed)
      m.patch(
        'trim',
        [fin.slice(2, 6), fin.slice(2, 6).map(([a, b, c]) => [a + s * 0.015, b + 0.001, c + 0.002])],
        steel
      )
  }
  const heat = loft(
    [
      [0.34, 2.28, 0.323],
      [0.36, 2.286, 0.392],
      [0.392, 2.284, 0.426],
      [0.462, 2.262, 0.446],
      [0.68, 2.219, 0.434],
      [0.759, 2.18, 0.425],
      [0.834, 2.137, 0.38]
    ],
    detailed ? 3 : 1
  )
  const rail = heat.map(([x, z, y]) => [
    [s * x, y + 0.01, z - 0.068],
    [s * x, y - 0.006, z + 0.01],
    [s * x, y - 0.02, z + 0.012],
    [s * x, y - 0.049, z - 0.082],
    [s * x, 0.25, z - 0.092],
    [s * x, 0.174, z - 0.032]
  ])
  m.patch(
    'weave',
    rail.map(r => r.slice(0, 2))
  )
  m.patch(
    'weave',
    rail.map(r => r.slice(2, 4))
  )
  m.patch(
    'trim',
    rail.map(r => r.slice(1, 3)),
    steel
  )
  m.patch(
    'trim',
    rail.map(r => r.slice(3)),
    black
  )
}

function quarterApron(m, s, detailed) {
  const sweep = loft(
    [
      [0.956, 1.847, 0.241],
      [0.945, 1.881, 0.266],
      [0.928, 1.965, 0.293],
      [0.898, 2.065, 0.318],
      [0.873, 2.128, 0.351],
      [0.857, 2.173, 0.379],
      [0.837, 2.195, 0.402],
      [0.812, 2.214, 0.419],
      [0.792, 2.217, 0.412]
    ],
    detailed ? 2 : 1
  )
  const shroud = sweep.map(([x, z, h], i) => {
    const t = smoothstep(i / (sweep.length - 1), 0, 0.966)
    const a = t * Math.PI * 0.5
    const at = (d, y) => [s * (x + cos(a) * d), y, z + sin(a) * d]
    return [
      at(-0.101, h - 0.031),
      at(0.021, h),
      at(0.037, h - 0.009),
      at(0.041, h - 0.023),
      at(0.051, 0.168 + 0.066 * t),
      at(0.045, 0.144 + 0.056 * t),
      at(0.019, 0.133 + 0.038 * t),
      at(-0.115, 0.138 + 0.021 * t),
      at(-0.149, h - 0.067),
      at(-0.101, h - 0.031)
    ]
  })
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(0, 3) : [r[0], r[2]]))
  )
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(3, 6) : [r[3], r[5]]))
  )
  m.patch(
    'weave',
    shroud.map(r => (detailed ? r.slice(6) : [r[5], r[7]]))
  )
  m.patch(
    'trim',
    shroud.map(row => row.slice(2, 4)),
    steel
  )
  if (detailed)
    m.patch(
      'trim',
      shroud.map(row => row.slice(5, 7)),
      carbon
    )
  for (const row of [shroud[0], shroud.at(-1)]) m.patch('weave', [row, row.map(() => row[7])])
  if (detailed) {
    for (const t of [0.429, 0.598]) {
      m.patch(
        'trim',
        shroud
          .slice(3, -2)
          .map(r =>
            [t, t + 0.037].map(u => [
              mix(r[3][0], r[4][0], u) + s * 0.002,
              mix(r[3][1], r[4][1], u),
              mix(r[3][2], r[4][2], u) + 0.003
            ])
          ),
        deep
      )
    }
  }
}

export function apron(m, detailed) {
  for (const s of [-1, 1]) {
    tray(m, s, detailed)
    quarterApron(m, s, detailed)
    exhaust(m, s, detailed)
  }
}
