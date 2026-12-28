// A suspended trailing edge hangs over the exhaust tunnel. The lamps,
// lower ducts and the returns of the rear arches follow the same sweep.
import { black, carbon, steel, silver, deep, profile, range, deckRail, loft, tau, mix } from './car-curves.js'
import { lensTint } from './car-fascia.js'
import { point, rounded, fan, blend, bend, shift, emblem } from './car-pursuit-panels.js'

const titanium = 0x91a1b2
const { sin, cos } = Math
export const outlet = {
  banks: [0.177],
  y: 0.606,
  z: 2.411,
  width: 1.57,
  height: 1.306,
  plate: [0.349, 2.344],
  glow: [0.754, 2.352]
}
// The last two coordinates position the lower lip and the surface of
// the cooling grille. High mounts carry two tips behind the plate rail.
const tail = [
  [0, 0.847, 0.463, 0.268, 2.321],
  [0.103, 0.848, 0.46, 0.257, 2.324],
  [0.243, 0.857, 0.437, 0.238, 2.318],
  [0.32, 0.855, 0.412, 0.212, 2.305],
  [0.395, 0.841, 0.403, 0.204, 2.298],
  [0.498, 0.848, 0.413, 0.185, 2.309],
  [0.605, 0.862, 0.424, 0.174, 2.326],
  [0.713, 0.874, 0.442, 0.169, 2.334],
  [0.803, 0.88, 0.451, 0.179, 2.351],
  [0.887, 0.875, 0.486, 0.216, 2.349],
  [0.954, 0.822, 0.542, 0.258, 2.32],
  [0.984, 0.763, 0.613, 0.284, 2.28],
  [0.995, 0.716, 0.681, 0.297, 2.254]
]

function exhaust(m, s, fine) {
  const p = point(s)
  const [x] = outlet.banks
  // Each octagonal housing flares on two axes. Scorched steel occupies
  // the throat and a narrow, polished lip surrounds the inner tail pipe.
  const shell = rounded(
    [
      [-0.15, -0.052],
      [-0.109, -0.106],
      [0.082, -0.109],
      [0.141, -0.054],
      [0.139, 0.058],
      [0.069, 0.107],
      [-0.092, 0.101],
      [-0.151, 0.052]
    ],
    fine,
    0.032
  )
  const ring = (scale, d) =>
    shell.map(([u, v]) => p(x + scale * u, outlet.y + scale * v, outlet.z + d + 0.107 * v - 0.022 * u))
  m.patch('weave', [ring(1.21, -0.166), ring(1.094, -0.034), ring(1.073, -0.023), ring(0.967, -0.029)])
  m.patch('trim', [ring(0.98, -0.036), ring(0.968, -0.011), ring(0.939, 0.001)], steel)
  m.patch('trim', [ring(0.94, 0), ring(0.898, 0.003), ring(0.852, -0.003)], silver)
  m.patch('trim', [ring(0.852, -0.003), ring(0.825, -0.024), ring(0.764, -0.099)], 0x513446)
  const inner = ring(0.764, -0.099)
  fan(m, 'trim', inner, p(x, outlet.y, outlet.z - 0.1), black)
  if (!fine) return
  const tip = (r, d) =>
    range(17, 0, tau).map(a =>
      p(x + 0.11 * r * cos(a), outlet.y + 0.077 * r * sin(a), outlet.z + d + 0.009 * sin(a))
    )
  m.patch('trim', [tip(1.034, -0.089), tip(1.016, -0.021), tip(0.997, -0.02), tip(0.964, -0.022)], 0x896760)
  m.patch('trim', [tip(0.964, -0.022), tip(0.901, -0.026), tip(0.877, -0.036), tip(0.812, -0.102)], black)
  m.patch('trim', [tip(0.928, -0.021), tip(0.896, -0.024)], 0xb0794e)
  // Uneven blue and amber heat marks around the machined edge.
  for (const [t, d, k] of [
    [0.856, -0.005, 0x967031],
    [0.835, -0.01, 0x564677],
    [0.813, -0.013, 0x37496e]
  ]) {
    m.patch('trim', [ring(t, d), ring(t - 0.031, d - 0.007)], k)
  }
  for (const [x, y] of [
    [0.062, 0.748],
    [0.292, 0.485]
  ]) {
    const stud = (r, d) => range(6, 0, tau).map(a => p(x + r * cos(a), y + r * sin(a), 2.319 + d))
    m.patch('trim', [stud(0.012, 0), stud(0.009, 0.011), stud(0.004, 0.011)], titanium)
    fan(m, 'trim', stud(0.004, 0.011), p(x, y, 2.322), black)
  }
}

function frame(m, s, fine) {
  const [y, z] = outlet.plate
  const p = (x, v, d) => [s * x, y + v, z + d]
  for (const dir of [-1, 1]) {
    const shape = [
      [0, 0.09],
      [0.183, 0.09],
      [0.217, 0.086],
      [0.229, 0.075],
      [0.237, 0.058],
      [0.237, 0.027],
      [0.237, 0]
    ]
    const rim = (k, h) =>
      (fine ? shape : [shape[0], shape[2], shape[4], shape[6]]).map(([x, v]) => p(x * k, v * dir * k, h))
    m.patch(
      'trim',
      [rim(1.102, -0.061), rim(1.058, -0.009), rim(0.965, 0.009), rim(0.922, 0.008), rim(0.89, -0.009)],
      deep
    )
    if (fine) m.patch('trim', [rim(0.979, 0.009), rim(0.956, 0.012)], steel)
  }
  if (fine) {
    m.patch(
      'light',
      [0.127, 0.171].map(x => [p(x, 0.078, 0.006), p(x, 0.084, 0.009)])
    )
    m.patch(
      'trim',
      [0, 0.091].map(x => [p(x, 0.107, -0.02), p(x, 0.096, 0.005), p(x, 0.093, 0.007)]),
      black
    )
  }
}

function lamps(m, s, fine) {
  const at = (x, y, d) => [s * x, y, profile(tail, x)[3] + d]
  const caseProfile = [
    [0.314, 0.785, 0.749],
    [0.394, 0.817, 0.67],
    [0.498, 0.828, 0.584],
    [0.556, 0.832, 0.553],
    [0.676, 0.843, 0.574],
    [0.781, 0.85, 0.612],
    [0.865, 0.851, 0.676],
    [0.942, 0.805, 0.721],
    [0.959, 0.774, 0.754]
  ]
  const ribs = loft(caseProfile, fine ? 3 : 1).map(([x, up, down]) => {
    const p = (y, d) => at(x, y, d)
    return [
      p(up + 0.014, -0.067),
      p(up + 0.011, 0.004),
      p(up, 0.011),
      p(mix(up, down, 0.36), 0.005),
      p(down, 0.008),
      p(down - 0.016, 0.002),
      p(down - 0.024, -0.071)
    ]
  })
  m.patch(
    'trim',
    ribs.map(r => r.slice(0, 3)),
    deep
  )
  m.patch(
    'trim',
    ribs.map(r => r.slice(2, 5)),
    0x360911
  )
  m.patch(
    'trim',
    ribs.map(r => r.slice(4)),
    black
  )
  // Light pipes bend back at the inner end, like swept flight feathers.
  // Narrower inboard lenses step away from the cooling slots below.
  const pipe = (path, r) => {
    const rows = loft(path, fine ? 3 : 1).map(([x, y, k], j, list) => {
      const a = list[Math.max(0, j - 1)],
        b = list[Math.min(list.length - 1, j + 1)]
      const dy = b[1] - a[1],
        dx = b[0] - a[0],
        w = (k * r) / Math.hypot(dy, dx)
      const atV = (v, d) => at(x - dy * v * w, y + dx * v * w, d)
      return fine
        ? [atV(-1, 0.014), atV(-0.741, 0.021), atV(0, 0.024), atV(0.741, 0.021), atV(1, 0.014)]
        : [atV(-1, 0.013), atV(-0.55, 0.022), atV(0.55, 0.022), atV(1, 0.013)]
    })
    m.patch('lamp', rows)
    if (fine)
      m.patch(
        'canopy',
        rows.map(r => [shift(r[0], 0, 0, 0.002), shift(r[2], 0, 0, 0.006), shift(r[4], 0, 0, 0.002)]),
        lensTint
      )
  }
  pipe(
    [
      [0.246, 0.801, 0.174],
      [0.393, 0.786, 0.895],
      [0.552, 0.801, 1],
      [0.721, 0.823, 1],
      [0.842, 0.819, 0.94],
      [0.92, 0.788, 0.817],
      [0.956, 0.751, 0.254]
    ],
    0.021
  )
  pipe(
    [
      [0.354, 0.765, 0.179],
      [0.473, 0.653, 0.812],
      [0.552, 0.594, 1],
      [0.624, 0.594, 0.97],
      [0.723, 0.631, 0.856],
      [0.827, 0.685, 0.557],
      [0.93, 0.749, 0.08]
    ],
    0.02
  )
  for (let i = 0; i < 3; i++) {
    const x = 0.537 + i * 0.091
    const y = 0.668 + i * 0.02
    pipe(
      [
        [x - 0.075, 0.764 + 0.009 * i, 0.27],
        [x, 0.76 + 0.01 * i, 1],
        [x + 0.031, 0.758 + 0.011 * i, 0.98],
        [x - 0.033, y, 0.25]
      ],
      0.014
    )
  }
  if (!fine) return
  m.patch(
    'canopy',
    ribs.map(r => [shift(r[2], 0, 0, 0.009), shift(r[3], 0, 0, 0.044), shift(r[4], 0, 0, 0.022)]),
    lensTint
  )
  m.patch(
    'trim',
    ribs.map(r => [r[1], shift(r[2], 0, 0.003, 0.002)]),
    0x971529
  )
  for (const [x, y, w] of [
    [0.886, 0.669, 0.057],
    [0.908, 0.688, 0.047]
  ]) {
    m.patch(
      'trim',
      [x - w, x].map(u => [at(u, y, 0.018), at(u + 0.014, y + 0.01, 0.018)]),
      0xff6618
    )
  }
}

function diffuser(m, s, fine) {
  const p = point(s)
  // Keep the shortened tray above the centre mudguard and move its
  // innermost fins beyond the swept width of the rear wheel.
  const blades = m.trike ? [0.407, 0.666, 0.828] : [0.263, 0.407, 0.666, 0.828]
  for (const x of blades) {
    const v = x / 0.87
    const base = profile(tail, x)
    const z = base[3] + 0.028
    const start = 1.531 + 0.256 * v
    const ribs = range(fine ? 5 : 2).map(t => {
      const a = mix(start, z, t)
      const u = x * (0.965 + 0.051 * t)
      const h = 0.117 + 0.046 * t * t - 0.022 * Math.sin(t * Math.PI)
      const y = mix(0.163, base[2] + 0.148, t)
      const w = 0.007 + 0.011 * t
      return [
        p(u - w, y, a),
        p(u - w * 0.77, h + 0.005, a),
        p(u - 0.003, h, a),
        p(u + 0.007, h, a),
        p(u + w * 0.623, h + 0.008, a),
        p(u + w, y, a)
      ]
    })
    m.patch('weave', ribs)
    const end = ribs.at(-1)
    fan(m, 'trim', end, blend(end[0], end[5], 0.5), carbon)
    const sleeve = range(fine ? 2 : 1).map(t => {
      const y = mix(end[2][1] + 0.012, end[0][1] - 0.006, t)
      const u = x * 1.016
      const w = 0.01 + 0.006 * t
      return [
        p(u - w, y, z - 0.016),
        p(u - 0.76 * w, y, z + 0.003),
        p(u - 0.015 * w, y, z + 0.005),
        p(u + 0.73 * w, y, z + 0.002),
        p(u + w, y, z - 0.016)
      ]
    })
    m.patch('trim', sleeve, steel)
    if (fine)
      m.patch(
        'trim',
        sleeve.map(r => [shift(r[1], 0, 0, 0.003), shift(r[2], 0, 0, 0.003)]),
        titanium
      )
    if (fine) {
      m.patch(
        'trim',
        ribs.map(r => [r[1], r[2]]).map(r => r.map(([x, y, z]) => [x - 0.001 * s, y - 0.001, z])),
        steel
      )
      m.patch(
        'trim',
        [end[1], end[4]].map(a => [shift(a, 0, 0.001, 0.001), shift(a, 0, 0.037, 0.001)]),
        0xd13c26
      )
    }
  }
  // A folded carbon return ties the low fins to the same tray as the
  // wheel liner. Keep the registration cavity above its centre.
  const rails = loft(tail, fine ? 2 : 1).map(([x, , , g, z]) => [
    p(x, g + 0.012, z - 0.03),
    p(x, g - 0.014, z - 0.009),
    p(x, g - 0.023, z - 0.061),
    p(x * 0.826, 0.133, 1.805)
  ])
  m.patch('weave', rails)
  m.patch(
    'trim',
    rails.map(r => [shift(r[0], 0, 0.004, 0.002), shift(r[1], 0, 0, 0.003)]),
    0x414958
  )
  const mesh = loft(tail.slice(2, -2), fine ? 2 : 1).map(([x, , , b, z]) => {
    const t = bend(x, 0.347, 0.767)
    const y = b + 0.044 + 0.112 * t
    const at = (dy, d) => p(x, y + dy, z + d)
    return [
      at(0.037, -0.039),
      at(0.021, 0.003),
      at(0.014, 0.009),
      at(0.001, 0.008),
      at(-0.013, -0.004),
      at(-0.031, -0.048)
    ]
  })
  m.patch('weave', mesh)
  m.patch(
    'trim',
    mesh.map(r => [shift(r[2], 0, 0, 0.002), shift(r[3], 0, 0, 0.002)]),
    steel
  )
  if (fine) {
    for (const t of [0.183, 0.586]) {
      const lines = loft(tail.slice(3, -3), 2).map(([x, , , b, z]) => {
        const d = 0.023 + t * 0.043
        return [p(x, b + d, z - 0.035), p(x, b + d + 0.014, z - 0.007), p(x, b + d + 0.037, z - 0.039)]
      })
      m.patch('trim', lines, carbon)
      m.patch(
        'trim',
        lines.map(r => [shift(r[1], 0, 0, 0.002), shift(r[1], 0, 0.006, 0.003)]),
        steel
      )
    }
  }
}

function matrix(m, s) {
  const p = point(s)
  for (let k = 0; k < 12; k++) {
    const x = 0.359 + k * 0.042
    const y = profile(tail, x)
    const top = 0.564 + 0.094 * bend(x, 0.644, 0.884)
    const z = y[3] - 0.027
    const w = 0.007
    const base = y[1] + 0.036
    m.patch(
      'trim',
      [
        [p(x - w, base, z - 0.035), p(x, base, z + 0.011), p(x + w, base, z + 0.008)],
        [p(x + 0.027, top, z - 0.036), p(x + 0.034, top, z + 0.012), p(x + 0.04, top, z + 0.009)]
      ],
      deep
    )
  }
  for (const v of [0.462, 0.484, 0.506, 0.528, 0.55]) {
    const rows = range(7, 0.367, 0.798).map(x => {
      const z = profile(tail, x)[3] - 0.017
      const y = v + 0.048 * bend(x, 0.541, 0.798)
      return [p(x, y, z), p(x, y + 0.004, z + 0.011)]
    })
    m.patch('trim', rows, carbon)
  }
}

export function back(m, s, fine, last) {
  const p = point(s)
  const rows = loft(tail, fine ? 3 : 1).map(([x, high, middle, base, z]) => {
    const a = (y, d) => p(x, y, z + d)
    return [
      a(high + 0.027, -0.006),
      a(high + 0.021, 0.012),
      a(high, 0.021),
      a(high - 0.014, 0.013),
      a(high - 0.037, -0.063),
      a(middle + 0.038, -0.067),
      a(middle + 0.019, -0.008),
      a(middle, 0.014),
      a(middle - 0.024, 0.005),
      a(base + 0.041, -0.056),
      a(base + 0.014, -0.037),
      a(base - 0.008, -0.034)
    ]
  })
  m.bridge(
    deckRail(last, fine),
    rows.map(r => r[0])
  )
  m.patch(
    'paint',
    rows.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    rows.map(r => r.slice(2, 5)),
    deep
  )
  m.patch(
    'trim',
    rows.map(r => r.slice(4, 6)),
    black
  )
  m.patch(
    'weave',
    rows.map(r => r.slice(5, 7))
  )
  m.patch(
    'paint',
    rows.map(r => r.slice(6, 9))
  )
  m.patch(
    'weave',
    rows.map(r => r.slice(8))
  )

  const end = rows.at(-1)
  fan(m, 'trim', end, p(0.962, 0.608, 2.201), deep)
  // Roll the rear quarter over the end of the light housing. The inner
  // lip follows the cooling grille and the outer edge turns onto the arch.
  const corner = loft(
    [
      [0.247, 0.98, 2.239, 0.021],
      [0.404, 0.966, 2.264, 0.03],
      [0.509, 0.967, 2.292, 0.024],
      [0.597, 0.97, 2.299, 0.016],
      [0.666, 0.986, 2.291, 0.013],
      [0.716, 0.98, 2.27, 0.008],
      [0.742, 0.973, 2.249, 0.004]
    ],
    fine ? 3 : 1
  ).map(([h, x, z, w]) => {
    const at = (dx, dy, d) => p(x + dx, h + dy, z + d)
    return [
      at(-0.137, 0.028, -0.103),
      at(-w, -0.018, 0.004),
      at(-0.006, -0.002, 0.019),
      at(0.013, 0, 0.012),
      at(0.018, 0.005, -0.016),
      at(-0.002, 0.019, -0.093)
    ]
  })
  m.patch(
    'weave',
    corner.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    corner.map(r => r.slice(2)),
    deep
  )
  for (const rim of [corner[0], corner.at(-1)]) fan(m, 'trim', rim, rim[0], deep)
  if (fine) {
    const dart = corner.slice(4, -2)
    m.patch(
      'trim',
      dart.map(r => [shift(r[3], s * 0.001, -0.002, 0.002), shift(r[3], s * 0.002, 0.002, -0.005)]),
      steel
    )
    for (let k = 0; k < 3; k++) {
      const rim = corner[7 + k]
      const at = (t, h) => shift(blend(rim[3], rim[4], t), s * 0.005, h, -0.003)
      m.patch(
        'trim',
        [
          [at(-0.08, 0.002), at(-0.08, 0.012)],
          [at(1.482, -0.016), at(1.482, -0.006)]
        ],
        k === 2 ? 0xed5b11 : steel
      )
    }
  }
  const side = loft(
    [
      [0.805, 0.168, 2.258],
      [0.897, 0.149, 2.256],
      [0.944, 0.138, 2.248],
      [0.978, 0.147, 2.223],
      [0.996, 0.15, 2.15]
    ],
    fine ? 2 : 1
  ).map(([x, y, z]) => [
    p(x - 0.061, 0.124, z - 0.084),
    p(x, 0.135, z + 0.04),
    p(x, y + 0.061, z + 0.051),
    p(x + 0.007, y + 0.127, z + 0.026),
    p(x + 0.004, 0.379, z - 0.007),
    p(x - 0.03, 0.424, z - 0.065)
  ])
  m.patch('weave', side)
  for (const rim of [side[0], side.at(-1)]) fan(m, 'trim', rim, rim[1], deep)
  lamps(m, s, fine)
  exhaust(m, s, fine)
  frame(m, s, fine)
  diffuser(m, s, fine)
  if (fine) matrix(m, s)
  const crest = (x, v, d) => p(x, 0.794 + v, 2.344 + d)
  m.patch(
    'trim',
    [
      [crest(0, -0.058, -0.071), crest(0.091, -0.047, -0.077)],
      [crest(0, -0.055, -0.002), crest(0.083, -0.048, -0.009)],
      [crest(0, 0.041, -0.009), crest(0.083, 0.047, -0.017)]
    ],
    deep
  )
  emblem(m, crest, fine)
  const marker = range(fine ? 5 : 1, 0.48, 0.691).map(y => {
    const r = 0.014 - 0.009 * bend(y, 0.637, 0.692)
    return [p(0, y, 2.404), p(r, y, 2.401), p(r + 0.004, y, 2.392)]
  })
  m.patch('lamp', marker)
  m.patch(
    'trim',
    marker.map(r => [r[2], shift(r[2], s * 0.019, 0, -0.067)]),
    deep
  )
}

export function apron(m, fine) {
  if (m.trike) return
  for (const s of [-1, 1]) {
    const p = point(s)
    const rail = loft(
      [
        [1.829, 1.003, 0.239, 0.159],
        [1.885, 1.014, 0.258, 0.139],
        [1.951, 1.004, 0.298, 0.149],
        [2.019, 1.001, 0.357, 0.151],
        [2.092, 0.938, 0.338, 0.154],
        [2.141, 0.825, 0.297, 0.147],
        [2.179, 0.742, 0.283, 0.162]
      ],
      fine ? 3 : 1
    ).map(([z, x, h, y]) => [
      p(x - 0.367, 0.141, z),
      p(x - 0.09, y - 0.014, z),
      p(x - 0.014, y + 0.009, z),
      p(x, y + 0.023, z),
      p(x - 0.002, h, z),
      p(x - 0.083, h + 0.073, z)
    ])
    m.patch('weave', rail)
    for (const rim of [rail[0], rail.at(-1)]) fan(m, 'trim', rim, rim[1], deep)
    if (fine)
      m.patch(
        'trim',
        rail.map(r => [shift(r[3], s * 0.002, 0.002, 0), shift(r[3], s * 0.002, 0.008, 0)]),
        steel
      )
  }
}
