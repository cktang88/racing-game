import * as THREE from 'three'

// Cross sections in metres. The centre of the floor is the origin, nose at -Z.
const axles = [-1.405, 1.41]
const radius = 0.366
const body = [
  // Z, half width, centre height, shoulder, belt line
  [-2.315, 0.862, 0.458, 0.492, 0.363],
  [-2.21, 0.973, 0.508, 0.569, 0.41],
  [-1.96, 1.025, 0.573, 0.726, 0.52],
  [-1.68, 1.048, 0.638, 0.833, 0.632],
  [-1.4, 1.05, 0.691, 0.874, 0.688],
  [-1.02, 1.015, 0.738, 0.824, 0.612],
  [-0.68, 0.958, 0.768, 0.799, 0.577],
  [-0.06, 0.94, 0.779, 0.799, 0.594],
  [0.49, 0.966, 0.792, 0.842, 0.635],
  [0.91, 1.035, 0.806, 0.917, 0.68],
  [1.39, 1.072, 0.823, 0.966, 0.747],
  [1.77, 1.06, 0.862, 0.946, 0.727],
  [2.09, 1.031, 0.897, 0.931, 0.69],
  [2.254, 0.992, 0.908, 0.92, 0.653]
]

function profile(rows, z) {
  const i = Math.max(
    0,
    rows.findLastIndex((row) => row[0] < z)
  )
  const a = rows[i],
    b = rows[i + 1]
  const prev = rows[i - 1] || a,
    next = rows[i + 2] || b
  const dz = b[0] - a[0],
    t = (z - a[0]) / dz,
    s = 1 - t
  return a.slice(1).map((v, k) => {
    const j = k + 1
    const m = (dz * (b[j] - prev[j])) / (b[0] - prev[0])
    const n = (dz * (next[j] - v)) / (next[0] - a[0])
    return v * s * s * (1 + 2 * t) + b[j] * t * t * (1 + 2 * s) + s * t * (s * m - t * n)
  })
}

const mix = THREE.MathUtils.lerp
const tau = Math.PI * 2
const range = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
const deep = 0x10121a,
  carbon = 0x292b33,
  silver = 0xbbc6ce,
  steel = 0x555a63
const tire = 0x14151a,
  black = 0x050508

// Accumulate an indexed mesh per finish. Rows share normals within a patch,
// while seams, lips and machined edges get their own normal discontinuities.
class Panels {
  batches = new Map()

  constructor(power) {
    this.power = power
    this.stripes =
      power === 'pack'
        ? [
            [0.019, 0.161],
            [0.184, 0.198]
          ]
        : power === 'pursuit'
          ? [[0, 0.25]]
          : [
              [0.119, 0.175],
              [0.21, 0.245]
            ]
  }

  patch(finish, rows, color = carbon) {
    if (!this.batches.has(finish)) {
      this.batches.set(finish, { points: [], colors: [], faces: [] })
    }
    const { points, colors, faces } = this.batches.get(finish)
    const rgb = new THREE.Color(color)
    const stride = rows[0].length
    rows.forEach((row, j) =>
      row.forEach((p, i) => {
        const n = points.length / 3
        points.push(...p)
        if (finish === 'trim') colors.push(rgb.r, rgb.g, rgb.b)
        if (finish === 'paint') {
          // Diffuse occlusion below the belt line, including the wheel wells.
          const shade = Math.min(1, 0.39 + p[1] * 0.84)
          colors.push(shade, shade, shade)
        }
        if (i && j) faces.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1)
      })
    )
  }

  solid(finish, face, offset, color) {
    const back = face.map((p) => p.map((v, i) => v + offset[i]))
    for (let i = 0; i < face.length; i++) {
      const k = (i + 1) % face.length
      this.patch(
        finish,
        [
          [face[i], face[k]],
          [back[i], back[k]]
        ],
        color
      )
    }
    for (const ring of [face, back]) this.patch(finish, [ring.slice(1), ring.slice(1).map(() => ring[0])], color)
  }

  geometry() {
    const result = new Map()
    for (const [finish, { points, colors, faces }] of this.batches) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
      if (colors.length) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      g.setIndex(faces)
      g.computeVertexNormals()
      result.set(finish, g)
    }
    return result
  }
}

function wheelOpening(z) {
  const d = Math.min(...axles.map((a) => Math.abs(z - a)))
  if (d > 0.434) return 0.165
  if (d > 0.405) return mix(radius, 0.165, (d - 0.405) / 0.029)
  return radius + Math.sqrt(0.405 ** 2 - d * d)
}

function shell(m, side, detailed) {
  const zs = range(detailed ? 94 : 20, -2.315, 2.254)
  // Include the tangencies so the silhouette wraps tightly around the rubber.
  for (const a of axles)
    for (const d of [-0.435, -0.405, -0.379, -0.32, -0.21, 0, 0.21, 0.32, 0.379, 0.405, 0.435]) zs.push(a + d)
  zs.sort((a, b) => a - b)

  const sections = zs
    .filter((z, i) => i === 0 || z - zs[i - 1] > 0.006)
    .map((z) => {
      const [w, center, peak, belt] = profile(body, z)
      const bottom = wheelOpening(z)
      const h = Math.max(belt, bottom + 0.033) + Math.max(0, 0.06 - Math.abs(belt - bottom - 0.033)) ** 2 * 4
      const pt = (u, y) => [side * w * u, y, z]
      const arc = [
        pt(0, center),
        pt(0.26, center - 0.006),
        pt(0.54, mix(center, peak, 0.25)),
        pt(0.73, mix(center, peak, 0.81)),
        pt(0.84, peak),
        pt(0.904, peak - 0.012),
        pt(0.963, mix(peak, h, 0.29)),
        pt(0.992, mix(peak, h, 0.64)),
        pt(1, h)
      ]
      const sill = pt(1 - (0.066 * Math.max(0, 0.55 - bottom)) / 0.4, bottom)
      const wall = [pt(1, h), pt(0.992, mix(h, bottom, 0.31)), pt(0.968, mix(h, bottom, 0.69)), sill]
      return { arc, wall }
    })
  m.patch(
    'paint',
    sections.map((s) => s.arc)
  )
  m.patch(
    'paint',
    sections.map((s) => s.wall)
  )
  m.patch(
    'trim',
    sections.map(({ wall }) => {
      const [x, y, z] = wall.at(-1)
      return [
        [x, y, z],
        [x - side * 0.34, y, z]
      ]
    }),
    black
  )
  for (const a of axles) {
    m.patch(
      'trim',
      [-0.45, 0.45].map((d) => [
        [side * 0.71, 0.165, a + d],
        [side * 0.71, 0.801, a + d]
      ]),
      black
    )
    if (detailed) {
      for (const sign of [-1, 1]) {
        const z = a + 0.402 * sign
        m.patch(
          'trim',
          [
            [
              [side * 0.71, 0.164, z],
              [side * 0.71, radius, z]
            ],
            [
              [side * 0.98, 0.164, z],
              [side * 1.006, radius, z]
            ]
          ],
          black
        )
      }
      m.patch(
        'trim',
        range(11, -0.45, 0.45).map((angle) =>
          [0.157, 0.246].map((r) => [
            side * (a < 0 ? 1 : 1.022),
            radius + r * Math.sin(angle),
            a + r * Math.cos(angle)
          ])
        ),
        0xd72411
      )
    }
  }

  // Twin graphite speed stripes and narrow outriders, carried across the roof.
  const stripe = (a, b) =>
    m.patch(
      'glass',
      sections.map(({ arc }) =>
        [a, b].map((x) => [side * x, arc[0][1] - (0.006 * x) / Math.abs(arc[1][0]) + 0.003, arc[0][2]])
      )
    )
  m.stripes.forEach(([a, b]) => stripe(a, b))
  const skirt = range(18, -0.97, 0.98)
  m.patch(
    'trim',
    skirt.map((z) => {
      const w = profile(body, z)[0]
      const h = 0.193 + Math.max(0, z) ** 1.7 * 0.126
      return [
        [side * (w - 0.048), h + 0.032, z],
        [side * (w + 0.005), h, z],
        [side * (w + 0.037), 0.137, z]
      ]
    }),
    deep
  )
  m.patch(
    'trim',
    skirt.map((z) => {
      const w = profile(body, z)[0]
      return [
        [side * (w + 0.035), 0.137, z],
        [side * w * 0.88, 0.141, z]
      ]
    })
  )
  m.patch(
    'paint',
    skirt.map((z) => {
      const w = profile(body, z)[0]
      return [
        [side * (w + 0.04), 0.149, z],
        [side * (w + 0.039), 0.161, z]
      ]
    })
  )

  // Side intake and its forward-swept strake.
  const sidePt = (z, y, out = 0.006) => [side * (profile(body, z)[0] + out), y, z]
  if (detailed) {
    m.patch(
      'trim',
      [
        [sidePt(0.105, 0.645, -0.003), sidePt(0.128, 0.622)],
        [sidePt(0.302, 0.661), sidePt(0.282, 0.633)]
      ],
      deep
    )
    m.patch(
      'trim',
      [
        [sidePt(-0.87, 0.202), sidePt(-0.86, 0.204)],
        [sidePt(-0.806, 0.622), sidePt(-0.799, 0.622)]
      ],
      carbon
    )
    m.patch(
      'trim',
      [
        [sidePt(-0.947, 0.293), sidePt(-0.94, 0.249)],
        [sidePt(-0.866, 0.271), sidePt(-0.934, 0.239)]
      ],
      black
    )
  }
  m.patch(
    'trim',
    [
      [sidePt(0.12, 0.28), sidePt(0.18, 0.253)],
      [sidePt(0.49, 0.583), sidePt(0.55, 0.298)],
      [sidePt(0.82, 0.698), sidePt(0.72, 0.329)],
      [sidePt(0.91, 0.687), sidePt(0.76, 0.37)]
    ],
    black
  )
  m.patch('paint', [
    [sidePt(0.45, 0.299, 0.016), sidePt(0.56, 0.27, 0.03)],
    [sidePt(0.81, 0.71, 0.028), sidePt(0.922, 0.63, 0.034)],
    [sidePt(1.04, 0.75, 0.017), sidePt(1.05, 0.737, 0.018)]
  ])
  if (detailed)
    for (let i = 0; i < 3; i++) {
      m.patch(
        'trim',
        [
          [sidePt(0.49 - i * 0.055, 0.357 + i * 0.048, 0.012), sidePt(0.52 - i * 0.055, 0.35 + i * 0.048, 0.012)],
          [sidePt(0.71 + i * 0.016, 0.386 + i * 0.056, 0.017), sidePt(0.74 + i * 0.016, 0.378 + i * 0.056, 0.017)]
        ],
        steel
      )
    }
}

const cabin = [
  // Z, centre, roof width, waist width, waist height
  [-1.31, 0.686, 0.625, 0.742, 0.687],
  [-1.06, 0.827, 0.646, 0.778, 0.764],
  [-0.61, 1.1, 0.598, 0.79, 0.773],
  [-0.29, 1.241, 0.557, 0.787, 0.779],
  [0.14, 1.297, 0.535, 0.772, 0.786],
  [0.47, 1.284, 0.515, 0.766, 0.795],
  [0.88, 1.189, 0.502, 0.787, 0.814],
  [1.34, 1.002, 0.492, 0.795, 0.81],
  [1.79, 0.836, 0.492, 0.766, 0.822]
]

// An upright, broad-shouldered interceptor and a compact, low drift coupe.
const interceptorCabin = [
  [-1.31, 0.67, 0.633, 0.73, 0.676],
  [-0.98, 0.8, 0.662, 0.791, 0.774],
  [-0.55, 1.16, 0.652, 0.803, 0.789],
  [-0.29, 1.28, 0.635, 0.814, 0.799],
  [0.17, 1.305, 0.635, 0.814, 0.799],
  [0.55, 1.303, 0.63, 0.815, 0.811],
  [0.95, 1.227, 0.636, 0.821, 0.822],
  [1.43, 0.959, 0.659, 0.84, 0.806],
  [1.79, 0.83, 0.612, 0.85, 0.814]
]

const driftCabin = [
  [-1.31, 0.67, 0.692, 0.727, 0.67],
  [-0.97, 0.759, 0.615, 0.769, 0.748],
  [-0.58, 0.938, 0.589, 0.767, 0.76],
  [-0.21, 1.153, 0.549, 0.761, 0.771],
  [0.15, 1.222, 0.539, 0.763, 0.78],
  [0.54, 1.201, 0.53, 0.771, 0.79],
  [0.89, 1.084, 0.534, 0.796, 0.814],
  [1.25, 0.894, 0.56, 0.788, 0.806],
  [1.79, 0.802, 0.58, 0.767, 0.811]
]

function cockpit(m, side, detailed) {
  const shape = m.power === 'flow' ? driftCabin : m.power === 'pursuit' ? interceptorCabin : cabin
  function cross(z) {
    const [h, w, base, low] = profile(shape, z)
    const bend = (h - low) * 0.165
    const pt = (x, y) => [side * x, y, z]
    return [
      pt(0, h),
      pt(w * 0.59, h - bend * 0.18),
      pt(w * 0.86, h - bend * 0.5),
      pt(w, h - bend),
      pt(w + 0.046, h - 1.6 * bend),
      pt(mix(w, base, 0.76), mix(low, h, 0.35)),
      pt(base, low - 0.023)
    ]
  }
  const windscreen = range(detailed ? 19 : 6, -1.31, -0.26).map(cross)
  const roof = range(detailed ? 14 : 5, -0.26, 0.54).map(cross)
  const hatch = range(detailed ? 19 : 6, 0.54, 1.79).map(cross)
  m.patch(
    'glass',
    windscreen.map((r) => r.slice(0, 4))
  )
  m.patch(
    'glass',
    hatch.map((r) => r.slice(0, 4))
  )
  m.patch(
    'paint',
    windscreen.map((r) => r.slice(3, 5))
  )
  m.patch(
    'paint',
    roof.map((r) => r.slice(0, 5))
  )
  for (const [a, b] of m.stripes) {
    m.patch(
      'glass',
      roof.map((r) => [a, b].map((x) => [side * x, mix(r[0][1], r[1][1], x / Math.abs(r[1][0])) + 0.002, r[0][2]]))
    )
  }
  // The two surfaces share their window edge to eliminate depth fighting.
  const pillar = hatch.map((r) => {
    const cut = Math.min(1, (r[0][2] - 0.54) / 0.392)
    const point = r[4].map((x, i) => mix(x, r[6][i], cut))
    return [r[3], r[4], point]
  })
  m.patch('paint', pillar)
  const sideGlass = windscreen
    .slice(0, -1)
    .concat(roof)
    .map((r) => r.slice(4))
  for (let i = 1; i < pillar.length; i++) {
    const edge = pillar[i][2],
      base = hatch[i][6]
    sideGlass.push([edge, edge.map((v, k) => mix(v, base[k], 0.57)), base])
    if (edge[1] <= base[1]) break
  }
  m.patch('glass', sideGlass)
  // Side mirrors on short dark brackets.
  m.solid(
    'trim',
    [
      [0.7, 0.85, -0.68],
      [0.7, 0.878, -0.68],
      [1.023, 0.917, -0.72],
      [1.0, 0.862, -0.72]
    ].map(([x, y, z]) => [side * x, y, z]),
    [0, 0, 0.052],
    deep
  )
  m.patch(
    'paint',
    range(8, 0, Math.PI * 2).map((q) => [
      [side * 0.936, 0.924 + 0.042 * Math.sin(q), -0.687 + 0.082 * Math.cos(q)],
      [side * 1.072, 0.93 + 0.057 * Math.sin(q), -0.706 + 0.102 * Math.cos(q)],
      [side * 1.121, 0.95 + 0.026 * Math.sin(q), -0.69 + 0.061 * Math.cos(q)],
      [side * 1.129, 0.955, -0.69]
    ])
  )
  m.solid(
    'trim',
    [
      [0.956, 0.886, -0.612],
      [0.976, 0.972, -0.612],
      [1.105, 0.969, -0.612],
      [1.103, 0.914, -0.612]
    ].map(([x, y, z]) => [side * x, y, z]),
    [0, 0, 0.009],
    steel
  )
  if (detailed && m.power !== 'pursuit') {
    for (let i = 0; i < (m.power === 'flow' ? 3 : 5); i++) {
      const z = 0.94 + 0.143 * i,
        h = profile(shape, z)[0]
      m.patch(
        'trim',
        [
          [
            [0, h + 0.014, z],
            [0, h - 0.013, z + 0.097]
          ],
          [
            [side * 0.41, h - 0.011, z],
            [side * 0.405, h - 0.04, z + 0.097]
          ]
        ],
        carbon
      )
    }
  }
}

function rear(m, s, detailed) {
  const p = (x, y, z = 2.27) => [s * x, y, z]
  const band = (mat, rows, tint) =>
    m.patch(
      mat,
      rows.map(([x, top, bottom, z]) => [p(x, top, z), p(x, bottom, z)]),
      tint
    )
  // Clay surfacing closes the quarter panels. A recessed dark panel carries
  // the blade lights and mesh, framed by a painted aerodynamic blade.
  const [w, c, h, b] = profile(body, 2.254)
  const end = [
    [0, c],
    [0.26, c - 0.006],
    [0.54, mix(c, h, 0.25)],
    [0.73, mix(c, h, 0.81)],
    [0.84, h],
    [0.904, h - 0.012],
    [0.963, mix(h, b, 0.29)],
    [0.992, mix(h, b, 0.64)],
    [1, b]
  ]
  m.patch(
    'paint',
    end.map(([f, y]) => [p(w * f, y, 2.254), p(w * f, 0.657, 2.255), p(w * f * 0.944, 0.166, 2.254)])
  )
  band('glass', [
    [0, 0.846, 0.43],
    [0.36, 0.846, 0.42],
    [0.72, 0.871, 0.394],
    [0.915, 0.87, 0.36],
    [0.977, 0.8, 0.632, 2.265]
  ])
  band(
    'trim',
    [
      [0, 0.717, 0.39, 2.28],
      [0.37, 0.717, 0.39, 2.28],
      [0.76, 0.663, 0.35, 2.28],
      [0.914, 0.748, 0.475, 2.276]
    ],
    black
  )
  band(
    'trim',
    [
      [0, 0.866, 0.835, 2.294],
      [0.395, 0.865, 0.837, 2.294],
      [0.86, 0.887, 0.859, 2.289],
      [0.952, 0.872, 0.856, 2.266]
    ],
    deep
  )
  if (m.power === 'pack') {
    band('lamp', [
      [0, 0.786, 0.77, 2.292],
      [0.38, 0.783, 0.767, 2.292],
      [0.54, 0.806, 0.772, 2.292],
      [0.922, 0.827, 0.786, 2.287],
      [0.964, 0.813, 0.795, 2.279]
    ])
    band('lamp', [
      [0.53, 0.736, 0.723, 2.29],
      [0.811, 0.748, 0.717, 2.29],
      [0.938, 0.819, 0.789, 2.29]
    ])
  } else if (m.power === 'flow') {
    for (const x of [0.456, 0.742]) {
      const ring = (mat, r1, r2, col) =>
        m.patch(
          mat,
          range(detailed ? 28 : 10, 0, tau).map((q) =>
            [r1, r2].map((r) => p(x + Math.cos(q) * r, 0.751 + Math.sin(q) * r, 2.304))
          ),
          col
        )
      ring('trim', 0.127, 0.111, steel)
      ring('trim', 0.111, 0.091, black)
      ring('lamp', 0.091, 0.065)
      ring('trim', 0.065, 0, deep)
    }
  } else {
    band('lamp', [
      [0.08, 0.785, 0.757, 2.292],
      [0.951, 0.804, 0.779, 2.288]
    ])
    for (let i = 0; i < 5; i++) {
      const x = 0.469 + 0.094 * i
      m.patch('lamp', [
        [p(x, 0.734, 2.29), p(x + 0.066, 0.734, 2.29)],
        [p(x - 0.06, 0.658, 2.29), p(x, 0.658, 2.29)]
      ])
    }
  }
  band('lamp', [
    [0.946, 0.815, 0.793, 2.29],
    [0.983, 0.789, 0.764, 2.245],
    [1.028, 0.782, 0.77, 2.105]
  ])
  band('paint', [
    [0.22, 0.406, 0.342, 2.299],
    [0.7, 0.425, 0.36, 2.3],
    [0.91, 0.53, 0.383, 2.302],
    [0.983, 0.72, 0.42, 2.263]
  ])
  band(
    'trim',
    [
      [0, 0.423, 0.146, 2.297],
      [0.59, 0.421, 0.159, 2.297],
      [0.92, 0.351, 0.14, 2.298],
      [0.955, 0.387, 0.256, 2.26]
    ],
    deep
  )
  band(
    'trim',
    [
      [0, 0.287, 0.122, 2.313],
      [0.586, 0.277, 0.134, 2.313],
      [0.926, 0.203, 0.122, 2.317],
      [0.943, 0.289, 0.248, 2.295]
    ],
    carbon
  )
  band('paint', [
    [0, 0.141, 0.123, 2.322],
    [0.552, 0.15, 0.126, 2.322],
    [0.949, 0.168, 0.14, 2.322],
    [0.968, 0.385, 0.216, 2.257]
  ])
  m.patch(
    'trim',
    [
      [p(0.949, 0.14, 2.322), p(0.956, 0.385, 2.275)],
      [p(0.99, 0.163, 2.208), p(1.024, 0.309, 2.124)],
      [p(1.009, 0.165, 1.934), p(1.016, 0.21, 1.931)]
    ],
    deep
  )
  m.patch(
    'trim',
    [
      [p(0.91, 0.36, 2.3), p(0.949, 0.147, 2.319)],
      [p(0.974, 0.462, 2.274), p(0.977, 0.21, 2.255)]
    ],
    deep
  )
  band('lamp', [
    [0, 0.251, 0.224, 2.32],
    [0.098, 0.251, 0.224, 2.32]
  ])

  for (const x of [0.17, 0.346, 0.49, 0.85]) {
    m.solid(
      'trim',
      [p(x, 0.121, 2), p(x, 0.105, 2.37), p(x, 0.217, 2.37), p(x, 0.327, 2.27)],
      [s * 0.021, 0, 0],
      deep
    )
  }
  // Twin pairs of inset chrome exhaust pipes with rolled edges.
  for (const x of [0.637, 0.788]) {
    const tube = (rings, tint) =>
      m.patch(
        'trim',
        range(detailed ? 20 : 9, 0, tau).map((q) =>
          rings.map(([r, z]) => p(x + Math.cos(q) * r, 0.291 + Math.sin(q) * r, z))
        ),
        tint
      )
    tube(
      [
        [0.089, 2.303],
        [0.075, 2.346]
      ],
      deep
    )
    tube(
      [
        [0.075, 2.346],
        [0.073, 2.365],
        [0.063, 2.365],
        [0.062, 2.35]
      ],
      silver
    )
    tube(
      [
        [0.062, 2.35],
        [0.049, 2.32],
        [0, 2.319]
      ],
      black
    )
  }
  // Horizontal louvres showing in the negative space above the bumper.
  if (detailed) {
    for (let i = 0; i < 7; i++) {
      const y = 0.439 + i * 0.034
      band(
        'trim',
        [
          [0.212, y + 0.009, y, 2.283],
          [0.671, y + 0.009, y, 2.283],
          [0.897, y + 0.012, y + 0.005, 2.282]
        ],
        carbon
      )
    }
    for (let i = 0; i < 4 && m.power === 'pack'; i++) {
      const x = 0.555 + i * 0.061
      m.patch('lamp', [
        [p(x, 0.747, 2.293), p(x + 0.023, 0.747, 2.293)],
        [p(x + 0.019, 0.738, 2.293), p(x + 0.034, 0.738, 2.293)]
      ])
    }
  }
}

function interceptor(m, s) {
  const p = (x, y, z) => [s * x, y, z]
  // A long, kicked-up tail in place of the GT wing.
  m.patch(
    'paint',
    range(9).map((t) => {
      const x = t * 0.946,
        z = t * t * 0.052,
        y = t * t * 0.057
      return [p(x, 0.878, 1.983), p(x, 0.955 + y, 2.207 - z), p(x, 1.005 + y, 2.351 - z), p(x, 0.909, 2.277 - z)]
    })
  )
  m.patch(
    'trim',
    range(9).map((t) => [
      p(0.951 * t, 1.008 + t * t * 0.057, 2.357 - t * t * 0.052),
      p(0.951 * t, 0.976 + t * t * 0.057, 2.341 - t * t * 0.052)
    ]),
    deep
  )
  m.solid('trim', [p(0.948, 0.88, 1.983), p(0.948, 1.061, 2.301), p(0.948, 0.904, 2.246)], [s * 0.014, 0, 0], deep)
  const bar = (mat, x1, x2, h1, h2, c) =>
    m.solid(mat, [p(x1, h1, 0.005), p(x2, h1, 0.034), p(x2, h1, 0.184), p(x1, h1, 0.202)], [0, h2 - h1, 0], c)
  bar('trim', 0.292, 0.383, 1.211, 1.331, deep)
  bar('trim', 0, 0.532, 1.321, 1.347, black)
  bar('trim', 0, 0.535, 1.429, 1.448, deep)
  bar('trim', 0, 0.159, 1.347, 1.43, carbon)
  bar(s < 0 ? 'lamp' : 'blue', 0.161, 0.52, 1.347, 1.43)
  for (let i = 1; i < 6; i++) {
    const x = 0.156 + 0.06 * i
    m.patch(
      'trim',
      [
        [p(x, 1.347, 0.207), p(x + 0.009, 1.347, 0.207)],
        [p(x, 1.429, 0.207), p(x + 0.009, 1.429, 0.207)]
      ],
      deep
    )
  }
}

function driftKit(m, s, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  for (const z of axles) {
    // Riveted overfenders.
    const arch = (q, r, offset) => {
      const at = z + Math.cos(q) * r
      return p(profile(body, at)[0] + offset, radius + Math.sin(q) * r, at)
    }
    m.patch(
      'trim',
      range(detailed ? 34 : 15, 0, Math.PI).map((q) => [
        arch(q, 0.385, 0.041),
        arch(q, 0.419, 0.063),
        arch(q, 0.457, 0.045),
        arch(q, 0.486, -0.022)
      ]),
      deep
    )
    if (detailed)
      for (const a of range(7, 0.108, Math.PI - 0.108)) {
        m.patch(
          'trim',
          [-0.019, 0.019].map((d) => [arch(a + d, 0.429, 0.066), arch(a + d, 0.447, 0.063)]),
          silver
        )
      }
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.272 + 0.066 * i
    m.patch(
      'trim',
      [
        [p(0.92, y, -2.297), p(0.908, y + 0.013, -2.295)],
        [p(1.094, y + 0.057, -2.035), p(1.027, y + 0.073, -1.952)]
      ],
      black
    )
  }
}

function wing(m, s) {
  const big = m.power === 'flow'
  const lift = big ? 0.207 : 0
  const p = (x, y, z) => [s * x * (big ? 1.13 : 1), y + (y > 1 ? lift : 0), z]
  for (const [z, d] of [
    [1.805, 0.04],
    [2.053, 0.079]
  ]) {
    m.solid(
      'trim',
      [p(0.454, 0.85, z), p(0.454, 0.85, z + d), p(0.454, 1.134, 2.178), p(0.454, 1.134, 2.048)],
      [s * 0.041, 0, 0],
      deep
    )
  }
  m.patch(
    'trim',
    range(10).map((t) => {
      const y = 1.132 + 0.038 * t * t,
        z = 0.12 * t * t
      return [
        [1.935, 0.003],
        [1.959, 0.022],
        [2.074, 0.032],
        [2.266, 0.079],
        [2.279, 0.069],
        [2.28, 0.038],
        [2.047, -0.013],
        [1.935, 0.003]
      ].map(([d, h]) => p(t * 0.981, y + h, d - z))
    }),
    deep
  )
  m.patch(
    'paint',
    range(10).map((t) => {
      const y = 1.132 + 0.038 * t * t,
        z = 0.12 * t * t
      return [p(t * 0.981, y + 0.057, 2.281 - z), p(t * 0.981, y + 0.047, 2.282 - z)]
    })
  )
  const fin = [
    [1.847, 1.1],
    [1.798, 1.197],
    [1.862, 1.242],
    [2.218, 1.288],
    [2.219, 1.115],
    [2.134, 1.074]
  ]
  m.solid(
    'trim',
    fin.map(([z, y]) => p(0.976, y, z)),
    [s * 0.022, 0, 0],
    deep
  )
  m.patch('paint', [
    [p(1, 1.136, 1.827), p(1, 1.107, 1.842)],
    [p(1, 1.26, 2.218), p(1, 1.19, 2.218)]
  ])
  m.patch('paint', [
    [p(1, 1.101, 1.966), p(1, 1.092, 1.98)],
    [p(1, 1.166, 2.218), p(1, 1.146, 2.218)]
  ])
  if (big) {
    m.patch(
      'trim',
      [
        [p(0, 1.18, 1.915), p(0, 1.238, 2.123)],
        [p(0.979, 1.202, 1.85), p(0.979, 1.27, 2.124)]
      ],
      carbon
    )
    m.patch(
      'trim',
      [
        [p(0, 1.238, 2.123), p(0, 1.231, 2.128)],
        [p(0.979, 1.27, 2.124), p(0.979, 1.249, 2.129)]
      ],
      silver
    )
    for (const z of [1.971, 2.055, 2.139]) {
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
}

function nose(m, s) {
  const p = (x, y, z = -2.33) => [s * x, y, z]
  m.patch(
    'paint',
    [
      [0, 0.458],
      [0.22, 0.452],
      [0.464, 0.467],
      [0.724, 0.492],
      [0.788, 0.481],
      [0.862, 0.363]
    ].map(([x, y]) => [p(x, y, -2.315), p(x, 0.161, -2.316)])
  )
  m.patch(
    'trim',
    [
      [p(0, 0.41), p(0, 0.173)],
      [p(0.378, 0.364), p(0.466, 0.182)]
    ],
    black
  )
  m.patch(
    'trim',
    [
      [p(0.419, 0.373), p(0.524, 0.201)],
      [p(0.83, 0.418), p(0.79, 0.202)]
    ],
    deep
  )
  m.patch(
    'trim',
    [
      [p(0.519, 0.332), p(0.614, 0.246)],
      [p(0.776, 0.372), p(0.732, 0.246)]
    ],
    black
  )
  m.patch('glass', [
    [p(0.392, 0.466), p(0.42, 0.401)],
    [p(0.758, 0.546, -2.275), p(0.805, 0.435)],
    [p(0.922, 0.581, -2.16), p(0.936, 0.478, -2.241)],
    [p(0.954, 0.652, -2.032), p(0.974, 0.599, -2.038)]
  ])
  m.patch('light', [
    [p(0.428, 0.456, -2.337), p(0.475, 0.426, -2.337)],
    [p(0.782, 0.508, -2.299), p(0.794, 0.471, -2.322)],
    [p(0.931, 0.568, -2.194), p(0.944, 0.53, -2.213)],
    [p(0.956, 0.639, -2.083), p(0.96, 0.608, -2.08)]
  ])
  m.solid(
    'trim',
    [
      p(0, 0.164, -2.4),
      p(0.694, 0.164, -2.403),
      p(0.952, 0.161, -2.317),
      p(1.05, 0.175, -1.937),
      p(0, 0.164, -1.946)
    ],
    [0, -0.045, 0],
    deep
  )
}

// Build one wheel about local X. Its visible side faces +X.
function wheel(power) {
  const m = new Panels(power)
  const polar = (x, r, a) => [x, Math.sin(a) * r, Math.cos(a) * r]
  const lathe = (section, color) =>
    m.patch(
      'trim',
      range(37, 0, tau).map((a) => section.map(([x, r]) => polar(x, r, a))),
      color
    )
  lathe(
    [
      [-0.31, 0],
      [-0.31, 0.307],
      [-0.304, 0.354],
      [-0.276, radius],
      [-0.043, radius],
      [-0.016, 0.36],
      [0, 0.328],
      [0, 0.304],
      [-0.009, 0.28]
    ],
    tire
  )
  lathe(
    [
      [-0.004, 0.297],
      [0, 0.296],
      [0, 0.284],
      [-0.007, 0.28],
      [-0.074, 0.275],
      [-0.099, 0]
    ],
    deep
  )
  lathe(
    [
      [0.001, 0.288],
      [0.001, 0.283]
    ],
    silver
  )
  lathe(
    [
      [-0.067, 0.239],
      [-0.062, 0.236],
      [-0.062, 0.128]
    ],
    steel
  )
  for (const x of [-0.24, -0.19, -0.127, -0.067])
    lathe(
      [
        [x, radius + 0.001],
        [x + 0.008, radius + 0.001]
      ],
      black
    )
  lathe(
    [
      [-0.001, 0.331],
      [0.001, 0.328],
      [0.001, 0.323]
    ],
    carbon
  )
  lathe(
    [
      [-0.059, 0.2],
      [-0.059, 0.183]
    ],
    carbon
  )
  const spokes = power === 'flow' ? 5 : power === 'pursuit' ? 9 : 7
  for (let i = 0; i < spokes; i++) {
    const a = (i * tau) / spokes
    for (const sign of [-1, 1]) {
      const spoke = [
        [0.04, 0, -0.037, 0.28],
        [0.132, 0.024, -0.024, 0.105],
        [0.213, 0.112, -0.006, 0.073],
        [0.283, 0.185, -0.007, 0.059]
      ]
      m.patch(
        'trim',
        spoke.map(([r, d, x, w]) => [polar(x, r, a + sign * d - w), polar(x + 0.004, r, a + sign * d + w)]),
        power === 'flow' ? 0xffffff : power === 'pursuit' ? carbon : steel
      )
      m.patch(
        'trim',
        spoke.map(([r, d, x, w]) => [
          polar(x + 0.005, r, a + sign * d + w),
          polar(x + 0.003, r, a + sign * d + w * 0.33)
        ]),
        silver
      )
    }
    for (const offset of [0, 0.37, 0.67]) {
      const angle = a + (offset * tau) / spokes
      m.patch(
        'trim',
        [
          [polar(-0.06, 0.211, angle), polar(-0.06, 0.211, angle + 0.035)],
          [polar(-0.06, 0.22, angle), polar(-0.06, 0.22, angle + 0.035)]
        ],
        black
      )
    }
  }
  lathe(
    [
      [-0.052, 0.074],
      [-0.02, 0.069],
      [-0.009, 0.05],
      [-0.009, 0]
    ],
    deep
  )
  lathe(
    [
      [-0.009, 0.042],
      [-0.008, 0.034]
    ],
    silver
  )
  return m.geometry().get('trim')
}

// Cars further down the grid share a single baked wheel and trim mesh.
function bakeWheels(m) {
  for (const s of [-1, 1])
    for (const z of axles) {
      const point = (x, r, a) => [s * ((z < 0 ? 1.038 : 1.062) + x), radius + r * Math.sin(a), z + r * Math.cos(a)]
      const angles = range(14, 0, tau)
      m.patch(
        'trim',
        angles.map((a) => [point(-0.299, radius, a), point(-0.017, radius, a), point(0, 0.327, a), point(0, 0, a)]),
        tire
      )
      const tint = m.power === 'flow' ? 0xffffff : steel
      m.patch(
        'trim',
        angles.map((a) => [point(0.003, 0.285, a), point(0.003, 0.27, a)]),
        tint
      )
      for (const a of range(7, 0, tau).slice(1)) {
        m.patch(
          'trim',
          [
            [point(0.005, 0, a), point(0.005, 0.088, a)],
            [point(0.005, 0.27, a + 0.04), point(0.005, 0.27, a + 0.23)]
          ],
          tint
        )
      }
    }
}

const versions = new Map()
function model(detailed, power) {
  const key = power + detailed
  if (versions.has(key)) return versions.get(key)
  const m = new Panels(power)
  for (const s of [-1, 1]) {
    shell(m, s, detailed)
    cockpit(m, s, detailed)
    rear(m, s, detailed)
    if (power === 'pursuit') interceptor(m, s)
    else wing(m, s)
    if (power === 'flow') driftKit(m, s, detailed)
    nose(m, s)
  }
  m.patch(
    'trim',
    [
      [
        [-0.864, 0.161, -2.31],
        [0.864, 0.161, -2.31]
      ],
      [
        [-0.904, 0.161, 2.254],
        [0.904, 0.161, 2.254]
      ]
    ],
    black
  )
  if (!detailed) bakeWheels(m)
  const result = { body: m.geometry(), wheel: detailed ? wheel(power) : null }
  versions.set(key, result)
  return result
}

function standard(color, metalness, roughness, vertexColors = false) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors, side: THREE.DoubleSide })
}
const trim = standard(0xffffff, 0.49, 0.44, true)
const glass = standard(0x0e1521, 0.38, 0.1)
const light = new THREE.MeshBasicMaterial({ color: 0xf2fcff, side: THREE.DoubleSide })
const blue = new THREE.MeshBasicMaterial({ color: 0x0cb5ff, side: THREE.DoubleSide })
const plane = new THREE.PlaneGeometry(1, 1)
let contact, badge, glow, jets
function texture(draw, w = 512, h = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'))
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.anisotropy = 4
  return result
}
// Door decals conform to the curved surface, with UVs mirrored on the left.
function doorMark(power) {
  const map = texture(
    (ctx) => {
      const dark = '#11141a'
      ctx.fillStyle = dark
      ctx.textAlign = 'center'
      if (power === 'pursuit') {
        ctx.transform(1, 0, -0.19, 1, 56, 0)
        ctx.fillRect(16, 106, 910, 215)
        ctx.fillRect(16, 331, 910, 8)
        ctx.fillStyle = 'white'
        ctx.font = '900 192px Arial, sans-serif'
        ctx.fillText('PURSUIT', 462, 277, 770)
        for (let i = 0; i < 17; i++) {
          ctx.fillStyle = i % 2 ? '#f8f9ff' : dark
          ctx.fillRect(16 + i * 53, 43, 53, 53)
        }
      } else if (power === 'flow') {
        ctx.transform(1, 0, -0.32, 1, 130, 0)
        ctx.beginPath()
        ctx.moveTo(4, 166)
        ctx.lineTo(887, 50)
        ctx.lineTo(761, 258)
        ctx.lineTo(13, 317)
        ctx.fill()
        ctx.font = '900 182px Arial, sans-serif'
        ctx.fillStyle = 'white'
        ctx.rotate(-0.103)
        ctx.fillText('FLOW', 394, 304, 692)
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = i === 0 ? '#01e9ff' : i === 1 ? '#ef57b7' : '#fff'
          ctx.fillRect(686 + i * 43, 174, 26, 148)
        }
      } else {
        ctx.transform(1, 0, -0.2, 1, 54, 0)
        ctx.fillRect(238, 28, 450, 324)
        ctx.fillRect(184, 28, 29, 324)
        ctx.fillStyle = 'white'
        ctx.font = '900 315px Arial, sans-serif'
        ctx.fillText('07', 456, 297)
      }
    },
    960,
    384
  )
  const material = new THREE.MeshBasicMaterial({ map, alphaTest: 0.42 })
  return [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(0.936, 0.378, 12, 6)
    const pos = g.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const z = -0.307 - s * pos.getX(i),
        y = 0.434 + pos.getY(i)
      const [w, , , belt] = profile(body, z)
      const t = Math.max(0, (belt - y) / (belt - 0.165))
      pos.setXYZ(i, s * (w * (1 - 0.056 * t * t) + 0.007), y, z)
    }
    return new THREE.Mesh(g, material)
  })
}

function addMarkings(car, detailed, data, power) {
  if (!contact) {
    const map = texture((ctx) => {
      ctx.filter = 'blur(9px)'
      ctx.fillStyle = 'black'
      ctx.beginPath()
      ctx.roundRect(50, 45, 412, 166, 39)
      ctx.fill()
      for (const x of [111, 355]) for (const y of [39, 197]) ctx.fillRect(x, y, 46, 21)
    })
    contact = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.92 })
  }
  const shadow = new THREE.Mesh(plane, contact)
  shadow.scale.set(5.79, 2.93, 1)
  shadow.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  shadow.position.y = 0.012
  car.add(shadow)
  car.userData.shadow = shadow
  if (!detailed) return
  data.marks ??= doorMark(power)
  for (const mark of data.marks) car.add(mark.clone())
  if (!badge) {
    const map = texture(
      (ctx) => {
        ctx.fillStyle = '#16171d'
        ctx.fillRect(0, 0, 512, 128)
        ctx.fillStyle = '#a6abaf'
        ctx.fillRect(12, 10, 488, 3)
        ctx.fillRect(12, 115, 488, 3)
        ctx.fillStyle = '#fafafa'
        ctx.font = 'italic 900 78px Arial, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText('TURBOLIDO', 250, 90, 444)
      },
      512,
      128
    )
    badge = new THREE.MeshBasicMaterial({ map })
  }
  const plate = new THREE.Mesh(plane, badge)
  plate.scale.set(0.433, 0.134, 1)
  plate.position.set(0, 0.539, 2.296)
  car.add(plate)
}

// Additive gradients keep the LEDs and turbo readable without a bloom pass.
function makeJets() {
  const points = [],
    colors = [],
    faces = []
  const section = [
    [0, 0.061, 0x7dfcff],
    [0.17, 0.066, 0x42baff],
    [0.46, 0.041, 0x0051bb],
    [0.82, 0, 0x000000]
  ]
  for (const s of [-1, 1])
    for (const x of [0.637, 0.788]) {
      for (let i = 0; i <= 10; i++)
        section.forEach(([z, r, color], j) => {
          const a = (tau * i) / 10,
            n = points.length / 3
          points.push(s * x + r * Math.cos(a), r * Math.sin(a), z)
          colors.push(...new THREE.Color(color).toArray())
          if (i && j) faces.push(n - 5, n - 4, n, n - 5, n, n - 1)
        })
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(faces)
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
  return new THREE.Mesh(geometry, material)
}

function makeGlow() {
  glow ??= texture((ctx) => {
    ctx.scale(1, 0.8)
    for (const x of [109, 403]) {
      const grad = ctx.createRadialGradient(x, 160, 0, x, 160, 109)
      grad.addColorStop(0, '#ff1811')
      grad.addColorStop(0.65, '#ff0b0344')
      grad.addColorStop(1, '#ff000000')
      ctx.fillStyle = grad
      ctx.fillRect(x - 109, 51, 218, 218)
    }
  })
  const mat = new THREE.MeshBasicMaterial({
    map: glow,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.25
  })
  const mesh = new THREE.Mesh(plane, mat)
  mesh.scale.set(2.3, 0.61, 1)
  mesh.position.set(0, 0.765, 2.316)
  return mesh
}

export function createCar(color, detailed = true, power = 'pack') {
  const car = new THREE.Group()
  const data = model(detailed, power)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff1327, side: THREE.DoubleSide })
  const materials = { paint: standard(color, 0.4, 0.19, true), trim, glass, lamp, light, blue }
  for (const [name, geometry] of data.body) {
    const part = new THREE.Mesh(geometry, materials[name])
    car.add(part)
  }
  const wheels = []
  if (detailed)
    for (const s of [-1, 1])
      for (const z of axles) {
        const mesh = new THREE.Mesh(data.wheel, trim)
        mesh.scale.x = s
        mesh.position.set((z < 0 ? 1.038 : 1.062) * s, radius, z)
        mesh.rotation.order = 'YXZ'
        wheels.push(mesh)
        car.add(mesh)
      }
  addMarkings(car, detailed, data, power)
  const brakeGlow = makeGlow()
  jets ??= makeJets()
  const exhaust = jets.clone()
  exhaust.position.set(0, 0.291, 2.345)
  exhaust.visible = false
  car.add(brakeGlow, exhaust)
  let phase = 0
  car.userData.setColor = (hex) => materials.paint.color.set(hex)
  car.userData.update = (dt, speed, steer, boosting, braking) => {
    for (const wheel of wheels) {
      wheel.rotation.x -= (speed * dt) / radius
      if (wheel.position.z < 0) wheel.rotation.y = -steer * 0.23
    }
    lamp.color.setHex(braking ? 0xff8269 : 0xff1327)
    brakeGlow.material.opacity = braking ? 0.83 : 0.24
    exhaust.visible = !!boosting
    phase += dt * 39
    if (boosting) exhaust.scale.z = 0.95 + 0.13 * Math.sin(phase) + 0.1 * Math.cos(phase * 1.93)
  }
  car.userData.dispose = () => {
    materials.paint.dispose()
    lamp.dispose()
    brakeGlow.material.dispose()
  }
  return car
}
