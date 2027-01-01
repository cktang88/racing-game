import { black, carbon, deep, range, silver, steel, tau } from './car-curves.js'

// Adjustable bridge. The two body-colour uprights grow out of the raised
// edges of the boot and feed the transverse carbon flap at the trailing edge.
export function aero(m, id, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    if (id === 'sport') {
      const ribs = range(fine ? 16 : 6, 0, 0.953).map(x => {
        const q = (h, z) => p(x, 1.175 + h + 0.012 * x * x, z - 0.073 * x ** 3)
        return [
          q(-0.026, 1.989),
          q(-0.018, 1.974),
          q(-0.009, 1.978),
          q(0.011, 2.03),
          q(0.022, 2.169),
          q(-0.018, 2.187),
          q(-0.024, 2.074),
          q(-0.026, 1.989)
        ]
      })
      m.patch(
        'paint',
        ribs.map(r => r.slice(0, 5))
      )
      m.patch(
        'weave',
        ribs.map(r => r.slice(4))
      )
      const cap = ribs.at(-1)
      m.patch('trim', [cap, cap.map(() => cap[2])], deep)
      const supports = range(fine ? 10 : 4).map(t => {
        const x = 0.772 + 0.122 * t
        const y = 0.96 + 0.221 * t
        const z = 1.834 + 0.091 * t
        return [
          p(x - 0.044, y, z),
          p(x - 0.027, y, z - 0.021),
          p(x + 0.019, y, z - 0.012),
          p(x + 0.029, y, z + 0.149),
          p(x + 0.019, y, z + 0.204),
          p(x - 0.019, y, z + 0.204),
          p(x - 0.044, y, z + 0.023),
          p(x - 0.044, y, z)
        ]
      })
      m.patch('paint', supports)
      m.patch(
        'weave',
        ribs.map((r, i) => {
          const shift = 0.073 * ((0.953 * i) / (ribs.length - 1)) ** 3
          const point = (z, y) => [r[4][0], r[4][1] + y, z - shift]
          return [r[4], point(2.227, 0.012), point(2.229, 0.003), r[5]]
        })
      )
    } else if (id === 'fin') {
      const rows = range(fine ? 16 : 5).map(t => {
        const x = 0.787 + 0.168 * t,
          y = 0.948 + 0.477 * t
        const z = 1.638 + 0.366 * t
        const w = 0.428 - 0.294 * t
        return [
          p(x - 0.023, y, z),
          p(x, y, z - 0.036),
          p(x + 0.032, y, z),
          p(x + 0.011, y, z + w),
          p(x - 0.01, y, z + w),
          p(x - 0.023, y, z)
        ]
      })
      m.patch(
        'paint',
        rows.map(r => r.slice(0, 4))
      )
      m.patch(
        'weave',
        rows.map(r => r.slice(3))
      )
      m.patch('weave', [rows.at(-1), rows.at(-1).map(() => rows.at(-1)[1])])
      m.patch(
        'lamp',
        rows.slice(fine ? 4 : 1).map(r => [r[3], r[4]].map(([x, y, z]) => [x, y, z + 0.002]))
      )
    }
  }
}

// A deep 16-window forged disc. Split the face into a shallow dished
// centre and flared vanes to let air escape from behind the rotor.
export function raceWheel(m, polar, traffic) {
  const white = 0xf4f5ed
  const lip = (sections, n, color, tint) =>
    m.rim(
      range(n, 0, tau).map(a => sections.map(([x, r]) => polar(x, r, a))),
      color,
      tint
    )
  const far = traffic && traffic !== 'near'
  const count = 16
  for (let i = 0; i < count; i++) {
    const a = (tau * i) / count
    const point = (r, depth, half, twist = 0) => {
      const side = (u, d) => polar(depth + d, r, a + twist + u * half)
      return [
        side(-1.1, -0.027),
        side(-1, -0.004),
        side(-0.74, 0),
        side(0.774, 0),
        side(1, -0.003),
        side(1.06, -0.024)
      ]
    }
    const rows = [
      point(0.072, -0.015, 0.206),
      point(0.12, 0.004, 0.205),
      point(0.172, 0.008, 0.201),
      point(0.194, 0.01, 0.105, 0.035),
      point(0.243, 0.009, 0.091, 0.059),
      point(0.261, 0.006, 0.124, 0.061),
      point(0.27, 0.004, 0.2, 0.059)
    ]
    if (far) {
      m.rim([rows[0].slice(1, 5), point(0.281, 0.006, 0.098, 0.057).slice(1, 5)], white, 1)
      continue
    }
    m.rim(
      rows.map(r => r.slice(1, 5)),
      white,
      1.18
    )
    if (traffic) continue
    m.rim(
      rows.map(r => r.slice(0, 2)),
      steel,
      0.48
    )
    m.rim(
      rows.map(r => r.slice(4)),
      steel,
      0.61
    )
    const pointOnHub = (r, q, d) => [
      d,
      0.147 * Math.sin(a) + r * Math.sin(q),
      0.147 * Math.cos(a) + r * Math.cos(q)
    ]
    m.patch(
      'trim',
      range(8, 0, tau).map(q => [
        pointOnHub(0.012, q, 0.007),
        pointOnHub(0.009, q, 0.01),
        pointOnHub(0, q, 0.01)
      ]),
      i === 0 ? 0xd31a0e : deep
    )
  }
  if (far) return
  lip(
    [
      [-0.009, 0.259],
      [0.006, 0.265],
      [0.007, 0.277],
      [0.001, 0.287]
    ],
    traffic ? 32 : 64,
    white,
    1
  )
  if (traffic) return
  lip(
    [
      [0.001, 0.28],
      [0.009, 0.285],
      [0.002, 0.289]
    ],
    64,
    silver,
    0.85
  )
  lip(
    [
      [-0.006, 0.094],
      [0.009, 0.081],
      [0.009, 0.064],
      [0.01, 0.045]
    ],
    32,
    white,
    1.06
  )
  lip(
    [
      [0.011, 0.059],
      [0.011, 0.057],
      [0.01, 0.046]
    ],
    24,
    black
  )
  lip(
    [
      [0.01, 0.047],
      [0.011, 0.047],
      [0.012, 0.041],
      [0.012, 0.029]
    ],
    6,
    0xd31a0e
  )
  lip(
    [
      [0.011, 0.029],
      [0.012, 0.026],
      [0.013, 0.016]
    ],
    16,
    silver
  )
  lip(
    [
      [0.013, 0.016],
      [0.011, 0]
    ],
    16,
    carbon
  )
}
