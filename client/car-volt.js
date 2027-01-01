import {
  black,
  carbon,
  deep,
  steel,
  silver,
  range,
  profile,
  mix,
  section,
  doorPoint,
  deckRail,
  loft,
  tau
} from './car-curves.js'
import { interior, windscreenTrim } from './car-interior.js'
import { turbines } from './car-volt-wheels.js'
import { pinch, edge, hoodPoint } from './car-volt-rails.js'
import { stern, aero, apron } from './car-volt-tail.js'
import { bow } from './car-volt-face.js'

const { sin, cos, sqrt, PI, abs, max, min } = Math

// Nivale E. The crown sits over the front pair of seats, with a long
// continuous fall to a short upturned lip. High, sharply rolled shoulders
// leave a trough either side of the bonnet and the rear glazing.
const shape = [
  [-2.315, 0.904, 0.584, 0.632, 0.478],
  [-2.226, 0.963, 0.637, 0.703, 0.562],
  [-2.033, 1.001, 0.706, 0.784, 0.642],
  [-1.812, 1.021, 0.743, 0.853, 0.702],
  [-1.405, 1.039, 0.781, 0.894, 0.76],
  [-1.031, 1.012, 0.822, 0.872, 0.739],
  [-0.714, 0.989, 0.84, 0.863, 0.716],
  [-0.309, 0.966, 0.836, 0.866, 0.718],
  [0.177, 0.964, 0.839, 0.881, 0.743],
  [0.609, 0.987, 0.858, 0.918, 0.783],
  [0.969, 1.03, 0.893, 0.981, 0.82],
  [1.411, 1.067, 0.92, 1.034, 0.856],
  [1.686, 1.06, 0.936, 1.027, 0.838],
  [1.999, 1.034, 0.963, 0.995, 0.793],
  [2.13, 1.018, 0.98, 0.974, 0.76],
  [2.254, 0.993, 0.992, 0.954, 0.718]
]

shape.blade = true
shape.doorRelief = 1.07

// Crown, edge of the panoramic glass, window width and belt height.
const roof = [
  [-1.25, 0.788, 0.635, 0.851, 0.842],
  [-1.081, 0.896, 0.661, 0.855, 0.856],
  [-0.882, 1.019, 0.657, 0.854, 0.863],
  [-0.506, 1.245, 0.623, 0.84, 0.869],
  [-0.252, 1.353, 0.611, 0.825, 0.876],
  [-0.065, 1.404, 0.604, 0.816, 0.884],
  [0.153, 1.425, 0.598, 0.815, 0.896],
  [0.464, 1.415, 0.589, 0.815, 0.916],
  [0.781, 1.366, 0.581, 0.818, 0.955],
  [1.085, 1.284, 0.568, 0.826, 1.003],
  [1.361, 1.18, 0.566, 0.831, 1.031],
  [1.585, 1.078, 0.579, 0.833, 1.029],
  [1.811, 0.929, 0.597, 0.837, 1.012]
]

function cabin(m, s, fine) {
  const front = -0.267,
    back = 0.774
  function cross(z) {
    const [h, w, b, l] = profile(roof, z)
    const d = max(0.007, (h - l) * 0.129),
      at = (x, y) => [s * x, y, z]
    const low = at(b, l - 0.024)
    const e = h - 1.84 * d
    const seam = at(w + 0.103, e)
    return [
      at(0, h),
      at(w * 0.483, h - d * 0.129),
      at(w * 0.819, h - d * 0.48),
      at(w, h - d),
      at(w + 0.054, h - d * 1.25),
      at(w + 0.087, h - d * 1.56),
      seam,
      at(mix(w + 0.103, b, 0.34) + 0.01, mix(e, low[1], 0.31)),
      at(mix(w + 0.103, b, 0.756) + 0.003, mix(e, low[1], 0.72)),
      low
    ]
  }
  const screen = range(fine ? 17 : 6, -1.136, front).map(cross)
  const top = range(fine ? 13 : 5, front, back).map(cross)
  const hatch = range(fine ? 19 : 7, back, 1.811).map(cross)
  const body = screen.slice(0, -1).concat(top.slice(0, -1), hatch)
  const glass = rows => rows.map(r => loft(r.slice(0, 4), fine ? 3 : 1))
  if (s > 0) interior(m, roof, front, fine)
  windscreenTrim(m, s, screen, cross, front, fine)
  // The front edge seals against the curved bonnet around the wiper
  // pivots. Carry the black return into the paint at every sample.
  const base = glass([screen[0]])[0].map(p => {
    const x = abs(p[0])
    const z = p[2] - 0.061 + 0.052 * (x / 0.652) ** 2
    const lip = hoodPoint(m, s, x, z, fine)
    return [[lip[0], lip[1] - 0.016, z], [lip[0], lip[1] + 0.007, z + 0.006], [p[0], p[1] + 0.004, p[2]], p]
  })
  m.patch('trim', base, deep)
  m.patch('canopy', glass(screen))
  m.patch('glass', glass(top))
  m.patch('canopy', glass(hatch))
  // The glass wraps into the roof, with a deep sill inside the black
  // perimeter. Leave its centre clear into the rear passengers' area.
  m.patch(
    'trim',
    hatch.map(row => {
      const seal = edge(row[2], row[3], 0.857)
      return [[seal[0], seal[1] - 0.006, seal[2]], row[3], row[4]]
    }),
    deep
  )
  // A curved frit bridges the end of the screen to the deck. Its
  // trailing seal follows the same shoulder rails as the body shell.
  const seal = range(fine ? 17 : 6).map(u => {
    const x = 0.68 * u
    const z = 1.786 - 0.063 * u ** 4
    const y = profile(roof, z - 0.071)[0] - 0.016 * u ** 2
    const deck = (v, h) => {
      const [a, b] = hoodPoint(m, s, x, v, fine)
      return [a, b + h, v]
    }
    return [
      [s * x, y - 0.028, z - 0.093],
      [s * x, y + 0.007, z - 0.071],
      deck(z + 0.017, 0.01),
      deck(z + 0.035, 0.007),
      deck(z + 0.035, -0.014)
    ]
  })
  m.patch('glass', seal)
  // The rear cabin stretches past the shared safety tub. A fitted
  // parcel shelf keeps the painted boot out of the quarter windows.
  const shelf = range(fine ? 13 : 5, 0.477, 1.714).map(z => {
    const [h, w, b, l] = profile(roof, z)
    const [, y] = profile(shape, z)
    const at = (x, d) => [s * x, d, z]
    return [
      at(0, min(h - 0.032, y + 0.071)),
      at(0.431, min(h - 0.038, y + 0.084)),
      at(w + 0.02, min(h - 0.031, l + 0.013)),
      at(b - 0.063, l - 0.028),
      at(b - 0.036, l - 0.053)
    ]
  })
  m.patch('trim', shelf, deep)
  const cushion = range(fine ? 10 : 4, -1, 1).map(t => {
    const y = 1.085 + 0.016 * (1 - t ** 6)
    const p = (h, z) => [s * (0.357 + 0.122 * t), h, z]
    return [
      p(0.879, 0.71),
      p(y - 0.026, 0.701),
      p(y, 0.733),
      p(y - 0.008, 0.798),
      p(y - 0.039, 0.817),
      p(0.895, 0.849)
    ]
  })
  m.patch('trim', cushion, 0x353443)
  for (const edge of [cushion[0], cushion.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], black)
  if (fine) {
    m.patch(
      'trim',
      cushion.map(r => [r[3], edge(r[3], r[4], 0.124)].map(([x, y, z]) => [x, y + 0.001, z + 0.003])),
      0xb29666
    )
    // A slotted parcel shelf picks up the defroster below the glass.
    for (const z of range(6, 1.125, 1.302)) {
      const vent = range(8, 0.069, 0.451).map(x => {
        const y = profile(shape, z)[1] + 0.074 + 0.031 * x
        return [[s * x, y, z], [s * x, y + 0.004, z + 0.009]]
      })
      m.patch('trim', vent, steel)
    }
  }
  // Split the panoramic panel over the B post, then finish its rear
  // edge with an overhanging smoked visor above the stop-light prism.
  const span = (u, z, d) => {
    const row = glass([cross(z)])[0], k = u * (row.length - 1)
    const j = min(row.length - 2, Math.floor(k))
    const [x, y] = edge(row[j], row[j + 1], k - j)
    return [x, y + d, z]
  }
  for (const z of [front, 0.13]) {
    m.patch(
      'trim',
      [z - 0.012, z + 0.012].map(zz => glass([cross(zz)])[0].map(([x, y, d]) => [x, y + 0.005, d])),
      deep
    )
    if (fine)
      m.patch(
        'trim',
        [z - 0.003, z + 0.001].map(zz => glass([cross(zz)])[0].map(([x, y, d]) => [x, y + 0.006, d])),
        steel
      )
  }
  const cap = range(fine ? 17 : 8).map(u => {
    const z = back + 0.109 - 0.122 * u ** 4
    return [
      span(u, z - 0.154, -0.012),
      span(u, z - 0.101, 0.01),
      span(u, z - 0.014, 0.048),
      span(u, z, 0.047),
      span(u, z - 0.001, 0.036),
      span(u, z - 0.014, 0.03),
      span(u, z - 0.014, 0.006),
      span(u, z, -0.008)
    ]
  })
  m.patch('glass', cap.map(row => row.slice(0, 5)))
  m.patch('trim', cap.map(row => row.slice(4)), black)
  m.patch('trim', [cap.at(-1), cap.at(-1).map(() => cap.at(-1)[1])], black)
  const brake = range(fine ? 14 : 7, 0, 0.67).map(u => {
    const z = back + 0.109 - 0.122 * u ** 4
    const r = 1 - (u / 0.681) ** 14
    return [span(u, z, 0.019 - 0.011 * r),
      span(u, z + 0.004, 0.019),
      span(u, z, 0.019 + 0.011 * r)]
  })
  m.patch('lamp', brake)
  m.patch(
    'trim',
    body.map(r => [r[3], edge(r[3], r[4], 0.164)].map(([x, y, z]) => [x, y + 0.005, z])),
    black
  )
  m.patch(
    'glass',
    body.map(r => loft(r.slice(3, 7), fine ? 2 : 1)),
    carbon,
    true
  )
  // A narrow polished roof rail continues into a broad painted
  // buttress. The dark return below it forms a floating C pillar.
  const cut = z => pinch(z, 0.711, 1.387) ** 2.21
  const upper = body.map(r => {
    const z = r[0][2]
    const a = r[6], b = edge(a, r[9], cut(z))
    return [a, edge(a, b, 0.312 * pinch(z, 0.825, 1.242)), b, r[9]]
  })
  m.patch('glass', upper.map(row => row.slice(0, 2)))
  m.patch('paint', upper.map(row => row.slice(1, 3)))
  m.patch(
    'trim',
    body.filter(r => r[0][2] > -1).map(r => {
      const t = pinch(r[0][2], 1.136, 1.756)
      return [0.15, 0.52 + 0.463 * t].map(f => {
        const [x, y, z] = edge(r[4], r[5], f)
        return [x + s * 0.002, y + 0.003, z]
      })
    }),
    silver
  )
  // The rear quarter window ends before the fender. A mild curvature in
  // the middle carries a highlight continuously past the black B post.
  const windows = upper.filter(r => r[0][2] <= 1.387).map(r => r.slice(1))
  windows.push([null, cross(1.387)[9], cross(1.387)[9]])
  const sideGlass = ([, a, b], t, offset = 0) => {
    const [x, y, z] = edge(a, b, t)
    return [x + s * (offset + max(0, a[1] - b[1]) * 0.027 * sin(t * PI)), y, z]
  }
  m.patch(
    'canopy',
    windows.map(r => range(fine ? 5 : 2).map(t => sideGlass(r, t)))
  )
  const rear = windows.filter(row => row[1][2] >= 0.458)
  m.patch(
    'trim',
    rear.map(row => [
      sideGlass(row, 0.722, -0.137),
      sideGlass(row, 0.928, -0.074),
      sideGlass(row, 1, -0.006)
    ]),
    deep
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0, 0.004), sideGlass(row, 0.051, 0.004)]),
    black
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0.94, 0.005), sideGlass(row, 1, 0.005)]),
    black
  )
  m.patch(
    'trim',
    windows.map(row => [sideGlass(row, 0.988, 0.008), sideGlass(row, 1, 0.008)]),
    silver
  )
  for (const [z, run, width] of [
    [0.063, 0.062, 0.103],
    [0.899, 0.1, 0.038]
  ]) {
    const post = range(fine ? 6 : 2).map(t =>
      [0, width].map(off => {
        const v = z + run * (1 - t) + off
        const a = cross(v)
        return sideGlass([null, edge(a[6], a[9], cut(v)), a[9]], t, 0.006)
      })
    )
    m.patch('glass', post)
  }
  // Traces lie behind the rear pane.
  if (fine)
    for (const z of range(8, 0.955, 1.658)) {
      m.patch(
        'trim',
        [z, z + 0.003].map(d => glass([cross(d)])[0].map(([x, y, q]) => [x, y - 0.007, q])),
        0x896760
      )
    }
}

// Give the door pressing a knife-edge on top and a long concave return
// below it. Use the existing loft, so vinyl and stickers keep following
// the actual metal on a trike or a cheaper opponent mesh.
function shoulder(m, s, fine, skin) {
  const paint = m.batches.get('paint')
  const { offset, width } = paint.lofts.find(l => l.door === s)
  const depths = fine ? [0, 0.051, 0.089, 0.166, 0.382, 0.606, 0.836, 1] : [0, 0.066, 0.277, 0.628, 1]
  const widths = fine ? [0, 0.018, 0.015, 0.002, -0.003, -0.008, 0.007, 0] : [0, 0.017, 0, -0.005, 0]
  const stations = skin.map((row, j) => {
    const strength = pinch(row.z, -1.412, -0.906) * (1 - pinch(row.z, 0.891, 1.359))
    const arc = deckRail(row, fine)
    for (let i = 1; i < width; i++) {
      const v = mix(i / (width - 1), depths[i], strength)
      const point = doorPoint(row, v, widths[i] * strength)
      const index = (offset + j * width + i) * 3
      for (let k = 0; k < 3; k++) paint.points[index + k] = point[k]
      arc.push(point)
    }
    return arc
  })

  // Project trim along X onto both triangles of each affected quad.
  // A fitted curve alone can send a shut line through the crease at
  // the B post or leave a rear handle suspended above a coarse flank.
  return (z, y, out = 0.003) => {
    const j = skin.findIndex(r => r.z >= z)
    const a = stations[j - 1], b = stations[j]
    const f = pinch(z, skin[j - 1].z, skin[j].z)
    let last = edge(a.at(-1), b.at(-1), f)
    for (let k = a.length - 2; k >= 0; k--) {
      for (const v of [k + 1, k]) {
        const next = edge(a[k], b[v], f)
        if (next[1] >= y || next[1] < last[1]) {
          const h = pinch(y, last[1], max(last[1] + 0.00001, next[1]))
          return [mix(last[0], next[0], h) + s * out, mix(last[1], next[1], h) + 0.36 * out, z]
        }
        last = next
      }
    }
    return last
  }
}

function coachLines(m, s, fine, skin) {
  for (const [z, run, h] of [
    [-0.862, 0.079, 0.859],
    [0.107, 0.042, 0.901],
    [1.119, -0.241, 1.011]
  ]) {
    const sectionAt = t => {
      const y = mix(h, 0.245, t ** 1.47)
      const d = z + run * t ** 1.28 + 0.014 * sin(PI * t)
      const out = fine ? 0.005 : 0.008
      return [skin(d, y, out), skin(d + 0.011, y, out)]
    }
    // Refine where the seam crosses the two tightly spaced upper folds.
    const shut = [sectionAt(0)]
    const segment = (a, b, start, end, depth) => {
      if (depth) {
        const mid = (a + b) * 0.5
        const test = sectionAt(mid)
        const error = abs(test[0][0] - mix(start[0][0], end[0][0], 0.5))
        if (error > 0.0014) {
          segment(a, mid, start, test, depth - 1)
          segment(mid, b, test, end, depth - 1)
          return
        }
      }
      shut.push(end)
    }
    const n = fine ? 23 : 9
    for (let i = 1; i <= n; i++) {
      segment((i - 1) / n, i / n, shut.at(-1), sectionAt(i / n), fine ? 4 : 2)
    }
    m.patch('trim', shut, black)
  }

  // The four flush paddles have a dark touch slot and a polished top
  // edge. Their shapes echo the taper of the belt at the rear quarter.
  for (const [z, y, rise] of [[-0.067, 0.786, 0.005], [0.729, 0.843, 0.011]]) {
    const steps = range(fine ? 14 : 6, 0, PI).map(q => -cos(q))
    const p = (t, r, d) => {
      const v = (0.026 + 0.003 * t) * sqrt(max(0, 1 - t ** 8)) * r
      return skin(z + 0.111 * t - 0.44 * v, y + v + rise * t, d)
    }
    m.patch('trim', steps.map(t => [p(t, -1, 0.006), p(t, 1, 0.006)]), black)
    m.patch('paint', steps.map(t => [p(t, -0.37, 0.008), p(t, -0.1, 0.017), p(t, 0.59, 0.011)]))
    if (!fine) continue
    m.patch('trim', steps.map(t => [p(t, 0.59, 0.013), p(t, 0.72, 0.01)]), silver)
    m.patch('trim', steps.map(t => [p(t, -0.74, 0.008), p(t, -0.51, 0.011)]), carbon)
    m.patch('trim', [[p(0.531, -0.31, 0.018), p(0.536, 0.45, 0.014)],
      [p(0.546, -0.31, 0.018), p(0.551, 0.45, 0.014)]], deep)
  }

  // Thin, insulated mirror mounts and a recessed glass pane. The
  // outboard tip lifts toward the A pillar above the camera housing.
  const p = (x, y, z) => [s * x, y, z]
  const support = (x, y, z, w) => [
    p(x, y, z), p(x, y + 0.016, z + 0.009),
    p(x, y + 0.007, z + w), p(x, y - 0.013, z + w - 0.007), p(x, y, z)
  ]
  m.patch('trim', [
    support(0.817, 0.848, -0.869, 0.134),
    support(0.905, 0.899, -0.823, 0.096),
    support(0.962, 0.934, -0.801, 0.063),
    support(1.017, 0.949, -0.792, 0.049)
  ], deep)
  const mirror = (q, r, z, h = 0) => {
    const a = Math.sign(cos(q)) * abs(cos(q)) ** 0.791
    const b = Math.sign(sin(q)) * abs(sin(q)) ** 0.814
    return p(1.056 + 0.122 * r * a, 0.982 + 0.046 * r * b + 0.017 * a + h, z + 0.038 * a)
  }
  const rim = range(fine ? 20 : 8, 0, tau)
  m.patch('glass', rim.map(q => [
    mirror(q, 0, -0.861),
    mirror(q, 0.778, -0.828),
    mirror(q, 1, -0.769),
    mirror(q, 0.96, -0.694),
    mirror(q, 0.793, -0.691)
  ]))
  m.patch('trim', rim.map(q => [
    mirror(q, 0.799, -0.694), mirror(q, 0.742, -0.697), mirror(q, 0, -0.701)
  ]), 0x98a7b4)
  const cap = range(fine ? 15 : 5, 0.056, PI - 0.017)
  m.patch('paint', cap.map(q => [
    mirror(q, 0.158, -0.866),
    mirror(q, 0.887, -0.829, 0.005),
    mirror(q, 1.05, -0.759, 0.002),
    mirror(q, 0.992, -0.713)
  ]))
  if (fine) {
    const strip = range(10, 0, 1).map(t => {
      const a = t * 0.48 * PI
      const x = 1.042 + 0.131 * sin(a)
      const y = 0.98 + 0.017 * t
      const z = -0.861 + 0.105 * t ** 1.884
      return [p(x, y - 0.002, z), p(x, y + 0.002, z)]
    })
    m.patch('trim', strip, silver)
  }
}

// The painted battery box swells into a carbon ledge at each end. A
// brushed accent spans both doors and fades out before the wheel liner.
function sill(m, s, fine) {
  const strip = range(fine ? 19 : 9, -1, 1).map(t => {
    const z = 0.987 * t
    const row = section(z, s, m.body, m.trike)
    const p = (d, h) => [s * (row.w + d), h, z]
    const rise = 0.042 * t ** 4 + 0.017 * t ** 6
    const low = 0.114 + 0.026 * t ** 6
    const y = 0.234 + rise
    const v = (row.h - y) / (row.h - row.bottom)
    return [
      doorPoint(row, v - 0.067, -0.014),
      doorPoint(row, v - 0.049, 0.007),
      p(-0.037, y + 0.012),
      p(-0.018, y - 0.006),
      p(-0.012, y - 0.014),
      p(-0.009, y - 0.035),
      p(0.011, low + 0.06),
      p(0.021, low + 0.043),
      p(0.03, low + 0.026),
      p(0.023, low),
      p(-0.177, low + 0.012),
      p(-0.197, 0.188)
    ]
  })
  const seam = (mat, a, b, c) =>
    m.patch(
      mat,
      strip.map(r => r.slice(a, b + 1)),
      c,
      true
    )
  seam('paint', 0, 3)
  seam('trim', 3, 5, deep)
  seam('weave', 5, 11)
  for (const rim of [strip[0], strip.at(-1)]) m.patch('trim', [rim, rim.map(() => rim[3])], black)
  const line = range(fine ? 20 : 8, -1, 1).map(t => {
    const z = 0.919 * t
    const row = section(z, s, m.body, m.trike)
    const y = 0.17 + 0.038 * t ** 4
    const q = 0.015 * (1 - t ** 4)
    const p = (out, h) => [s * (row.w + out), y + h, z]
    return [p(0.008, -q), p(0.021, -q * 0.66), p(0.021, q * 0.04), p(0.01, q)]
  })
  m.patch('trim', line, steel)
  m.patch(
    'trim',
    line.map(r => r.slice(1, 3).map(([x, y, z]) => [x + s * 0.001, y, z])),
    silver
  )
}

function port(m, s, skin) {
  const sample = (t, r, d) => {
    const root = v => Math.sign(v) * abs(v) ** 0.48
    return skin(
      -0.939 + 0.091 * r * root(cos(t)) - 0.008 * sin(t),
      0.709 + 0.058 * r * root(sin(t)),
      d
    )
  }
  const ring = range(20, 0, tau)
  m.patch(
    'trim',
    ring.map(t => [sample(t, 1, 0.01), sample(t, 0.941, 0.01)]),
    deep
  )
  // A single hinged lid and a matching camera pod on the other fender.
  if (s > 0) {
    m.patch(
      'trim',
      range(8, -1, 1).map(t => [
        skin(-0.943 + 0.058 * t, 0.693, 0.014),
        skin(-0.943 + 0.058 * t, 0.701, 0.016)
      ]),
      steel
    )
  } else {
    m.patch(
      'glass',
      ring.map(t => [sample(t, 0.969, 0.008), sample(t, 0.881, 0.017), sample(t, 0, 0.019)])
    )
    m.patch(
      'trim',
      ring.map(t => [sample(t, 0.913, 0.014), sample(t, 0.866, 0.022)]),
      steel
    )
    const lens = (t, r, d) => skin(-0.979 + 0.022 * r * cos(t), 0.702 + 0.022 * r * sin(t), d)
    m.patch(
      'trim',
      ring.map(t => [lens(t, 1, 0.021), lens(t, 0.881, 0.025), lens(t, 0.701, 0.023)]),
      carbon
    )
    m.patch(
      'glass',
      ring.map(t => [lens(t, 0.701, 0.022), lens(t, 0, 0.026)])
    )
    m.patch(
      'light',
      range(8, -1, 1).map(t => [
        skin(-0.939 + 0.064 * t, 0.728, 0.019),
        skin(-0.939 + 0.064 * t, 0.736, 0.021)
      ])
    )
  }
}

export const volt = {
  profile: shape,
  roof,
  bow: 0.284,
  stern: 0.267,
  printHeight: 0.552,
  stripes: [
    [0.055, 0.083],
    [0.099, 0.107]
  ],
  outlet: {
    banks: [0.555],
    y: 0.317,
    z: 2.333,
    width: 2.12,
    height: 0.872,
    plate: [0.533, 2.302],
    glow: [0.82, 2.346]
  },
  // The front of each fin seats on the sloping part of the trike taper.
  trikeInset: { fin: 0.062 },
  decal: 'none',
  spokes: turbines,
  shadowWing: { sport: [1.166, 0.953, 0.223], fin: [1.483, 0.952, 0.268] },
  apron,
  body(m, s, detailed, skin) {
    cabin(m, s, detailed)
    sill(m, s, detailed)
    const door = shoulder(m, s, detailed, skin)
    coachLines(m, s, detailed, door)
    if (detailed) port(m, s, door)
    stern(m, s, detailed, skin.at(-1))
    bow(m, s, detailed, skin)
  },
  aero
}
