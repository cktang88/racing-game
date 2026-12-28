import { range, mix, tau, carbon, deep, black, steel, silver, profile } from './car-curves.js'

// Sweep a bevel around the entire edge of an endplate. Fillets are tangent
// to the adjoining edges. Both sides share the perimeter of the solid.
function panel(m, at, points, x0, x1, finish, detailed, bevel = true) {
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
  const wall = bevel ? [inner, ring(x0 + width * 0.31, 0), ring(x1 - width * 0.31, 0), outer] : [inner, outer]
  m.patch(finish, wall, deep)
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

// Read the final rear deck after the corners wrap and the trike tail
// narrows. Interpolate only the last few rows in the mounting area.
// Return height in wing-local coordinates.
function seatHeight(deck, frame) {
  const pos = deck.attributes.position
  const { lofts } = deck.userData
  // A long roof carries the supports above the rear window.
  const { offset, width, height } = lofts.find(l => l.roofSeat) ?? lofts.find(l => l.deck)
  const scale = frame.scale,
    shift = frame.position
  return (x, z) => {
    const across = x * scale.x,
      along = z * scale.z + shift.z
    let y0, z0
    for (let row = height - 1; row >= 0; row--) {
      const i = offset + row * width
      let n = i + 1
      while (n < i + width - 1 && Math.abs(pos.getX(n)) < across) n++
      const x0 = Math.abs(pos.getX(n - 1))
      const t = (across - x0) / (Math.abs(pos.getX(n)) - x0)
      const y = mix(pos.getY(n - 1), pos.getY(n), t)
      const d = mix(pos.getZ(n - 1), pos.getZ(n), t)
      if (d <= along) {
        const value = z0 == null ? y : mix(y, y0, (along - d) / (z0 - d))
        return (value - shift.y) / scale.y
      }
      y0 = y
      z0 = d
    }
  }
}

// Turned socket pins, with a conical washer and recessed six-sided drive.
// The shank goes through the entire adjustment plate.
function pin(m, p, x, y, z, r, depth) {
  const q = range(6, 0, tau)
  const rings = q.map(a => {
    const point = (u, d) => p(x + d, y + r * u * Math.sin(a), z + r * u * Math.cos(a))
    return [
      point(0.6, -depth),
      point(0.6, 0),
      point(1, -0.001),
      point(1, 0.004),
      point(0.78, 0.011),
      point(0.36, 0.011),
      point(0.36, 0.006),
      point(0, 0.006)
    ]
  })
  m.patch(
    'trim',
    rings.map(row => row.slice(0, 2)),
    steel
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(1, 4)),
    carbon
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(3, 6)),
    silver
  )
  m.patch(
    'trim',
    rings.map(row => row.slice(5)),
    black
  )
  m.patch(
    'trim',
    q.map(a => [p(x - depth, y + 0.6 * r * Math.sin(a), z + 0.6 * r * Math.cos(a)), p(x - depth, y, z)]),
    steel
  )
}

// A flared shoe follows the local crossfall. The lower return of the
// rubber gasket is buried several millimetres in the boot.
function shoe(m, p, seat, detailed) {
  const outline = [
    [-0.043, 1.799],
    [0.043, 1.799],
    [0.062, 1.842],
    [0.062, 2.114],
    [0.048, 2.155],
    [-0.048, 2.155],
    [-0.062, 2.114],
    [-0.062, 1.842],
    [-0.043, 1.799]
  ]
  const edge = outline.map(([d, z]) => {
    const x = 0.571 + d,
      y = seat(x, z)
    const point = (u, h) => p(0.571 + d * u, y + h, 1.977 + (z - 1.977) * (0.75 + 0.25 * u))
    return [point(1, -0.013), point(1, 0.008), point(0.951, 0.012), point(0.9, 0.025), point(0.84, 0.029)]
  })
  m.patch(
    'trim',
    edge.map(row => (detailed ? row.slice(0, 3) : [row[0], row[2]])),
    black
  )
  m.patch(
    'trim',
    edge.map(row => (detailed ? row.slice(2) : [row[2], row[4]])),
    steel
  )
  const top = edge.map(row => row[4])
  const centre = p(0.571, seat(0.571, 1.977) + 0.031, 1.977)
  m.patch('trim', [top, top.map(() => centre)], carbon)
  if (detailed) {
    const up = (y, x, z) => p(x, y, z)
    for (const z of [1.84, 2.115]) pin(m, up, seat(0.612, z) + 0.029, 0.612, z, 0.013, 0.023)
  }
}

function tower(m, p, seat, detailed) {
  shoe(m, p, seat, detailed)
  for (const [z0, z1, front] of [
    [1.881, 1.871, true],
    [2.065, 2.033, false]
  ]) {
    const base = seat(0.571, z0) + 0.018
    const ribs = range(detailed ? 7 : 2).map(t => {
      const y = mix(base, 1.524, t)
      const z = mix(z0, z1, t) + (front ? 0.031 : 0.058) * Math.sin(Math.PI * t)
      const x = mix(0.571, 0.784, t) + 0.017 * Math.sin(Math.PI * t)
      const w = 0.013 + 0.011 * (t ** 4 + (1 - t) ** 4)
      const chord = 0.027 + 0.021 * (t ** 4 + (1 - t) ** 4)
      const a = (d, b) => p(x + w * d, y, z + chord * b)
      return detailed
        ? [
            a(-0.42, -1),
            a(0.42, -1),
            a(0.94, -0.8),
            a(1, 0.58),
            a(0.67, 0.98),
            a(0.33, 1),
            a(-0.57, 1),
            a(-1, 0.62),
            a(-0.96, -0.67),
            a(-0.42, -1)
          ]
        : [a(-1, -1), a(1, -1), a(1, 1), a(-1, 1), a(-1, -1)]
    })
    if (detailed) {
      m.patch(
        'trim',
        ribs.map(r => r.slice(0, 3)),
        carbon
      )
      m.patch(
        'weave',
        ribs.map(r => r.slice(2, 4))
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(3, 5)),
        steel
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(4, 7)),
        front ? carbon : 0x73757b
      )
      m.patch(
        'trim',
        ribs.map(r => r.slice(6)),
        deep
      )
    } else m.patch('trim', ribs, carbon)
  }
  // One rigid yoke intersects both vanes. The larger forward socket
  // carries the lower blade, the rear pin locates the upper flap.
  const cheek = [
    [1.807, 1.438],
    [1.942, 1.458],
    [2.085, 1.469],
    [2.172, 1.672],
    [2.161, 1.748],
    [2.023, 1.734],
    [1.891, 1.612]
  ]
  panel(m, p, cheek, 0.747, 0.817, 'trim', detailed, detailed)
  if (!detailed) return
  // A rear-facing keeper plate catches the light behind the two
  // pivot points. Its folded edges wrap around the dark yoke.
  const keeper = range(3).map(t => {
    const z = mix(2.103, 2.159, t)
    const y = mix(1.51, 1.64, t)
    return [
      p(0.749, y, z - 0.016),
      p(0.749, y, z + 0.002),
      p(0.756, y, z + 0.008),
      p(0.808, y, z + 0.008),
      p(0.815, y, z + 0.002),
      p(0.815, y, z - 0.016)
    ]
  })
  m.patch('trim', keeper, steel)
  const latch = (z, y, x) => p(x, y, z)
  for (const y of [1.532, 1.618]) rivet(m, latch, 2.11 + (y - 1.51) * 0.431, y, 0.782, 0.012)
  pin(m, p, 0.817, 1.537, 1.924, 0.022, 0.074)
  pin(m, p, 0.817, 1.707, 2.111, 0.022, 0.074)
  for (const z of [2.078, 2.047]) {
    const y = 1.639 - (2.078 - z) * 0.32
    m.patch(
      'trim',
      range(6, 0, tau).map(a => [p(0.818, y + 0.009 * Math.sin(a), z + 0.009 * Math.cos(a)), p(0.818, y, z)]),
      black
    )
  }
}

// Spanwise sweep and rise are common to both foils. At the tip the
// sections extend into one shared endplate. Keep a clear slot between
// pressure surfaces, even at the centre where the driver looks through.
const span = 1.247
function wingSection(t) {
  const end = t ** 2
  return (z, y) => [t * span, y + 0.106 * end, z - 0.103 * end]
}
function blades(m, detailed) {
  // Use a continuous centre station so the reflection does not kink
  // into a V at x=0. Split the normal across the trailing edge.
  const sections = range(detailed ? 18 : 8, -1, 1).map(wingSection)
  const skin = (profile, finish, dye) =>
    m.patch(
      finish,
      sections.map(at => profile.map(([z, y]) => at(z, y))),
      dye
    )
  const main = [
    [2.149, 1.573],
    [2.104, 1.556],
    [1.979, 1.519],
    [1.856, 1.504],
    [1.793, 1.501],
    [1.768, 1.491],
    [1.766, 1.478],
    [1.779, 1.468],
    [1.825, 1.459],
    [1.908, 1.464],
    [2.011, 1.488],
    [2.117, 1.528],
    [2.151, 1.542]
  ]
  const flap = [
    [2.317, 1.784],
    [2.286, 1.771],
    [2.199, 1.725],
    [2.12, 1.674],
    [2.071, 1.647],
    [2.047, 1.638],
    [2.032, 1.625],
    [2.034, 1.616],
    [2.059, 1.609],
    [2.124, 1.625],
    [2.213, 1.671],
    [2.318, 1.734]
  ]
  const ribs = (profile, finish) => {
    skin(
      detailed ? profile : profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1),
      finish,
      carbon
    )
  }
  ribs(main, detailed ? 'weave' : 'trim')
  skin([main.at(-1), [2.155, 1.55]], 'paint')
  skin([[2.155, 1.55], [2.154, 1.571], main[0]], 'trim', steel)
  ribs(flap, 'paint')
  skin([flap.at(-1), [2.327, 1.741], [2.326, 1.775]], 'trim', deep)
  skin([[2.326, 1.775], [2.326, 1.781], flap[0]], 'trim', steel)
  const brake = range(detailed ? 6 : 4, -1 / 3, 1 / 3).map(t => {
    const at = wingSection(t)
    return [at(2.326, 1.74), at(2.33, 1.748), at(2.332, 1.757), at(2.331, 1.767), at(2.325, 1.775)]
  })
  m.patch('lamp', brake)
}

function sidePlate(m, p, detailed) {
  const edge = [
    [1.556, 1.589],
    [1.69, 1.494],
    [1.969, 1.49],
    [2.155, 1.558],
    [2.29, 1.863],
    [2.27, 1.956],
    [2.051, 1.925],
    [1.767, 1.78]
  ]
  const x = span + 0.022
  panel(m, p, edge, span - 0.009, x, detailed ? 'weave' : 'trim', detailed, detailed)
  // Follow the angled upper edge with a tapered strip of bodywork.
  const band = [
    [1.644, 1.633, 1.598],
    [1.775, 1.74, 1.666],
    [2.052, 1.879, 1.837],
    [2.219, 1.91, 1.889]
  ]
  m.patch(
    'paint',
    band.map(([z, high, low]) => [p(x + 0.002, high, z), p(x + 0.002, low, z)])
  )
  m.patch('paint', [
    [p(x + 0.002, 1.545, 1.712), p(x + 0.002, 1.536, 1.759)],
    [p(x + 0.002, 1.553, 1.88), p(x + 0.002, 1.539, 1.94)],
    [p(x + 0.002, 1.691, 2.121), p(x + 0.002, 1.644, 2.136)]
  ])
  if (detailed) {
    pin(m, p, x, 1.603, 1.875, 0.023, 0.056)
    pin(m, p, x, 1.812, 2.115, 0.023, 0.058)
  }
}

export function skyWing(m, detailed, deck, frame) {
  const seat = seatHeight(deck, frame)
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    tower(m, p, seat, detailed)
    sidePlate(m, p, detailed)
  }
  blades(m, detailed)
}

// Sport and Sky both have painted strips outboard of the blade tips.
export function wingGeometry(m, aero) {
  const parts = m.geometry()
  if (aero !== 'wing' && (aero !== 'sport' || m.modelId === 'pursuit')) return parts
  const big = m.modelId === 'flow'
  const width = aero === 'wing' ? span : 0.981 * (big ? 1.13 : 1)
  const top = aero === 'wing' ? 1.95 : 1.288 + (big ? 0.207 : 0)
  // Unroll the painted endplates in YZ. A top-down projection on
  // vertical stripe faces collapses both the wrap and flake normals.
  const { uv, position } = parts.get('paint').attributes
  for (let i = 0; i < uv.count; i++) {
    const x = position.getX(i)
    if (Math.abs(x) > width + 0.01) uv.setY(i, 0.5 - (Math.sign(x) * (width + top - position.getY(i))) / 4)
  }
  return parts
}
