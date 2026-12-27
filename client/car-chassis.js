// Exposed hardware on the specialist chassis uses the same material batches as
// the wheel arches. Everything here is built once per chassis and detail tier.
import { range, tau, mix, loft, deep, carbon, steel, silver, black } from './car-curves.js'

// A coil-over between two suspension hard points in the same vertical plane.
export function damper(m, p, x, y, z, topY, topZ, width) {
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
      range(8, 0, tau).map(b => [point(t, b, r * width), point(t + d, b, k * width)]),
      c
    )
  ring(0, 0.52, 0.5, 0.52, steel)
  ring(0.5, 0.31, 0.5, 0.31, silver)
  for (const t of [0.111, 0.87]) {
    ring(t, 1.19, 0.053, 1.19, carbon)
    ring(t + 0.053, 1.19, 0.006, 0.45, steel)
  }
  m.patch(
    'trim',
    range(36).map(t =>
      range(4, 0, tau).map(a =>
        point(
          0.16 + 0.706 * t + (Math.sin(a) * 0.166 * width) / length,
          tau * t * 4,
          width * (0.896 + 0.166 * Math.cos(a))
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
  damper(m, p, 0.291, 0.41, 1.804, 0.966, 1.447, 0.055)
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
  const annulus = (n, rows, c, finish = 'trim') =>
    m.patch(
      finish,
      range(n, 0, tau).map(q => rows.map(([r, x]) => at(r, q, x))),
      c
    )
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
    m.patch(
      'trim',
      blade.map(r => r.slice(0, 2)),
      silver
    )
    m.patch(
      'trim',
      blade.map(r => r.slice(1)),
      steel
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
