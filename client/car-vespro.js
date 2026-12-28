// Vespro GT. A narrow passenger cell over broad rear arches.
import { MathUtils } from 'three'
import {
  profile,
  range,
  tau,
  loft,
  mix,
  section,
  doorPoint,
  deep,
  black,
  silver,
  steel,
  carbon
} from './car-curves.js'
import { cooler, deflector } from './car-vespro-side.js'
import { cabin, shell, blends, deck } from './car-vespro-shape.js'
import { bar, interior, windscreenTrim } from './car-interior.js'
import { front } from './car-vespro-front.js'
import { tail, outlet, apron } from './car-vespro-tail.js'

const { smoothstep } = MathUtils
const { PI, sin, cos, abs } = Math
const env = (z, s) => {
  const [h, w, b, l] = profile(cabin, z)
  const a = (h - l) * 0.122
  const p = (x, y) => [s * x, y, z]
  return [
    p(0, h),
    p(w * 0.534, h - 0.15 * a),
    p(w * 0.828, h - 0.518 * a),
    p(w, h - a),
    p(mix(w, b, 0.245), h - 2.12 * a),
    p(mix(w, b, 0.625), mix(h, l, 0.511)),
    p(mix(w, b, 0.924), mix(h, l, 0.81)),
    p(b, l),
    p(b - 0.026, l - 0.103)
  ]
}
// Vespro has a low parcel shelf behind the two buckets. Keep the top
// of the bulkhead below their shoulder line so the camera can see into
// the cabin through the backlight.
function parcelShelf(m, s, hatch, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  const shelf = [
    [0.538, 0.865, 0.679],
    [0.642, 0.914, 0.655],
    [0.816, 0.931, 0.623],
    [1.018, 0.953, 0.568],
    [1.417, 0.953, 0.534],
    [1.535, 0.965, 0.534],
    [1.634, 0.993, 0.544]
  ]
  const tray = shelf.map(([z, y, w]) => [
    p(0, y, z),
    p(0.155, y, z),
    p(0.177, y - 0.014, z),
    p(w - 0.04, y - 0.014, z),
    p(w, y, z)
  ])
  m.patch('trim', tray, carbon)
  const [a, b, c, d] = hatch.at(-1)
  const lip = [a, blends(a, b, 0.5), b, c, d].map(([x, y, z]) => [x, y - 0.006, z])
  m.patch('trim', [tray.at(-1), lip], black)

  const edge = shelf.map(([z, y, w]) => {
    const [, , sill, base] = profile(cabin, z)
    return [p(w, y, z), p(sill - 0.04, base + 0.018, z)]
  })
  m.patch('trim', edge, black)
  // The harness rail joins the sloping uprights below the eyelets.
  const mount = p(0.452, 1.268, 0.601)
  const sides = detailed ? 8 : 4
  bar(m, p(0.498, 1.042, 0.565), p(0, 1.05, 0.565), 0.022, steel, sides)
  // The outer backstays sit just behind each shoulder.
  bar(m, mount, p(0.505, 0.931, 1.21), 0.022, 0x91a1b2, sides)
  bar(m, mount, p(0.533, 0.86, 0.536), 0.026, black, sides)
  // Leave room for the radius of the hoop under the descending roof.
  bar(m, mount, p(0, 1.307, 0.601), 0.022, black, sides)
  // Recessed round grilles beside the central spine. Two contrasting
  // bevels read through the glass as the observer circles the car.
  const grille = (r, y) =>
    range(detailed ? 18 : 8, 0, tau).map(a => p(0.331 + r * cos(a), y, 1.224 + r * sin(a)))
  if (!detailed) {
    m.patch('trim', [grille(0.133, 0.944), grille(0, 0.945)], black)
    return
  }
  m.patch('trim', [grille(0.139, 0.934), grille(0.132, 0.964), grille(0.114, 0.969)], 0x525865)
  m.patch('trim', [grille(0.114, 0.969), grille(0.105, 0.96), grille(0, 0.96)], black)

  m.patch('trim', [grille(0.119, 0.971), grille(0.114, 0.971)], 0x91a1b2)
  for (let i = -3; i <= 3; i++) {
    const z = 1.224 + i * 0.026,
      x = Math.sqrt(0.0094 - (i * 0.026) ** 2)
    m.patch(
      'trim',
      [z - 0.005, z + 0.005].map(t => [p(0.331 - x, 0.963, t), p(0.331 + x, 0.963, t)]),
      carbon
    )
  }
  // A brushed insert on the tie-down catches light near the lower rim.
  const strip = range(5, 0.873, 1.401).map(z => {
    const [y] = profile(shelf, z)
    return [p(0.123, y + 0.002, z), p(0.14, y + 0.003, z)]
  })
  m.patch('trim', strip, steel)
}

function cabinGlass(m, s, detailed) {
  const end = -0.257,
    back = 0.675
  const cross = z => env(z, s)
  if (s === 1) interior(m, cabin, end, detailed)
  const stations = range(detailed ? 13 : 6, -1.219, end).map(cross)
  const sheet = row => loft(row.slice(0, 4), detailed ? 3 : 1)
  m.patch('canopy', stations.map(sheet))
  windscreenTrim(m, s, stations, cross, end, detailed)
  const hood = range(detailed ? 11 : 5, end, back).map(cross)
  m.patch('paint', hood.map(sheet), carbon, true)
  const hatch = range(detailed ? 16 : 7, back, 1.634).map(cross)
  const flank = range(detailed ? 4 : 2, 1.634, 1.75).map(cross)
  m.patch('hatch', hatch.map(sheet))
  m.patch('paint', flank.map(sheet))
  parcelShelf(m, s, hatch, detailed)
  // The ceramic frit and very fine defroster wires sit under the glass.
  for (const [a, b] of [
    [back, back + 0.035],
    [1.577, 1.634]
  ])
    m.patch(
      'trim',
      [a, b].map(z => sheet(cross(z)).map(([x, y, z]) => [x, y - 0.003, z])),
      black
    )
  m.patch(
    'trim',
    hatch.map(row => {
      const edge = row[3],
        corner = 1 - smoothstep(Math.min(1.634 - edge[2], edge[2] - back), 0, 0.18),
        inner = blends(row[3], row[2], 0.246 + 0.592 * corner * corner)
      return [edge, inner].map(([x, y, z]) => [x, y - 0.002, z])
    }),
    black
  )
  if (detailed) {
    for (const z of range(10, 0.788, 1.509))
      m.patch(
        'trim',
        [z, z + 0.0025].map(t => sheet(cross(t)).map(([x, y, z]) => [x, y - 0.007, z])),
        0x3b332e
      )
  }
  // The high stop light follows the curvature of the rear screen, just
  // below its inner surface. It shares the brake circuit and lens colours.
  const strip = range(detailed ? 10 : 4, 0, 0.289).map(x =>
    [0.717, 0.724, 0.733, 0.742, 0.749].map(z => {
      const [h, , , l] = profile(cabin, z)
      return [s * x, h - 0.004 - 0.122 * (h - l) * 0.15 * (x / 0.293) ** 2, z]
    })
  )
  m.patch('lamp', strip)
  // The B-post and swept quarter window lie on the same convex side
  // surface. A rising lower reveal brings the two together behind the door.
  const side = (z, t, d = 0) => {
    const row = cross(z)
    const arc = loft(row.slice(3, 8), 3)
    const i = Math.min(11, Math.floor(t * 12))
    const [x, y] = blends(arc[i], arc[i + 1], t * 12 - i)
    return [x + s * d * 0.81, y + d * 0.54, z]
  }
  const edge = z => {
    const nose = 1 - smoothstep(z, -0.91, -0.248)
    const end = smoothstep(z, 0.28, 1.253)
    const top = 0.153 + 0.29 * nose + 0.26 * end * end
    const lo = 0.969 - 0.095 * nose - 0.459 * end ** 1.53
    const tip =
      1 - Math.min(1, Math.sqrt(Math.max(0, (z + 0.874) * 7)), Math.sqrt(Math.max(0, (1.27 - z) * 7.5)))
    return [mix(top, (lo + top) * 0.5, tip), mix(lo, (lo + top) * 0.5, tip)]
  }
  const cuts = [
    ...range(detailed ? 3 : 1, -1.219, -0.874),
    ...range(detailed ? 29 : 13, -0.874, 1.27).slice(1),
    ...range(detailed ? 8 : 3, 1.27, 1.75).slice(1)
  ]
  const trim = cuts.filter(z => z >= -0.874 - 1e-6 && z <= 1.27 + 1e-6)
  const endRail = sheet(flank.at(-1))
  for (const k of [0, 1]) {
    const span = cuts.map(z => {
      const [a, b] = edge(z)
      return range(detailed ? 4 : 2, k ? b : 0, k ? 1 : a).map(t => side(z, t))
    })
    endRail.push(...span.at(-1).slice(1))
    m.patch('paint', span, carbon, true)
    // Lined inner faces hide body colour through the far side of the cabin.
    // Let the lower return taper into the sill below the quarter glass.
    const liner = range(detailed ? 16 : 8, -0.983, 1.545).map(z => {
      const [a, b] = edge(z)
      const [x, y] = side(z, k, -0.019)
      if (!k) return [[x - s * 0.043, y + 0.006, z], [x, y, z], side(z, a + 0.077, -0.018)]
      const rise = 1 - smoothstep(z, 1.093, 1.327)
      return [
        side(z, b - 0.085, -0.018),
        [x, y, z],
        [x - s * 0.034, y + 0.054 * rise, z],
        [x - s * 0.133, y + 0.017 * rise, z]
      ]
    })
    m.patch('trim', liner, black)

    m.patch(
      'trim',
      trim.map(z => {
        const t = edge(z)[k],
          e = k ? -1 : 1
        return [side(z, t - 0.015 * e, 0.003), side(z, t + 0.03 * e, 0.008), side(z, t + 0.052 * e, 0.003)]
      }),
      black
    )
  }
  m.patch(
    'paint',
    cuts.map(z => cross(z).slice(7))
  )
  m.patch(
    'canopy',
    trim.map(z => range(detailed ? 5 : 3, ...edge(z)).map(t => side(z, t)))
  )
  for (const [a, b, col] of [
    [0.379, 0.441, black],
    [0.445, 0.478, deep]
  ]) {
    m.patch(
      'trim',
      [a, b].map(d =>
        range(detailed ? 6 : 3).map(t => {
          const z = d + 0.072 * t
          return side(z, mix(...edge(z), t), 0.009)
        })
      ),
      col
    )
  }
  // A quadrant of the window frame continues to the latch on the door.
  if (detailed)
    m.patch(
      'trim',
      trim.map(z => [side(z, edge(z)[1] - 0.007, 0.011), side(z, edge(z)[1] + 0.01, 0.009)]),
      steel
    )
  // Both quarters continue from the last roof station into the return
  // around the cooling grille. Bury the sweep inside the metal of the
  // fender before its outside edge. Keep the shared side vertices exact.
  const sill = endRail.map(([x]) => {
    const t = smoothstep(abs(x), 0.47, 0.74)
    return deck(s, abs(x) + 0.031 * t, 1.922 - 0.112 * t, -0.022)
  })
  const rail = range(detailed ? 5 : 2).map(t =>
    endRail.map((a, j) => {
      const [x, y, z] = blends(a, sill[j], t)
      return [x, y + 0.005 * sin(t * PI), z]
    })
  )
  m.patch('paint', rail, carbon, true)
  m.patch(
    'paint',
    rail.map((r, i) => [r.at(-1), blends(cross(1.75)[8], sill.at(-1), i / (rail.length - 1))])
  )
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      hood.map(([[, h, z], p]) => [a, b].map(x => [s * x, h + 0.003 + ((p[1] - h) * x) / abs(p[0]), z]))
    )
}

function aero(m, aero, detailed) {
  if (aero === 'clean') return
  for (const s of [-1, 1]) {
    const p = (x, h, z) => [s * x, h, z]
    const tail = [...range(detailed ? 26 : 12, 0, 0.856), 0.87, 0.883, 0.891, 0.898].map(x => {
      const t = smoothstep(x, 0.546, 0.884)
      const end = smoothstep(x, 0.859, 0.899)
      const z = 2.252 - 0.285 * x ** 3.6
      const a = (h, q) => p(x, h + 0.026 * x * x - 0.138 * t - 0.078 * end, z + q - 0.058 * end)
      return [
        a(0.866, -0.305),
        a(0.926, -0.125),
        a(0.97, -0.071),
        a(1.023, -0.02),
        a(1.044, 0.006),
        a(1.041, 0.021),
        a(1.029, 0.027),
        a(1.006, 0.019),
        a(0.87, 0.002),
        a(0.821, -0.088)
      ]
    })
    m.patch(
      'paint',
      tail.map(r => r.slice(0, 7)),
      carbon,
      true
    )
    m.patch(
      'weave',
      tail.map(r => r.slice(6, 8))
    )
    m.patch(
      'paint',
      tail.map(r => r.slice(7))
    )
    m.patch('weave', [tail.at(-1), tail.at(-1).map(() => tail.at(-1)[1])])
    if (aero === 'fin') fins(m, s, detailed)
  }
}

// Double-curved strakes, leaning outwards and sweeping aft. The
// trailing edges are solid so a close follower sees the guide lights.
function fins(m, s, detailed) {
  const profiles = loft(
    [
      [0.75, 0.893, 1.207, 2.127, 0.063],
      [0.79, 0.975, 1.398, 2.169, 0.054],
      [0.86, 1.092, 1.765, 2.17, 0.035],
      [0.933, 1.255, 1.997, 2.201, 0.025],
      [0.989, 1.416, 2.127, 2.265, 0.022],
      [1.011, 1.493, 2.194, 2.306, 0.018],
      [1.013, 1.506, 2.226, 2.292, 0.015]
    ],
    detailed ? 4 : 2
  )
  const blade = profiles.map(([x, h, lo, hi, w]) => {
    const p = (a, t) => [s * (x + a * w), h, mix(lo, hi, t)]
    return [
      p(-0.51, 0),
      p(0.474, 0),
      p(0.762, 0.037),
      p(0.978, 0.156),
      p(1, 0.639),
      p(0.651, 0.936),
      p(0.42, 1),
      p(-0.37, 1),
      p(-0.653, 0.93),
      p(-0.97, 0.724),
      p(-0.866, 0.128),
      p(-0.51, 0)
    ]
  })
  m.patch(
    'paint',
    blade.map(r => r.slice(1, 6))
  )
  m.patch(
    'paint',
    blade.map(r => r.slice(8))
  )
  m.patch(
    'weave',
    blade.map(r => r.slice(5, 9))
  )
  m.patch(
    'weave',
    blade.map(r => r.slice(0, 2))
  )
  m.patch('weave', [blade.at(-1), blade.at(-1).map(() => blade.at(-1)[1])])
  const light = profiles
    .filter(([, h]) => h > 1.045 && h < 1.489)
    .map(([x, h, , z, w]) => [-0.39, 0, 0.4].map(d => [s * (x + w * d), h, z + 0.004]))
  if (light.length > 1) m.patch('lamp', light)
  if (detailed)
    for (const f of [0.1, 0.17, 0.24]) {
      const path = profiles.filter(([, h]) => h > 1.158 && h < 1.454)
      m.patch(
        'trim',
        path.map(([x, y, a, b, w]) => {
          const h = y + 0.024 * sin((y - 1.15) * 4)
          return [f, f + 0.029].map(t => [s * (x + w + 0.004), h - 0.019, mix(a, b, t)])
        }),
        black
      )
    }
}

function body(m, s, detailed, skin) {
  cabinGlass(m, s, detailed)
  sidePanels(m, s, detailed, skin)
  mirrors(m, s, detailed)
  front(m, s, detailed, skin)
  tail(m, s, detailed, skin.at(-1))
}
export const pack = {
  profile: shell,
  roof: cabin,
  stern: 0.253,
  bow: 0.252,
  square: true,
  shadowWing: { wing: [1.95, 1.247, 0.311], fin: [1.506, 1.031, 0.052], sport: [1.045, 0.884, 0.075] },
  apron,
  body,
  aero,
  trikeSpan: 0.668,
  spokes,
  printHeight: 0.535,
  decal: 'none',
  // Keep the outboard pinstripe on the flat spine between the raised duct lips.
  stripes: [
    [0.07, 0.083],
    [0.091, 0.096]
  ],
  outlet
}

function sidePanels(m, s, detailed, skin) {
  const edge = z => section(z, s, shell, m.trike)
  const door = (z, h, out = 0) => {
    const r = edge(z)
    return doorPoint(r, (r.h - h) / (r.h - r.bottom), out)
  }
  cooler(m, s, detailed, skin, door)
  deflector(m, s, detailed, door)
  const path = range(detailed ? 26 : 11, -0.982, 0.991)
  const sill = path.map(z => {
    const w = profile(shell, z)[0],
      h = smoothstep(z, 0.368, 0.925)
    const t = (d, y) => [s * (w + d), y, z]
    return [
      door(z, 0.225 + 0.067 * h, -0.005),
      door(z, 0.211 + 0.043 * h, 0.008),
      t(-0.017, 0.188 + 0.033 * h),
      t(0.015, 0.166 + 0.01 * h),
      t(0.021, 0.143),
      t(0.014, 0.114),
      t(-0.172, 0.129)
    ]
  })
  m.patch(
    'paint',
    sill.map(row => row.slice(0, 5)),
    carbon,
    true
  )
  m.patch(
    'weave',
    sill.map(row => row.slice(4))
  )
  for (const end of [sill[0], sill.at(-1)]) m.patch('trim', [end, end.map(() => end.at(-1))], black)
  const inset = range(detailed ? 14 : 6, -0.934, 0.93).map(z => {
    const h = 0.174 + 0.009 * Math.abs(z) + 0.015 * smoothstep(z, 0.558, 0.979)
    return [h - 0.007, h + 0.007].map(y => [s * (profile(shell, z)[0] + 0.015), y, z])
  })
  m.patch('trim', inset, deep)
  // The shut line runs over the shoulder, drops through the rolled
  // crease, rounds the rocker, and returns beside the quarter window.
  for (const [z, b] of [
    [-0.761, -0.821],
    [0.549, 0.586]
  ]) {
    const w = profile(cabin, z)[2]
    const top = [...range(detailed ? 14 : 6, w - 0.007, 0.979), 0.988, 0.996, 0.99997]
    const ridge = top.map(x =>
      [-0.003, 0.003].map(d => {
        const at = mix(z, b, (x - w) / (1 - w)) + d
        const turn = smoothstep(x, 0.941, 0.99999)
        const o = deck(s, x * edge(at).w, at, 0.004 * (1 - turn))
        o[0] += s * 0.007 * turn
        return o
      })
    )
    m.patch('trim', ridge, deep)
    const seam = range(detailed ? 14 : 5)
    m.patch(
      'trim',
      seam.map(t =>
        [-0.003, 0.003].map(d => {
          const at =
            b + d + Math.sign(z) * 0.024 * sin(t * Math.PI) - smoothstep(t, 0.7, 1) * Math.sign(z) * 0.052
          return door(at, mix(edge(at).h + 0.0007, 0.235, t), 0.007 + (b > 0 ? 0.003 : 0.002) * sin(t * PI))
        })
      ),
      deep
    )
  }
  m.patch(
    'trim',
    range(detailed ? 17 : 8, -0.769, 0.536).map(z => [door(z, 0.236, 0.008), door(z, 0.229, 0.008)]),
    deep
  )
  const grip = (z, y, d) => door(0.382 + z, 0.671 + y, d)
  const angles = range(detailed ? 20 : 9, 0, tau)
  const oval = (r, w) => angles.map(a => grip(r * 0.104 * cos(a), r * 0.028 * sin(a), w))
  m.patch('trim', [oval(1.041, 0.004), oval(0.902, 0.011), oval(0, 0.008)], deep)
  m.patch('trim', [oval(0.843, 0.012), oval(0.683, 0.018), oval(0, 0.019)], steel)
  if (!detailed) return
  // Fuel door. Sample the fender crown on each edge of the ring.
  if (s === 1) {
    const fuel = range(24, 0, tau).map(a =>
      [0.09, 0.096].map(r => {
        const z = -1.169 + r * cos(a)
        return deck(s, edge(z).w * (0.905 + r * 0.589 * sin(a)), z, 0.005)
      })
    )
    m.patch('trim', fuel, deep)
  }
  // Small dry-sump warning plaque and a channel in the leading sill.
  const logo = range(6, -0.704, -0.583)
  m.patch(
    'trim',
    logo.map(z => [door(z, 0.351, 0.006), door(z, 0.374, 0.006)]),
    black
  )
  for (const z of logo)
    m.patch(
      'trim',
      [z, z + 0.012].map(t => [door(t, 0.356, 0.01), door(t + 0.006, 0.37, 0.01)]),
      silver
    )
}

function mirrors(m, s, detailed) {
  const beam = loft(
    [
      [0.817, 0.817, -0.695, 0.054],
      [0.924, 0.839, -0.624, 0.035],
      [0.991, 0.877, -0.583, 0.024],
      [1.023, 0.922, -0.572, 0.035]
    ],
    detailed ? 3 : 1
  )
  m.patch(
    'trim',
    beam.map(([x, y, z, r]) =>
      range(detailed ? 12 : 5, 0, tau).map(a => [
        s * (x + r * sin(a)),
        y - 0.841 * r * sin(a),
        z + r * cos(a)
      ])
    ),
    deep
  )
  const ring = range(detailed ? 26 : 11, 0, tau)
  const lens = (r, d) =>
    ring.map(a => {
      const x = r * 0.115 * cos(a),
        h = r * 0.064 * sin(a)
      return [s * (1.059 + x), 0.942 + h + 0.17 * x, -0.565 + d + 0.423 * x - 0.208 * h]
    })
  m.patch('paint', [
    lens(0, -0.103),
    lens(0.591, -0.071),
    lens(0.87, -0.031),
    lens(1, 0.018),
    lens(0.955, 0.054)
  ])
  m.patch('trim', [lens(0.963, 0.049), lens(1, 0.062), lens(0.923, 0.069), lens(0.804, 0.06)], black)
  m.patch('trim', [lens(0.822, 0.064), lens(0, 0.07)], 0x85abbd)
  if (detailed) {
    const turn = range(10, -1.873, -0.144)
    const p = (a, r, q) => {
      const x = r * 0.115 * cos(a),
        h = r * 0.064 * sin(a)
      return [s * (1.059 + x), 0.942 + h + 0.17 * x, -0.565 + q + 0.423 * x - 0.208 * h]
    }
    m.patch(
      'trim',
      turn.map(a => [p(a, 0.854, -0.041), p(a, 0.983, -0.009)]),
      steel
    )
    m.patch(
      'light',
      turn.map(a => [p(a, 0.893, -0.034), p(a, 0.966, -0.013)])
    )
  }
}

// Seven forged forks. Join the two arms on a broad root, cut an
// elongated window above it and roll the lips into the alloy barrel.
// Depth is measured from the wheel face. Leave the red caliper clear.
function spokes(m, polar, traffic) {
  const dense = !traffic
  const near = traffic === 'near'
  const die = [
    // radius, depth, inner and outer limits in radians
    [0.055, -0.009, 0, 0.408],
    [0.079, -0.001, 0, 0.321],
    [0.111, 0.004, 0, 0.213],
    [0.121, 0.006, 0.025, 0.198],
    [0.143, 0.007, 0.064, 0.189],
    [0.204, 0.009, 0.099, 0.211],
    [0.263, 0.004, 0.135, 0.22],
    [0.274, 0, 0.121, 0.234],
    [0.283, -0.004, 0.104, 0.268]
  ]
  const rail = dense ? die : (near ? [0, 2, 4, 6, 8] : [0, 2, 8]).map(i => die[i])
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      const a = (i * tau) / 7 + Math.PI / 14
      const profile = rail.map(([r, x, l, h]) => {
        const p = (u, v) => polar(x + v, r, a + s * mix(l, h, u))
        return [
          p(l ? -0.136 : 0, -0.024),
          p(0, -0.0031),
          p(l ? 0.142 : 0, 0),
          p(0.343, 0.0013),
          p(0.849, 0.00037),
          p(1, -0.003),
          p(1.281, -0.022)
        ]
      })
      const face = (ids, col, tone) =>
        m.rim(
          profile.map(row => ids.map(j => row[j])),
          col,
          tone
        )
      if (dense) face([0, 1], 0x24211e, 0.21)
      if (dense || near) face(dense ? [1, 2, 3] : [1, 3], 0xffefce, 1.22)
      face(dense ? [3, 4, 5] : near ? [3, 5] : [1, 5], 0xa38b69, 0.82)
      if (dense) face([5, 6], 0x4a413b, 0.29)
    }
  if (!dense) return
  const band = range(56, 0, tau)
  m.rim(
    band.map(a => [polar(0.0028, 0.287, a), polar(0.0037, 0.283, a), polar(-0.0034, 0.278, a)]),
    0xc1a273,
    1.01
  )
  // A separate stepped centre collar keeps its engraved brass rim
  // under the optional wheel tint.
  m.patch(
    'trim',
    range(24, 0, tau).map(a => [
      polar(0.0021, 0.0412, a),
      polar(0.0044, 0.039, a),
      polar(0.0044, 0.035, a),
      polar(0.001, 0.032, a)
    ]),
    0xe2ad4d
  )
}
