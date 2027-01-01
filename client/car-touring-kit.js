import { black, carbon, deep, loft, range, silver, steel, tau } from './car-curves.js'

// Cambered main plane with integrated Gurney, a rolled nose and rounded
// tips. The rising pylons lean out along the high point of each haunch.
export function aero(m, id, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    if (id === 'sport') {
      const span = range(fine ? 29 : 9, 0, 0.913).map(x => [x, 1])
      span.push([0.93, 0.925], [0.942, 0.73], [0.948, 0.455], [0.952, 0])
      const ribs = span.map(([x, r]) => {
        const q = (z, h) => p(x, 1.166 + 0.019 * x ** 3 + h * r, 2.093 + 0.107 * x ** 4 + r * z)
        return [
          q(-0.142, -0.003),
          q(-0.14, 0.004),
          q(-0.131, 0.012),
          q(-0.113, 0.018),
          q(-0.076, 0.021),
          q(-0.024, 0.024),
          q(0.052, 0.032),
          q(0.108, 0.043),
          q(0.129, 0.051),
          q(0.135, 0.064),
          q(0.142, 0.063),
          q(0.142, 0.043),
          q(0.131, 0.032),
          q(0.066, 0.011),
          q(0.012, -0.004),
          q(-0.058, -0.019),
          q(-0.104, -0.023),
          q(-0.126, -0.02),
          q(-0.136, -0.014),
          q(-0.142, -0.003)
        ]
      })
      m.patch(
        'paint',
        ribs.map(r => r.slice(0, 9)),
        carbon,
        true
      )
      m.patch(
        'weave',
        ribs.map(r => r.slice(8)),
        carbon,
        true
      )
      const centres = loft(
        [
          [0.745, 0.942, 1.835, 2.118, 0.089],
          [0.749, 0.986, 1.846, 2.117, 0.085],
          [0.762, 1.008, 1.867, 2.106, 0.062],
          [0.779, 1.031, 1.904, 2.105, 0.047],
          [0.803, 1.084, 1.979, 2.136, 0.036],
          [0.813, 1.125, 2.012, 2.163, 0.032],
          [0.816, 1.148, 2.018, 2.181, 0.036],
          [0.818, 1.163, 2.015, 2.188, 0.045],
          [0.819, 1.176, 2.015, 2.189, 0.047]
        ],
        fine ? 3 : 1
      )
      const supports = centres.map(([x, y, z, end, w]) =>
        range(fine ? 19 : 8, 0, tau).map(q => {
          const d = (1 - Math.cos(q)) * 0.5
          return p(x + w * Math.sin(q) * (1.164 - 0.504 * d) + 0.018 * d, y, z + (end - z) * d)
        })
      )
      m.patch('paint', supports, carbon, true)
      if (fine) {
        const collar = centres.slice(1, 7).map(([x, y, z, end, w]) =>
          range(22, 0, tau).map(q => {
            const d = (1 - Math.cos(q)) * 0.5
            return p(
              x + (w + 0.004) * Math.sin(q) * (1.164 - 0.504 * d) + 0.018 * d,
              y,
              z - 0.004 + (end - z + 0.008) * d
            )
          })
        )
        m.patch('weave', collar)
      }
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
    if (m.fastener) {
      m.fastener(a, 0.147, 0.012, 0.008, i === 0 ? 0xd31a0e : deep)
      continue
    }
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
