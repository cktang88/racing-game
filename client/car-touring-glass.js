import { black, carbon, deep, loft, mix, profile, range, silver, steel, tau } from './car-curves.js'
import { bar, interior } from './car-interior.js'
import { panelPoint } from './car-touring-shell.js'

// Longitudinal crown, half-width of the glass, rain gutter foot, window base.
// The rear pane sweeps down almost a metre into the short tail.
export const roof = [
  [-1.315, 0.824, 0.759, 0.865, 0.878],
  [-1.254, 0.875, 0.754, 0.864, 0.882],
  [-1.027, 1.031, 0.706, 0.861, 0.891],
  [-0.752, 1.214, 0.653, 0.85, 0.904],
  [-0.527, 1.345, 0.611, 0.837, 0.91],
  [-0.411, 1.392, 0.603, 0.835, 0.917],
  [-0.302, 1.411, 0.597, 0.831, 0.918],
  [0.045, 1.437, 0.597, 0.827, 0.928],
  [0.384, 1.431, 0.602, 0.828, 0.937],
  [0.547, 1.415, 0.612, 0.833, 0.946],
  [0.711, 1.376, 0.632, 0.84, 0.952],
  [0.903, 1.296, 0.669, 0.849, 0.958],
  [1.19, 1.147, 0.717, 0.859, 0.977],
  [1.488, 0.99, 0.761, 0.864, 0.977],
  [1.637, 0.923, 0.784, 0.87, 0.98]
]
const edgeZ = (z, u) => z + u * u * (z < 0 ? 0.102 : -0.128) * Math.min(1, Math.abs(z) ** 1.766)
function glass(s, z, u, h = 0) {
  const [top, w] = profile(roof, z)
  return [s * u * w, top - 0.032 * u * u - 0.011 * u ** 6 + h, edgeZ(z, u)]
}
function wipers(m, s) {
  // The feet are buried in the scuttle, the wiper spine rides directly
  // over the curved glass and the central yoke carries the sprung arm.
  const at = (u, d, h) => glass(s, -1.131 + 0.045 * u ** 2 + 0.037 * (s < 0 ? u : 1 - u) + d, u, h)
  const rows = range(24, 0.008, 0.966).map(t => [
    at(t, -0.008, -0.002),
    at(t, -0.011, 0.007),
    at(t, -0.007, 0.016),
    at(t, 0.004, 0.018),
    at(t, 0.009, 0.009),
    at(t, 0.008, 0.001)
  ])
  m.patch('trim', rows, black)
  m.patch(
    'trim',
    rows.map(r => [r[2], r[3]]),
    carbon
  )
  const mount = at(0.752, -0.097, -0.027)
  const pivot = at(0.752, -0.087, 0.022)
  bar(m, mount, pivot, 0.021, deep, 14)
  bar(m, pivot, at(0.749, -0.082, 0.028), 0.013, steel, 12)
  const beam = range(11).map(t => {
    const u = 0.752 - 0.306 * t,
      d = -0.087 * (1 - t)
    return [at(u, d - 0.011, 0.02), at(u, d, 0.035), at(u, d + 0.012, 0.034), at(u, d + 0.014, 0.018)]
  })
  m.patch('trim', beam, deep)
  bar(m, at(0.389, 0, 0.023), at(0.499, 0, 0.023), 0.009, carbon)
}

function mirror(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  const foot = range(fine ? 20 : 7, 0, tau).map(q => {
    const at = (x, r) => p(x, 0.939 + r * 0.048 * Math.sin(q), -0.747 + r * 0.081 * Math.cos(q))
    return [at(0.785, 0.81), at(0.836, 1), at(0.867, 0.81), at(0.882, 0.43), at(0.884, 0)]
  })
  m.patch('trim', foot, deep)
  const stalk = [
    [0.847, 0.921, -0.745, 0.035, 0.039],
    [0.88, 0.939, -0.738, 0.028, 0.028],
    [0.936, 0.959, -0.723, 0.016, 0.027],
    [0.978, 1, -0.694, 0.027, 0.044],
    [1.013, 1.013, -0.69, 0.028, 0.04]
  ]
  m.patch(
    'weave',
    loft(stalk, fine ? 3 : 1).map(([x, y, z, w, d]) =>
      range(fine ? 14 : 6, 0, tau).map(q => p(x + w * Math.sin(q), y - w * Math.sin(q), z + d * Math.cos(q)))
    )
  )
  const ring = range(fine ? 32 : 10, 0, tau).map(a => {
    const c = Math.cos(a),
      t = Math.sin(a)
    const u = c * Math.sqrt(1 + 0.561 * t * t),
      v = t * Math.sqrt(1 + 0.622 * c * c)
    const at = (r, z, o = 0, h = 0) =>
      p(1.029 + 0.111 * u * r + o, 1.037 + 0.058 * v * r + 0.009 * r * u + h, z + 0.056 * u * r)
    return [
      at(0, -0.807, -0.024),
      at(0.289, -0.802, -0.018),
      at(0.643, -0.78, -0.012),
      at(0.905, -0.748, -0.007),
      at(1, -0.702),
      at(0.993, -0.662),
      at(0.963, -0.651),
      at(0.93, -0.644),
      at(0.839, -0.643),
      at(0.814, -0.657),
      at(0.52, -0.65),
      at(0, -0.646)
    ]
  })
  m.patch(
    'paint',
    ring.map(r => r.slice(0, 7))
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(6, 10)),
    black
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(9)),
    0x85abbd
  )
  if (fine) {
    const waist = range(18, 0, Math.PI).map(a => {
      const c = Math.cos(a),
        t = Math.sin(a)
      return [-0.019, -0.013].map(h =>
        p(1.029 + 0.106 * c, 1.046 + 0.01 * c + h, -0.709 - 0.089 * t + 0.053 * c)
      )
    })
    m.patch('trim', waist, deep)
  }
}

function cage(m, s, fine) {
  const tube = (a, b) => bar(m, a, b, 0.019, 0xaab6bf, fine ? 10 : 5)
  const top = [s * 0.541, 1.313, 0.574]
  tube([s * 0.706, 0.872, 0.556], top)
  tube(top, [0, 1.354, 0.574])
  tube(top, [-s * 0.504, 0.925, 1.234 + s * 0.034])
  tube(top, [s * 0.632, 0.954, 1.226])
  if (fine) {
    tube(top, [s * 0.53, 1.299, -0.349])
    tube([s * 0.53, 1.299, -0.349], [s * 0.692, 0.896, -0.891])
  }
}

export function cabin(m, s, fine, skin) {
  const front = -0.435,
    rear = 0.661
  if (s > 0) interior(m, roof, front, fine)
  const path = (n, a, b) => range(fine ? n : Math.max(2, Math.round(n * 0.29)), a, b)
  const row = z => range(fine ? 13 : 4).map(u => glass(s, z, u))
  const screen = path(19, -1.281, front)
  const top = path(19, front, rear)
  const back = path(21, rear, 1.616)
  const seal = (series, kind) => {
    const rows = series.map(row)
    m.patch(kind, rows)
    m.patch(
      'trim',
      series.map(z => [glass(s, z, 0.967, 0.001), glass(s, z, 0.987, 0.005), glass(s, z, 1, 0.005)]),
      black
    )
  }
  seal(screen, 'canopy')
  seal(back, 'hatch')
  m.patch('paint', top.map(row), carbon, true)
  for (const [a, b] of [
    [-1.266, -1.166],
    [front - 0.031, front],
    [rear, rear + 0.027],
    [1.462, 1.588]
  ]) {
    const list = path(5, a, b).map(z => range(fine ? 13 : 4).map(u => glass(s, z, u, 0.003)))
    m.patch('trim', list, black)
  }
  // Let the opaque scuttle and parcel shelf end below the glass lips,
  // covering the deck stripes under both panes.
  m.patch(
    'trim',
    path(16, -1.176, 1.446).map(z =>
      path(7, 0, 0.715).map(x => {
        const Z = edgeZ(z, x / 0.731)
        return panelPoint(skin, x, Z, 0.009)
      })
    ),
    black
  )
  const scuttle = path(25, 0, 1).map(u => {
    const z = edgeZ(-1.24, u)
    const at = (dz, h) => panelPoint(skin, 0.766 * u, z + dz, h)
    return [at(-0.014, -0.008), at(-0.009, 0.006), at(0.011, 0.009), at(0.067, 0.014), at(0.136, 0.008)]
  })
  m.patch('trim', scuttle, deep)
  if (fine) {
    for (const t of path(18, 0.08, 0.656)) {
      const rows = [t, t + 0.014].map(u =>
        [0.011, 0.049].map(d => panelPoint(skin, 0.766 * u, edgeZ(-1.24, u) + d, 0.015))
      )
      m.patch('trim', rows, black)
    }
  }
  // Dark lining wraps behind the outward-facing metal at the C post.
  // Keep its hem below the parcel shelf where the glass meets the deck.
  const lining = back.map(z => {
    const [x, y, k] = glass(s, z, 0.962)
    const foot = panelPoint(skin, Math.abs(x), k, -0.029)
    return [
      [x, y - 0.006, k],
      [x - s * 0.032, y - 0.061, k],
      [x - s * 0.027, foot[1], k]
    ]
  })
  m.patch('trim', lining, deep)
  const stations = screen.slice(0, -1).concat(top.slice(0, -1), back)
  const corner = z => {
    const [x, y, k] = glass(s, z, 1)
    return [
      [x, y, k],
      [x + s * 0.021, y + 0.002, k],
      [x + s * 0.044, y - 0.004, k],
      [x + s * 0.064, y - 0.019, k],
      [x + s * 0.076, y - 0.039, k],
      [x + s * 0.082, y - 0.06, k]
    ]
  }
  m.patch('paint', stations.map(corner), carbon, true)
  // Fit the whole opening, B post, glazing and lower window ledge to
  // the same ruled surface. Incline the C post as it meets the sill.
  const side = (z, t, off = 0) => {
    const [x, y, k] = corner(z).at(-1)
    const [, , b] = profile(roof, z)
    const move =
      z > 0.479 ? Math.min(0.257, Math.max(0, (z - 0.479) * 1.25), Math.max(0, (1.616 - z) * 0.429)) : 0
    const land = k + move
    const inset = Math.min(1, Math.max(0, (Math.abs(z) - 0.955) / 0.18))
    const foot = panelPoint(skin, b, land, 0.014 - 0.054 * inset * inset)
    const rise = Math.max(0, Math.min(1, (y - foot[1]) / 0.17))
    return [
      mix(x, foot[0], t) + s * (off + 0.022 * Math.sin(Math.PI * t) * rise),
      mix(y, foot[1], t),
      mix(k, land, t)
    ]
  }
  for (const [a, b, finish] of [
    [-1.281, -0.979, 'paint'],
    [-0.979, -0.934, 'trim'],
    [-0.934, 0.343, 'canopy'],
    [0.343, 0.421, 'trim'],
    [0.421, 0.714, 'canopy'],
    [0.714, 0.749, 'trim'],
    [0.749, 1.616, 'paint']
  ]) {
    const zs = path(Math.ceil((b - a) * 23), a, b)
    const slices = zs.map(z => range(fine ? 8 : 3).map(t => side(z, t)))
    m.patch(finish, slices, deep, true)
  }
  const ledge = path(37, -1.083, 1.097)
  const base = z => {
    const [x, h, k] = side(z, 1)
    const y = h - 0.027 * Math.max(0, (Math.abs(z) - 0.975) * 8) ** 2
    return [
      [x, y, k],
      [x + s * 0.009, y + 0.003, k],
      [x + s * 0.023, y, k],
      [x + s * 0.029, y - 0.013, k],
      [x + s * 0.024, y - 0.042, k]
    ]
  }
  m.patch('trim', ledge.map(base), deep)
  const edge = path(32, -0.96, 0.728)
  m.patch(
    'trim',
    edge.map(z => [side(z, 0, 0.001), side(z, 0.034, 0.005), side(z, 0.069, 0.001)]),
    black
  )
  if (fine) {
    m.patch(
      'trim',
      ledge.map(z =>
        base(z)
          .slice(1, 3)
          .map(([x, y, z]) => [x, y + 0.0016, z])
      ),
      steel
    )
    const pane = (z, t) => side(z + 0.047 * t, t, 0.005)
    for (const z of [-0.248, 0.161]) {
      m.patch(
        'trim',
        range(11, 0.337, 0.799).map(t => [pane(z, t), pane(z + 0.009, t)]),
        steel
      )
    }
    for (const t of [0.337, 0.781]) {
      m.patch(
        'trim',
        range(11, -0.246, 0.167).map(z => [pane(z, t), pane(z, t + 0.018)]),
        steel
      )
    }
    m.patch(
      'trim',
      range(7, 0.487, 0.652).map(t => [pane(0.076, t), pane(0.1, t)]),
      silver
    )
    for (const z of range(8, 0.871, 1.401))
      m.patch(
        'trim',
        [z, z + 0.0035].map(a => range(14, 0, 0.964).map(u => glass(s, a, u, -0.003))),
        0xbd774d
      )
    wipers(m, s)
    if (s < 0) {
      // A seated aerial boss surrounds the short mast on the centreline.
      const foot = range(19, 0, tau).map(a => {
        const q = (h, r) => [r * Math.cos(a), 1.401 + h, 0.431 + r * Math.sin(a) * 1.32]
        return [q(0, 0.034), q(0.031, 0.033), q(0.045, 0.027), q(0.053, 0.012), q(0.053, 0)]
      })
      m.patch('trim', foot, black)
      bar(m, [0, 1.452, 0.431], [0, 1.612, 0.556], 0.003, deep, 7)
    }
  }
  mirror(m, s, fine)
  cage(m, s, fine)
}
