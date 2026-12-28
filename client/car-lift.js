// Raised undercarriage. The undertray, arch extensions and lamp housings
// all follow the sprung body. Corner links terminate on the four hubs.
import { axles, range, tau, deep, tire, silver, carbon, steel, black, mix } from './car-curves.js'
import { bracket, strutKit } from './lift-suspension.js'

const red = 0xd31a0e
const brass = 0xffb506
const satin = 0x73757b
const grey = 0x91a1b2
const { sin, cos } = Math

function ring(m, at, n, rows, tint) {
  m.patch(
    'trim',
    range(n, 0, tau).map(a => rows.map(([d, r]) => at(d, r * cos(a), r * sin(a)))),
    tint
  )
}

// Stay above the wheel through bump and full countersteer. The outer
// return grows widest above the tyre. At the leading edge the blade
// sweeps upwards and narrows towards the old sheet metal.
function flare(m, p, z, full) {
  const front = z < 0
  const sign = front ? -1 : 1
  const arc = range(full ? 22 : 10, 0, 1)
  const point = (t, x, y = 0) => {
    const q = 0.297 + t * 2.946
    const arch = sin(q)
    // Taper in the outside face towards the two bumper corners.
    const forward = Math.max(0, cos(q)),
      aft = Math.max(0, -cos(q))
    const edge = 0.091 * forward ** 4 + 0.021 * aft ** 2
    const cap = 1.311 - edge
    const u = (x - 0.914) / 0.577
    const inner = 0.791 + 0.136 * Math.max(0, arch)
    const yy = 0.519 + (0.551 + y) * arch + 0.012 * forward ** 4
    const dzBody = (0.526 + y) * cos(q)
    return p(mix(inner, cap, u), yy, z + sign * (dzBody + 0.043 * forward + 0.035 * forward ** 3))
  }
  const strip = (name, points, tint = carbon, ts = arc) => {
    const rows = ts.map(t => points.map(a => point(t, ...a)))
    m.patch(name, rows, tint)
    return rows
  }
  const shell = full
    ? [
        [0.924, 0.063],
        [1.153, 0.065],
        [1.404, 0.033],
        [1.462, 0.017],
        [1.492, -0.023],
        [1.48, -0.036],
        [1.451, -0.038],
        [1.245, -0.015],
        [0.942, 0.024]
      ]
    : [
        [0.922, 0.067],
        [1.411, 0.036],
        [1.491, 0.001],
        [1.484, -0.032],
        [0.929, 0.024]
      ]
  const rows = strip('trim', shell, carbon)
  // A curved body-colour cap comes up to the metal seam at the crown.
  if (full)
    strip(
      'trim',
      [
        [0.919, 0.068],
        [1.061, 0.075],
        [1.151, 0.07],
        [1.339, 0.045],
        [1.397, 0.038]
      ],
      deep
    )
  else
    strip('paint', [
      [1.208, 0.058],
      [1.417, 0.036]
    ])
  const end = (r, tc) => {
    const center = point(tc, 1.239, 0.025)
    const list = [...r, r[0]]
    m.patch('trim', [list, list.map(() => center)], deep)
  }
  end(rows[0], 0)
  end(rows.at(-1), 1)
  if (full) {
    strip('paint', [
      [1.239, 0.062],
      [1.386, 0.047],
      [1.409, 0.039]
    ])
    strip(
      'trim',
      [
        [1.405, 0.041],
        [1.428, 0.032]
      ],
      satin
    )
    strip(
      'trim',
      [
        [1.472, -0.037],
        [1.454, -0.04],
        [1.382, -0.034]
      ],
      black
    )
    for (const t of [0.042, 0.25, 0.47, 0.684, 0.916]) {
      const at = (d, u, v) => {
        const a = point(t, 1.492 + d, -0.009)
        a[1] += u
        a[2] += v
        return a
      }
      ring(
        m,
        at,
        8,
        [
          [0, 0.014],
          [0.004, 0.013],
          [0.004, 0.006]
        ],
        deep
      )
      ring(
        m,
        at,
        6,
        [
          [0.004, 0.008],
          [0.008, 0.007],
          [0.008, 0]
        ],
        silver
      )
    }
    // Oblique reliefs at both ends give the fender a folded metal return.
    for (const t of [0.063, 0.099, 0.135]) {
      const slot = (u, d) => point(t + u + 0.008 * d, 1.426 + 0.042 * d, 0.033 - 0.015 * d)
      m.patch(
        'trim',
        [
          [slot(-0.012, 0), slot(-0.009, 1)],
          [slot(0.012, 0), slot(0.009, 1)]
        ],
        black
      )
    }
  }
  if (!front) {
    const marker = range(full ? 4 : 1, 0.048, 0.086)
    strip(
      'trim',
      [
        [1.388, 0.054],
        [1.451, 0.039],
        [1.489, 0.021]
      ],
      deep,
      marker
    )
    strip(
      'trim',
      [
        [1.398, 0.055],
        [1.464, 0.042]
      ],
      red,
      full ? marker.slice(0, -1) : marker
    )
  } else {
    // Black liner returned under the leading edge. A small marker wraps
    // around the corner, visible from both the side and the road ahead.
    const corner = point(0, 1.399, 0.014)
    const cap = (w, h, d) => p(Math.abs(corner[0]) + w, corner[1] + h, corner[2] - d)
    m.patch(
      'trim',
      [
        [cap(-0.165, 0.016, 0.016), cap(-0.17, -0.034, 0.014)],
        [cap(-0.027, -0.001, 0.019), cap(-0.038, -0.055, 0.016)],
        [cap(0.057, -0.018, 0.002), cap(0.041, -0.058, 0.001)]
      ],
      deep
    )
    m.patch(
      'trim',
      [
        [cap(-0.146, 0.004, 0.019), cap(-0.146, -0.02, 0.02)],
        [cap(-0.023, -0.012, 0.022), cap(-0.024, -0.037, 0.023)]
      ],
      brass
    )
  }
  // Return around the underside of the new arch and into the stock sill.
  // A dark splash wall keeps the old arch return behind the new liner.
  // The cutout at the inboard face exposes the top of the damper.

  const wall = (d, y) => {
    const outer = Math.min(1, Math.max(0, Math.abs(d) - 0.344) / 0.156)
    const top = Math.min(1, Math.max(0, y - 0.75) / 0.211)
    const w = front
      ? 0.803 + 0.049 * top + 0.095 * outer ** 2 + 0.017 * outer
      : 0.924 - 0.021 * top + 0.011 * outer ** 2
    return p(w, y, z + sign * d)
  }
  const lip = [
    [0.566, 0.656],
    [0.514, 0.743],
    [0.423, 0.905],
    [0.322, 0.99],
    [0.18, 1.041],
    [0, 1.059],
    [-0.177, 1.033],
    [-0.292, 0.959],
    [-0.414, 0.866],
    [-0.481, 0.703],
    [-0.514, 0.451]
  ]
  const base = [
    [0.519, 0.429],
    [0.477, 0.388],
    [0.359, 0.431],
    [0.286, 0.638],
    [0.161, 0.799],
    [0, 0.901],
    [-0.141, 0.816],
    [-0.257, 0.662],
    [-0.358, 0.454],
    [-0.416, 0.401],
    [-0.481, 0.397]
  ]
  const splash = lip.map(([d, y], i) => [wall(d, y), wall(...base[i])])
  m.patch('trim', splash, black)
  if (!front) {
    // Rear quarter returns curl into the black rubber mudguard.
    const crease = [
      [0.517, 0.428, 0.972],
      [0.503, 0.605, 0.973],
      [0.451, 0.722, 0.979],
      [0.399, 0.812, 0.978],
      [0.35, 0.905, 0.976],
      [0.266, 0.987, 0.971],
      [0.15, 1.036, 0.964]
    ]
    const returnAt = (d, y, w) => p(w, y, z + d)
    m.patch(
      'trim',
      crease.map(([d, y, w]) => [
        returnAt(d - 0.081, y - 0.078, y > 0.98 ? 0.886 : 0.911),
        returnAt(d + 0.026, y, y > 0.98 ? 0.898 : 0.929),
        returnAt(d + 0.079, y + 0.054, w + 0.055),
        returnAt(d + 0.091, y + 0.066, w + 0.11)
      ]),
      black
    )
  }
  if (full) {
    // A pressed rib around the outer face. Keeps the tub dark behind
    // the fasteners and visible against the shoulder on full steering.
    m.patch(
      'trim',
      splash.map(([a, b]) => [
        a,
        p(mix(Math.abs(a[0]), Math.abs(b[0]), 0.23) + 0.009, mix(a[1], b[1], 0.22), mix(a[2], b[2], 0.22))
      ]),
      deep
    )
  }
  const liner = arc.map(t => [
    point(t, 1.255, -0.019),
    point(t, 0.974, -0.008),
    point(t, 0.804, -0.016),
    point(t, 0.674, -0.06)
  ])
  m.patch('trim', full ? liner : liner.map(row => [row[0], row.at(-1)]), black)
  if (front) {
    const endPlate = liner[0]
    m.patch(
      'trim',
      [
        endPlate,
        [p(1.134, 0.62, -1.999), p(0.971, 0.564, -2.021), p(0.868, 0.472, -2.025), p(0.753, 0.441, -1.987)]
      ],
      deep
    )
    const panel = [
      [p(1.049, 0.669, -2.008), p(0.971, 0.624, -2.032), p(0.931, 0.539, -2.034), p(0.861, 0.467, -2.021)],
      [p(0.924, 0.684, -2.066), p(0.899, 0.627, -2.087), p(0.878, 0.547, -2.11), p(0.871, 0.461, -2.12)],
      [p(0.835, 0.688, -2.106), p(0.828, 0.644, -2.151), p(0.825, 0.558, -2.163), p(0.793, 0.461, -2.211)]
    ]
    m.patch('trim', panel, deep)
    m.patch(
      'trim',
      [
        [p(0.978, 0.562, -2.022), p(0.96, 0.521, -2.014), p(0.904, 0.482, -2.006), p(0.844, 0.44, -2.007)],
        [p(0.884, 0.537, -2.125), p(0.88, 0.497, -2.129), p(0.854, 0.466, -2.151), p(0.803, 0.438, -2.157)]
      ],
      carbon
    )
    // The exposed outer rail drops from the original splitter into the
    // box section behind the skid, then rolls inboard before the tyre.
    const rail = [
      [p(0.839, 0.443, -2.281), p(0.876, 0.382, -2.273), p(0.831, 0.288, -2.229), p(0.767, 0.241, -2.124)],
      [p(0.934, 0.462, -2.172), p(0.938, 0.403, -2.168), p(0.916, 0.325, -2.127), p(0.853, 0.281, -2.052)],
      [p(0.949, 0.479, -2.011), p(0.95, 0.417, -2.018), p(0.923, 0.355, -2.034), p(0.841, 0.287, -2.028)],
      [p(0.836, 0.464, -1.922), p(0.818, 0.424, -1.921), p(0.823, 0.344, -1.946), p(0.76, 0.282, -1.937)]
    ]
    m.patch('trim', rail, carbon)
    m.patch(
      'trim',
      rail.map(row => [row[0], p(Math.abs(row[0][0]) - 0.169, row[0][1] + 0.041, row[0][2])]),
      deep
    )
    m.patch(
      'trim',
      rail.map(row => [row[3], p(Math.abs(row[3][0]) - 0.135, row[3][1] - 0.006, row[3][2])]),
      deep
    )
    if (full) {
      const railEdge = (x, y, z) => p(x + 0.009, y, z)
      m.patch(
        'trim',
        [
          [railEdge(0.876, 0.392, -2.27), railEdge(0.88, 0.377, -2.268)],
          [railEdge(0.938, 0.419, -2.168), railEdge(0.939, 0.403, -2.168)],
          [railEdge(0.95, 0.432, -2.018), railEdge(0.95, 0.414, -2.018)]
        ],
        steel
      )
      for (const z of [-2.131, -2.089, -2.047]) {
        m.patch(
          'trim',
          [
            [p(0.944, 0.388, z), p(0.946, 0.388, z + 0.021)],
            [p(0.928, 0.346, z + 0.022), p(0.926, 0.345, z + 0.036)]
          ],
          black
        )
      }
    }
  }
}

// Tucked high behind the rear tyres. The lower flap is swept backwards
// so travel of the rear wheel cannot catch the reinforced edge.
function mudguard(m, p, full) {
  const shape = [
    [0.257, 1.946, 1.252],
    [0.409, 1.956, 1.269],
    [0.586, 1.988, 1.255],
    [0.704, 1.994, 1.21]
  ]
  const at = ([h, z, w], u, d = 0) => p(mix(0.917, w, u), h + 0.011 * u, z - 0.018 * u + d)
  const grid = full ? [0, 0.09, 0.72, 0.956, 1] : [0, 1]
  m.patch(
    'trim',
    shape.map(r => grid.map(u => at(r, u))),
    tire
  )
  m.patch(
    'trim',
    shape.map(r => [at(r, 1), at(r, 1, -0.015), at(r, 0.92, -0.02)]),
    black
  )
  m.patch('paint', [
    [at(shape[0], 0.09, 0.003), at(shape[0], 0.949, 0.003)],
    [p(0.948, 0.296, 1.953), p(1.237, 0.311, 1.937)]
  ])
  if (!full) return
  m.patch(
    'trim',
    [
      [p(0.945, 0.324, 1.955), p(0.945, 0.334, 1.956)],
      [p(1.247, 0.34, 1.943), p(1.247, 0.351, 1.946)]
    ],
    steel
  )
  for (const x of [0.959, 1.092, 1.221]) {
    const at = (d, u, v) => p(x + u, 0.571 + v, 1.99 - (x - 0.93) * 0.06 + d)
    ring(
      m,
      at,
      6,
      [
        [0, 0.012],
        [0.006, 0.012],
        [0.006, 0]
      ],
      satin
    )
  }
  for (let n = 0; n < 3; n++) {
    const h = 0.441 + 0.022 * n
    m.patch(
      'trim',
      [
        [p(0.988, h, 1.964 + 0.003 * n), p(0.988, h + 0.011, 1.966 + 0.003 * n)],
        [p(1.205, h + 0.027, 1.955 + 0.003 * n), p(1.205, h + 0.038, 1.957 + 0.003 * n)]
      ],
      deep
    )
  }
}

// A continuous sill channel with a chamfered end and perforated step.
function step(m, p, full) {
  const sections = [
    [-0.826, 0.824, 0.879],
    [-0.683, 0.952, 1.035],
    [-0.504, 1.034, 1.101],
    [0.518, 1.034, 1.101],
    [0.674, 0.977, 1.055],
    [0.831, 0.86, 0.915]
  ]
  const rows = sections.map(([z, x, d]) =>
    full
      ? [
          p(0.803, 0.498, z),
          p(x, 0.462, z),
          p(d, 0.421, z),
          p(d, 0.368, z),
          p(x, 0.351, z),
          p(0.787, 0.354, z),
          p(0.803, 0.498, z)
        ]
      : [p(0.803, 0.498, z), p(d, 0.421, z), p(d, 0.368, z), p(0.787, 0.354, z)]
  )
  m.patch('trim', rows, deep)
  for (const row of [rows[0], rows.at(-1)])
    m.patch('trim', [row.slice(1), row.slice(1).map(() => row[0])], carbon)
  m.patch(
    'paint',
    sections.slice(1, -1).map(([z, x, d]) => [p(d + 0.003, 0.37, z), p(d + 0.003, 0.403, z)])
  )
  if (!full) return
  m.patch(
    'trim',
    sections.map(([z, x, d]) => [p(x, 0.458, z), p(d + 0.004, 0.432, z), p(d + 0.006, 0.411, z)]),
    steel
  )
  for (const z of range(13, -0.48, 0.48)) {
    m.patch(
      'trim',
      [
        [p(0.957, 0.472, z), p(1.024, 0.466, z + 0.009)],
        [p(0.957, 0.469, z + 0.03), p(1.024, 0.465, z + 0.046)]
      ],
      steel
    )
  }
}

// Construct all static parts once per detail level. The group origin
// offsets the cabin's lift so these dimensions are measured from the road.
export function liftKit(Panels, full) {
  const m = new Panels()
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    for (const z of axles) {
      flare(m, p, z, full)
      bracket(m, p, z, full)
    }
    undertray(m, p, full)
    mudguard(m, p, full)
    step(m, p, full)
    for (const k of [-1, 1]) tray(m, p, k, full)
  }
  return { skirt: m.geometry(), ...strutKit(Panels, full) }
}

// Full-length rails, skid runners and a pressed composite belly pan.
function undertray(m, p, full) {
  const chassis = [
    [-2.131, 0.69, 0.334],
    [-1.93, 0.687, 0.258],
    [-1.58, 0.65, 0.239],
    [-1.1, 0.646, 0.258],
    [-0.807, 0.759, 0.253],
    [0.807, 0.759, 0.253],
    [1.122, 0.646, 0.258],
    [1.581, 0.65, 0.239],
    [1.91, 0.687, 0.258],
    [2.071, 0.69, 0.334]
  ]
  const stations = full ? chassis : chassis.filter((_, i) => i < 2 || i === 4 || i === 5 || i >= 8)
  const side = stations.map(([z, x, y]) => [
    p(0, y, z),
    p(x - 0.066, y, z),
    p(x, y + 0.044, z),
    p(x, 0.444, z),
    p(x - 0.111, 0.497, z)
  ])
  m.patch('trim', side, black)
  if (!full) return
  const rail = stations.map(([z, x, y]) => [
    p(x - 0.118, y + 0.011, z),
    p(x - 0.108, y - 0.015, z),
    p(x - 0.047, y - 0.016, z),
    p(x + 0.006, y + 0.028, z),
    p(x + 0.013, y + 0.068, z),
    p(x - 0.021, y + 0.138, z)
  ])
  m.patch('trim', rail, carbon)
  for (const z of axles) {
    for (const d of [-1, 1]) {
      const a = z + 0.184 * d
      m.patch(
        'trim',
        [a - 0.031, a + 0.031].map(v => [
          p(0.25, 0.292, v),
          p(0.431, 0.294, v),
          p(0.5, 0.318, v),
          p(0.67, 0.31, v),
          p(0.694, 0.372, v),
          p(0.635, 0.42, v)
        ]),
        steel
      )
    }
  }
  const body = [
    [-1.101, 0.637],
    [-0.798, 0.762],
    [-0.602, 0.93],
    [0.601, 0.939],
    [0.824, 0.731],
    [1.113, 0.632]
  ]
  m.patch(
    'trim',
    body.map(([z, w]) => [p(0.55, 0.275, z), p(w, 0.312, z), p(w, 0.377, z), p(w - 0.04, 0.476, z)]),
    deep
  )
  for (const n of [0.168, 0.409]) {
    m.patch(
      'trim',
      [-1.721, -1.552, 1.552, 1.696].map(z => [
        p(n - 0.019, 0.261, z),
        p(n, 0.226, z),
        p(n + 0.04, 0.223, z),
        p(n + 0.054, 0.261, z)
      ]),
      carbon
    )
  }
}

// Pressed aluminium bash plates sit below the splitter. The bottom
// face is one folded sheet with three stiffening ribs on each side.
function tray(m, p, end, full) {
  const front = end < 0
  const nose = front ? 2.415 : 2.342
  const at = (x, y, d) => p(x, y, end * (nose - 0.156 * x * x - d))
  // Each line of the brake forms one crease in the folded sheet.
  const profile = [
    [0.474, 0.079, 0.838],
    [0.453, 0.037, 0.872],
    [0.428, 0.028, 0.884],
    [0.379, 0.035, 0.876],
    [0.37, 0.031, 0.869],
    [0.362, 0.021, 0.861],
    [0.355, 0.025, 0.865],
    [0.338, 0.016, 0.856],
    [0.314, 0.038, 0.837],
    [0.302, 0.052, 0.804],
    [0.219, 0.29, 0.722],
    [0.213, 0.379, 0.679],
    [0.228, 0.708, 0.652]
  ]
  const sample = (i, x) => {
    const [h, d, w] = profile[i]
    return at(x * w, h + 0.024 * x * x, d)
  }
  const edge = full ? [0, 0.247, 0.477, 0.643, 0.816, 1] : [0, 0.643, 1]
  const skin = profile.map((_, i) => edge.map(x => sample(i, x)))
  const surface = (color, a, b) => m.patch('trim', skin.slice(a, b + 1), color)
  if (full) {
    surface(black, 0, 3)
    surface(carbon, 3, 6)
    surface(steel, 6, 8)
    surface(grey, 8, 9)
    surface(satin, 9, 12)
  } else {
    m.patch('trim', [skin[0], skin[2], skin[6]], deep)
    m.patch('trim', [skin[6], skin[8], skin[10], skin[12]], satin)
  }
  // Closing the rolled lower edge prevents daylight through the skid.
  const outside = profile.map((_, i) => sample(i, 1))
  const seam = profile.map(([h, d, w]) => at(w - 0.028, h + 0.04, d + 0.041))
  const rear = profile.map(([h, d, w]) => at(w - 0.122, Math.max(0.413, h + 0.037), d + 0.138))
  if (full) {
    m.patch('trim', [outside, seam], steel)
    m.patch('trim', [seam, rear], deep)
  } else {
    const outline = rows => [0, 2, 6, 8, 10, 12].map(i => rows[i])
    m.patch('trim', [outline(outside), outline(rear)], deep)
  }
  if (full) {
    // Three narrow cooling slats sit ahead of the black valance.
    for (const h of [0.39, 0.412, 0.431]) {
      m.patch(
        'trim',
        [
          [at(0.024, h, 0.025), at(0.217, h, 0.019)],
          [at(0.027, h + 0.006, 0.023), at(0.211, h + 0.006, 0.02)]
        ],
        steel
      )
    }
  }
  const ramp = (x, t, k = 0) => at(x, 0.302 - 0.083 * t + 0.024 * (x / 0.764) ** 2, 0.052 + 0.238 * t - k)
  if (full)
    for (const x of [0.093, 0.289, 0.488]) {
      const rib = (t, w) => [
        ramp(x - w, t, 0.015),
        ramp(x - 0.76 * w, t, 0.028),
        ramp(x + 0.76 * w, t, 0.028),
        ramp(x + w, t, 0.015)
      ]
      m.patch('trim', [rib(0.074, 0.031), rib(0.274, 0.049), rib(0.813, 0.033), rib(0.923, 0.019)], steel)
      m.patch('trim', [rib(0.247, 0.036).slice(1, -1), rib(0.78, 0.023).slice(1, -1)], deep)
    }
  if (full)
    for (const x of [0.053, 0.218, 0.416, 0.703]) {
      const fast = (d, u, v) => at(x + u, 0.335 + 0.024 * (x / 0.85) ** 2 + v, 0.013 - d)
      ring(
        m,
        fast,
        6,
        [
          [0, 0.011],
          [0.004, 0.01],
          [0.004, 0]
        ],
        deep
      )
      ring(
        m,
        fast,
        6,
        [
          [0.004, 0.006],
          [0.008, 0.006],
          [0.008, 0]
        ],
        silver
      )
    }
  // Frame ends behind the valance cover any model-specific gap under
  // the lip. Rounded aluminium eyes stand out against the dark receiver.
  if (full)
    m.solid(
      'trim',
      [at(0.49, 0.293, 0.192), at(0.686, 0.295, 0.144), at(0.795, 0.428, 0.144), at(0.53, 0.432, 0.176)],
      [0, 0, -end * 0.205],
      black
    )
  const receiver = (x, h, d) => at(0.574 + x, 0.343 + h, d)
  m.patch(
    'trim',
    [
      [receiver(-0.088, -0.041, 0.016), receiver(0.088, -0.041, 0.016)],
      [receiver(-0.106, -0.022, 0.009), receiver(0.106, -0.022, 0.009)],
      [receiver(-0.097, 0.061, 0.01), receiver(0.097, 0.061, 0.01)],
      [receiver(-0.073, 0.082, 0.019), receiver(0.073, 0.082, 0.019)]
    ],
    deep
  )
  if (full) {
    const ringAt = (t, u, v) => receiver(0.048 * cos(t) + u, 0.036 * sin(t) + v, -0.046 - 0.006 * sin(t))
    m.patch(
      'trim',
      range(13, 0, tau).map(t =>
        range(5, 0, tau).map(q => {
          const v = 0.0125 * cos(q),
            point = ringAt(t, v * cos(t), v * sin(t))
          point[2] += end * 0.012 * sin(q)
          return point
        })
      ),
      red
    )
    m.solid(
      'trim',
      [
        receiver(-0.018, 0.025, -0.049),
        receiver(0.018, 0.025, -0.049),
        receiver(0.018, 0.067, 0.041),
        receiver(-0.018, 0.067, 0.041)
      ],
      [0, 0.013, 0],
      steel
    )
  } else {
    const at = (q, k) => receiver(0.049 * k * cos(q), 0.036 * k * sin(q), -0.018)
    m.patch(
      'trim',
      range(8, 0, tau).map(q => [at(q, 0.62), at(q, 1.24)]),
      red
    )
    m.patch(
      'trim',
      [
        [receiver(-0.016, 0.046, -0.019), receiver(0.016, 0.046, -0.019)],
        [receiver(-0.016, 0.067, 0.022), receiver(0.016, 0.067, 0.022)]
      ],
      steel
    )
  }
  m.patch(
    'trim',
    [
      [receiver(0.119, 0.025, 0.016), receiver(0.12, 0.048, 0.016)],
      [receiver(0.181, 0.025, 0.024), receiver(0.172, 0.05, 0.024)]
    ],
    front ? brass : red
  )

  if (!front) return
  // Six separate reflector cups with small driving lights tucked under
  // the original splitter. They never overlap a headlight or grille.
  const spot = (x, y, d) => at(x, y, -0.019 - d)
  const back = (h, d, t) =>
    [0.224, 0.258, 0.475, 0.492].map((x, i) => spot(x, h + (i === 0 || i === 3 ? t : 0), d))
  if (full)
    m.patch(
      'trim',
      [
        back(0.336, -0.112, 0.014),
        back(0.336, 0.006, 0.014),
        back(0.358, 0.015, 0.007),
        back(0.424, 0.014, -0.01),
        back(0.439, 0.005, -0.009),
        back(0.44, -0.102, -0.009)
      ],
      deep
    )
  else
    m.patch('trim', [back(0.336, 0.006, 0.014), back(0.369, 0.014, 0.008), back(0.439, 0.005, -0.009)], deep)
  m.patch('trim', [back(0.348, 0.014, 0.009), back(0.354, 0.018, 0.006)], silver)
  for (const x of [0.279, 0.357, 0.436]) {
    const optic = (d, u, v) => spot(x + u, 0.389 + v, d)
    const n = full ? 12 : 6
    if (full) {
      ring(
        m,
        optic,
        n,
        [
          [0.012, 0.04],
          [0.026, 0.038],
          [0.028, 0.034]
        ],
        steel
      )
      ring(
        m,
        optic,
        n,
        [
          [0.028, 0.034],
          [0.02, 0.031],
          [0.019, 0.024]
        ],
        black
      )
      ring(
        m,
        optic,
        n,
        [
          [0.021, 0.031],
          [0.019, 0.021],
          [0.029, 0.015]
        ],
        grey
      )
    }
    const lens = full ? 0.015 : 0.028
    m.patch(
      full ? 'light' : 'trim',
      range(n, 0, tau).map(q => [lens, 0].map(r => optic(full ? 0.031 : 0.025, r * sin(q), r * cos(q)))),
      silver
    )
  }
}
