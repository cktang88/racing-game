import { black, carbon, deckRail, deep, doorPoint, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'

export const outlet = {
  banks: [0.431],
  y: 0.521,
  z: 2.337,
  width: 1.04,
  height: 0.92,
  plate: [0.473, 2.296],
  glow: [0.718, 2.34]
}

// A deep hollow underneath the crash structure, between two high lamp pods.
// The side return follows the end of the actual door skin to the splitter.
function surround(m, s, fine, row, rear) {
  const rail = deckRail(row, fine)
  const d = rear ? 1 : -1
  const base = rear ? 2.254 : 2.315
  const p = (x, y, z) => [s * x, y, d * z]
  const lip = rail.map(([x, y]) => [x, y - (rear ? 0.065 : 0.043), d * (base + 0.032)])
  m.patch('paint', [rail, rail.map(([x, y]) => [x, y - 0.011, d * (base + 0.023)]), lip])
  m.patch(
    'trim',
    [
      lip,
      lip.map(([x, y]) => [x * 0.977, y - 0.025, d * base]),
      lip.map(([x]) => [x * 0.954, 0.139, d * (base - 0.03)])
    ],
    black
  )
  const wall = range(fine ? 10 : 4).map(t => {
    const a = doorPoint(row, t),
      h = mix(row.h, 0.148, t)
    return [
      a,
      [a[0] - s * 0.006, h, d * (base + 0.009)],
      [a[0] - s * 0.089, h, d * (base + 0.024)],
      [a[0] - s * 0.115, h, d * (base - 0.049)]
    ]
  })
  m.patch(
    'paint',
    wall.map(a => a.slice(0, 3))
  )
  m.patch(
    'weave',
    wall.map(a => a.slice(2))
  )
  if (rear) return

  const lipRows = range(fine ? 24 : 10).map(t => {
    const arch = 0.057 * Math.cos(t * 2.05) ** 4
    return [
      p(t * 0.9, 0.152, -0.14 + base),
      p(t * 1.038, 0.148 + arch, 2.406),
      p(t * 1.042, 0.113 + arch, 2.414),
      p(t * 1.04, 0.108, 2.181)
    ]
  })
  m.patch(
    'weave',
    lipRows.map(a => a.slice(0, 2))
  )
  m.patch(
    'weave',
    lipRows.map(a => a.slice(2))
  )
  m.patch(
    'paint',
    lipRows.map(a => a.slice(1, 3))
  )
  // The paired carbon supports frame the two air tunnels under the nose.
  m.solid(
    'weave',
    [p(0.48, 0.147, 2.212), p(0.482, 0.365, 2.268), p(0.474, 0.351, 2.378), p(0.476, 0.16, 2.395)],
    [s * 0.026, 0, 0]
  )
  const vanes = fine ? 8 : 4
  for (let i = 0; i < vanes; i++) {
    const x = 0.031 + (0.427 * i) / vanes
    m.patch(
      'trim',
      [
        [p(x, 0.161, 2.306), p(x + 0.006, 0.159, 2.33)],
        [p(x, 0.32, 2.306), p(x + 0.006, 0.32, 2.33)]
      ],
      carbon
    )
  }
  const blade = [
    p(0.904, 0.245, 2.384),
    p(1.094, 0.266, 2.278),
    p(1.096, 0.386, 1.927),
    p(0.99, 0.342, 1.994)
  ]
  m.solid('weave', blade, [0, 0.016, 0])

  // A three-lens cassette in a smoked, swept-back aperture on each fender.
  const lamp = (u, t) => {
    const w = 0.322 - 0.087 * t * t
    const round = Math.abs(u - 0.5) ** 2
    return p(
      0.817 + w * (u - 0.5) + t * 0.029,
      0.34 + t * 0.343 + u * 0.015 - 0.073 * round * t,
      2.392 - 0.038 * t - 0.103 * t ** 4 - round * 0.032
    )
  }
  // Roll the smoked lens back into its pocket in the fender.
  for (const u of [0, 1]) {
    const step = u === 0 ? -0.018 : 0.018
    m.patch(
      'paint',
      range(fine ? 12 : 4).map(t => {
        const [x, y, z] = lamp(u, t)
        return [
          [x, y, z],
          [x + s * step, y, z + 0.011],
          [x + s * step, y - 0.035, z + 0.132]
        ]
      })
    )
  }
  m.patch(
    'trim',
    range(fine ? 8 : 3).map(u => {
      const [x, y, z] = lamp(u, 0)
      return [
        [x, y, z],
        [x, y - 0.025, z - 0.006],
        [x, y - 0.04, z + 0.113]
      ]
    }),
    black
  )
  m.patch(
    'glass',
    range(fine ? 10 : 4).map(t => [lamp(0, t), lamp(0.25, t), lamp(0.9, t), lamp(1, t)])
  )
  const lens = (u, t, offset = 0.012) => {
    const a = lamp(u, t)
    a[2] -= offset
    return a
  }
  for (const u of [0.19, 0.476, 0.762]) {
    m.patch(
      'light',
      range(fine ? 7 : 3, 0.225, 0.83).map(t => [lens(u, t), lens(u + 0.074, t)])
    )
    if (fine) {
      m.patch(
        'trim',
        range(7, 0.174, 0.884).map(t => [lens(u - 0.035, t), lens(u, t)]),
        silver
      )
      for (const t of [0.36, 0.525, 0.68])
        m.patch(
          'trim',
          [
            [lens(u, t, 0.018), lens(u + 0.075, t, 0.018)],
            [lens(u, t + 0.024, 0.018), lens(u + 0.075, t + 0.024, 0.018)]
          ],
          steel
        )
    }
  }
  m.patch('light', [
    [lens(0.116, 0.134), lens(0.872, 0.134)],
    [lens(0.116, 0.176), lens(0.872, 0.176)]
  ])
  m.patch('trim', [range(6).map(u => lens(u, 0.982)), range(6).map(u => lens(u, 1.018))], steel)
}

export function ends(m, s, fine, front, back) {
  surround(m, s, fine, front, false)
  surround(m, s, fine, back, true)
  const p = (x, y, z) => [x * s, y, z]
  const height = z => 0.479 + (z + 1.4) * 0.063
  // Deep bonnet outlets use the body centre as a separating bridge.
  const duct = range(fine ? 15 : 6).map(t => {
    const z = -1.928 + t * 0.687
    const y = height(z)
    return [
      p(0.145 + 0.086 * t, y + 0.001, z),
      p(0.172 + 0.086 * t, y + 0.024, z),
      p(0.362 + 0.071 * t, y + 0.02, z),
      p(0.393 + 0.08 * t, y + 0.007, z)
    ]
  })
  m.patch(
    'weave',
    duct.map(a => a.slice(0, 2))
  )
  m.patch(
    'trim',
    duct.map(a => a.slice(1, 3)),
    black
  )
  m.patch(
    'paint',
    duct.map(a => a.slice(2, 4))
  )
  if (fine)
    for (let j = 0; j < 6; j++) {
      const z = -1.836 + j * 0.096,
        y = height(z)
      m.patch(
        'trim',
        [
          [p(0.217, y + 0.04, z), p(0.425, y + 0.041, z)],
          [p(0.216, y + 0.06, z + 0.025), p(0.426, y + 0.061, z + 0.025)]
        ],
        0x414659
      )
    }

  // Slotted wheel pod vents. The lip and recess ride along the arch.
  for (const center of [-1.401, 1.411]) {
    for (const v of range(fine ? 6 : 3, -0.181, 0.191)) {
      const z = center + v
      const h = (center < 0 ? 0.865 : 0.907) - v * v * 0.51
      m.patch(
        'trim',
        [
          [p(0.842, h - 0.008, z), p(0.949, h - 0.007, z)],
          [p(0.841, h + 0.016, z + 0.015), p(0.945, h + 0.012, z + 0.015)],
          [p(0.841, h + 0.015, z + 0.042), p(0.944, h + 0.012, z + 0.042)]
        ],
        black
      )
    }
  }

  // A recessed central rain light above the diffuser, below the plate.
  const housing = [p(0, 0.202, 2.326), p(0.075, 0.202, 2.326), p(0.075, 0.356, 2.326), p(0, 0.356, 2.326)]
  m.solid('trim', housing, [0, 0, -0.061], black)
  for (let i = 0; i < 5; i++) {
    const y = 0.218 + i * 0.028
    m.patch('lamp', [
      [p(0, y, 2.329), p(0.055, y, 2.329)],
      [p(0, y + 0.017, 2.329), p(0.055, y + 0.017, 2.329)]
    ])
  }
  // Two distinct light blades, leaving open tunnels below the trailing edge.
  const ribbon = range(fine ? 31 : 12).map(t => {
    const x = t * 0.968
    const y = 0.696 + 0.047 * Math.sin(t * 2.42) - 0.127 * t ** 11
    const z = 2.321 - 0.014 * t
    return [
      p(x, y + 0.045, z - 0.033),
      p(x, y + 0.031, z),
      p(x, y, z + 0.011),
      p(x, y - 0.029, z),
      p(x, y - 0.043, z - 0.028)
    ]
  })
  m.patch('lamp', ribbon)
  m.patch(
    'trim',
    ribbon.map(r => [r[0], p(Math.abs(r[0][0]), r[0][1] + 0.038, 2.256)]),
    black
  )
  const recess = range(fine ? 14 : 6, 0.052, 0.927).map(x => {
    const y = 0.625 + 0.051 * x
    return [p(x, y, 2.302), p(x, y - 0.032, 2.282), p(x, 0.389, 2.27), p(x, 0.212 + x * 0.105, 2.302)]
  })
  m.patch('trim', recess, deep)
  m.patch(
    'weave',
    recess.map(a => a.slice(0, 2))
  )
  if (fine)
    for (let j = 0; j < 16; j++) {
      const x = 0.506 + j * 0.026
      m.patch(
        'trim',
        [
          [p(x, 0.379, 2.28), p(x + 0.004, 0.38, 2.297)],
          [p(x, 0.615, 2.287), p(x + 0.006, 0.627, 2.297)]
        ],
        0x303139
      )
    }
  const spine = range(fine ? 10 : 4, 0.177, 0.96).map(x => [
    p(x, 0.766, 2.304),
    p(x, 0.79, 2.291),
    p(x, 0.807, 2.243)
  ])
  m.patch('weave', spine)
}

export function apron(m, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    // Central venturi tunnels and full-depth strakes under the tail.
    const floor = range(fine ? 18 : 8).map(t => {
      const y = 0.195 + 0.143 * Math.sin(Math.PI * t) ** 2
      return [
        p(t * 0.85, 0.163, 1.805),
        p(t * 0.948, y, 2.328),
        p(t * 0.954, y - 0.029, 2.338),
        p(t * 0.878, 0.137, 1.834)
      ]
    })
    m.patch('weave', floor)
    for (const x of [0.083, 0.282, 0.659, 0.924])
      m.solid(
        'weave',
        [p(x * 0.907, 0.105, 1.902), p(x, 0.092, 2.356), p(x, 0.342, 2.351), p(x * 0.912, 0.178, 1.867)],
        [0.014 * s, 0, 0]
      )
    const pipe = range(fine ? 22 : 9, 0, tau).map(a => {
      const at = (r, z) => p(outlet.banks[0] + Math.sin(a) * r, outlet.y + Math.cos(a) * r * 0.86, z)
      return [at(0.083, 2.25), at(0.078, 2.349), at(0.066, 2.349), at(0.058, 2.259), at(0, 2.256)]
    })
    m.patch(
      'trim',
      pipe.map(a => a.slice(0, 2)),
      steel
    )
    m.patch(
      'trim',
      pipe.map(a => a.slice(1, 3)),
      silver
    )
    m.patch(
      'trim',
      pipe.map(a => a.slice(2)),
      black
    )
    if (fine) bar(m, p(0.683, 0.337, 2.328), p(0.902, 0.451, 2.268), 0.014, steel)
  }
}

export function aero(m, id, fine) {
  if (id !== 'sport' && id !== 'fin') return
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [x * s, y, z]
    if (id === 'fin') {
      const sail = [
        p(0.856, 0.836, 1.498),
        p(0.933, 1.14, 1.977),
        p(0.972, 1.186, 2.21),
        p(0.933, 0.782, 2.259)
      ]
      m.solid('weave', sail, [s * 0.022, 0, 0])
      m.patch('paint', [sail.slice(0, 3), sail.slice(0, 3).map(([x, y, z]) => [x + s * 0.024, y - 0.055, z])])
      continue
    }
    // The top face gets paint. Endplate strips have their own UV projection.
    for (const [y, z, chord] of [
      [1.104, 1.913, 0.303],
      [1.158, 2.172, 0.15]
    ]) {
      const rows = range(fine ? 17 : 6, 0, 0.982).map(x => {
        const q = (t, h) => p(x, y + h + 0.012 * x * x, z + t * chord + 0.019 * x * x)
        return [
          q(0, -0.011),
          q(0.063, 0.009),
          q(0.29, 0.019),
          q(0.84, 0.04),
          q(1, 0.059),
          q(0.991, 0.041),
          q(0.26, -0.021),
          q(0, -0.011)
        ]
      })
      m.patch('weave', rows, carbon, true)
      if (y > 1.11)
        m.patch(
          'paint',
          rows.map(a => a.slice(2, 5).map(([x, h, z]) => [x, h + 0.0016, z]))
        )
    }
    // A small upturned Gurney flap along the trailing edge carries
    // a painted strip that stays visible in the low chase view.
    m.patch(
      'paint',
      range(fine ? 12 : 5, 0, 0.967).map(x => {
        const d = 0.019 * x * x,
          y = 1.211 + 0.012 * x * x
        return [p(x, y, 2.322 + d), p(x, y + 0.023, 2.328 + d)]
      })
    )
    const plate = [
      p(0.982, 1.227, 1.89),
      p(0.982, 1.264, 2.348),
      p(0.982, 0.976, 2.347),
      p(0.982, 0.885, 1.977)
    ]
    m.solid('weave', plate, [s * 0.021, 0, 0])
    m.patch('paint', [
      [p(1.004, 1.192, 1.93), p(1.004, 1.223, 2.342)],
      [p(1.004, 1.102, 1.95), p(1.004, 1.03, 2.342)]
    ])
    m.solid(
      'weave',
      [p(0.409, 0.716, 1.863), p(0.409, 1.102, 1.941), p(0.409, 1.107, 2.131), p(0.409, 0.747, 2.219)],
      [s * 0.029, 0, 0]
    )
    if (fine) bar(m, p(0.918, 0.836, 2.036), p(0.991, 1.065, 2.182), 0.012, steel)
  }
}

// Ten forked forged spokes around a deep, single-nut centre.
export function spokes(m, polar, traffic) {
  const fine = !traffic
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    for (const s of [-1, 1]) {
      const blade = (x, r, t, w) =>
        [-1, -0.762, 0.782, 1].map(v => polar(x - (Math.abs(v) === 1 ? 0.018 : 0), r, a + s * t + w * v))
      const rails = [
        blade(-0.026, 0.071, 0.062, 0.12),
        blade(-0.004, 0.168, 0.019, 0.065),
        blade(0.002, 0.202, 0.04, 0.048),
        blade(0.006, 0.283, 0.129, 0.041)
      ]
      m.rim(fine ? rails : [rails[0], rails[1], rails[3]], 0xa4aaab, 0.805)
    }
  }
  const rim = range(fine ? 42 : 20, 0, tau).map(a => [
    polar(0.009, 0.281, a),
    polar(0.011, 0.27, a),
    polar(-0.009, 0.268, a)
  ])
  m.rim(rim, 0xd7c795, 1.06)
  if (fine)
    m.patch(
      'trim',
      range(12, 0, tau).map(a => [polar(0.002, 0.053, a), polar(0.007, 0.043, a)]),
      0xe4a10e
    )
}
