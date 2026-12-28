import { lensTint, black, carbon, deep, steel, silver, range, mix, loft, tau } from './car-curves.js'
import { pinch, edge, closeEnds, crest } from './car-volt-rails.js'

const { sin, cos, PI, abs } = Math

function jewelled(m, path, detail) {
  m.patch(
    'lamp',
    path.map(([a, b]) => {
      const p = (u, r) => {
        const v = edge(a, b, u)
        v[2] += r
        return v
      }
      return detail ? [a, p(0.25, 0.004), p(0.5, 0.007), p(0.75, 0.004), b] : [a, b]
    })
  )
  if (detail)
    m.patch(
      'canopy',
      path.map(([a, b]) => {
        const v = edge(a, b, 0.5)
        v[2] += 0.018
        return [[a[0], a[1] - 0.002, a[2] + 0.008], v, [b[0], b[1] + 0.002, b[2] + 0.008]]
      }),
      lensTint
    )
}

// The outboard sections curl into deep black air curtains behind the
// wheels. All guides share the same plane as the glass crossbar, then
// roll around the corner with the panel during final shaping.
const depth = x => 2.311 + 0.015 * x ** 2 - 0.054 * pinch(x, 0.82, 0.993) ** 2
export function stern(m, s, fine, last) {
  const p = (x, y, z) => [s * x, y, z]
  const stops = [
    // x, shoulder, lens top, lens bottom, waist, kick, valance
    [0,     0.997, 0.938, 0.727, 0.642, 0.441, 0.369],
    [0.179, 0.992, 0.937, 0.726, 0.641, 0.441, 0.373],
    [0.234, 0.989, 0.936, 0.725, 0.638, 0.441, 0.375],
    [0.294, 0.987, 0.934, 0.724, 0.621, 0.443, 0.378],
    [0.394, 0.986, 0.931, 0.721, 0.618, 0.449, 0.389],
    [0.496, 0.984, 0.930, 0.718, 0.615, 0.469, 0.412],
    [0.627, 0.979, 0.924, 0.714, 0.612, 0.482, 0.431],
    [0.726, 0.976, 0.921, 0.707, 0.607, 0.498, 0.432],
    [0.788, 0.971, 0.916, 0.69,  0.582, 0.507, 0.422],
    [0.852, 0.962, 0.909, 0.682, 0.57,  0.517, 0.392],
    [0.908, 0.944, 0.898, 0.692, 0.601, 0.487, 0.323],
    [0.952, 0.916, 0.867, 0.716, 0.624, 0.459, 0.274],
    [0.978, 0.844, 0.818, 0.72,  0.635, 0.447, 0.256],
    [0.993, 0.73,  0.719, 0.694, 0.625, 0.429, 0.245]
  ]
  const n = fine ? 3 : 1
  const rows = loft(stops, n).map(([x, h, top, low, waist, step, valance]) => {
    const z = depth(x),
      center = 1 - pinch(x, 0.228, 0.427),
      vent = pinch(x, 0.703, 0.796) * (1 - pinch(x, 0.851, 0.938)),
      flare = pinch(x, 0.729, 0.938)
    // Return the outer cheek around the deck in plan view. The
    // tuck under the lamps otherwise pulls its bottom through the side.
    const turn = pinch(x, 0.887, 0.993) ** 2
    const v = (y, shift = 0) => {
      const tuck = pinch(y, 0.284, 0.507) * pinch(0.686 - y, 0, 0.147)
      return p(x, y, z + shift + turn * (0.045 + 0.026 * tuck))
    }
    return [
      v(h, -0.052),
      v(mix(h, top, 0.178), 0.003),
      v(top + 0.007, 0.018),
      v(top, 0.014),
      v(top - 0.007, -0.016),
      v(mix(top, low, 0.788), -0.002),
      v(low, 0.005),
      v(low - 0.01, 0.011),
      v(low - 0.019, 0.008),
      v(waist, -0.007 - 0.052 * vent),
      v(mix(waist, step, 0.14), -0.003 - 0.053 * center - 0.073 * vent),
      v(mix(waist, step, 0.86), 0.003 - 0.055 * center - 0.048 * vent),
      v(step, 0.006 - 0.042 * center),
      v(step - 0.016, 0.028 + 0.004 * flare),
      v(mix(step, valance, 0.728), 0.04 + 0.008 * flare),
      v(valance, 0.036 + 0.008 * flare),
      v(valance - 0.021, 0.017),
      v(valance - 0.031, -0.009),
      v(mix(valance, 0.134, 0.587), -0.026),
      v(0.144, 0.013),
      v(0.127, 0.023),
      v(0.107, 0.005),
      v(0.115, -0.297)
    ]
  })
  // Fold the two walls of the brake outlet inward as they approach
  // the valance. The inner two rails recess to leave space for slats.
  for (const row of rows) {
    const x = abs(row[8][0])
    const left = pinch(x, 0.498, 0.726) * (1 - pinch(x, 0.726, 0.908))
    const right = pinch(x, 0.726, 0.908) * (1 - pinch(x, 0.908, 0.977))
    const delta = s * (0.083 * left - 0.016 * right)
    for (const [index, t] of [[9, 0.41], [10, 0.57], [11, 0.932], [12, 1], [13, 1], [14, 0.74], [15, 0.3]]) {
      row[index][0] += t * delta
    }
  }
  const strip = closeEnds(m, last, fine, rows, 16)
  strip('paint', 0, 3)
  strip('trim', 3, 4, black)
  const mask = rows.slice(0, 12 * n + 1)
  strip('glass', 4, 7, carbon, mask)
  strip('trim', 7, 8, 0x515762, mask)
  strip('paint', 4, 8, carbon, rows.slice(12 * n))
  strip('paint', 8, 10, carbon, rows.slice(0, 7 * n + 1))
  strip('paint', 8, 10, carbon, rows.slice(10 * n))
  strip('trim', 8, 10, black, rows.slice(7 * n, 10 * n + 1))
  strip('trim', 10, 12, deep, rows.slice(0, 2 * n + 1))
  strip('paint', 10, 12, carbon, rows.slice(2 * n, 7 * n + 1))
  strip('trim', 10, 12, black, rows.slice(7 * n, 10 * n + 1))
  strip('paint', 10, 12, carbon, rows.slice(10 * n))
  strip('paint', 12, 16)
  strip('trim', 16, 19, black)
  strip('weave', 19, 22)
  tailLights(m, s, fine)
  foldedLip(m, s, fine)
  if (fine) {
    crest(m, s, 0.843, x => depth(x) + 0.004, 1)
    if (s > 0) lettering(m, depth)
    // Join the actual rim rails of the two curved outlet returns.
    const slats = rows.slice(7 * n, 10 * n + 1)
    const at = (row, t) => {
      const y = mix(row[8][1], row[12][1], t)
      let j = 8
      while (j < 11 && row[j + 1][1] > y) j++
      const a = row[j], b = row[j + 1]
      return edge(a, b, (y - a[1]) / (b[1] - a[1]))
    }
    for (const t of [0.115, 0.274, 0.433, 0.591, 0.749, 0.89]) {
      const a = at(slats[0], t), b = at(slats.at(-1), t)
      const inset = 0.012 * pinch(t, 0.512, 0.826)
      const slat = range(6).map(u => {
        const [x, y, z] = edge(a, b, u)
        const q = (h, d) => [x, y + h, z + d - inset + 0.017 * sin(u * PI)]
        return [q(0.006, -0.033), q(0.004, -0.009), q(0.001, -0.006), q(-0.004, -0.026)]
      })
      m.patch('trim', slat, 0x373f4c)
    }
    // Raised gasket and camera above the registration recess.
    for (const side of [-1, 1]) {
      const t = range(5, 0, 0.223)
      m.patch(
        'trim',
        t.map(x => [
          p(x, 0.533 + side * 0.076, 2.252),
          p(x, 0.533 + side * 0.079, 2.301),
          p(x, 0.533 + side * 0.072, 2.307),
          p(x, 0.533 + side * 0.064, 2.301)
        ]),
        carbon
      )
    }
    m.patch(
      'trim',
      [
        [p(0.213, 0.46, 2.302), p(0.224, 0.458, 2.307)],
        [p(0.213, 0.604, 2.302), p(0.224, 0.604, 2.307)]
      ],
      deep
    )
  }
  if (fine) {
    const ring = range(12, 0, tau)
    const cam = (t, r, d) => p(0.012 * cos(t) * r, 0.632 + 0.011 * sin(t) * r, 2.302 + d)
    if (s > 0) {
      m.patch(
        'trim',
        ring.map(t => [cam(t, 1.18, 0), cam(t, 1, 0.009), cam(t, 0.825, 0.013)]),
        carbon
      )
      m.patch(
        'glass',
        ring.map(t => [cam(t, 0.824, 0.012), cam(t, 0, 0.016)])
      )
    }
    m.patch('light', [
      [p(0.131, 0.611, 2.307), p(0.17, 0.611, 2.307)],
      [p(0.131, 0.614, 2.316), p(0.17, 0.614, 2.316)]
    ])
  }
  diffuser(m, s, fine)
}

// Satin, spaced NIVALE lettering milled into the glass bridge.
function lettering(m, depth) {
  const strokes = [
    [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1]
    ],
    [
      [0.5, 0],
      [0.5, 1]
    ],
    [
      [0, 1],
      [0.5, 0],
      [1, 1]
    ],
    [[0, 0], [0.5, 1], [1, 0], null, [0.234, 0.38], [0.77, 0.38]],
    [
      [0, 1],
      [0, 0],
      [1, 0]
    ],
    [[1, 0], [0, 0], [0, 1], [1, 1], null, [0, 0.5], [0.799, 0.5]]
  ]
  strokes.forEach((letter, i) => {
    const ox = (i - 2.5) * 0.098 - 0.022
    for (let j = 1; j < letter.length; j++) {
      const a = letter[j - 1],
        b = letter[j]
      if (!a || !b) continue
      const theta = Math.atan2(b[1] - a[1], b[0] - a[0])
      const rows = [a, b].map(([u, v]) => {
        const x = ox + 0.046 * u,
          y = 0.762 + 0.046 * v
        const point = (q, d) => {
          const px = x + q * sin(theta)
          return [px, y - q * cos(theta), depth(abs(px)) + d]
        }
        return [
          point(-0.004, -0.005),
          point(-0.0034, 0.009),
          point(0.002, 0.012),
          point(0.004, 0.009),
          point(0.004, -0.005)
        ]
      })
      m.patch('trim', rows, black)
      m.patch(
        'trim',
        rows.map(r => r.slice(1, 4).map(([x, y, z]) => [x, y, z + 0.001])),
        0xffffff
      )
    }
  })
}

// Split chevron guides. Two low bars turn sharply down at the outer
// edges. Each return describes the lip of the real air duct beneath it.
function tailLights(m, s, fine) {
  const p = (x, y, d) => [s * x, y, depth(x) + d]
  const primary = loft([
    // Guide centre and half-width along each local axis
    [0.093, 0.872, 0, 0.002],
    [0.156, 0.865, 0, 0.009],
    [0.319, 0.862, 0, 0.012],
    [0.459, 0.861, 0, 0.014],
    [0.582, 0.866, 0, 0.016],
    [0.749, 0.874, 0, 0.018],
    [0.866, 0.87, 0.003, 0.018],
    [0.915, 0.848, 0.01, 0.015],
    [0.936, 0.816, 0.017, 0.003],
    [0.933, 0.786, 0.018, -0.004],
    [0.909, 0.747, 0.016, -0.008],
    [0.854, 0.682, 0.009, -0.005],
    [0.826, 0.643, 0.002, -0.002]
  ], fine ? 3 : 1)
  const guide = rows => rows.map(([x, y, u, v]) => [p(x - u, y - v, 0.015), p(x + u, y + v, 0.015)])
  if (fine) {
    // A satin heat sink follows the return light into the corner scoop.
    // It descends past the glass, where the overhang leaves a shadow.
    m.patch(
      'trim',
      primary.slice(18).map(([x, y, u, v]) => [
        p(x - 1.52 * u, y - 1.52 * v, -0.043),
        p(x - 1.49 * u, y - 1.49 * v, 0.012),
        p(x, y, 0.013),
        p(x + 1.49 * u, y + 1.49 * v, 0.012),
        p(x + 1.52 * u, y + 1.52 * v, -0.043)
      ]),
      0x481324
    )
  }
  jewelled(m, guide(primary), fine)
  const low = loft([
    [0.333, 0.756, 0, 0.002],
    [0.391, 0.758, 0, 0.009],
    [0.563, 0.766, 0, 0.014],
    [0.728, 0.769, 0, 0.016],
    [0.818, 0.754, 0.008, 0.016],
    [0.86, 0.726, 0.009, 0.009],
    [0.877, 0.71, 0.002, 0.003]
  ], fine ? 3 : 1)
  jewelled(m, guide(low), fine)
  // A bank of tiny overlapping chamfered reflectors gives the strip
  // depth at close range. Traffic retains the stepped silhouette.
  const count = fine ? 14 : 7
  for (let j = 0; j < count; j++) {
    const t = (j + 0.47) / count
    const x = 0.432 + 0.428 * t,
      w = (0.253 + 0.046 * t) / count,
      drop = pinch(t, 0.756, 1) ** 2
    const scale = 0.006 + 0.027 * sin(t * PI * 0.919) ** 0.764
    const row = (t, d) => {
      const u = x - scale * t * 0.63,
        v = 0.816 + scale * t * 0.829 - 0.039 * drop
      return [p(u, v, d), p(u + w, v, d)]
    }
    if (fine) {
      m.patch('trim', [row(-1.061, 0.003), row(-1, 0.019), row(1, 0.011), row(1.177, 0.003)], 0x881321)
      m.patch('lamp', [row(-0.632, 0.02), row(0.18, 0.022), row(0.682, 0.016)])
    } else {
      m.patch('lamp', [row(-0.89, 0.02), row(0.79, 0.018)])
    }
  }
  if (!fine) return
  const crystal = range(20, 0.419, 0.912).map(x => {
    const r = pinch(x, 0.788, 0.912) ** 2
    return [
      p(x, 0.785 - 0.056 * r, 0.018),
      p(x, 0.82 - 0.05 * r, 0.032),
      p(x, 0.847 - 0.026 * r, 0.022)
    ]
  })
  m.patch('canopy', crystal, lensTint)
}

// A painted ducktail pivots inside a dark cassette spanning the boot.
// The shallow folded lip seats against it below all modular aero options.
function foldedLip(m, s, fine) {
  const ribs = range(fine ? 19 : 8, 0, 0.788).map(x => {
    const u = x / 0.788,
      v = u ** 3,
      z = 2.332 - 0.06 * v,
      y = 1.041 - 0.04 * v - 0.006 * sin(PI * u ** 2)
    const p = (h, d) => [s * x, y + h, z + d]
    return [
      p(-0.104, -0.242), p(-0.059, -0.204),
      p(-0.039, -0.156), p(-0.012, -0.057),
      p(0, -0.012), p(-0.003, 0.006),
      p(-0.014, 0.009), p(-0.022, 0.008),
      p(-0.037, -0.021), p(-0.068, -0.154)
    ]
  })
  const part = (mat, a, b, color) => m.patch(mat, ribs.map(row => row.slice(a, b + 1)), color)
  part('trim', 0, 2, black)
  part('paint', 2, 6)
  part('weave', 6, 9)
  const cap = ribs.at(-1)
  m.patch('trim', [cap, cap.map(() => cap[3])], black)
}

// Full-width diffuser rather than exhaust pipes. The bank centres
// account for the shared valance taper so the thrust plume lines up.
function diffuser(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  const rows = [
    [0, 0.212, 0.208, 0.163],
    [0.093, 0.223, 0.216, 0.168],
    [0.204, 0.24, 0.226, 0.163],
    [0.313, 0.274, 0.244, 0.159],
    [0.446, 0.295, 0.282, 0.148],
    [0.510, 0.321, 0.311, 0.172],
    [0.596, 0.339, 0.324, 0.193],
    [0.757, 0.351, 0.337, 0.2],
    [0.827, 0.327, 0.309, 0.202],
    [0.888, 0.269, 0.252, 0.208],
    [0.923, 0.229, 0.216, 0.206]
  ]
  const n = fine ? 2 : 1
  const duct = loft(rows, n).map(([x, h, top, low]) => {
    const z = 2.381 - 0.018 * x * x
    const v = (y, d) => p(x, y, z + d)
    return [
      v(h + 0.031, -0.119),
      v(h + 0.017, -0.028),
      v(h, 0),
      v(top, -0.005),
      v(top - 0.007, -0.027),
      v(low + 0.01, -0.037),
      v(low, -0.013),
      v(low - 0.019, -0.01),
      v(low - 0.036, -0.025),
      v(0.127, -0.122)
    ]
  })
  const bar = (mat, a, b, color) =>
    m.patch(mat, duct.map(row => row.slice(a, b + 1)), color)
  bar('weave', 0, 2)
  bar('trim', 2, 3, 0x697181)
  bar('trim', 3, 6, black)
  bar('weave', 6, 9)
  const end = duct.at(-1)
  m.patch('trim', [end, end.map(() => end[3])], carbon)
  for (const [x, y] of [[0.117, 0.198], [0.294, 0.249], [0.481, 0.285]]) {
    const path = [
      p(x, 0.146, 1.884),
      p(x, 0.088, 2.289),
      p(x + 0.011, 0.093, 2.407),
      p(x + 0.003, y - 0.019, 2.369),
      p(x, y, 2.286)
    ]
    m.solid('weave', path, [s * 0.021, 0.005, 0])
  }
  const guide = duct.slice(5 * n, 9 * n + 1).map((row, i) => {
    const [x, y, z] = edge(row[4], row[5], 0.49)
    const r = 0.006 * (1 - (i / (2 * n) - 1) ** 6)
    return [[x, y - r, z + 0.015], [x, y + r, z + 0.015]]
  })
  m.patch('blue', guide)
  if (fine) {
    const bank = duct.slice(5 * n, 9 * n + 1)
    for (const t of [0.281, 0.717]) {
      const vane = bank.map(row => {
        const [x, y, z] = edge(row[4], row[5], t)
        return [[x, y - 0.003, z + 0.011], [x, y + 0.003, z + 0.011], [x, y + 0.009, z + 0.001]]
      })
      m.patch('trim', vane, 0x424859)
    }
  }
  m.patch('lamp', [
    [p(0, 0.316, 2.32), p(0.099, 0.316, 2.32)],
    [p(0, 0.331, 2.32), p(0.104, 0.331, 2.32)]
  ])
}

// Final-space turn-in meets the bottom of the bumper behind the
// outboard air passages, leaving both exhaust banks clear.
export function apron(m, fine) {
  if (m.trike) return
  for (const s of [-1, 1]) {
    const rows = loft(
      [
        [1.813, 1.019, 0.273, 0.199],
        [1.858, 0.988, 0.251, 0.207],
        [1.933, 0.939, 0.227, 0.217],
        [2.016, 0.887, 0.203, 0.217],
        [2.082, 0.834, 0.193, 0.186],
        [2.131, 0.756, 0.191, 0.141],
        [2.162, 0.669, 0.182, 0.075],
        [2.184, 0.571, 0.181, 0.077],
        [2.189, 0.406, 0.168, 0.048]
      ],
      fine ? 2 : 1
    ).map(([z, x, y, h]) => {
      const p = (d, e) => [s * (x + d), y + e, z]
      return [
        [s * 0.322, 0.156, z],
        p(-0.092, -0.016),
        p(-0.038, -0.01),
        p(-0.008, 0.008),
        p(0, 0.031),
        p(-0.023, h * 0.622),
        p(-0.08, h)
      ]
    })
    m.patch(
      'trim',
      rows.map(r => r.slice(0, 3)),
      black
    )
    m.patch(
      'weave',
      rows.map(r => r.slice(2))
    )
    m.patch(
      'trim',
      rows.map(r => [r[0], r[6]]),
      black
    )
    for (const rim of [rows[0], rows.at(-1)]) m.patch('trim', [rim, rim.map(() => rim[1])], carbon)
    if (fine) {
      const accent = rows.slice(1, -5).map(r =>
        [0.136, 0.268].map(t => {
          const p = edge(r[4], r[5], t)
          p[0] += s * 0.002
          return p
        })
      )
      m.patch('trim', accent, steel)
    }
  }
}

// The deployed Sport option has two leaves. The painted lower section
// carries the mount. The upper carbon flap opens a slot above it, then
// folds down into the swept tips. Both sections follow the same stations.
function sportFoil(m, p, fine) {
  const ribs = loft([
    // span, height, trailing edge, chord, flap lift
    [0,     1.137, 2.205, 0.222, 0.031],
    [0.194, 1.132, 2.201, 0.223, 0.033],
    [0.452, 1.119, 2.183, 0.229, 0.036],
    [0.551, 1.117, 2.17,  0.231, 0.036],
    [0.676, 1.112, 2.141, 0.232, 0.034],
    [0.753, 1.117, 2.115, 0.235, 0.029],
    [0.826, 1.143, 2.089, 0.242, 0.014],
    [0.884, 1.185, 2.064, 0.248, 0.006],
    [0.924, 1.209, 2.052, 0.252, -0.002],
    [0.953, 1.215, 2.047, 0.244, -0.006]
  ], fine ? 2 : 1)
  const main = ribs.map(([x, y, z, chord]) => {
    const v = (h, d) => p(x, y + h, z + d)
    return [
      v(-0.021, -chord),
      v(-0.009, -chord + 0.016),
      v(-0.004, -chord + 0.059),
      v(0.002, -0.074),
      v(0.013, -0.006),
      v(0.011, 0.008),
      v(-0.008, 0.009),
      v(-0.031, -0.034),
      v(-0.039, -0.117),
      v(-0.031, -chord + 0.019),
      v(-0.021, -chord)
    ]
  })
  m.patch('paint', main.map(r => r.slice(1, 7)))
  m.patch('weave', main.map(r => r.slice(6).concat([r[1]])))
  const flap = ribs.map(([x, y, z, , gap]) => {
    const v = (h, d) => p(x, y + h + gap, z + d)
    const w = 1 - pinch(x, 0.533, 0.953)
    return [
      v(0.01, -0.069),
      v(0.018, -0.055),
      v(0.025, -0.011),
      v(0.044, 0.035 + 0.032 * w),
      v(0.036, 0.043 + 0.032 * w),
      v(0.012, -0.002),
      v(0.01, -0.069)
    ]
  })
  m.patch('weave', flap)
  for (const rib of [main.at(-1), flap.at(-1)]) {
    m.patch('trim', [rib, rib.map(() => rib[2])], deep)
  }
  // Two small webs under each half of the flap carry it across the
  // open section. The outboard end sits directly on the turnover.
  for (const i of [1, 4]) {
    const j = fine ? i * 2 : i
    const [x, y, z, , gap] = ribs[j]
    m.solid(
      'trim',
      [
        p(x, y - 0.004, z - 0.097),
        p(x, y + gap + 0.014, z - 0.059),
        p(x, y + gap + 0.021, z + 0.007),
        p(x, y - 0.007, z - 0.003)
      ],
      [0.013, 0, 0],
      carbon
    )
  }
  if (!fine) return
  const tip = main.slice(-7).map(row => [0.24, 0.68].map(t => {
    const [x, y, z] = edge(row[5], row[6], t)
    return [x, y, z + 0.002]
  }))
  m.patch('trim', tip, silver)
}

export function aero(m, id, fine) {
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    if (id === 'sport') {
      sportFoil(m, p, fine)
      // Paired blade links lift out of a flush cassette. Captive pins
      // join the links to the underside of the foil, with a bright shaft
      // between the stationary links and their darker rubber seals.
      for (const x of [0.451, 0.524]) {
        m.solid(
          'trim',
          [p(x, 0.931, 1.942), p(x, 1.097, 2.031), p(x, 1.099, 2.104), p(x, 0.931, 2.116)],
          [s * 0.025, 0, 0.006],
          deep
        )
      }
      if (fine) {
        m.solid(
          'trim',
          [p(0.438, 0.982, 1.935), p(0.564, 0.982, 1.935), p(0.564, 1.01, 2.141), p(0.438, 1.01, 2.141)],
          [0, -0.081, 0],
          black
        )
        const ring = range(12, 0, tau)
        const pin = (a, x, r) => p(x, 1.061 + r * sin(a), 2.077 + r * cos(a))
        m.patch(
          'trim',
          ring.map(q => [
            pin(q, 0.444, 0),
            pin(q, 0.444, 0.013),
            pin(q, 0.456, 0.017),
            pin(q, 0.545, 0.017),
            pin(q, 0.554, 0.015),
            pin(q, 0.554, 0)
          ]),
          steel
        )
        const ram = (t, k, d) => p(0.5 + 0.014 * k * cos(t), 0.97 + d, 2.025 + 0.014 * k * sin(t) + d * 0.304)
        m.patch(
          'trim',
          ring.map(t => [ram(t, 1.34, 0), ram(t, 1.46, 0.046), ram(t, 1.21, 0.059), ram(t, 1.071, 0.061)]),
          carbon
        )
        m.patch(
          'trim',
          ring.map(t => [ram(t, 0.944, 0.058), ram(t, 0.944, 0.122)]),
          silver
        )
      }
    }
    if (id === 'fin') {
      const path = range(fine ? 21 : 8).map(t => {
        const x = 0.754 + 0.198 * t
        const y = 1.483 - 0.564 * (1 - t) ** 0.84
        const z = 1.574 + 0.484 * t
        const length = 0.489 - 0.361 * t
        return [
          p(x - 0.008, y, z),
          p(x + 0.014, y, z),
          p(x + 0.029, y, z + 0.22 * length),
          p(x + 0.021, y, z + 0.91 * length),
          p(x, y, z + length),
          p(x - 0.009, y, z + length),
          p(x - 0.022, y, z + 0.612 * length),
          p(x - 0.008, y, z)
        ]
      })
      m.patch(
        'paint',
        path.map(r => r.slice(0, 4))
      )
      m.patch(
        'weave',
        path.map(r => r.slice(3))
      )
      m.patch(
        'lamp',
        path.map(r => r.slice(4, 6))
      )
      const tip = path.at(-1)
      m.patch('trim', [tip, tip.map(() => tip[2])], deep)
    }
  }
}
