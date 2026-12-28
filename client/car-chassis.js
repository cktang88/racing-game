// Exposed hardware on the specialist chassis uses the same material batches as
// the wheel arches. Everything here is built once per chassis and detail tier.
import { range, tau, mix, loft, deep, carbon, steel, silver, black } from './car-curves.js'

// A coil-over between two suspension hard points in the same vertical plane.
export function damper(m, p, x, y, z, topY, topZ, width, exposed = false) {
  const dy = topY - y,
    dz = topZ - z
  const length = Math.hypot(dy, dz)
  const point = (t, b, r) => {
    const side = r * Math.sin(b)
    return p(x + r * Math.cos(b), y + t * dy - (dz * side) / length, z + t * dz + (dy * side) / length)
  }
  const ring = (t, r, d, k, c) =>
    m.patch(
      'trim',
      range(exposed ? 14 : 8, 0, tau).map(b => [point(t, b, r * width), point(t + d, b, k * width)]),
      c
    )
  if (exposed) {
    ring(0.006, 0.788, 0.079, 0.788, deep)
    ring(0.075, 0.788, 0.038, 1.148, steel)
    ring(0.88, 1.212, 0.041, 0.718, steel)
    ring(0.907, 0.719, 0.065, 0.72, deep)
    ring(0.97, 0.72, 0.03, 0.51, steel)
    ring(0.038, 0.727, 0.407, 0.727, deep)
    ring(0.443, 0.727, 0.018, 0.594, steel)
    ring(0.47, 0.635, 0.044, 0.635, carbon)
    for (const t of [0.093, 0.841]) {
      ring(t, 1.25, 0.031, 1.25, steel)
      ring(t + 0.031, 1.25, 0.013, 0.744, 0xb27d3a)
    }
  }
  ring(0, 0.52, 0.5, 0.52, steel)
  ring(0.5, 0.31, 0.5, 0.31, silver)
  for (const t of [0.111, 0.87]) {
    ring(t, 1.19, 0.053, 1.19, carbon)
    ring(t + 0.053, 1.19, 0.006, 0.45, steel)
  }
  m.patch(
    'trim',
    range(exposed ? 92 : 36).map(t =>
      range(exposed ? 7 : 4, 0, tau).map(a =>
        point(
          0.16 + 0.706 * t + (Math.sin(a) * (exposed ? 0.196 : 0.166) * width) / length,
          tau * t * (exposed ? 5 : 4),
          width * (0.896 + (exposed ? 0.196 : 0.166) * Math.cos(a))
        )
      )
    ),
    0xe63512
  )
}

// Exposed twin-sided rear swingarm. The pivot cap, diagonal shock and axle
// nut attach to the machined outer rail, clear of the caliper and tyre.
export function swingarm(m, p) {
  const section = loft(
    [
      [0.39, 2.137, 0.016, 0.271],
      [0.391, 2.106, 0.064, 0.289],
      [0.398, 2.043, 0.086, 0.296],
      [0.415, 1.828, 0.096, 0.304],
      [0.469, 1.446, 0.118, 0.304],
      [0.509, 1.085, 0.125, 0.294],
      [0.523, 0.964, 0.083, 0.273]
    ],
    2
  ).map(([y, z, r, x]) => [
    p(0.241, y + r, z),
    p(x - 0.007, y + r * 0.98, z),
    p(x + 0.009, y + r * 0.78, z),
    p(x + 0.019, y + r * 0.45, z),
    p(x + 0.021, y - r * 0.57, z),
    p(x + 0.007, y - r * 0.94, z),
    p(0.246, y - r, z),
    p(0.241, y + r, z)
  ])
  m.patch('trim', section, carbon)
  m.patch(
    'trim',
    section.slice(3, -1).map(row => row.slice(3, 5).map(([x, y, z]) => [x * 1.004, y, z])),
    black
  )
  m.patch(
    'paint',
    section.slice(4, -2).map(row => row.slice(3, 5).map(([x, y, z]) => [x * 1.009, y + 0.008, z]))
  )
  for (const [y, z, x, r] of [
    [0.399, 2.05, 0.321, 0.065],
    [0.416, 1.802, 0.335, 0.041],
    [0.493, 1.177, 0.318, 0.081]
  ]) {
    const ring = (color, n, profile) =>
      m.patch(
        'trim',
        range(n, 0, tau).map(a =>
          profile.map(([t, d]) => p(x + d, y + r * t * Math.sin(a), z + r * t * Math.cos(a)))
        ),
        color
      )
    ring(steel, 14, [
      [1, -0.031],
      [1, 0.007],
      [0.78, 0.015],
      [0, 0.015]
    ])
    ring(black, 12, [
      [0.764, 0.016],
      [0, 0.016]
    ])
    ring(silver, 6, [
      [0.592, 0.017],
      [0.56, 0.027],
      [0.24, 0.027]
    ])
  }
  m.patch(
    'trim',
    range(23, 0.33, 2.49).map(a => [
      p(0.239, 0.399 + Math.sin(a) * 0.426, 2.05 + Math.cos(a) * 0.426),
      p(0.235, 0.399 + Math.sin(a) * 0.45, 2.05 + Math.cos(a) * 0.45)
    ]),
    steel
  )
}

// The hover conversion replaces the road wheel with a ducted fan. Blade
// stagger runs from the hub out to the light pipe at the lip of the duct.
export function turbine(m, at) {
  const annulus = (n, rows, c, finish = 'trim') => {
    const path = range(n, 0, tau).map(q => rows.map(([r, x]) => at(r, q, x)))
    if (c === steel) m.rim(path, c, 0.82)
    else m.patch(finish, path, c)
  }
  annulus(
    32,
    [
      [0.345, 1.178],
      [0.335, 1.187],
      [0.321, 1.19]
    ],
    steel
  )
  annulus(
    28,
    [
      [0.272, 1.165],
      [0.265, 1.175],
      [0.262, 1.146]
    ],
    carbon
  )
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14
    const blade = range(3).map(t => {
      const r = mix(0.083, 0.271, t)
      const b = a + 0.154 * t + 0.254 * t * t
      return [at(r, b, 1.164), at(r, b + 0.061, 1.166), at(r, b + 0.181, 1.148), at(r, b + 0.248, 1.134)]
    })
    m.rim(
      blade.map(r => r.slice(0, 2)),
      silver,
      1
    )
    m.rim(
      blade.map(r => r.slice(1)),
      steel,
      0.32
    )
  }
  annulus(
    21,
    [
      [0.111, 1.14],
      [0.098, 1.175],
      [0.071, 1.2]
    ],
    carbon
  )
  annulus(
    21,
    [
      [0.094, 1.179],
      [0.083, 1.191]
    ],
    steel
  )
  annulus(
    16,
    [
      [0.073, 1.198],
      [0.058, 1.206]
    ],
    null,
    'blue'
  )
  annulus(
    16,
    [
      [0.057, 1.206],
      [0.045, 1.216],
      [0, 1.221]
    ],
    steel
  )
}

// One pressed wing over each pair of axles. The ends wrap around the outer
// halves of the tyres. Across the bridge the arch opens into a shallow
// saddle, leaving room for both wheels to compress at once.
export function tandem(m, p, detailed) {
  const front = 0.702,
    rear = 1.41
  const stations = []
  for (const angle of range(detailed ? 20 : 9, -0.274, Math.PI / 2))
    stations.push([front, -Math.cos(angle), Math.sin(angle), 0])
  const span = detailed ? 36 : 14
  for (let i = 1; i < span; i++) {
    const t = i / span
    stations.push([mix(front, rear, t), 0, 1, Math.sin(Math.PI * t) ** 4])
  }
  for (const angle of range(detailed ? 20 : 9, Math.PI / 2, -0.274))
    stations.push([rear, Math.cos(angle), Math.sin(angle), 0])

  const rib =
    ([z, c, s, waist]) =>
    (x, r, closed = 0) => {
      const shoulder = Math.max(0, Math.min(1, (1.235 - x) * 7)) * Math.max(0, s) ** 3
      const above = Math.max(0, Math.min(1, (z - front) / (rear - front)))
      const y = 0.343 + s * r - 0.103 * waist * (1 - closed) + 0.048 * shoulder * above * closed
      const tuck = Math.max(0, 0.56 - s) ** 2
      return p(
        x - (1 - Math.max(0, Math.min(1, (x - 1.228) * 80))) * 0.088 * tuck,
        y,
        z + c * (r - 0.077 * tuck * Math.max(0, (r - 0.403) * 10))
      )
    }
  const rows = stations.map(entry => {
    const at = rib(entry)
    return [
      at(0.929, 0.39),
      at(1.204, 0.382),
      at(1.242, 0.383),
      at(1.251, 0.353),
      at(1.263, 0.392),
      at(1.265, 0.4),
      at(1.271, 0.402),
      at(1.271, 0.41),
      at(1.269, 0.414),
      at(1.265, 0.424, 0.16),
      at(1.258, 0.433, 0.54),
      at(1.245, 0.443, 0.905),
      at(1.225, 0.45, 1),
      at(1.171, 0.462, 1),
      at(1.092, 0.482, 1),
      at(0.998, 0.498, 1),
      at(0.879, 0.489, 1)
    ]
  })
  const band = (a, b, finish, tint) =>
    m.patch(
      finish,
      rows.map(row => row.slice(a, b + 1)),
      tint
    )
  band(0, 3, 'trim', black)
  band(3, 4, 'trim', deep)
  band(4, 6, 'trim', carbon)
  band(6, 7, 'trim', steel)
  band(7, 8, 'trim', deep)
  band(8, 16, 'paint')
  for (const row of [rows[0], rows.at(-1)]) {
    m.patch('trim', [row, row.map(() => row[0])], deep)
  }
  // A dark wheel-well backing conceals the original single-axle lip.
  // The inner faces stay outside the swept volume of the sprung tyres.
  for (const z of [front, rear]) {
    const liner = range(detailed ? 24 : 10, -0.26, Math.PI + 0.26).map(a => {
      const at = (r, x) => {
        const offset = Math.min(0.351, Math.abs(Math.cos(a)) * r)
        const near = z === front ? Math.cos(a) > 0 : Math.cos(a) < 0
        const dz = near ? offset * Math.sign(Math.cos(a)) : Math.cos(a) * r
        return p(x, 0.343 + Math.sin(a) * r, z + dz)
      }
      return [at(0.385, 1.126), at(0.388, 1.157), at(0.398, 1.171)]
    })
    m.patch('trim', liner, deep)
  }
  m.patch(
    'trim',
    range(detailed ? 34 : 17, -0.247, 0.247).map(d => {
      const z = (front + rear) * 0.5 + d
      const at = (x, y) => p(x, y, z)
      const rise = Math.sqrt(Math.max(0, 0.347 ** 2 - ((rear - front) * 0.5 - Math.abs(d)) ** 2)) + 0.384
      return [at(1.157, rise), at(1.169, rise + 0.013), at(1.146, 0.753)]
    }),
    deep
  )
  if (!detailed) return

  // Flush relief slots follow the contoured panel in the saddle. Sample
  // the same stations and row endpoints as the skin to avoid overlaps.
  for (const [start, end, lo, hi] of [
    [-3, 3, 0.08, 0.29],
    [-4, 4, 0.39, 0.6],
    [-5, 5, 0.7, 0.91]
  ]) {
    const relief = rows.slice(38 + start, 39 + end).map(row => {
      const at = (u, step) => {
        const a = u < 0.5 ? row[9] : row[10],
          b = u < 0.5 ? row[10] : row[11]
        const v = u < 0.5 ? u * 2 : u * 2 - 1
        return p(Math.abs(mix(a[0], b[0], v)) + step, mix(a[1], b[1], v), a[2])
      }
      return [at(lo, 0.002), at(hi - 0.05, 0.003), at(hi, 0.0055)]
    })
    m.patch(
      'trim',
      relief.map(row => row.slice(0, 2)),
      deep
    )
    m.patch(
      'trim',
      relief.map(row => row.slice(1)),
      steel
    )
  }

  for (const idx of [4, 10, 16, 23, 29, 47, 53, 60, 66, 72]) {
    const where = rib(stations[idx])(1.271, 0.421, 0.11)
    const normal = stations[idx]
    const stud = (q, r, x) =>
      p(
        Math.abs(where[0]) + x,
        where[1] - r * normal[1] * Math.cos(q) + r * normal[2] * Math.sin(q),
        where[2] + r * normal[2] * Math.cos(q) + r * normal[1] * Math.sin(q)
      )
    m.patch(
      'trim',
      range(6, 0, tau).map(q => [stud(q, 0.009, 0), stud(q, 0.006, 0.002), stud(q, 0, 0.002)]),
      steel
    )
  }
  // Short illuminated side marker at the trailing lip.
  m.patch(
    'lamp',
    range(7, 0.017, 0.28).map(q => {
      const at = rib([rear, Math.cos(q), Math.sin(q), 0])
      return [at(1.274, 0.412), at(1.273, 0.425)]
    })
  )
}
