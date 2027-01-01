import { mix, black, deep, steel, silver, tau, range } from './car-curves.js'

const champagne = 0xffefce
const graphite = 0x34373c
const brass = 0xe2ad4d
const red = 0xd31a0e
const white = 0xffffff
const degree = Math.PI / 180

// Radial profiles of the new castings, shared across every level of detail.
// Each station gives radius and face depth (mm), sweep and half width (deg).
// The carrier and caliper stop 30 mm behind the face. Leave room for both
// through the full depth of the chamfers. Mirrored sections share a heel.
export const castings = {
  delta: {
    count: 3,
    tint: white,
    inset: steel,
    hub: 0.095,
    arm: [
      [72, -11, 0, 46],
      [92, -4, -2, 43],
      [128, 2, 1, 28],
      [174, 5, 8, 21],
      [241, 6, 19, 17],
      [276, -1, 25, 19]
    ]
  },
  rally: {
    count: 14,
    tint: white,
    hub: 0.143,
    // Long cooling slots cut all the way through a spun front plate.
    arm: [
      [123, 2, 0, 12.86],
      [132, 5, 0, 8.5],
      [149, 7, 0, 6.4],
      [222, 8, 0, 7.3],
      [236, 6, 0, 8.8],
      [241, 4, 0, 12.86]
    ]
  },
  star: {
    count: 5,
    tint: brass,
    pair: true,
    hub: 0.079,
    arm: [
      [74, -13, 24, 12],
      [103, -3, 28, 7.8],
      [145, 2, 30.8, 5.2],
      [176, 4, 21, 4.5],
      [220, 6, 11.3, 3.7],
      [277, -2, 3.3, 3.3]
    ]
  },
  moon: { count: 9, tint: silver, hub: 0.18 },
  cross: {
    count: 4,
    tint: 0xc1a273,
    pair: true,
    hub: 0.104,
    arm: [
      [72, -13, 16, 16],
      [111, -2, 12, 12],
      [133, -4, 9, 8],
      [155, -7, 10, 6.7],
      [215, -9, 7, 4.3],
      [227, -10, 7, 5.4],
      [246, -13, 9, 9]
    ]
  },
  scythe: {
    count: 9,
    tint: 0x91a1b2,
    hub: 0.086,
    arm: [
      [72, -10, 0, 15],
      [110, -2, -15, 9.5],
      [162, 4, -21, 5],
      [199, 7, -29, 4],
      [232, 6, -45, 4.6],
      [255, 5, -65, 8],
      [278, -1, -83, 14]
    ]
  },
  baja: {
    count: 8,
    tint: graphite,
    hub: 0.12,
    arm: [
      [75, -12, 0, 22.5],
      [101, -5, 0, 22.5],
      [127, 3, 0, 14],
      [153, 6, 0, 9],
      [194, 4, 0, 7],
      [225, 1, 0, 13],
      [236, -4, 0, 17]
    ]
  },
  twin: {
    count: 2,
    tint: 0x2499cf,
    inset: graphite,
    hub: 0.11,
    arm: [
      [71, -13, 0, 65],
      [107, -3, 8, 58],
      [154, 5, 19, 32],
      [202, 8, 23, 21],
      [243, 4, 20, 20],
      [277, -3, 11, 28]
    ]
  },
  wire: {
    count: 16,
    tint: silver,
    pair: true,
    hub: 0.077,
    arm: [
      [75, -2, 0, 3.7],
      [111, -4, 20, 2.1],
      [156, -5, 30.6, 1.6],
      [195, -7, 35.5, 1.2],
      [246, -11, 40, 1]
    ]
  },
  clover: {
    count: 5,
    tint: champagne,
    hub: 0.128,
    // Pressed steel with five round ports and a rolled, recessed shoulder.
    arm: [
      [117, 0, 0, 36],
      [123, 2, 0, 25],
      [141, 6, 0, 18],
      [170, 8, 0, 15],
      [201, 7, 0, 17.5],
      [225, 4, 0, 23],
      [237, 1, 0, 29],
      [241, 0, 0, 36]
    ]
  },
  prism: {
    count: 6,
    tint: 0x8756d0,
    inset: silver,
    hub: 0.076,
    arm: [
      [72, -9, 0, 27],
      [104, 3, -1, 25],
      [152, 6, -5, 14],
      [186, 5, 6, 18],
      [226, 4, 14, 23],
      [253, 1, 17, 24],
      [278, -2, 19, 25]
    ]
  }
}

// Bolt circle, central locking nut and socket vary with the casting. These
// parts are fixed metal, so repainting never hides the fastening hardware.
const centres = {
  delta: { studs: 3, lock: graphite, sides: 6 },
  rally: { studs: 5, lock: red, sides: 6 },
  star: { studs: 5, lock: graphite, sides: 5 },
  cross: { studs: 4, lock: silver, sides: 12 },
  scythe: { studs: 6, lock: silver, sides: 6 },
  baja: { studs: 8, lock: brass, sides: 8 },
  twin: { studs: 4, lock: graphite, sides: 8 },
  wire: { studs: 0, lock: brass, sides: 16 },
  prism: { studs: 0, lock: white, sides: 6 }
}

function centre(m, at, style, level, ring) {
  const full = level === 'full'
  if (style === 'clover') {
    // Pressed chrome dog-dish cap over the hidden wheel nuts.
    ring(
      full
        ? [
            [82, -18],
            [85, 1],
            [80, 5],
            [75, 4],
            [67, 8],
            [41, 11],
            [0, 12]
          ]
        : [
            [84, -6],
            [76, 6],
            [0, 12]
          ],
      silver,
      0,
      24
    )
    if (full)
      ring(
        [
          [73, 6],
          [79, 6]
        ],
        steel,
        0,
        24
      )
    return
  }
  const { studs, lock, sides } = centres[style]
  const spinner = style === 'wire'
  const truck = style === 'baja'
  ring(
    full
      ? [
          [81, -24],
          [84, -5],
          [76, 2],
          [0, 2]
        ]
      : [
          [84, -5],
          [74, 2],
          [0, 2]
        ],
    spinner ? graphite : castings[style].tint,
    spinner ? 0 : 0.94,
    full ? 20 : 12
  )
  if (level === 'far') {
    ring(
      [
        [41, 5],
        [0, 8]
      ],
      lock,
      0,
      sides
    )
    return
  }
  if (full) {
    for (let i = 0; i < studs; i++) {
      const a = (tau * i) / studs
      const lug = (q, r, x) => at(0.061 + r * Math.cos(q), a + (r * Math.sin(q)) / 0.061, x)
      const size = truck ? 0.009 : 0.013
      if (m.fastener) {
        m.fastener(a, 0.061, size, 0.003, silver)
        continue
      }
      m.patch(
        'trim',
        range(6, 0, tau).map(q => [lug(q, size, 0.003), lug(q, 0, 0.003)]),
        black
      )
      m.patch(
        'trim',
        range(6, 0, tau).map(q => [lug(q, size * 0.72, 0.004), lug(q, size * 0.55, 0.009), lug(q, 0, 0.009)]),
        silver
      )
    }
    if (spinner) {
      // Three swept ears on a vintage knock-off spinner.
      for (let i = 0; i < 3; i++) {
        const a = (tau * i) / 3
        m.patch(
          'trim',
          [
            [0.026, 0, 0.6],
            [0.053, 0.18, 0.32],
            [0.077, 0.51, 0.13]
          ].map(([r, q, w]) => [at(r, a + q - w, 0.006), at(r, a + q, 0.012), at(r, a + q + w, 0.006)]),
          champagne
        )
      }
    }
  }
  if (!spinner && m.socket) m.socket(sides, lock)
  else {
    ring(
      spinner
        ? [
            [36, 3],
            [32, 11],
            [0, 12]
          ]
        : [
            [44, 1],
            [44, 6],
            [39, 11],
            [20, 11],
            [0, 5]
          ],
      lock,
      0,
      sides
    )
    if (!spinner)
      ring(
        [
          [22, 12],
          [0, 10]
        ],
        deep,
        0,
        sides
      )
  }
  if (truck && full) {
    // Manual locking tab sitting proud of the off-road hub.
    const half = 0.25
    m.patch(
      'trim',
      [
        [at(0.033, -half, 0.013), at(0.033, half, 0.013)],
        [at(0.033, Math.PI + half, 0.013), at(0.033, Math.PI - half, 0.013)]
      ],
      graphite
    )
  }
}

// A single metal batch carries the face, shadowed recesses, milled edges
// and hardware. Only the face and its bevels belong to paintable bands.
export function castWheel(m, at, style, level) {
  const { tint, count, arm, pair, inset } = castings[style]
  const full = level === 'full'
  const far = level === 'far' || level === 'small'
  const tiny = level === 'small'
  const wire = style === 'wire'
  const dish = wire || style === 'cross'
  const step = tau / count
  const ring = (path, paint, tone = 0, sectors = 40) => {
    if (tiny && style !== 'moon') return
    const n = Math.min(sectors, tiny ? 12 : far ? 16 : full ? sectors : 28)
    const rows = range(n, 0, tau).map(a => path.map(([r, x]) => at(r / 1000, a, x / 1000)))
    m.rim(rows, paint, tone)
  }
  const stripe = (r1, r2, x, a, sweep, paint) =>
    m.rim(
      range(5, a, a + sweep).map(t => [at(r1, t, x), at(r2, t, x)]),
      paint
    )

  // The moon disc is convex and unbroken, with a turned lip and paired
  // timing marks. Keep its reflection continuous across the large face.
  if (style === 'moon') {
    ring(
      tiny
        ? [
            [0, 0],
            [278, 0]
          ]
        : full
          ? [
              [0, 12],
              [62, 12],
              [96, 11],
              [138, 10],
              [186, 10],
              [233, 6],
              [253, 3],
              [259, -3],
              [278, -4]
            ]
          : [
              [0, 12],
              [171, 9],
              [276, -2]
            ],
      tint,
      1,
      48
    )
    if (full) {
      ring(
        [
          [234, 7],
          [238, 7]
        ],
        steel
      )
      ring(
        [
          [255, 3],
          [262, 2],
          [268, 2],
          [273, 0]
        ],
        black
      )
      for (const [a, size, paint] of [
        [0.2, 0.27, graphite],
        [0.51, 0.084, red]
      ]) {
        stripe(0.231, 0.254, 0.008, a, size, paint)
        stripe(0.206, 0.231, 0.01, a, size, paint)
      }
    }
    return
  }

  if (!tiny) centre(m, at, style, level, ring)

  const clover = style === 'clover'
  const rally = style === 'rally'
  if (rally || clover) {
    ring(
      full
        ? [
            [74, -11],
            [85, -1],
            [92, 2],
            [113, 4],
            [125, 0]
          ]
        : [
            [73, -6],
            [127, -1]
          ],
      tint,
      0.88
    )
    ring(
      full
        ? [
            [237, -5],
            [243, 1],
            [253, 4],
            [260, 3],
            [268, 0],
            [278, -4]
          ]
        : [
            [235, 0],
            [279, 0]
          ],
      tint,
      0.94
    )
    if (full) {
      ring(
        [
          [84, 1],
          [87, 3],
          [91, 3]
        ],
        graphite
      )
      ring(
        [
          [248, 4],
          [253, 6],
          [256, 4]
        ],
        clover ? silver : steel
      )
      if (rally) {
        for (let i = 0; i < 3; i++) {
          const a = (i * tau) / 3
          stripe(0.245, 0.266, 0.008, a, 0.27, red)
          stripe(0.245, 0.266, 0.008, a + 0.295, 0.09, graphite)
        }
      }
    }
  }
  if (dish) {
    ring(
      full
        ? [
            [235, -21],
            [237, -14],
            [244, -6],
            [252, 3],
            [266, 8],
            [273, 6],
            [278, 0]
          ]
        : [
            [232, -16],
            [272, 6],
            [279, 4]
          ],
      silver
    )
    if (full) {
      ring(
        [
          [236, -10],
          [245, -7],
          [247, -2]
        ],
        graphite
      )
      ring(
        [
          [267, 8],
          [269, 10],
          [272, 8]
        ],
        white
      )
      if (wire)
        ring(
          [
            [73, -5],
            [73, 7],
            [83, 10],
            [87, 3],
            [88, -8]
          ],
          brass
        )
    }
  }
  if (style === 'baja') {
    ring(
      full
        ? [
            [223, -14],
            [226, 3],
            [232, 7],
            [266, 7],
            [273, 4],
            [278, -3]
          ]
        : [
            [223, 4],
            [278, 4]
          ],
      brass
    )
    if (full) {
      ring(
        [
          [226, 4],
          [231, 8]
        ],
        graphite
      )
      // Bead lock bolts sit on the outer ring, separate from the dye.
      for (let i = 0; i < 16; i++) {
        const a = step * (i / 2 + 0.25)
        if (m.fastener) {
          m.fastener(a, 0.25, 0.013, 0.007, graphite)
          continue
        }
        m.patch(
          'trim',
          range(6, 0, tau).map(t =>
            [0.013, 0.01, 0].map(r =>
              at(0.25 + Math.sin(t) * r, a + (Math.cos(t) * r) / 0.25, r === 0.013 ? 0.007 : 0.012)
            )
          ),
          graphite
        )
      }
    }
  }

  // At under 15 px the outer rim and brake share the sidewall texture.
  // Stamp a single quad per arm all the way from the hub to that edge.
  const stations = tiny
    ? [
        [75, 0, arm[0][2], arm[0][3]],
        [280, 0, arm.at(-1)[2], arm.at(-1)[3]]
      ]
    : far
      ? [arm[0], arm[Math.floor(arm.length / 2)], arm.at(-1)]
      : arm
  for (let i = 0; i < count; i++) {
    for (const side of pair ? [-1, 1] : [1]) {
      const rows = stations.map(([r, x, sweep, half]) => {
        const q = step * i + side * sweep * degree
        const d = (far ? 3 : x) + (wire ? side * 2 : 0)
        const point = (k, h) => at(r / 1000, q + k * half * degree, Math.max(-27, d + h) / 1000)
        // Keep an intermediate point across broad tips so their chord
        // reaches the barrel even as the rival recedes.
        if (tiny || (far && arm.at(-1)[3] < 12)) return [point(-1, 0), point(1, 1)]
        if (!full || wire) return [point(-1, -5), point(0, 2), point(1, -5)]
        return [
          point(-1, -17),
          point(-1, -3),
          point(-0.86, 0),
          point(-0.66, 2),
          point(0, inset ? -3 : 3),
          point(0.66, 2),
          point(0.86, 0),
          point(1, -3),
          point(1, -17)
        ]
      })
      if (wire && m.wire) m.wire(rows, tint, 0.95)
      else if (!full || wire) m.rim(rows, tint, 0.95)
      else {
        const band = (a, b, paint, tone) =>
          m.rim(
            rows.map(row => row.slice(a, b + 1)),
            paint,
            tone
          )
        band(0, 1, deep)
        band(1, 3, tint, 0.8)
        band(3, 5, inset || tint, inset ? 0 : 1)
        band(5, 7, tint, 1)
        band(7, 8, deep)
      }
    }
  }
}

// Use the outline of each casting as an impeller planform. Pitch the blade
// from a burnished leading edge down to the trailing edge inside the duct.
// The moon disc uses short vanes around a much larger centre spinner.
export function castRotor(m, at, style, detailed, turned) {
  const {
    count,
    tint,
    hub,
    pair,
    arm = [
      [0, 0, 0, 12],
      [0.5, 0, 16, 10],
      [1, 0, 20, 9]
    ]
  } = castings[style]
  const wire = style === 'wire'
  const pitch = tau / count
  const root = arm[0][0]
  const span = arm.at(-1)[0] - root
  const sweep = style === 'scythe' || wire ? 0 : style === 'twin' ? -0.92 : 0.27
  const profile = detailed ? arm : [arm[0], arm[Math.floor(arm.length / 2)], arm.at(-1)]
  // Low blade counts expose the stationary guide vanes underneath.
  // Their trailing edges sit below the lowest point of the moving set.
  if (count <= 3 || style === 'star') {
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11
      m.patch(
        'trim',
        [
          [at(hub, a, 1.135), at(hub, a + 0.2, 1.132)],
          [at(0.27, a - 0.34, 1.135), at(0.27, a - 0.23, 1.132)]
        ],
        graphite
      )
    }
  }
  if (style === 'moon' || style === 'rally' || style === 'baja') {
    turned(
      [
        [hub - 0.007, 1.187],
        [hub - 0.019, 1.19]
      ],
      style === 'baja' ? brass : deep
    )
  }
  // Three high-visibility witness marks on the white and silver spinners.
  if (detailed && (style === 'rally' || style === 'moon')) {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3
      m.patch(
        'trim',
        range(3, a, a + 0.27).map(q => [at(hub - 0.026, q, 1.194), at(hub - 0.008, q, 1.192)]),
        red
      )
    }
  }
  const simple = !detailed || wire
  for (let i = 0; i < count; i++) {
    for (const side of pair ? [-1, 1] : [1]) {
      const rows = profile.map(([distance, , angle, half]) => {
        const t = (distance - root) / span
        const r = mix(hub - 0.005, 0.273, t)
        const q = pitch * i + side * angle * degree + t * t * sweep
        const w = wire ? 0.062 : half * degree * (count <= 3 ? 1.03 : 0.85)
        if (simple) {
          const offset = wire ? side * 0.007 : 0
          return [at(r, q - w, 1.173 + offset), at(r, q + w, 1.143 + offset)]
        }
        return [
          at(r, q - w, 1.157),
          at(r, q - w * 0.78, 1.173),
          at(r, q - w * 0.28, 1.174),
          at(r, q + w * 0.92, 1.145),
          at(r, q + w, 1.14)
        ]
      })
      if (simple) m.rim(rows, tint, 0.85)
      else {
        m.rim(
          rows.map(row => row.slice(0, 3)),
          tint,
          1
        )
        m.rim(
          rows.map(row => row.slice(2)),
          style === 'prism' ? silver : steel,
          0.52
        )
      }
    }
  }
}
