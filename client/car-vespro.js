// Vespro GT. A narrow, arched passenger cell, separate headlamp pods
// and a cooling grille cut across the slope of the rear engine cover.
import { MathUtils } from 'three'
import {
  lensTint,
  profile,
  range,
  tau,
  loft,
  mix,
  section,
  doorPoint,
  deckRail,
  deep,
  black,
  silver,
  steel,
  carbon
} from './car-curves.js'
import { bar, interior, windscreenTrim } from './car-interior.js'

const { smoothstep } = MathUtils
const { PI, sin, cos, abs } = Math
const shell = [
  // station, half width, spine, fender crown, waist
  [-2.315, 0.892, 0.568, 0.625, 0.498],
  [-2.24, 0.941, 0.583, 0.664, 0.528],
  [-2.06, 0.991, 0.607, 0.787, 0.598],
  [-1.88, 1.025, 0.623, 0.916, 0.641],
  [-1.654, 1.049, 0.661, 0.966, 0.699],
  [-1.415, 1.055, 0.702, 0.974, 0.728],
  [-1.12, 1.028, 0.745, 0.926, 0.723],
  [-0.827, 0.969, 0.783, 0.841, 0.707],
  [-0.443, 0.921, 0.799, 0.824, 0.691],
  [0.028, 0.909, 0.811, 0.823, 0.695],
  [0.462, 0.941, 0.819, 0.864, 0.725],
  [0.874, 1.05, 0.838, 0.967, 0.789],
  [1.22, 1.101, 0.855, 1.044, 0.845],
  [1.454, 1.109, 0.879, 1.057, 0.853],
  [1.745, 1.088, 0.919, 1.022, 0.816],
  [1.959, 1.053, 0.909, 0.978, 0.769],
  [2.137, 1.008, 0.895, 0.941, 0.707],
  [2.254, 0.957, 0.88, 0.89, 0.651]
]
shell.doorRelief = 0.475

const cabin = [
  // The crown sits ahead of the B-pillar. A long unbroken return runs
  // through the backlight into the raised quarters around the flat six.
  [-1.219, 0.744, 0.574, 0.721, 0.749],
  [-1.101, 0.818, 0.601, 0.783, 0.802],
  [-0.83, 1.018, 0.632, 0.799, 0.825],
  [-0.55, 1.213, 0.611, 0.793, 0.828],
  [-0.307, 1.33, 0.587, 0.786, 0.825],
  [-0.124, 1.378, 0.563, 0.787, 0.828],
  [0.102, 1.391, 0.55, 0.792, 0.83],
  [0.393, 1.368, 0.539, 0.786, 0.84],
  [0.629, 1.332, 0.529, 0.766, 0.861],
  [0.906, 1.265, 0.524, 0.748, 0.887],
  [1.2, 1.17, 0.529, 0.73, 0.916],
  [1.472, 1.068, 0.544, 0.729, 0.945],
  [1.64, 1.016, 0.545, 0.73, 0.95],
  [1.75, 0.974, 0.555, 0.74, 0.925]
]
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
const blends = (p, q, t) => p.map((a, i) => mix(a, q[i], t))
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
  bar(m, mount, p(0, 1.318, 0.601), 0.022, black, sides)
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

// Follow the shoulder around the bonnet so that the lamp flange and
// shut lines sit flush even where the fenders rise away from the nose.
function deck(s, x, z, lift = 0) {
  const row = section(z, s, shell)
  return [
    s * x,
    profile(
      row.arc.map(([u, h]) => [abs(u), h]),
      Math.min(x, row.w)
    )[0] + lift,
    z
  ]
}

// Remove rectangular cells while retaining the original indices around
// the opening. Their adjoining fillets and painted seams can then use
// exactly the same positions and normals as the rest of the body.
function inset(m, offset, width, front, back, inner, outer) {
  const panel = m.batches.get('paint')
  const faces = panel.faces
  let length = 0
  for (let i = 0; i < faces.length; i += 3) {
    const k = faces[i] - offset
    if (k >= front * width && k < back * width && k % width >= inner && k % width < outer) continue
    faces[length++] = faces[i]
    faces[length++] = faces[i + 1]
    faces[length++] = faces[i + 2]
  }
  faces.length = length
}

function extraction(m, s, detailed, skin) {
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(p => p.deck === s)
  const front = skin.findLastIndex(r => r.z <= -2.081),
    back = skin.findIndex(r => r.z >= -1.482)
  inset(m, offset, width, front, back, 0, 2)
  const border = [
    ...[0, 1, 2].map(i => front * width + i),
    ...range(back - front - 1, front + 1, back).map(i => Math.round(i) * width + 2),
    ...[1, 0].map(i => back * width + i),
    ...range(back - front - 1, back - 1, front).map(i => Math.round(i) * width)
  ].map(n => offset + n)
  const shape = [
    [-2.027, 0.162, 0.185],
    [-2.016, 0.15, 0.268],
    [-1.944, 0.155, 0.34],
    [-1.895, 0.159, 0.358],
    [-1.606, 0.203, 0.382],
    [-1.561, 0.228, 0.369],
    [-1.543, 0.266, 0.321]
  ]
  const samples = skin.slice(front, back + 1).map(r => r.z)
  const remap = z => mix(shape[0][0], shape.at(-1)[0], (z - samples[0]) / (samples.at(-1) - samples[0]))
  const turn = (z, lo, v = 0) => {
    const [a, b] = profile(shape, z)
    const x = mix(a, b, lo)
    return deck(s, x, z, v)
  }
  const rim = [
    ...[0, 0.5, 1].map(t => turn(-2.027, t)),
    ...samples.slice(1).map(z => turn(remap(z), 1)),
    ...[0.5, 0].map(t => turn(-1.543, t)),
    ...samples
      .slice(0, -1)
      .reverse()
      .map(z => turn(remap(z), 0))
  ]
  const start = panel.points.length / 3
  const opening = rim.map(([x, h, z], i) => {
    const a = panel.points.slice(3 * border[i], 3 * border[i] + 3)
    const b = [x, h, z]
    const t = smoothstep(z, -1.982, -1.645)
    const seat = (f, v) => [mix(x, s * 0.251, f), h + v, mix(z, -1.77, f)]
    // Roll the opening up into a small Gurney at its back edge.
    return [
      a,
      blends(a, b, 0.581),
      seat(-0.057, 0.006 + 0.012 * t),
      seat(0, 0.003 + 0.014 * t),
      seat(0.054, -0.003 + 0.011 * t)
    ]
  })
  m.patch('paint', opening, carbon, true)
  const cols = opening[0].length
  for (let i = 0; i < border.length; i++) m.stitch(border[i], start + i * cols)
  const ramp = opening.map((a, i) => {
    const [x, h, z] = rim[i]
    const q = smoothstep(z, -2.028, -1.665)
    const floor = (k, y) => [mix(x, 0.253 * s, k), h + y - q * 0.061, mix(z, -1.775, k)]
    return [
      a.at(-1),
      floor(0.071, 0.012),
      floor(0.142, -0.031),
      floor(0.255, -0.073),
      [s * 0.252, 0.49, -1.763]
    ]
  })
  m.patch('trim', ramp, black)
  m.patch(
    'weave',
    ramp.map(r => r.slice(0, 2))
  )
  for (const z of detailed ? [-1.921, -1.838, -1.755, -1.672] : [-1.867, -1.71]) {
    m.patch(
      'trim',
      range(detailed ? 6 : 2, 0.112, 0.903).map(t => [
        turn(z - 0.022, t, -0.068),
        turn(z, t, -0.014),
        turn(z + 0.007, t, -0.013),
        turn(z + 0.012, t, -0.079)
      ]),
      carbon
    )
  }
}

function headlamp(m, s, detailed, skin) {
  const theta = range(detailed ? 48 : 20, 0, tau)
  const base = (x, r, d = 0) => [
    s * (0.744 + x + 0.01 * r),
    0.759 + 0.139 * r + 0.147 * x + d * 0.487,
    -2.143 + 0.116 * r - d * 0.882 - 0.21 * x
  ]
  const point = (t, w, d) => base(0.153 * w * cos(t), w * sin(t), d)
  // Pull the fender skin up to the lens seat. A collar laid over the
  // bonnet shows a hard line around the pod and hides the lower rim at
  // shallow angles. Retain every boundary vertex, even on distant cars.
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(p => p.deck === s)
  const end = skin.findIndex(r => r.z >= -1.575)
  const left = 2,
    right = width - 2
  const boundary = [
    ...range(right - left, left, right),
    ...range(end - 1, 1, end).map(i => i * width + right),
    ...range(right - left - 1, right - 1, left).map(k => end * width + k),
    ...range(end - 2, end - 1, 1).map(i => i * width + left),
    left
  ].map(n => offset + Math.round(n))
  inset(m, offset, width, 0, end, left, right)
  const contour = boundary.map(i => panel.points.slice(3 * i, 3 * i + 3))
  const angle = contour.map(([x, y, z]) => {
    const dx = abs(x) - 0.744
    return Math.atan2(0.78 * (y - 0.759) + 0.625 * (z + 2.143) + 0.05 * dx, dx)
  })
  for (let i = 1; i < angle.length; i++) if (angle[i] < angle[i - 1] - PI) angle[i] += tau
  // Even out the densely sampled corners before the final circular rim.
  const n = angle.length - 1
  const stops = detailed ? [0, 0.147, 0.315, 0.505, 0.684, 0.828, 0.932, 1] : [0, 0.38, 0.72, 0.9, 1]
  const collar = contour.map((a, i) => {
    const t = [-2, -1, 0, 1, 2].reduce(
      (v, j) => v + ((angle[(i + j + n) % n] + tau * Math.floor((i + j) / n)) * (3 - abs(j))) / 9,
      0
    )
    const lip = point(t, 1.024, 0.002)
    const b = blends(a, lip, 0.347)
    const across = smoothstep(abs(a[0]), 0.46, 0.74)
    b[1] = mix(a[1] + 0.017, deck(s, abs(b[0]), b[2])[1], across)
    const c = point(t, 1.127, -0.044)
    const q = smoothstep(sin(t), 0.03, 0.87)
    c[1] = mix(c[1], lip[1] + 0.027, q)
    c[2] += q * 0.092
    const rows = stops.map(u => {
      const r = blends(a, b, u),
        k = blends(b, c, u),
        v = blends(c, lip, u)
      return blends(blends(r, k, u), blends(k, v, u), u)
    })
    return [...rows, point(t, 0.976, 0.014), point(t, 0.933, 0.012)]
  })
  collar[n] = collar[0]
  const start = panel.points.length / 3
  const stride = collar[0].length
  m.patch('paint', collar, carbon, true)
  for (let i = 0; i <= n; i++) m.stitch(boundary[i], start + i * stride)
  for (let i = 1; i < stride; i++) m.stitch(start + i, start + n * stride + i)
  const strip = (kind, rings, col) =>
    m.patch(
      kind,
      theta.map(t => rings.map(([v, d]) => point(t, v, d))),
      col
    )
  strip(
    'trim',
    [
      [0.956, 0.013],
      [0.921, 0.02],
      [0.88, 0.021],
      [0.82, 0.017],
      [0.78, 0.008],
      [0, 0.01]
    ],
    black
  )
  strip(
    'trim',
    [
      [0.949, 0.016],
      [0.927, 0.023],
      [0.909, 0.022]
    ],
    silver
  )
  strip('light', [
    [0.864, 0.024],
    [0.823, 0.023],
    [0.817, 0.02]
  ])
  if (!detailed) {
    strip('glass', [
      [0.739, 0.02],
      [0, 0.043]
    ])
    return
  }
  strip(
    'trim',
    [
      [0.758, 0.01],
      [0.74, 0.022],
      [0.713, 0.02]
    ],
    steel
  )
  // A pair of matrix projectors behind a convex cover. The lower
  // field is a ribbed reflector. A short metal brow shades each cell.
  for (const y of [-1, 1]) {
    const cell = (a, r, d) => {
      const x = cos(a),
        u = sin(a)
      return base(
        0.069 * r * Math.sign(x) * abs(x) ** 0.654,
        0.293 * y + 0.231 * r * Math.sign(u) * abs(u) ** 0.653,
        d
      )
    }
    const lens = (f, rings, col) =>
      m.patch(
        f,
        range(24, 0, tau).map(a => rings.map(([r, d]) => cell(a, r, d))),
        col
      )
    lens(
      'trim',
      [
        [1.17, 0.01],
        [1.13, 0.022],
        [1.06, 0.031],
        [0.923, 0.033],
        [0.85, 0.023]
      ],
      steel
    )
    lens(
      'trim',
      [
        [1.02, 0.034],
        [0.941, 0.035]
      ],
      silver
    )
    lens('glass', [
      [0.917, 0.028],
      [0.76, 0.039],
      [0.49, 0.049],
      [0, 0.052]
    ])
    lens('light', [
      [0.492, 0.051],
      [0.315, 0.053]
    ])
    m.patch(
      'light',
      range(8, -0.034, 0.034).map(x => {
        const p = u => base(x, 0.293 * y + u, 0.054 - 0.003 * (x / 0.034) ** 2)
        return [p(-0.015), p(0.015)]
      })
    )
    m.patch(
      'trim',
      range(8, 0.19, PI - 0.19).map(a => [cell(a, 1.08, 0.034), cell(a, 0.927, 0.04), cell(a, 0.9, 0.034)]),
      0x91a1b2
    )
    for (const u of [-1, 1]) {
      const x0 = 0.089 * u
      const at = (a, r, d) => base(x0 + r * 0.015 * cos(a), y * 0.264 + r * 0.106 * sin(a), d)
      const ring = (part, outline, col) =>
        m.patch(
          part,
          range(10, 0, tau).map(a => outline.map(([r, d]) => at(a, r, d))),
          col
        )
      ring(
        'trim',
        [
          [1.285, 0.012],
          [1.14, 0.024],
          [0.888, 0.028],
          [0, 0.021]
        ],
        steel
      )
      ring('light', [
        [0.723, 0.029],
        [0.448, 0.031],
        [0, 0.032]
      ])
    }
  }
  const face = (x, t, d) => base(x, t - 0.626 + 0.066 * (x / 0.054) ** 2, d)
  m.patch(
    'trim',
    range(12, -0.058, 0.058).map(x => [
      face(x, -0.086, 0.016),
      face(x, -0.069, 0.025),
      face(x, 0.028, 0.03),
      face(x, 0.032, 0.02)
    ]),
    0x91a1b2
  )
  for (const x of range(13, -0.052, 0.052)) {
    m.patch(
      'trim',
      [x - 0.002, x + 0.002].map(x => [face(x, -0.058, 0.027), face(x, 0.022, 0.031)]),
      silver
    )
  }
  for (const a of [-0.18, PI + 0.18]) {
    m.patch(
      'trim',
      range(5, a - 0.076, a + 0.076).map(t => [
        point(t, 0.69, 0.014),
        point(t, 0.712, 0.024),
        point(t, 0.785, 0.017)
      ]),
      steel
    )
  }
  strip(
    'canopy',
    [
      [0.909, 0.024],
      [0.661, 0.05],
      [0.4, 0.062],
      [0, 0.064]
    ],
    lensTint
  )
}

function join(m, last, rows, detailed) {
  // Keep the last vertical part of the fender in the side patch so
  // the top edge can't fold back under the lamp covers.
  const deck = deckRail(last, detailed)
  const end = rows.at(-1)
  const rear = last.z > 0
  const cut = rear ? deck.findLastIndex(([x]) => abs(x) <= abs(end[0][0])) : deck.length - 1
  const { lofts } = m.batches.get('paint')
  const bumper = lofts.at(-1)
  const first = patch => patch.offset + (rear ? patch.height - 1 : 0) * patch.width
  const top = first(lofts.find(l => l.deck === last.s))
  const door = first(lofts.find(l => l.door === last.s))
  const cap = m.bridge(
    deck.slice(0, cut + 1),
    rows.map(row => row[0])
  )
  const side = deck.slice(cut)
  for (const v of range(detailed ? 7 : 4).slice(1)) {
    const p = doorPoint(last, v)
    side.push(p)
    if (p[1] <= end.at(-1)[1]) break
  }
  // The two sides have different sample counts. Connect in height order
  // to use every actual body vertex after the plan-view taper.
  const flank = m.bridge(end, side, p => -p[1])
  // Tie the normals only at the rolled corners. Keep the sharp line
  // running over the rear strip light and the lip of the air intakes.
  for (let i = 0; i <= cut; i++) if (!rear || abs(deck[i][0]) > 0.8) m.stitch(top + i, cap + i)
  for (let i = 0; i < rows.length; i++)
    if (!rear || abs(rows[i][0][0]) > 0.8) m.stitch(bumper.offset + i * bumper.width, cap + cut + 1 + i)
  for (let i = 0; i < end.length; i++)
    m.stitch(bumper.offset + (bumper.height - 1) * bumper.width + i, flank + i)
  const corner = deck.length - cut - 1
  for (let i = 0; i < side.length; i++)
    m.stitch(i <= corner ? top + cut + i : door + i - corner, flank + end.length + i)
  m.stitch(top + deck.length - 1, door)
}

function front(m, s, detailed, skin) {
  const row = skin[0]
  const pt = (x, h, d) => [s * x, h, -2.348 + 0.032 * x * x - d - 0.051 * smoothstep(x, 0.525, 0.9)]
  const span = range(detailed ? 24 : 12, 0, 0.759)
  const rises = x => smoothstep(x, 0.411, 0.74)
  const rows = [...span, 0.781, 0.804, 0.827, 0.845, 0.861, 0.878, 0.887].map(x => {
    const a = smoothstep(x, 0.621, 0.894)
    const h = deck(s, x, -2.315)[1] - 0.012 - 0.006 * a
    const nose = smoothstep(x, 0.759, 0.9)
    const eyebrow = 0.361 + 0.058 * rises(x) - 0.074 * nose
    const low = 0.155 + 0.007 * rises(x)
    const at = (y, d, wide) =>
      pt(
        x + wide * rises(x) * (1 - nose) - 0.005 * nose * smoothstep(0.423 - y, 0, 0.277),
        y,
        mix(d, -0.009, nose)
      )
    const p = (y, d = 0) => at(y, d, 0)
    const side = 1 - smoothstep(x, 0.759, 0.794)
    return [
      p(h, -0.001 - 0.004 * a),
      p(mix(h, eyebrow, 0.169), 0.014),
      p(mix(h, eyebrow, 0.476), 0.026),
      p(mix(h, eyebrow, 0.822), 0.026),
      p(mix(h, eyebrow, 0.944), 0.018),
      p(eyebrow, 0.01 - 0.01 * side),
      at(eyebrow - 0.017, 0.006 - 0.051 * side, 0.009),
      at(low + 0.028, 0.014 - 0.059 * side, 0.051),
      at(low + 0.009, 0.015 - 0.022 * side, 0.056),
      at(low, 0.014, 0.061),
      at(0.14, 0.025, 0.059)
    ]
  })
  const start = m.batches.get('paint').points.length / 3
  m.patch('paint', rows, carbon, true)
  // One continuous rolled opening. The dark returns start on the exact
  // underside of the painted bumper. Leave the ends attached to the wing.
  const lipIndex = span.length - 1
  inset(m, start, rows[0].length, 0, lipIndex, 5, 9)
  join(m, row, rows, detailed)
  const opening = rows.slice(0, span.length)
  const funnel = opening.map((row, i) => {
    const x = span[i],
      t = rises(x)
    const p = (w, h, d) => pt(x + w * t, h, d)
    return [
      row[5],
      p(0, 0.33 + 0.056 * t, -0.019),
      p(0.009, 0.301 + 0.054 * t, -0.064),
      p(0.023, 0.22 + 0.03 * t, -0.078),
      p(0.042, 0.18 + 0.011 * t, -0.049),
      p(0.054, 0.166 + 0.006 * t, -0.018),
      row[9]
    ]
  })
  m.patch('trim', funnel, black)
  m.patch(
    'weave',
    funnel.map(r => r.slice(0, 2))
  )
  m.patch(
    'weave',
    funnel.map(r => r.slice(5))
  )
  const side = rows[lipIndex].slice(5, 10)
  const returnEdge = funnel.at(-1)
  m.patch('trim', [[side[0], side[1], side[1], side[2], side[2], side[3], side[4]], returnEdge], deep)
  const lipFront = rows.map(r => {
    const x = abs(r.at(-1)[0])
    const e = smoothstep(x, 0.41, 0.76)
    return [
      r.at(-1),
      pt(x, 0.147, 0.032 + e * 0.017),
      pt(x, 0.135, 0.043 + e * 0.013),
      pt(x, 0.106, 0.04 + e * 0.011),
      pt(x, 0.112, -0.086)
    ]
  })
  const lip = range(detailed ? 12 : 6, -2.315, -1.851).map(z => {
    const [x] = doorPoint(section(z, s, shell), 1)
    const f = smoothstep(-z, 1.85, 2.315)
    const p = (d, y) => [x + s * (0.012 + 0.036 * f + d), y, z - 0.014 * f]
    return [p(-0.071, 0.176), p(0.009, 0.165), p(0.021, 0.137), p(0.013, 0.114), p(-0.082, 0.111)]
  })
  const cheek = range(3, 0.25, 0.75).map(t =>
    lip[0].map((v, i) => {
      const [x, h, z] = blends(lipFront.at(-1)[i], v, t)
      return [x + s * 0.013 * sin(t * PI), h, z - 0.017 * sin(t * PI)]
    })
  )
  m.patch('weave', [...lipFront, ...cheek, ...lip])
  m.patch('weave', [lip.at(-1), lip.at(-1).map(() => lip.at(-1)[0])])
  // A radiused centre frame tapers at the upper corners, leaving
  // room on each end for deep sculpted brake ducts.
  const corners = loft(
    [
      [0, 0.325],
      [0.224, 0.322],
      [0.451, 0.327],
      [0.49, 0.317],
      [0.506, 0.287],
      [0.522, 0.211],
      [0.512, 0.186],
      [0.471, 0.167],
      [0.352, 0.164],
      [0.195, 0.16],
      [0, 0.159]
    ],
    detailed ? 4 : 1
  )
  const surround = corners.map(([x, y]) => {
    const arc = (r, d) => pt(x * r, 0.241 + (y - 0.241) * r, d)
    return [
      arc(1.101, -0.064),
      arc(1.072, -0.011),
      arc(1.045, 0.012),
      arc(1.011, 0.013),
      arc(0.974, 0.005),
      arc(0.912, -0.045),
      arc(0.87, -0.048)
    ]
  })
  m.patch('weave', surround)
  m.patch(
    'trim',
    surround.map(r => r.slice(3)),
    deep
  )
  m.patch(
    'trim',
    surround.map(r => [r.at(-1), pt(0, 0.241, -0.052)]),
    black
  )
  if (detailed) {
    for (const y of [0.197, 0.222, 0.247, 0.272, 0.297]) {
      const line = range(35, 0, 0.454)
      const p = (x, off) => pt(x, y + off + (Math.round((x * 35) / 0.454) % 2 ? 0.007 : -0.008), -0.029)
      m.patch(
        'trim',
        line.map(x => [p(x, -0.0024), p(x, 0.0024)]),
        steel
      )
    }
    for (const x of [0.216, 0.432])
      m.patch(
        'trim',
        [0.18, 0.309].map(y => [
          pt(x - 0.013, y, -0.041),
          pt(x, y, -0.015),
          pt(x + 0.009, y, -0.013),
          pt(x + 0.012, y, -0.04)
        ]),
        carbon
      )
  }
  const cornersX = range(detailed ? 12 : 6, 0.498, 0.768)
  const guide = x => {
    const t = smoothstep(x, 0.498, 0.768)
    const p = (h, d = 0) => pt(x, 0.341 + 0.046 * t + h, d)
    return [
      p(0.029, -0.035),
      p(0.032, 0.021),
      p(0.022, 0.027),
      p(-0.014, 0.026),
      p(-0.018, 0.022),
      p(-0.032, -0.049)
    ]
  }
  m.patch('trim', cornersX.map(guide), black)
  m.patch(
    'weave',
    cornersX.map(x => guide(x).slice(0, 3))
  )
  m.patch(
    'light',
    cornersX.map(x => {
      const h = 0.343 + 0.046 * smoothstep(x, 0.498, 0.768)
      return [pt(x, h, 0.027), pt(x, h + 0.009, 0.028)]
    })
  )
  for (const y of [0.17, 0.225, 0.279]) {
    m.patch(
      'trim',
      range(detailed ? 8 : 3, 0.49, 0.797).map(x => {
        const t = smoothstep(x, 0.49, 0.797)
        const p = (u, d) => pt(x + 0.012 - 0.026 * t, u + y + 0.008 * t + 0.021 * t * t, d)
        return [p(-0.004, -0.057), p(-0.008, -0.013), p(0.003, -0.009), p(0.009, -0.056)]
      }),
      carbon
    )
  }
  const outer = range(detailed ? 9 : 4).map(t => {
    const p = (w, d) => pt(0.757 + 0.058 * t + w, 0.414 - 0.251 * t, d - 0.007 * t)
    return [
      p(-0.015, -0.049),
      p(-0.016, 0.008),
      p(-0.012, 0.024),
      p(0.011, 0.025),
      p(0.019, 0.011),
      p(0.022, -0.05)
    ]
  })
  m.patch('weave', outer)
  for (const r of [outer[0], outer.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], black)
  headlamp(m, s, detailed, skin)
  extraction(m, s, detailed, skin)
  if (!detailed) return
  m.patch(
    'trim',
    range(32, -2.298, -1.155).map(z => {
      const x = profile(shell, z)[0] * 0.418 - 0.008 + 0.133 * smoothstep(z, -1.523, -1.14)
      return [deck(s, x, z, 0.0045), deck(s, x + 0.006, z, 0.005)]
    }),
    deep
  )
  m.patch(
    'trim',
    range(12, 0, 0.377).map(x => [deck(s, x, -2.297, 0.005), deck(s, x, -2.303, 0.005)]),
    deep
  )
  const sigil = (x, z, h) => deck(s, x, z, h)
  m.patch(
    'trim',
    [
      [sigil(0, -2.223, 0.007), sigil(0.045, -2.173, 0.007)],
      [sigil(0, -2.175, 0.01), sigil(0.038, -2.16, 0.01)]
    ],
    steel
  )
  m.patch(
    'trim',
    [
      [sigil(0, -2.221, 0.01), sigil(0.04, -2.173, 0.011)],
      [sigil(0, -2.203, 0.014), sigil(0.041, -2.165, 0.01)]
    ],
    silver
  )
}

const outlet = {
  banks: [0.563],
  y: 0.266,
  z: 2.341,
  width: 1.46,
  height: 1.006,
  plate: [0.52, 2.326],
  glow: [0.78, 2.341]
}

function engineCover(m, s, detailed) {
  const rake = (x, t, d = 0) => [
    s * x,
    0.995 - 0.086 * t - 0.013 * (x / 0.572) ** 2 + d,
    1.748 + 0.301 * t - 0.032 * (x / 0.57) ** 2
  ]
  const ribs = range(detailed ? 18 : 8, 0, 0.506)
  const ledge = ribs.map(x => [
    deck(s, x, 1.599, -0.008),
    rake(x, -0.029, 0.003),
    rake(x, 0.983, 0.006),
    deck(s, x, 2.116, -0.009)
  ])
  m.patch('paint', ledge)
  const edge = ledge.at(-1)
  const arc = range(detailed ? 7 : 3).map(t =>
    edge.map(([x, y, z], i) => {
      const end = deck(s, abs(x) + [0.055, 0.109, 0.075, 0.053][i], z, -0.006)
      const p = blends([x, y, z], end, t)
      p[1] += sin(t * PI) * [0, 0.008, 0.004, 0][i]
      return p
    })
  )
  m.patch('paint', arc, carbon, true)
  // Run the factory stripes under the opening lip. Use its actual
  // break line so neither side of the crease clips the vinyl.
  for (const [a, b] of m.stripes) {
    const track = x => {
      const screen = range(3, 1.634, 1.709).map(z => {
        const [h, w, , l] = profile(cabin, z)
        return [x * s, h - (0.122 * (h - l) * 0.15 * x) / (w * 0.534) + 0.003, z]
      })
      return [...screen, rake(x, -0.029, 0.007), rake(x, 0.06, 0.008)]
    }
    m.patch('stock', [track(a), track(b)])
  }
  const cut = x => smoothstep(x, 0.454, 0.509)
  const grate = ribs.map(x => [
    rake(x, 0.036 + 0.107 * cut(x), 0.008),
    rake(x, 0.052 + 0.098 * cut(x), 0.017),
    rake(x, 0.946 - 0.062 * cut(x), 0.017),
    rake(x, 0.973 - 0.088 * cut(x), 0.004)
  ])
  m.patch('trim', grate, black)
  for (const x of range(detailed ? 11 : 6, 0.045, 0.491)) {
    const w = detailed ? 0.0095 : 0.014
    m.patch(
      'trim',
      [0.089 + 0.09 * cut(x), 0.899 - 0.077 * cut(x)].map(t => [
        rake(x - w, t, 0.017),
        rake(x - w, t, 0.031),
        rake(x - 0.004, t, 0.033),
        rake(x + w, t, 0.032),
        rake(x + w, t, 0.016)
      ]),
      carbon
    )
    if (detailed)
      m.patch(
        'trim',
        [0.093 + 0.085 * cut(x), 0.897 - 0.082 * cut(x)].map(t => [
          rake(x - w, t, 0.032),
          rake(x - 0.004, t, 0.034)
        ]),
        steel
      )
  }
  m.patch(
    'lamp',
    [0.063, 0.964].map(t => [0.007, 0.012, 0.02, 0.025, 0.031].map(x => rake(x, t, 0.027)))
  )
}

function tail(m, s, detailed, row) {
  engineCover(m, s, detailed)
  const edge = x => smoothstep(x, 0.762, 0.96)
  const centre = x => smoothstep(x, 0.378, 0.838)
  const lift = x => 0.025 * centre(x) - 0.043 * edge(x)
  const p = (x, h, d) => [s * x, h, 2.294 - 0.032 * edge(x) + d]
  const spans = [...range(detailed ? 25 : 12, 0, 0.858), ...range(detailed ? 6 : 3, 0.867, 0.925)]
  const rear = spans.map(x => {
    const e = edge(x),
      f = centre(x)
    const arc = smoothstep(x, 0.867, 0.928)
    const a = (h, d) => p(x - 0.055 * e * smoothstep(0.63 - h, 0, 0.32), h, mix(d, 0.019, arc))
    const lamp = 0.79 + lift(x)
    const c = smoothstep(x, 0.232, 0.362)
    return [
      a(0.876 - 0.05 * e, -0.007 + 0.018 * e),
      a(lamp + 0.049 - 0.012 * e, 0.001),
      a(lamp + 0.039 - 0.013 * e, 0.005),
      a(lamp - 0.042, -0.014),
      a(lamp - 0.064 - 0.017 * f, -0.002),
      a(0.627 + 0.038 * f, 0.021 + 0.009 * c),
      a(0.579 + 0.042 * f, 0.019 + 0.031 * c),
      a(0.496 + 0.049 * f, 0.016 + 0.036 * c),
      a(0.433 + 0.047 * f, 0.026 + 0.018 * c),
      a(0.409 + 0.042 * f, 0.028 + 0.009 * c),
      a(0.39 + 0.033 * f, -0.018)
    ]
  })
  m.patch('paint', rear, carbon, true)
  join(m, row, rear, detailed)
  // Continue the lower lip into the curved flank. The valance follows
  // the same section samples on both sides of the bumper joint.
  function corner(u) {
    const r = section(1.854 + 0.4 * u, s, shell, m.trike)
    const h = 0.211 + 0.209 * smoothstep(u, 0.03, 1.019)
    const point = (q, d = 0) => doorPoint(r, (r.h - q) / (r.h - r.bottom), d)
    return [
      point(h + 0.005, -0.021),
      point(h, 0.006),
      point(h - 0.011, 0.015),
      point(mix(h, 0.153, 0.37), 0.019),
      point(mix(h, 0.153, 0.784), 0.028),
      point(0.163, 0.031),
      point(0.133, 0.024),
      point(0.145, -0.065)
    ]
  }
  const bumper = rear.map((r, i) => {
    const x = spans[i],
      f = centre(x),
      e = edge(x)
    const h = 0.408 + 0.035 * f
    const z = 0.029 + 0.006 * smoothstep(x, 0.226, 0.351)
    const t = (y, d, w) => p(x - w * e, y, z + d - 0.008 * e)
    return [
      r.at(-1),
      t(h - 0.003, -0.006, 0.033),
      t(h - 0.017, -0.004, 0.036),
      t(0.302 + 0.041 * f, -0.022, 0.048),
      t(0.21 + 0.021 * f, -0.018, 0.052),
      t(0.156 + 0.019 * f, 0.001, 0.054),
      t(0.116 + 0.031 * f, -0.004, 0.062),
      t(0.147, -0.134, 0.062)
    ]
  })
  const seam = bumper.at(-1),
    anchor = corner(1)
  const fillet = range(detailed ? 6 : 3, 1 / 6, 1).map(u =>
    anchor.map((v, i) => {
      const [x, y, z] = blends(seam[i], v, u)
      return [x + s * sin(u * PI) * 0.016, y, z + 0.006 * sin(u * PI)]
    })
  )
  const surround = [...bumper, ...fillet, ...range(detailed ? 14 : 7, 0.96, 0).map(corner)]
  m.patch('weave', surround)
  m.patch(
    'trim',
    surround.map(r => r.slice(2, 6).map(([x, y, z]) => [x + s * 0.001 * edge(abs(x)), y, z + 0.001])),
    deep
  )
  const brakeVent = range(detailed ? 16 : 6, 0, 0.379)
  const grille = (x, h, d) => {
    const e = smoothstep(x, 0.298, 0.382)
    return p(x, h + 0.018 * e, 0.033 + d - 0.011 * e)
  }
  const bars = brakeVent.map(x => {
    const e = smoothstep(x, 0.296, 0.379)
    return [
      [0.378, 0.001],
      [0.369, 0.003],
      [0.351, -0.009],
      [0.256 + 0.041 * e, -0.008],
      [0.233 + 0.048 * e, 0.003],
      [0.228 + 0.05 * e, -0.003]
    ].map(([h, d]) => grille(x, h, d))
  })
  m.patch('trim', bars, black)
  m.patch(
    'weave',
    bars.map(r => r.slice(0, 2))
  )
  m.patch(
    'weave',
    bars.map(r => r.slice(4))
  )
  if (detailed) {
    for (const x of range(14, 0.013, 0.359)) {
      const t = smoothstep(x, 0.296, 0.385)
      m.patch(
        'trim',
        [0.254 + 0.036 * t, 0.359].map(h => [
          grille(x - 0.003, h, -0.008),
          grille(x, h, -0.001),
          grille(x + 0.003, h, 0.001),
          grille(x + 0.005, h, -0.007)
        ]),
        carbon
      )
    }
    for (const h of [0.299, 0.334])
      m.patch(
        'trim',
        brakeVent.map(x => [grille(x, h, -0.004), grille(x, h + 0.004, 0.002)]),
        carbon
      )
  }
  // A shallow black plinth hides the edge of the fog light.
  m.patch(
    'trim',
    [
      [p(0, 0.174, 0.031), p(0.094, 0.174, 0.031), p(0.107, 0.189, 0.02)],
      [p(0, 0.224, 0.034), p(0.094, 0.224, 0.034), p(0.106, 0.22, 0.026)]
    ],
    black
  )
  const end = surround.at(-1)
  m.patch('trim', [end, end.map(() => end[0])], deep)
  // The lights taper to a single ribbon over the boot latch.
  const paths = range(detailed ? 37 : 17, 0, 0.914)
  const ray = (x, v, d) => {
    const g = smoothstep(x, 0.444, 0.754)
    const f = 1 - 0.908 * smoothstep(x, 0.838, 0.914)
    return p(x, 0.79 + lift(x) + v * (0.042 + 0.024 * g) * f, 0.018 + d - 0.017 * v * v * f + 0.005 * g)
  }
  m.patch(
    'trim',
    paths.map(x => [-1.1, -0.97, -0.74, 0.667, 1, 1.08].map(v => ray(x, v, 0.004))),
    black
  )
  m.patch(
    'trim',
    paths.map(x => [-0.866, -0.521, 0.482, 0.896].map(v => ray(x, v, 0.011))),
    0x430414
  )
  m.patch(
    'lamp',
    paths.map(x => [-0.17, -0.08, 0.04, 0.174, 0.246].map(v => ray(x, v + 0.109 * centre(x), 0.016)))
  )
  m.patch(
    'lamp',
    range(detailed ? 17 : 7, 0.443, 0.899).map(x => {
      const g = smoothstep(x, 0.443, 0.732)
      return [-0.053, 0.017, 0.134].map(v => ray(x, v - 0.034 - 0.51 * g, 0.018))
    })
  )
  if (detailed) {
    for (const x of range(15, 0.602, 0.868)) {
      const row = range(3).map(t => [0, 0.009].map(u => ray(x + u + 0.019 * t, 0.074 - 0.562 * t, 0.02)))
      m.patch('trim', row, 0x922623)
    }
    m.patch(
      'canopy',
      paths.map(x => [-0.96, -0.763, 0.019, 0.66, 0.986].map(v => ray(x, v, 0.026 - 0.014 * v * v))),
      lensTint
    )
    // Two tiny registration lamps under a curved boot shut line.
    m.patch(
      'trim',
      range(14, 0, 0.737).map(x => [
        p(x, 0.652 + 0.038 * centre(x), 0.022 + 0.0095 * smoothstep(x, 0.232, 0.362)),
        p(x, 0.659 + 0.038 * centre(x), 0.021 + 0.0095 * smoothstep(x, 0.232, 0.362))
      ]),
      deep
    )
    m.patch(
      'light',
      [0.131, 0.176].map(x => [p(x, 0.606, 0.025), p(x, 0.614, 0.023)])
    )
    // Countersunk fittings and inset parking sensors below the lamp band.
    for (const [x, y, d, r] of [
      [0.212, 0.454, 0.031, 0.005],
      [0.212, 0.587, 0.03, 0.005],
      [0.361, 0.557, 0.052, 0.012],
      [0.856, 0.597, 0.053, 0.011]
    ]) {
      const ring = (v, q) => range(10, 0, tau).map(a => p(x + r * v * cos(a), y + r * v * sin(a), d + q))
      m.patch('trim', [ring(1.11, 0.001), ring(0.791, 0.004), ring(0, 0.002)], steel)
    }
    if (s === 1) script(m)
  }
  const rim = (x, h, z) => [s * x, h, z]
  m.patch(
    'trim',
    [0.441, 0.601].map(h => [rim(0, h, 2.323), rim(0.211, h, 2.323), rim(0.221, h, 2.32)]),
    black
  )
  const reflector = range(detailed ? 16 : 8, -PI * 0.5, PI * 0.5)
  const bezels = reflector.map(a => {
    const x = 0.719 + 0.149 * sin(a)
    const h = 0.499 + 0.017 * sin(a)
    const q = 0.017 * Math.max(0, 1 - sin(a) ** 8) ** 0.5
    const pt = (v, d) => p(x + v * q * 0.27, h + q * v, 0.056 + d)
    return [
      pt(-1.27, -0.012),
      pt(-1.022, 0.002),
      pt(-0.399, 0.003),
      pt(0, 0.004),
      pt(0.428, 0.003),
      pt(1, 0.002),
      pt(1.255, -0.011)
    ]
  })
  m.patch('trim', bezels, black)
  m.patch(
    'lamp',
    bezels.map(r => r.slice(2, 5))
  )
}

// Raised lettering centred above the registration recess.
function script(m) {
  const marque = [
    [
      [0, 1],
      [0.37, 0],
      [0.967, 1]
    ],
    [[1, 1], [0.1, 1], [0, 0], [0.913, 0], null, [0.028, 0.521], [0.771, 0.521]],
    [
      [1, 1],
      [0.23, 1],
      [0.03, 0.865],
      [0.104, 0.57],
      [0.888, 0.43],
      [0.942, 0.225],
      [0.741, 0],
      [0, 0]
    ],
    [
      [0, 0],
      [0.113, 1],
      [0.863, 1],
      [1, 0.863],
      [0.939, 0.615],
      [0.725, 0.5],
      [0.085, 0.5]
    ],
    [
      [0, 0],
      [0.106, 1],
      [0.848, 1],
      [1, 0.839],
      [0.949, 0.628],
      [0.73, 0.498],
      [0.061, 0.498],
      null,
      [0.546, 0.498],
      [0.936, 0]
    ],
    [
      [0.09, 0.188],
      [0.17, 0.835],
      [0.38, 1],
      [0.898, 1],
      [1, 0.774],
      [0.912, 0.151],
      [0.694, 0],
      [0.282, 0],
      [0.09, 0.188]
    ]
  ]
  for (const [i, letter] of marque.entries()) {
    const point = ([a, b]) => {
      const x = (i - 2.5) * 0.099 + 0.06 * (a - 0.5)
      const h = 0.683 + 0.028 * b + 0.012 * x * x
      return [x, h, 2.318 - 0.036 * x * x - 0.017 * b * 0.15]
    }
    for (let j = 1; j < letter.length; j++) {
      if (!letter[j] || !letter[j - 1]) continue
      const a = point(letter[j - 1]),
        b = point(letter[j])
      const u = a[0] - b[0],
        v = a[1] - b[1],
        r = 0.0024 / Math.hypot(u, v)
      m.patch(
        'trim',
        [a, b].map(([x, y, z]) => [
          [x + v * r, y - u * r, z - 0.005],
          [x + v * r, y - u * r, z],
          [x - v * r, y + u * r, z],
          [x - v * r, y + u * r, z - 0.005]
        ]),
        silver
      )
    }
  }
}

function apron(m, detailed) {
  for (const s of [-1, 1]) {
    const p = (x, h, z) => [s * x, h, z]
    for (const x of [0.119, 0.254, 0.366]) {
      const z = 2.34 - 0.124 * x
      const y = 0.089 + 0.046 * x
      m.solid(
        'weave',
        [
          p(x, 0.177, z - 0.24),
          p(x, 0.118, z - 0.22),
          p(x, y, z),
          p(x, 0.181, z + 0.014),
          p(x, 0.254, z - 0.028)
        ],
        [s * 0.015, 0, 0]
      )
      if (detailed)
        m.patch(
          'trim',
          [0, 0.015].map(u => [
            p(x + u, y + 0.008, z + 0.002),
            p(x + u, 0.181, z + 0.016),
            p(x + u, 0.208, z + 0.001)
          ]),
          steel
        )
    }
    m.patch(
      'lamp',
      [0, 0.084].map(x => [p(x, 0.186, 2.33), p(x, 0.196, 2.333), p(x, 0.206, 2.331)])
    )
    const t = range(detailed ? 32 : 14, 0, tau)
    const pipe = (a, r, z) =>
      p(outlet.banks[0] + r * 0.118 * cos(a), outlet.y + r * 0.079 * sin(a), outlet.z + z - 0.02 * r * cos(a))
    const shell = (col, knots) =>
      m.patch(
        'trim',
        t.map(a => knots.map(([r, z]) => pipe(a, r, z))),
        col
      )
    shell(black, [
      [1.341, -0.136],
      [1.304, -0.042],
      [1.193, -0.024],
      [1.077, -0.031],
      [0, -0.039]
    ])
    shell(steel, [
      [1.079, -0.07],
      [1.066, -0.017],
      [1, -0.004],
      [0.927, -0.019]
    ])
    shell(silver, [
      [1.044, -0.009],
      [1.014, 0.003],
      [0.943, 0.005],
      [0.92, -0.006]
    ])
    shell(black, [
      [0.933, -0.001],
      [0.887, -0.019],
      [0.807, -0.033],
      [0.733, -0.041],
      [0, -0.039]
    ])
    if (detailed) {
      shell(carbon, [
        [0.864, -0.026],
        [0.83, -0.024],
        [0.806, -0.032]
      ])
      for (const a of range(18, 0, tau).slice(1))
        m.patch(
          'trim',
          [
            [pipe(a, 0.951, -0.009), pipe(a + 0.063, 0.951, -0.009)],
            [pipe(a, 0.871, -0.023), pipe(a + 0.063, 0.871, -0.023)]
          ],
          carbon
        )
    }
  }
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
  sidePanels(m, s, detailed)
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
  decal: 'seven',
  stripes: [
    [0.019, 0.086],
    [0.105, 0.115]
  ],
  outlet
}

function sidePanels(m, s, detailed) {
  const edge = z => section(z, s, shell, m.trike)
  const door = (z, h, out = 0) => {
    const r = edge(z)
    return doorPoint(r, (r.h - h) / (r.h - r.bottom), out)
  }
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
    [-0.769, -0.839],
    [0.58, 0.657]
  ]) {
    const w = profile(cabin, z)[2]
    const top = range(detailed ? 14 : 6, w - 0.007, 0.998)
    m.patch(
      'trim',
      top.map(x =>
        [-0.003, 0.003].map(d => {
          const s0 = z + ((b - z) * (x - w)) / (0.998 - w) + d
          return deck(s, x * edge(s0).w, s0, 0.004)
        })
      ),
      deep
    )
    const seam = range(detailed ? 14 : 5)
    m.patch(
      'trim',
      seam.map(t =>
        [-0.003, 0.003].map(d => {
          const at =
            b + d + Math.sign(z) * 0.036 * sin(t * Math.PI) - smoothstep(t, 0.7, 1) * Math.sign(z) * 0.052
          return door(at, mix(edge(at).h + 0.038, 0.235, t), 0.006)
        })
      ),
      deep
    )
  }
  m.patch(
    'trim',
    range(detailed ? 17 : 8, -0.785, 0.61).map(z => [door(z, 0.236, 0.008), door(z, 0.229, 0.008)]),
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
  const shield = range(10, -0.918, -0.732).map(z => {
    const h = smoothstep(z, -0.925, -0.721)
    return [0.008, 0.014].map(x => door(z, 0.35 + 0.032 * h + x, 0.004))
  })
  m.patch('trim', shield, silver)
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

// Five paddle spokes with a milled cheek, crescent-shaped shoulders
// on the outer rim and dark recessed webs toward the hub.
function spokes(m, polar, traffic) {
  const dense = !traffic
  for (let i = 0; i < 5; i++) {
    const rotation = (i * tau) / 5
    const path = [
      [0.05, -0.025, 0.025, 0.44],
      [0.083, -0.012, 0.023, 0.405],
      [0.128, 0.003, 0.057, 0.268],
      [0.185, 0.006, 0.109, 0.189],
      [0.24, 0.003, 0.169, 0.18],
      [0.272, -0.001, 0.184, 0.232],
      [0.284, -0.007, 0.184, 0.276]
    ]
    const rows = (dense ? loft(path, 2) : traffic === 'near' ? path : [path[0], path[3], path.at(-1)]).map(
      ([r, x, t, w]) => {
        const p = (q, z) => polar(x + z, r, rotation + t + w * q)
        return [
          p(-1.114, -0.026),
          p(-1, -0.005),
          p(-0.918, 0.001),
          p(-0.56, 0.003),
          p(0.61, 0.002),
          p(0.945, 0),
          p(1, -0.003),
          p(1.082, -0.026)
        ]
      }
    )
    if (dense) {
      m.rim(
        rows.map(r => r.slice(0, 2)),
        deep,
        0.18
      )
      m.rim(
        rows.map(r => r.slice(1, 4)),
        silver,
        1.1
      )
      m.rim(
        rows.map(r => r.slice(3, 5)),
        0x353e49,
        0.5
      )
      m.rim(
        rows.map(r => r.slice(4, 7)),
        0x8e9eaa,
        0.83
      )
      m.rim(
        rows.map(r => r.slice(6)),
        deep,
        0.18
      )
    } else {
      if (traffic === 'near')
        m.rim(
          rows.map(r => [r[1], r[3]]),
          silver,
          1.11
        )
      m.rim(
        rows.map(r => [r[traffic === 'near' ? 3 : 1], r[6]]),
        0x555b66,
        0.72
      )
    }
  }
}
