import { range, mix, tau, carbon, deep, black, steel, silver, profile } from './car-curves.js'

// Sweep a bevel around the entire edge of an endplate. Fillets are tangent
// to the adjoining edges. Both sides share the perimeter of the solid.
function panel(m, at, points, x0, x1, finish, detailed) {
  const p = points.length
  const centre = points.reduce(([z, y], v) => [z + v[0] / p, y + v[1] / p], [0, 0])
  const loop = []
  for (let i = 0; i < p; i++) {
    const [z, y] = points[i]
    const join = dir => {
      const [u, v] = points[(i + dir + p) % p]
      const t = Math.min(0.234, 0.034 / Math.hypot(u - z, v - y))
      return [mix(z, u, t), mix(y, v, t)]
    }
    const a = join(-1),
      b = join(1)
    for (const t of range(detailed ? 3 : 1)) {
      loop.push([mix(mix(a[0], z, t), mix(z, b[0], t), t), mix(mix(a[1], y, t), mix(y, b[1], t), t)])
    }
  }
  loop.push(loop[0])
  const ring = (x, r) => loop.map(([z, y]) => at(x, mix(y, centre[1], r), mix(z, centre[0], r)))
  const inner = ring(x0, 0.064),
    outer = ring(x1, 0.064)
  const width = x1 - x0
  m.patch(finish, [inner, ring(x0 + width * 0.31, 0), ring(x1 - width * 0.31, 0), outer], deep)
  for (const [x, edge] of [
    [x0, inner],
    [x1, outer]
  ])
    m.patch(finish, [edge, ring(x, 1)], deep)
}

function rivet(m, at, x, y, z, size) {
  const q = range(8, 0, tau)
  const point = (a, r, d) => at(x + d, y + r * size * Math.sin(a), z + r * size * Math.cos(a))
  m.patch(
    'trim',
    q.map(a => [point(a, 1, 0), point(a, 0.83, 0.003), point(a, 0, 0.003)]),
    steel
  )
  m.patch(
    'trim',
    q.map(a => [point(a, 0.56, 0.004), point(a, 0, 0.004)]),
    silver
  )
}

export function sport(m, s, detailed) {
  const big = m.modelId === 'flow'
  const rise = big ? 0.207 : 0
  const p = (x, y, z) => [s * x * (big ? 1.13 : 1), y + rise, z]
  const strut = (x, y, z) => [
    s * x * (big ? 1.13 : 1),
    y + rise * Math.max(0, Math.min(1, (y - 0.968) / 0.166)),
    z
  ]
  // The mounting shoes follow the boot and brace a pair of raked uprights.
  for (const [z0, z1, w] of [
    [1.81, 2.064, 0.044],
    [2.057, 2.133, 0.056]
  ]) {
    const sections = range(detailed ? 4 : 1).map(t => {
      const z = mix(z0, z1, t)
      const half = w * (0.47 + 0.43 * t * t + 0.21 * (1 - t) ** 6)
      const y = mix(0.846, 1.163, t)
      return [
        [0.457, -0.38],
        [0.46, -0.86],
        [0.471, -1],
        [0.492, -0.77],
        [0.494, 0.62],
        [0.485, 0.94],
        [0.465, 1],
        [0.457, -0.38]
      ].map(([x, u]) => strut(x, y, z + half * u))
    })
    m.patch('trim', sections, deep)
    if (detailed)
      m.patch(
        'trim',
        sections.map(row => row.slice(2, 4).map(([x, y, z]) => [x, y, z - 0.002])),
        steel
      )
  }
  if (detailed) {
    const sole = range(8, 1.787, 2.144).map(z => {
      const h = profile(m.body, z)[1] + 0.004
      return [
        [0.411, 0.001],
        [0.424, 0.009],
        [0.496, 0.013],
        [0.532, 0.003],
        [0.541, -0.014]
      ].map(([x, d]) => [s * x * (big ? 1.13 : 1), h + d, z])
    })
    m.patch('trim', sole, black)
    m.patch(
      'trim',
      sole.map(row => row.slice(1, 3).map(([x, y, z]) => [x, y + 0.002, z])),
      carbon
    )
    panel(
      m,
      p,
      [
        [1.989, 1.14],
        [2.023, 1.095],
        [2.133, 1.078],
        [2.211, 1.152],
        [2.182, 1.187]
      ],
      0.449,
      0.51,
      'trim',
      true
    )
    for (const z of [2.049, 2.133]) rivet(m, p, 0.512, 1.125, z, 0.011)
  }
  // Rounded leading edge, a hollow lower return and a sharp adjustable flap.
  const ribs = range(detailed ? 11 : 4).map(t => {
    const y = 1.132 + 0.038 * t * t,
      z = 0.12 * t * t
    return [
      [1.937, 0.002],
      [1.943, 0.013],
      [1.973, 0.023],
      [2.039, 0.033],
      [2.152, 0.049],
      [2.251, 0.076],
      [2.276, 0.08],
      [2.28, 0.059],
      [2.278, 0.04],
      [2.199, 0.022],
      [2.089, -0.009],
      [2.017, -0.013],
      [1.951, -0.004],
      [1.937, 0.002]
    ].map(([d, h]) => p(t * 0.981, y + h, d - z))
  })
  m.patch(
    'weave',
    ribs.map(r => r.slice(0, 7))
  )
  m.patch(
    'weave',
    ribs.map(r => r.slice(6, 9))
  )
  m.patch(
    'weave',
    ribs.map(r => r.slice(8))
  )
  m.patch(
    'paint',
    ribs.map(r => [r[7], r[8]].map(([x, y, z]) => [x, y + 0.001, z + 0.003]))
  )
  if (detailed) {
    m.patch(
      'trim',
      ribs.map(r => [r[6], r[6].map((v, i) => (i === 1 ? v - 0.005 : i === 2 ? v + 0.002 : v))]),
      steel
    )
    m.patch(
      'trim',
      ribs.map(r => [r[8], r[8].map((v, i) => (i === 1 ? v - 0.003 : i === 2 ? v - 0.011 : v))]),
      carbon
    )
  }
  const plate = [
    [1.847, 1.1],
    [1.798, 1.197],
    [1.862, 1.242],
    [2.218, 1.288],
    [2.219, 1.115],
    [2.134, 1.074]
  ]
  panel(m, p, plate, 0.976, 0.998, 'weave', detailed)
  m.patch('paint', [
    [p(1, 1.137, 1.851), p(1, 1.115, 1.872)],
    [p(1, 1.26, 2.206), p(1, 1.19, 2.206)]
  ])
  m.patch('paint', [
    [p(1, 1.109, 1.966), p(1, 1.097, 1.981)],
    [p(1, 1.166, 2.206), p(1, 1.146, 2.206)]
  ])
  if (detailed)
    for (const [y, z] of [
      [1.194, 1.896],
      [1.181, 2.068],
      [1.135, 2.14]
    ])
      rivet(m, p, 1.001, y, z, 0.009)
  if (big) {
    const guide = range(7).map(t => [
      p(0.98 * t, 1.18 + 0.022 * t * t, 1.915 - 0.065 * t * t),
      p(0.98 * t, 1.213 + 0.027 * t * t, 1.992 - 0.03 * t * t),
      p(0.98 * t, 1.238 + 0.032 * t * t, 2.123),
      p(0.98 * t, 1.224 + 0.025 * t * t, 2.127),
      p(0.98 * t, 1.202 + 0.022 * t * t, 1.98 - 0.03 * t * t),
      p(0.98 * t, 1.18 + 0.022 * t * t, 1.915 - 0.065 * t * t)
    ])
    m.patch('trim', guide, carbon)
    m.patch(
      'trim',
      guide.map(r => [r[2], r[2].map((v, i) => (i === 1 ? v - 0.006 : i === 2 ? v + 0.005 : v))]),
      silver
    )
    for (const z of [1.971, 2.055, 2.139])
      m.patch(
        'trim',
        [
          [p(1.003, 1.118, z), p(1.003, 1.118, z + 0.037)],
          [p(1.003, 1.231, z - 0.054), p(1.003, 1.231, z - 0.017)]
        ],
        0xefefef
      )
  }
}
export function endBlade(m, p, points, detailed) {
  const tip = (x, y, z) => p(z, y, x)
  panel(m, tip, points, 0, 0.064, 'paint', detailed)
  if (detailed) {
    for (const [y, z] of [
      [1.046, 1.62],
      [1.049, 2.143],
      [1.401, 2.169]
    ])
      rivet(m, tip, 0.071, y, z, 0.016)
    // A bonded tab turns into the top of the wheel housing.
    const edge = range(10, 1.197, 2.179).map(z => {
      const y = 0.893 + 0.145 * Math.sin((z - 1.16) * Math.PI)
      return [p(z, y, 0.039), p(z, y - 0.013, 0.073), p(z, y - 0.041, 0.096), p(z, y - 0.067, 0.095)]
    })
    m.patch('trim', edge, deep)
  }
}
export function skyPlate(m, p, width, h, detailed) {
  panel(
    m,
    p,
    [
      [1.659, h - 0.025],
      [1.791, h + 0.239],
      [2.179, h + 0.277],
      [2.146, h - 0.041]
    ],
    width,
    width + 0.023,
    'trim',
    detailed
  )
  if (detailed) {
    for (const z of [1.766, 2.113]) rivet(m, p, width + 0.025, h + 0.091, z, 0.017)
  }
}
