import * as THREE from 'three'

// Cross sections in metres. The centre of the floor is the origin, nose at -Z.
const axles = [-1.405, 1.41]
const radius = 0.366
const body = [
  // Z, half width, centre height, shoulder, belt line
  [-2.315, 0.895, 0.452, 0.494, 0.348],
  [-2.21, 0.963, 0.508, 0.586, 0.416],
  [-1.96, 1.019, 0.568, 0.752, 0.527],
  [-1.68, 1.039, 0.625, 0.868, 0.63],
  [-1.4, 1.05, 0.675, 0.897, 0.681],
  [-1.02, 1.007, 0.731, 0.828, 0.611],
  [-0.68, 0.959, 0.756, 0.788, 0.57],
  [-0.06, 0.933, 0.769, 0.793, 0.557],
  [0.462, 0.961, 0.753, 0.848, 0.623],
  [0.89, 1.049, 0.718, 0.974, 0.72],
  [1.376, 1.088, 0.698, 1.029, 0.762],
  [1.75, 1.071, 0.819, 0.975, 0.731],
  [2.052, 1.024, 0.882, 0.939, 0.721],
  [2.254, 0.988, 0.913, 0.929, 0.678]
]

function profile(rows, z) {
  const i = Math.max(
    0,
    rows.findLastIndex(row => row[0] < z)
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

  patch(finish, rows, color = carbon, smooth = false) {
    if (!this.batches.has(finish)) {
      this.batches.set(finish, { points: [], colors: [], faces: [] })
    }
    const { points, colors, faces } = this.batches.get(finish)
    const rgb = new THREE.Color(color)
    const stride = rows[0].length
    if (smooth) {
      const batch = this.batches.get(finish)
      batch.lofts ??= []
      batch.lofts.push({ offset: points.length / 3, width: stride, height: rows.length })
    }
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
    const back = face.map(p => p.map((v, i) => v + offset[i]))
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
    for (const ring of [face, back])
      this.patch(finish, [ring.slice(1), ring.slice(1).map(() => ring[0])], color)
  }

  geometry() {
    const result = new Map()
    for (const [finish, { points, colors, faces, lofts }] of this.batches) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
      if (colors.length) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
      g.setIndex(faces)
      g.computeVertexNormals()
      if (lofts) g.userData.lofts = lofts
      if (finish === 'paint') unwrap(g)
      if (finish === 'weave') {
        const uv = []
        for (let i = 0; i < points.length; i += 3) {
          uv.push(points[i] + points[i + 1] * 0.63, points[i + 2] + points[i + 1] * 0.82)
        }
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      }
      result.set(finish, g)
    }
    return result
  }
}

function wheelOpening(z) {
  const d = Math.min(...axles.map(a => Math.abs(z - a)))
  if (d > 0.434) return 0.165
  if (d > 0.405) return mix(radius, 0.165, (d - 0.405) / 0.029)
  return radius + Math.sqrt(0.405 ** 2 - d * d)
}

// End the bonnet and rear deck in plan-view arcs. The sides are swept
// inboard at the bottom, with a much sharper turn at the lamp corner.
function wrapCorners(mesh) {
  const pos = mesh.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const f = THREE.MathUtils.smoothstep(Math.abs(z), 1.75, 2.35)
    const corner = f * Math.pow(Math.abs(x), 3.8)
    pos.setZ(i, z - Math.sign(z) * corner * (z > 0 ? 0.267 : 0.328))
    pos.setX(i, x * (1 - 0.047 * f * Math.max(0, 0.8 - y)))
  }
  mesh.computeVertexNormals()
  // Equal tangent weighting across the dense arch samples keeps the sky
  // reflection continuous as the longitudinal station spacing changes.
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    axis = new THREE.Vector3(),
    center = new THREE.Vector3()
  for (const { offset, width, height } of mesh.userData.lofts || []) {
    for (let r = 1; r < height - 1; r++)
      for (let k = 1; k < width - 1; k++) {
        const n = offset + r * width + k
        axis.subVectors(a.fromBufferAttribute(pos, n + 1), b.fromBufferAttribute(pos, n - 1))
        center.fromBufferAttribute(pos, n)
        a.fromBufferAttribute(pos, n + width)
          .sub(center)
          .normalize()
        b.fromBufferAttribute(pos, n - width)
          .sub(center)
          .normalize()
        axis.cross(a.sub(b)).normalize()
        mesh.attributes.normal.setXYZ(n, axis.x, axis.y, axis.z)
      }
  }
}

// Cubic loft through the rails. Endpoints are shared with adjoining patches.
function loft(points, subdivisions) {
  const out = []
  for (let j = 0; j < points.length - 1; j++) {
    const a = points[Math.max(0, j - 1)],
      b = points[j],
      c = points[j + 1],
      d = points[Math.min(j + 2, points.length - 1)]
    for (let step = 0; step < subdivisions; step++) {
      const t = step / subdivisions
      out.push(
        b.map(
          (v, i) =>
            v +
            0.5 *
              t *
              (c[i] - a[i] + t * (2 * a[i] - 5 * v + 4 * c[i] - d[i] + t * (3 * (v - c[i]) + d[i] - a[i])))
        )
      )
    }
  }
  out.push(points.at(-1))
  return out
}

function section(z, s, trike = false) {
  const [w, center, peak, belt] = profile(body, z)
  const bottom = trike && z > 0 ? 0.165 : wheelOpening(z)
  const h = Math.max(belt, bottom + 0.032) + Math.max(0, 0.09 - Math.abs(belt - bottom - 0.032)) ** 2 / 0.36
  const p = (u, y) => [s * w * u, y, z]
  const gap = peak - center
  const arc = [
    p(0, center),
    p(0.245, center - 0.005),
    p(0.418, center - 0.013),
    p(0.511, center + 0.08 * gap),
    p(0.576, center + 0.285 * gap),
    p(0.674, center + 0.63 * gap),
    p(0.762, center + 0.91 * gap),
    p(0.826, peak),
    p(0.878, peak - 0.009),
    p(0.934, mix(peak, h, 0.194)),
    p(0.976, mix(peak, h, 0.454)),
    p(0.996, mix(peak, h, 0.805)),
    p(1, h)
  ]
  return { arc, w, h, bottom, z, s }
}

// Door waist folds inward toward an intake ahead of each rear wheel.
function doorPoint({ s, w, z, h, bottom }, v, offset = 0) {
  const trough = Math.sin(Math.PI * v) ** 2
  const door = THREE.MathUtils.smoothstep(z, -1, -0.53) * (1 - THREE.MathUtils.smoothstep(z, 0.64, 1))
  const hollow = 0.031 + 0.064 * THREE.MathUtils.smoothstep(z, -0.42, 0.76)
  const pull = (0.083 * Math.max(0, 0.55 - bottom)) / 0.4
  const x = w - v * pull - trough * door * hollow + 0.009 * Math.sin(v * Math.PI * 2)
  return [s * (x + offset), mix(h, bottom, v), z]
}

function shell(m, side, detailed) {
  const zs = range(detailed ? 94 : 34, -2.315, 2.254)
  for (const a of axles)
    for (const d of [-0.435, -0.405, -0.384, -0.333, -0.23, 0, 0.23, 0.333, 0.384, 0.405, 0.435])
      zs.push(a + d)
  zs.sort((a, b) => a - b)
  const sections = zs.filter((z, i) => !i || z - zs[i - 1] > 0.008).map(z => section(z, side, m.trike))
  m.patch(
    'paint',
    sections.map(row => loft(row.arc, detailed ? 2 : 1)),
    carbon,
    true
  )
  const layers = range(detailed ? 11 : 5)
  m.patch(
    'paint',
    sections.map(row => layers.map(t => doorPoint(row, t))),
    carbon,
    true
  )
  m.patch(
    'trim',
    sections.map(row => [doorPoint(row, 1), doorPoint(row, 1, -0.375)]),
    black
  )

  for (const a of axles) {
    if (m.trike && a > 0) continue
    m.patch(
      'trim',
      [-0.453, 0.453].map(d => [
        [side * 0.724, 0.159, a + d],
        [side * 0.724, 0.748, a + d]
      ]),
      black
    )
    // A narrow rolled lip catches a travelling highlight around the tyre.
    const arch = range(detailed ? 46 : 19, -0.508, Math.PI + 0.508)
    const edge = (q, r, pull) => {
      const z = a + r * Math.cos(q)
      return [side * (profile(body, z)[0] + pull), radius + Math.sin(q) * r, z]
    }
    m.patch(
      'paint',
      arch.map(q => [
        edge(q, 0.457, -0.091),
        edge(q, 0.443, -0.029),
        edge(q, 0.43, 0.012),
        edge(q, 0.415, 0.022),
        edge(q, 0.404, 0.02)
      ])
    )
    m.patch(
      'trim',
      arch.map(q => [edge(q, 0.405, 0.021), edge(q, 0.396, 0.011), edge(q, 0.39, -0.067)]),
      deep
    )
    if (detailed) {
      for (const sign of [-1, 1]) {
        const z = a + sign * 0.402
        m.patch(
          'trim',
          [
            [
              [side * 0.71, 0.164, z],
              [side * 0.71, radius, z]
            ],
            [
              [side * 0.983, 0.165, z],
              [side * 1.006, radius, z]
            ]
          ],
          black
        )
      }
      m.patch(
        'trim',
        range(13, -0.58, 0.58).map(angle =>
          [0.15, 0.236, 0.249].map(r => [
            side * (a < 0 ? 1 : 1.023),
            radius + r * Math.sin(angle),
            a + r * Math.cos(angle)
          ])
        ),
        0xd31a0e
      )
    }
  }
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      sections.map(({ arc, w, z }) =>
        [a, b].map(x => [side * x, arc[0][1] - (0.005 * x) / (0.245 * w) + 0.003, z])
      )
    )

  const path = range(22, -0.969, 0.969)
  const door = (z, v, offset) => doorPoint(section(z, side, m.trike), v, offset)
  const skirt = (z, w, h) => [side * (profile(body, z)[0] + w), h, z]
  m.patch(
    'weave',
    path.map(z => [
      door(z, 0.814 - 0.275 * Math.max(0, z) ** 2, -0.004),
      skirt(z, -0.031, 0.213 + 0.116 * Math.max(0, z) ** 2),
      skirt(z, 0.034, 0.136),
      skirt(z, 0.032, 0.108),
      skirt(z, -0.166, 0.142)
    ]),
    deep
  )
  m.patch(
    'paint',
    path.map(z => [skirt(z, 0.034, 0.131), skirt(z, 0.038, 0.145)])
  )

  // Raised intake rim and a curved duct. Its base follows the inset door skin.
  const intake = [
    [0.09, 0.8, 0.81],
    [0.26, 0.536, 0.821],
    [0.475, 0.276, 0.789],
    [0.684, 0.063, 0.683],
    [0.807, 0.043, 0.485],
    [0.851, 0.075, 0.231],
    [0.86, 0.156, 0.16]
  ]
  const aperture = loft(intake, detailed ? 5 : 2)
  const rim = aperture.map(([z, v1, v2]) => {
    const Pt = t => door(z, mix(v1, v2, t), 0.018)
    const high = Pt(0),
      low = Pt(1)
    const raised = (pt, dy, dx) => [pt[0] + side * dx, pt[1] + dy, pt[2]]
    const f = Math.max(0, (v2 - v1) * 1.76)
    const depth = (0.036 + 0.124 * z) * f
    return {
      wall: range(7).map(t => Pt(t)),
      top: [
        raised(high, -0.014 * f, 0.018),
        raised(high, -0.008 * f, depth),
        raised(high, 0.01 * f, depth + 0.009),
        raised(high, 0.035 * f, depth * 0.51),
        raised(high, 0.056 * f, -0.029)
      ],
      foot: [
        raised(low, -0.041 * f, -0.028),
        raised(low, -0.022 * f, depth + 0.019),
        raised(low, 0.014 * f, depth + 0.019),
        raised(low, 0.027 * f, 0.016)
      ]
    }
  })
  m.patch(
    'trim',
    rim.map(r => r.wall),
    black
  )
  m.patch(
    'paint',
    rim.map(r => r.top.slice(1))
  )
  m.patch(
    'trim',
    rim.map(r => r.top.slice(0, 2)),
    deep
  )
  m.patch(
    'paint',
    rim.map(r => r.foot.slice(0, 3))
  )
  m.patch(
    'trim',
    rim.map(r => r.foot.slice(2)),
    carbon
  )
  if (detailed) {
    for (let i = 1; i < 5; i++)
      m.patch(
        'trim',
        rim.map(r => [
          r.wall[i],
          r.wall[i].map((x, k) => (k === 0 ? x + 0.013 * side : k === 1 ? x + 0.005 : x))
        ]),
        carbon
      )
    m.patch(
      'trim',
      loft(
        [
          [-0.789, 0],
          [-0.819, 0.433],
          [-0.753, 0.811],
          [-0.592, 0.926],
          [-0.145, 0.926],
          [0.072, 0.866],
          [0.195, 0.613],
          [0.332, 0.31],
          [0.422, 0]
        ],
        6
      ).map(([z, v]) => [door(z, v, 0.006), door(z + 0.006, v, 0.006)]),
      deep
    )
    m.patch(
      'trim',
      loft(
        [
          [0.069, 0.09, 0.09],
          [0.091, 0.055, 0.12],
          [0.204, 0.049, 0.123],
          [0.224, 0.076, 0.076]
        ],
        3
      ).map(([z, t, b]) => [door(z, t, 0.011), door(z, b, 0.011)]),
      deep
    )
    m.patch(
      'trim',
      [
        [door(0.096, 0.065, 0.018), door(0.198, 0.065, 0.018)],
        [door(0.096, 0.084, 0.02), door(0.202, 0.084, 0.02)]
      ],
      silver
    )
  }
  // Chamfered end plates turn the undertray up into each wheel well.
  for (const direction of [-1, 1]) {
    const z0 = direction === 1 ? 1.858 : 1.887
    m.patch(
      'weave',
      range(10, z0, direction === 1 ? 2.254 : 2.315).map(z => {
        const at = direction * z
        const w = profile(body, at)[0]
        const lip = (z - z0) * 0.235
        return [
          [side * (w - 0.083), 0.211 + lip, at],
          [side * (w + 0.003), 0.172 + lip, at],
          [side * (w + 0.011), 0.126, at],
          [side * (w - 0.226), 0.119, at]
        ]
      })
    )
  }
  if (detailed) {
    const deck = (z, u, d) => {
      const cross = section(z, side)
      const heights = cross.arc.map(([x, y]) => [Math.abs(x) / cross.w, y])
      return [side * cross.w * u, profile(heights, u)[0] + d, z]
    }
    for (const z of [1.369, 1.458, 1.547, 1.636]) {
      const u = 0.671 + 0.044 * (z - 1.369)
      m.patch(
        'trim',
        range(10, u, u + 0.15).map(t => {
          const h = 0.054 * Math.max(0, Math.sin((Math.PI * (t - u)) / 0.15)) ** 0.5
          return [deck(z - h * 0.8, t, 0.006), deck(z + h * 0.43, t, 0.006)]
        }),
        deep
      )
      m.patch(
        'paint',
        range(10, u, u + 0.15).map(t => {
          const h = 0.054 * Math.max(0, Math.sin((Math.PI * (t - u)) / 0.15)) ** 0.5
          return [deck(z - h, t, 0.003), deck(z - h * 0.728, t, 0.017)]
        })
      )
    }
  }
  return sections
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

// The hatch looks through to an engine tray. All the castings sit beneath the
// same curved glass used for the outer surface, including the low drift coupe.
function engineBay(m, s, shape, hatch, detailed) {
  const p = (x, z, drop) => [s * x, Math.min(1.054 - 0.152 * (z - 0.64), profile(shape, z)[0]) - drop, z]
  const rail = (x1, x2, z1, z2, h, mat, col) =>
    m.patch(
      mat,
      range(detailed ? 13 : 6, z1, z2).map(z => [p(x1, z, h), p(x2, z, h)]),
      col
    )
  m.patch(
    'hatch',
    hatch.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    hatch.map(r => [r[3], r[3].map((v, i) => (i === 0 ? v - s * 0.032 : i === 1 ? v - 0.009 : v))]),
    deep
  )
  m.patch(
    'trim',
    hatch.map(r => [r[3], [r[3][0], 0.696, r[3][2]]]),
    black
  )
  m.patch(
    'trim',
    [
      [p(0, 0.546, 0), p(0.494, 0.546, 0.059)],
      [
        [0, 0.69, 0.546],
        [s * 0.516, 0.69, 0.546]
      ]
    ],
    black
  )
  rail(0, 0.55, 0.54, 1.772, 0.174, 'trim', black)
  rail(0, 0.096, 0.58, 1.32, 0.072, 'trim', steel)
  rail(0.077, 0.086, 0.625, 1.285, 0.069, 'trim', silver)
  // A pair of satin metal manifolds with longitudinal accent strips.
  m.patch(
    'trim',
    range(16, 0.626, 1.376).map(z => {
      const t = Math.max(0, Math.sin(((z - 0.626) * Math.PI) / 0.75))
      return [
        [0.119, 0.136],
        [0.126, 0.077],
        [0.148, 0.061],
        [0.273, 0.061],
        [0.287, 0.094],
        [0.301, 0.133]
      ].map(([x, d]) => p(x, z, d + 0.052 * (1 - t) ** 6))
    }),
    0xb32e1d
  )
  rail(0.158, 0.252, 0.712, 1.282, 0.058, 'trim', deep)
  for (const x of [0.163, 0.196, 0.225, 0.247]) rail(x, x + 0.006, 0.736, 1.251, 0.056, 'trim', silver)
  const steps = detailed ? 5 : 3
  for (const z of range(steps, 0.684, 1.261)) {
    const pipe = [
      [0.274, 0.103],
      [0.297, 0.076],
      [0.332, 0.068],
      [0.381, 0.087],
      [0.412, 0.146]
    ]
    m.patch(
      'trim',
      pipe.map(([x, d]) =>
        range(detailed ? 8 : 4, 0, Math.PI).map(t => p(x, z + 0.037 * Math.cos(t), d - 0.024 * Math.sin(t)))
      ),
      steel
    )
    rail(0.041, 0.117, z - 0.028, z + 0.028, 0.068, 'trim', steel)
  }
  if (detailed) {
    // Tubular braces and cast fasteners around the visible intake banks.
    m.patch(
      'trim',
      range(10, 0.641, 1.369).map(z =>
        range(9, 0, tau).map(a =>
          p(0.437 - (z - 0.641) * 0.47 + 0.013 * Math.cos(a), z, 0.031 + 0.014 * Math.sin(a))
        )
      ),
      0xcbd3d7
    )
    for (const z of [0.714, 0.849, 0.984, 1.119, 1.254]) {
      m.patch(
        'trim',
        range(8, 0, tau).map(q => [
          p(0.191 + 0.013 * Math.cos(q), z + 0.014 * Math.sin(q), 0.043),
          p(0.191 + 0.017 * Math.cos(q), z + 0.019 * Math.sin(q), 0.064)
        ]),
        silver
      )
    }
  }
  for (const z of [1.417, 1.51, 1.603]) {
    m.patch(
      'trim',
      [
        [p(0, z, 0.018), p(0.464, z, 0.05)],
        [p(0, z + 0.038, 0.013), p(0.464, z + 0.038, 0.038)]
      ],
      deep
    )
    m.patch(
      'trim',
      [
        [p(0, z + 0.038, 0.013), p(0.464, z + 0.038, 0.038)],
        [p(0, z + 0.04, 0.029), p(0.464, z + 0.04, 0.065)]
      ],
      steel
    )
  }
}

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
    'canopy',
    windscreen.map(r => r.slice(0, 4))
  )
  engineBay(m, side, shape, hatch, detailed)
  m.patch(
    'paint',
    windscreen.map(r => r.slice(3, 5))
  )
  m.patch(
    'paint',
    roof.map(r => r.slice(0, 5))
  )
  for (const [a, b] of m.stripes) {
    m.patch(
      'stock',
      roof.map(r =>
        [a, b].map(x => [side * x, mix(r[0][1], r[1][1], x / Math.abs(r[1][0])) + 0.002, r[0][2]])
      )
    )
  }
  // The two surfaces share their window edge to eliminate depth fighting.
  const pillar = hatch.map(r => {
    const cut = Math.min(1, (r[0][2] - 0.54) / 0.392)
    const point = r[4].map((x, i) => mix(x, r[6][i], cut))
    return [r[3], r[4], point]
  })
  m.patch('paint', pillar)
  const sideGlass = windscreen
    .slice(0, -1)
    .concat(roof)
    .map(r => r.slice(4))
  for (let i = 1; i < pillar.length; i++) {
    const edge = pillar[i][2],
      base = hatch[i][6]
    sideGlass.push([edge, edge.map((v, k) => mix(v, base[k], 0.57)), base])
    if (edge[1] <= base[1]) break
  }
  m.patch('canopy', sideGlass)
  if (detailed) {
    // Thin rubber bead and a bright metal edge below the rain channel.
    const bead = (a, b, color) =>
      m.patch(
        'trim',
        sideGlass.map(row =>
          [a, b].map(t => row[0].map((v, i) => mix(v, row[1][i], t) + (i === 0 ? side * 0.003 : 0)))
        ),
        color
      )
    bead(0, 0.068, black)
    bead(0.068, 0.087, steel)
  }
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
    range(8, 0, Math.PI * 2).map(q => [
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
}

function rear(m, s, detailed, deck) {
  const p = (x, y, z) => [s * x, y, z]
  const row = (x, a) => a.map(([h, z]) => p(x, h, z))
  // Each station cuts vertically through the trailing edge, lens recess,
  // painted waist, cooling outlet, lower valance, and diffuser.
  const rails = [
    // x, upper lip, bottom of lamp, throat, sill, diffuser, depth correction
    [0, 0.844, 0.714, 0.647, 0.405, 0.293, 0],
    [0.22, 0.847, 0.716, 0.65, 0.392, 0.29, 0.002],
    [0.448, 0.852, 0.724, 0.662, 0.394, 0.275, 0.003],
    [0.625, 0.869, 0.704, 0.642, 0.395, 0.227, 0.02],
    [0.733, 0.881, 0.676, 0.604, 0.412, 0.213, 0.04],
    [0.827, 0.871, 0.664, 0.578, 0.46, 0.22, 0.038],
    [0.894, 0.848, 0.679, 0.561, 0.505, 0.225, 0.011],
    [0.932, 0.799, 0.693, 0.549, 0.54, 0.26, -0.017],
    [0.961, 0.731, 0.697, 0.533, 0.527, 0.265, -0.035],
    [0.988, 0.681, 0.666, 0.529, 0.527, 0.276, -0.051]
  ]
  const slices = loft(rails, detailed ? 5 : 2)
  const surface = slices.map(([x, top, mid, inlet, foot, base, d]) => {
    const fade = 1 - THREE.MathUtils.smoothstep(x, 0.812, 0.988)
    const l = 2.305 + d
    const tip = row(x, [
      [top + 0.042, l - 0.022],
      [top + 0.029, l + 0.009],
      [top + 0.012, l + 0.021],
      [top, l + 0.016],
      [top - 0.006, l - 0.012 * fade]
    ])
    const lens = row(x, [
      [top - 0.006, l - 0.012 * fade],
      [top - 0.018, l - 0.062 * fade],
      [mid + 0.008, l - 0.075 * fade],
      [mid, l - 0.033 * fade]
    ])
    const waist = row(x, [
      [mid, l - 0.033 * fade],
      [mid - 0.003, l - 0.006 * fade],
      [mid - 0.014, l + 0.002 * fade],
      [inlet + 0.016, l - 0.009 * fade],
      [inlet, l - 0.031 * fade]
    ])
    const vent = row(x, [
      [inlet, l - 0.031 * fade],
      [inlet - 0.021 * fade, l - 0.11 * fade],
      [inlet - 0.063 * fade, l - 0.17 * fade],
      [foot + 0.042 * fade, l - 0.174 * fade],
      [foot + 0.018 * fade, l - 0.111 * fade],
      [foot, l - 0.057 * fade]
    ])
    const lower = row(x, [
      [foot, l - 0.057 * fade],
      [foot - 0.008, l - 0.024 * fade],
      [foot - 0.027, l - 0.005 * fade],
      [base + 0.047, l - 0.036 * fade],
      [base, l - 0.085 * fade]
    ])
    const diffuser = row(x, [
      [base, l - 0.085 * fade],
      [base - 0.015, l - 0.11 * fade],
      [0.179, l - 0.057 * fade],
      [0.127, l + 0.054 * fade],
      [0.102, l + 0.042 * fade],
      [0.137, 2.075]
    ])
    return { tip, lens, waist, vent, lower, diffuser }
  })
  // Roll the upper deck out into the spoiler lip.
  const crown = loft(deck.arc, detailed ? 2 : 1)
  m.patch(
    'paint',
    crown.map(([x, y, z]) => {
      const u = Math.abs(x)
      const [height, , , , , d] = profile(rails, Math.min(0.988, u))
      return [
        [x, y, z],
        p(u, mix(y, height + 0.042, 0.45), mix(z, 2.283 + d, 0.61)),
        p(u, height + 0.042, 2.283 + d)
      ]
    })
  )
  const patch = (kind, field, color) =>
    m.patch(
      kind,
      surface.map(r => r[field]),
      color
    )
  patch('paint', 'tip')
  patch('glass', 'lens')
  patch('paint', 'waist')
  patch('trim', 'vent', black)
  patch('paint', 'lower')
  patch('weave', 'diffuser', deep)
  // Turn the corners into the sill rather than ending in a vertical slab.
  const outer = surface.at(-1)
  const seam = ['tip', 'lens', 'waist', 'vent', 'lower', 'diffuser'].flatMap(k => outer[k])
  m.patch(
    'paint',
    seam.map(v => [v, doorPoint(deck, THREE.MathUtils.clamp((deck.h - v[1]) / (deck.h - 0.165), 0, 1))])
  )
  m.patch(
    'trim',
    [
      [p(0.888, 0.128, 1.842), p(0.973, 0.173, 1.875)],
      [p(0.932, 0.101, 2.061), p(0.991, 0.225, 2.081)],
      [p(0.986, 0.102, 2.25), p(0.994, 0.279, 2.261)]
    ],
    deep
  )
  m.patch(
    'trim',
    [
      [p(0.805, 0.134, 1.918), p(0.954, 0.171, 1.913)],
      [p(0.979, 0.123, 2.175), p(0.993, 0.273, 2.234)],
      [p(0.964, 0.096, 2.276), p(0.985, 0.25, 2.262)]
    ],
    carbon
  )

  // Independently formed LED guides, with a dark channel behind each lens.
  const ribbon = (points, mat, depth, color) => {
    const trail = loft(points, detailed ? 4 : 2)
    if (mat === 'lamp')
      m.patch(
        'trim',
        trail.map(([x, h, r]) => {
          const z = 2.305 + profile(rails, x)[5] + depth
          return [
            p(x, h + r + 0.003, z - 0.066),
            p(x, h + r, z - 0.005),
            p(x, h - r, z - 0.005),
            p(x, h - r - 0.003, z - 0.066)
          ]
        }),
        black
      )
    m.patch(
      mat,
      trail.map(([x, h, r]) => {
        const d = profile(rails, x)[5]
        const z = 2.305 + d + depth
        return [p(x, h + r, z - 0.008), p(x, h + 0.67 * r, z), p(x, h - 0.64 * r, z), p(x, h - r, z - 0.009)]
      }),
      color
    )
  }
  if (m.power === 'pack') {
    ribbon(
      [
        [0, 0.788, 0.008],
        [0.31, 0.788, 0.009],
        [0.49, 0.797, 0.014],
        [0.702, 0.824, 0.019],
        [0.844, 0.815, 0.018],
        [0.911, 0.79, 0.012],
        [0.936, 0.764, 0.004]
      ],
      'lamp',
      -0.011
    )
    ribbon(
      [
        [0.461, 0.753, 0.002],
        [0.578, 0.738, 0.009],
        [0.729, 0.712, 0.014],
        [0.825, 0.714, 0.015],
        [0.902, 0.736, 0.01],
        [0.936, 0.764, 0.006]
      ],
      'lamp',
      -0.018
    )
    if (detailed)
      for (let i = 0; i < 8; i++) {
        const x = 0.575 + 0.032 * i
        ribbon(
          [
            [x, 0.769, 0.002],
            [x + 0.012, 0.762 - 0.003 * i, 0.006],
            [x + 0.026, 0.753 - 0.003 * i, 0.004]
          ],
          'trim',
          -0.036,
          0x8c1921
        )
      }
  } else if (m.power === 'pursuit') {
    ribbon(
      [
        [0.05, 0.789, 0.008],
        [0.42, 0.799, 0.012],
        [0.782, 0.827, 0.016],
        [0.929, 0.787, 0.009]
      ],
      'lamp',
      -0.016
    )
    for (let i = 0; i < 5; i++) {
      const x = 0.493 + i * 0.08
      ribbon(
        [
          [x, 0.741, 0.005],
          [x + 0.031, 0.762, 0.023],
          [x + 0.063, 0.783, 0.005]
        ],
        'lamp',
        -0.024
      )
    }
  } else {
    for (const x of [0.508, 0.764]) {
      const hoop = (mat, r1, r2, col) =>
        m.patch(
          mat,
          range(detailed ? 34 : 15, 0, tau).map(q =>
            [r1, r2].map(r =>
              p(x + Math.cos(q) * r, 0.78 + Math.sin(q) * r * 0.655, 2.29 + profile(rails, x)[5])
            )
          ),
          col
        )
      hoop('trim', 0.124, 0.112, steel)
      hoop('trim', 0.112, 0.098, deep)
      hoop('lamp', 0.098, 0.071)
      hoop('trim', 0.071, 0, deep)
    }
  }

  // Radiator matrix sits at the back of a recessed, body-coloured opening.
  for (let i = 0; i < (detailed ? 7 : 4); i++) {
    const t = (i + 1) / (detailed ? 8 : 5)
    m.patch(
      'trim',
      slices
        .filter(a => a[0] < 0.91)
        .map(([x, , , hi, lo, , d]) => {
          const y = mix(lo, hi, t)
          return row(x, [
            [y, 2.166 + d],
            [y + 0.006, 2.181 + d],
            [y + 0.012, 2.169 + d]
          ])
        }),
      carbon
    )
  }
  if (detailed)
    for (const x of range(24, 0.237, 0.89)) {
      const [, , hi, lo, , d] = profile(rails, x)
      m.patch(
        'trim',
        [
          [p(x, hi - 0.031, 2.172 + d), p(x + 0.006, hi - 0.032, 2.173 + d)],
          [p(x, lo + 0.025, 2.17 + d), p(x + 0.006, lo + 0.024, 2.171 + d)]
        ],
        deep
      )
    }
  m.patch(
    'trim',
    [
      [p(0, 0.621, 2.205), p(0.211, 0.621, 2.205)],
      [p(0, 0.427, 2.219), p(0.243, 0.427, 2.219)]
    ],
    black
  )
  for (const x of [0.175, 0.333, 0.485, 0.886]) {
    const z = 2.416 - 0.121 * x
    m.solid(
      'trim',
      [p(x, 0.112, 2), p(x, 0.092, z - 0.045), p(x, 0.187, z), p(x, 0.288, 2.149)],
      [s * 0.018, 0, 0],
      deep
    )
  }
  m.patch('lamp', [
    [p(0, 0.219, 2.294), p(0.106, 0.219, 2.291)],
    [p(0, 0.195, 2.308), p(0.091, 0.195, 2.304)]
  ])
  // A sculpted shroud turns up from the undertray around the exhausts.
  m.patch(
    'weave',
    loft(
      [
        [0.296, 0.198, 0.106],
        [0.413, 0.224, 0.104],
        [0.502, 0.334, 0.095],
        [0.563, 0.418, 0.09],
        [0.671, 0.443, 0.09],
        [0.812, 0.445, 0.093],
        [0.914, 0.399, 0.099],
        [0.994, 0.249, 0.123]
      ],
      detailed ? 5 : 2
    ).map(([x, y, b]) =>
      row(x, [
        [y - 0.003, 2.257],
        [y, 2.316],
        [y - 0.019, 2.356],
        [mix(y, b, 0.38), 2.372],
        [b + 0.032, 2.34],
        [b, 2.303],
        [b + 0.01, 2.055]
      ])
    )
  )
  m.patch('lamp', [
    [p(0.71, 0.424, 2.344), p(0.718, 0.413, 2.354)],
    [p(0.832, 0.42, 2.337), p(0.826, 0.41, 2.352)]
  ])
  // Burnished rolled exhaust rims and heat-shielded surrounds.
  for (const x of [0.637, 0.788]) {
    const tube = (rings, tint) =>
      m.patch(
        'trim',
        range(detailed ? 26 : 11, 0, tau).map(q =>
          rings.map(([r, z]) => {
            const u = x + Math.cos(q) * r
            return p(
              u,
              0.294 + Math.sin(q) * r,
              z + 0.023 + 0.012 * Math.sin(q) + 0.245 * (u ** 3.8 - x ** 3.8)
            )
          })
        ),
        tint
      )
    tube(
      [
        [0.092, 2.205],
        [0.089, 2.32],
        [0.081, 2.371],
        [0.079, 2.372]
      ],
      black
    )
    tube(
      [
        [0.084, 2.315],
        [0.078, 2.389]
      ],
      steel
    )
    tube(
      [
        [0.078, 2.389],
        [0.074, 2.402],
        [0.064, 2.402],
        [0.062, 2.391]
      ],
      silver
    )
    tube(
      [
        [0.062, 2.391],
        [0.055, 2.362],
        [0, 2.347]
      ],
      black
    )
  }
}

function ducktail(m, s) {
  const p = (x, y, z) => [s * x, y, z]
  // A long, kicked-up tail in place of the GT wing.
  m.patch(
    'paint',
    range(9).map(t => {
      const x = t * 0.946,
        z = t * t * 0.052,
        y = t * t * 0.057
      return [
        p(x, 0.878, 1.983),
        p(x, 0.955 + y, 2.207 - z),
        p(x, 1.005 + y, 2.351 - z),
        p(x, 0.909, 2.277 - z)
      ]
    })
  )
  m.patch(
    'trim',
    range(9).map(t => [
      p(0.951 * t, 1.008 + t * t * 0.057, 2.357 - t * t * 0.052),
      p(0.951 * t, 0.976 + t * t * 0.057, 2.341 - t * t * 0.052)
    ]),
    deep
  )
  m.solid(
    'trim',
    [p(0.948, 0.88, 1.983), p(0.948, 1.061, 2.301), p(0.948, 0.904, 2.246)],
    [s * 0.014, 0, 0],
    deep
  )
}
function interceptor(m, s) {
  const p = (x, y, z) => [s * x, y, z]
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
    if (m.trike && z > 0) continue
    // Riveted overfenders.
    const arch = (q, r, offset) => {
      const at = z + Math.cos(q) * r
      return p(profile(body, at)[0] + offset, radius + Math.sin(q) * r, at)
    }
    m.patch(
      'trim',
      range(detailed ? 34 : 15, 0, Math.PI).map(q => [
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
          [-0.019, 0.019].map(d => [arch(a + d, 0.429, 0.066), arch(a + d, 0.447, 0.063)]),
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
    'weave',
    range(10).map(t => {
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
    range(10).map(t => {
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
    'weave',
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

function nose(m, s, detailed, front) {
  const p = (x, y, z) => [x * s, y, z]
  const top = loft(front.arc, detailed ? 2 : 1)
  const sections = top.map(([u, y, z]) => {
    const x = Math.abs(u)
    const bend = THREE.MathUtils.smoothstep(x, 0.65, 0.895)
    const nose = -2.381 + 0.066 * bend
    const h = 0.365 - 0.057 * Math.sin(3.75 * x) ** 2
    const low = 0.185 + 0.039 * x
    const lip = [
      [u, y, z],
      p(x, y - 0.008, nose + 0.014),
      p(x, y - 0.028, nose - 0.004),
      p(x, h + 0.018, nose),
      p(x, h, nose + 0.031)
    ]
    const mouth = [
      lip[4],
      p(x, h - 0.026, nose + 0.132),
      p(x, low + 0.014, nose + 0.14),
      p(x, low, nose + 0.015)
    ]
    const splitter = [
      mouth[3],
      p(x, 0.16, nose - 0.063),
      p(x, 0.122, nose - 0.066),
      p(x, 0.108, nose - 0.039),
      p(x, 0.135, -2.033)
    ]
    return { lip, mouth, splitter }
  })
  m.patch(
    'paint',
    sections.map(v => v.lip)
  )
  m.patch(
    'trim',
    sections.map(v => v.mouth),
    black
  )
  m.patch(
    'weave',
    sections.map(v => v.splitter)
  )
  for (const x of range(19, 0.011, 0.426)) {
    const top = 0.349 - 0.057 * Math.sin(3.75 * x) ** 2
    m.patch(
      'trim',
      [
        [p(x, top, -2.273), p(x + 0.005, top, -2.263)],
        [p(x, 0.201, -2.282), p(x + 0.005, 0.201, -2.27)]
      ],
      carbon
    )
  }
  const outer = sections.at(-1)
  m.patch(
    'paint',
    [...outer.lip, ...outer.mouth, ...outer.splitter].map(v => [
      v,
      doorPoint(front, THREE.MathUtils.clamp((front.h - v[1]) / (front.h - 0.165), 0, 1))
    ])
  )
  const bar = (a, b) =>
    m.patch(
      'paint',
      loft(
        [
          [a, 0.338, -2.331],
          [a + 0.046, 0.296, -2.341],
          [b, 0.178, -2.391]
        ],
        5
      ).map(([x, h, z]) => [
        p(x - 0.047, h, z + 0.089),
        p(x - 0.028, h, z),
        p(x + 0.019, h, z - 0.024),
        p(x + 0.05, h, z + 0.067)
      ])
    )
  bar(0.421, 0.541)
  bar(0.82, 0.804)
  for (let i = 0; i < 3; i++) {
    const y = 0.254 + 0.036 * i
    m.patch(
      'trim',
      [
        [p(0.542, y, -2.278), p(0.548, y + 0.012, -2.302)],
        [p(0.823, y + 0.029, -2.301), p(0.817, y + 0.045, -2.317)]
      ],
      carbon
    )
  }

  // Trace the headlamp apertures along the rising, rounded wings.
  const bonnet = (z, f, d) => {
    const sec = section(z, s)
    const curve = sec.arc.map(([x, y]) => [Math.abs(x) / sec.w, y])
    return p(f * sec.w, profile(curve, f)[0] + d, z)
  }
  const lens = loft(
    [
      [-2.304, 0.492, 0.52],
      [-2.284, 0.533, 0.741],
      [-2.211, 0.689, 0.916],
      [-2.091, 0.838, 0.945],
      [-1.997, 0.912, 0.922]
    ],
    detailed ? 7 : 3
  )
  const housing = (a, b, l, mat, col) =>
    m.patch(
      mat,
      lens.map(([z, v, w]) => range(5, a, b).map(t => bonnet(z, mix(v, w, t), l))),
      col
    )
  housing(-0.06, 1.043, 0.011, 'trim', steel)
  housing(0, 1, 0.016, 'glass')
  housing(0.055, 0.242, 0.02, 'light')
  housing(0.775, 0.942, 0.021, 'light')
  const duct = loft(
    [
      [-1.979, 0.316, 0.325],
      [-1.876, 0.274, 0.412],
      [-1.739, 0.293, 0.449],
      [-1.516, 0.412, 0.476],
      [-1.463, 0.459, 0.461]
    ],
    5
  )
  m.patch(
    'trim',
    duct.map(([z, a, b]) => range(4, a, b).map(u => bonnet(z, u, 0.007))),
    deep
  )
  m.patch(
    'paint',
    duct.map(([z, a]) => [bonnet(z, a, 0.01), bonnet(z, a - 0.021, 0.023), bonnet(z, a - 0.072, 0.002)])
  )
  if (detailed) {
    for (let i = 0; i < 4; i++) {
      const z = -1.856 + 0.071 * i
      const a = 0.297 + i * 0.027
      m.patch(
        'trim',
        [
          [bonnet(z, a, 0.01), bonnet(z, 0.408 + i * 0.014, 0.01)],
          [bonnet(z + 0.019, a + 0.016, 0.029), bonnet(z + 0.012, 0.402 + i * 0.014, 0.032)]
        ],
        steel
      )
    }
    m.patch(
      'trim',
      range(28, -2.27, -1.123).map(z => [bonnet(z, 0.49, 0.003), bonnet(z, 0.496, 0.003)]),
      carbon
    )
  }
}

// Build one wheel about local X. Its visible side faces +X.
function wheel(power, center = false) {
  const m = new Panels(power)
  const polar = (x, r, a) => [x, Math.sin(a) * r, Math.cos(a) * r]
  const lathe = (section, color) =>
    m.patch(
      'trim',
      range(37, 0, tau).map(a => section.map(([x, r]) => polar(x, r, a))),
      color
    )
  lathe(
    [
      ...(center
        ? [[-0.31, radius]]
        : [
            [-0.31, 0],
            [-0.31, 0.307],
            [-0.304, 0.354]
          ]),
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
        spoke.map(([r, d, x, w]) => [polar(x - 0.021, r, a + sign * d - w), polar(x, r, a + sign * d - w)]),
        deep
      )
      m.patch(
        'trim',
        spoke.map(([r, d, x, w]) => [polar(x, r, a + sign * d - w), polar(x + 0.004, r, a + sign * d + w)]),
        power === 'flow' ? 0xffffff : power === 'pursuit' ? carbon : steel
      )
      m.patch(
        'trim',
        spoke.map(([r, d, x, w]) => [
          polar(x + 0.005, r, a + sign * d + w),
          polar(x + 0.003, r, a + sign * d + w * 0.129)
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
  // Centre lock and polished bolt heads. Small changes in face angle
  // let the spokes catch separate highlights as the wheel rotates.
  for (const a of range(5, 0, tau).slice(1)) {
    m.patch(
      'trim',
      range(6, 0, tau).map(q =>
        [-0.014, -0.006].map(x => [
          x,
          0.054 * Math.sin(a) + 0.007 * Math.sin(q),
          0.054 * Math.cos(a) + 0.007 * Math.cos(q)
        ])
      ),
      silver
    )
    m.patch(
      'trim',
      range(9, a + 0.089, a + 0.374).map(q => [polar(0.003, 0.311, q), polar(0.003, 0.317, q)]),
      steel
    )
  }
  lathe(
    [
      [0.003, 0.024],
      [0.008, 0.028],
      [0.008, 0]
    ],
    0xffb506
  )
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

// Chassis parts share the same hard points. Wheel coordinates are in world
// metres while the body floats above them on the raised and hover builds.
function axleLayout(chassis) {
  if (chassis === 'hover') return []
  const layout = []
  for (const sign of [-1, 1]) {
    const pair = (x, z, r = radius, depth = 0.31) => layout.push({ sign, x: sign * x, z, r, depth })
    if (chassis === 'lift') {
      for (const z of axles) pair(1.246, z, 0.465, 0.39)
      continue
    }
    pair(1.038, axles[0])
    if (chassis === 'six') {
      pair(1.23, 0.702, 0.343, 0.254)
      pair(1.23, axles[1], 0.343, 0.254)
    } else if (chassis !== 'trike') pair(1.062, axles[1])
  }
  if (chassis === 'trike') layout.push({ sign: 1, x: 0.219, z: 2.05, r: 0.399, depth: 0.438 })
  return layout
}

// Angular skid plates, separate lower control arms and uprights.
function suspension(m, s, chassis, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  if (chassis === 'trike') {
    m.solid(
      'trim',
      [p(0.246, 0.307, 2.074), p(0.246, 0.38, 0.94), p(0.246, 0.59, 1.063), p(0.246, 0.473, 2.116)],
      [s * 0.058, 0, 0],
      deep
    )
    m.patch('paint', [
      [p(0.31, 0.36, 2.041), p(0.31, 0.425, 2.092)],
      [p(0.31, 0.51, 1.003), p(0.31, 0.56, 1.017)]
    ])
    m.solid(
      'trim',
      [p(0.271, 0.388, 1.94), p(0.271, 0.957, 1.625), p(0.271, 0.88, 1.44), p(0.271, 0.346, 1.788)],
      [s * 0.014, 0, 0],
      steel
    )
    m.patch(
      'trim',
      range(18, 0.32, 2.51).map(q =>
        [0.237, 0.229, 0].map((x, i) =>
          p(x, 0.399 + [0.422, 0.45, 0.46][i] * Math.sin(q), 2.05 + [0.422, 0.45, 0.46][i] * Math.cos(q))
        )
      ),
      deep
    )
    m.patch(
      'paint',
      range(16, 0.32, 2.51).map(q =>
        [0.13, 0.158].map(x => p(x, 0.399 + 0.459 * Math.sin(q), 2.05 + 0.459 * Math.cos(q)))
      )
    )
    return
  }
  if (chassis === 'six') {
    for (const z of [0.702, 1.41]) {
      const loop = (a, r, x) => p(x, 0.343 + Math.sin(a) * r, z + Math.cos(a) * r)
      m.patch(
        'trim',
        range(18, 0.15, Math.PI - 0.15).map(q => [
          loop(q, 0.358, 1.239),
          loop(q, 0.394, 1.253),
          loop(q, 0.41, 0.935)
        ]),
        deep
      )
      m.patch(
        'paint',
        range(17, 0.31, Math.PI - 0.31).map(q => [loop(q, 0.374, 1.252), loop(q, 0.393, 1.258)])
      )
    }
    m.patch('paint', [
      [p(0.932, 0.562, 0.14), p(1.18, 0.415, 0.324)],
      [p(0.983, 0.78, 0.7), p(1.249, 0.755, 0.695)],
      [p(1.048, 0.828, 1.407), p(1.253, 0.761, 1.404)],
      [p(1, 0.555, 1.925), p(1.189, 0.468, 1.802)]
    ])
    m.patch(
      'trim',
      [
        [p(1.25, 0.747, 0.657), p(1.25, 0.694, 0.939)],
        [p(1.255, 0.756, 1.38), p(1.25, 0.688, 1.158)]
      ],
      black
    )
    m.patch('lamp', [
      [p(1.201, 0.46, 1.821), p(1.214, 0.483, 1.811)],
      [p(1.025, 0.476, 1.905), p(1.031, 0.495, 1.893)]
    ])
    return
  }
  if (chassis !== 'lift') return
  m.solid(
    'trim',
    [p(0.834, 0.242, -1.862), p(0.834, 0.272, 1.911), p(0.834, 0.571, 1.973), p(0.834, 0.545, -1.924)],
    [s * -0.796, 0, 0],
    deep
  )
  m.solid(
    'trim',
    [p(0.741, 0.33, -0.9), p(1.073, 0.33, -0.704), p(1.103, 0.33, 0.602), p(0.721, 0.33, 0.87)],
    [0, 0.077, 0],
    carbon
  )
  for (const z of axles) {
    m.patch(
      'trim',
      range(14, 0.05, Math.PI - 0.05).map(q =>
        [
          [1.23, 0.502],
          [1.27, 0.503],
          [1.28, 0.545],
          [0.95, 0.578]
        ].map(([x, r]) => p(x, 0.473 + Math.sin(q) * r, z + Math.cos(q) * r))
      ),
      deep
    )
    for (const dir of [-1, 1]) {
      m.solid(
        'trim',
        [
          p(0.4, 0.32, z + dir * 0.4),
          p(0.95, 0.393, z),
          p(0.97, 0.401, z + dir * 0.13),
          p(0.521, 0.341, z + dir * 0.461)
        ],
        [0, 0.062, 0],
        steel
      )
    }
    if (detailed)
      for (let i = 0; i < 6; i++) {
        const y = 0.488 + i * 0.046
        m.patch(
          'trim',
          [
            [p(0.88, y, z - 0.08), p(0.88, y + 0.025, z - 0.08)],
            [p(0.823, y + 0.024, z + 0.078), p(0.823, y + 0.046, z + 0.078)]
          ],
          0xff5737
        )
      }
  }
  m.patch(
    'trim',
    [
      [p(0.004, 0.222, 1.93), p(0.004, 0.326, 2.171)],
      [p(0.819, 0.247, 1.93), p(0.82, 0.329, 2.12)]
    ],
    steel
  )
  m.solid(
    'trim',
    [p(0.034, 0.314, 2.122), p(0.804, 0.334, 2.077), p(0.746, 0.477, 2.163), p(0.031, 0.493, 2.183)],
    [0, 0, 0.039],
    deep
  )
  m.patch('paint', [
    [p(0.021, 0.385, 2.199), p(0.021, 0.428, 2.222)],
    [p(0.782, 0.379, 2.144), p(0.74, 0.429, 2.18)]
  ])
}

// Turbine nacelles occupy the wheel wells and extend into side-mounted nozzles.
function hoverPods(m, s, detailed) {
  const p = (x, y, z) => [s * x, y, z]
  for (const z of axles) {
    const at = (r, q, x) => p(x, 0.397 + Math.sin(q) * r, z + Math.cos(q) * r)
    const ring = (mat, section, tint) =>
      m.patch(
        mat,
        range(detailed ? 32 : 16, 0, tau).map(q => section.map(([r, x]) => at(r, q, x))),
        tint
      )
    ring(
      'trim',
      [
        [0.369, 0.757],
        [0.381, 1.061],
        [0.352, 1.17],
        [0.312, 1.185],
        [0.299, 1.127],
        [0.002, 1.127]
      ],
      deep
    )
    ring(
      'paint',
      [
        [0.348, 1.177],
        [0.359, 1.181],
        [0.378, 1.119]
      ],
      deep
    )
    ring('blue', [
      [0.31, 1.19],
      [0.281, 1.18]
    ])
    ring('light', [
      [0.288, 1.184],
      [0.281, 1.179]
    ])
    ring('paint', [
      [0.148, 1.132],
      [0.092, 1.21],
      [0, 1.218]
    ])
    ring('blue', [
      [0.082, 1.218],
      [0.064, 1.219],
      [0, 1.221]
    ])
    for (const a of range(12, 0, tau).slice(1)) {
      m.patch(
        'trim',
        [
          [at(0.136, a, 1.163), at(0.13, a + 0.168, 1.155)],
          [at(0.278, a + 0.29, 1.169), at(0.278, a + 0.517, 1.141)]
        ],
        steel
      )
    }
    // Ground-facing jet vanes.
    m.patch(
      'blue',
      range(12, 0, tau).map(q => [
        p(0.933 + 0.236 * Math.sin(q), 0.047, z + 0.295 * Math.cos(q)),
        p(0.933 + 0.211 * Math.sin(q), -0.001, z + 0.261 * Math.cos(q))
      ])
    )
    m.patch(
      'trim',
      range(6).map(t => [
        p(0.713, 0.057, z - 0.326 + t * 0.64),
        p(1.026, 0.076, z - 0.299 + t * 0.598),
        p(1.02, 0.004, z - 0.261 + t * 0.522)
      ]),
      deep
    )
    m.patch('blue', [
      [p(0.736, -0.006, z - 0.29), p(1.024, -0.006, z - 0.251)],
      [p(0.736, -0.006, z + 0.29), p(1.024, -0.006, z + 0.251)]
    ])
  }
  m.solid(
    'trim',
    [p(1.047, 0.094, -0.988), p(1.135, 0.171, -0.735), p(1.176, 0.266, 0.781), p(1.04, 0.114, 1.088)],
    [s * -0.255, 0, 0],
    deep
  )
  m.patch('blue', [
    [p(1.053, 0.108, -0.934), p(1.078, 0.137, -0.946)],
    [p(1.154, 0.157, -0.668), p(1.155, 0.199, -0.677)],
    [p(1.19, 0.229, 0.818), p(1.19, 0.281, 0.829)]
  ])
}

// Modular rear wings are shared by all paint and chassis combinations.
function fins(m, s) {
  const p = (z, y, d = 0) => [s * (0.803 + d + 0.245 * (y - 0.86)), y, z]
  const blade = [
    [0.921, 0.826],
    [1.256, 1.109],
    [2.136, 1.653],
    [2.273, 1.632],
    [2.228, 0.897]
  ]
  m.solid(
    'paint',
    blade.map(([z, y]) => p(z, y)),
    [s * 0.064, 0, 0]
  )
  m.patch(
    'trim',
    [
      [p(1.294, 1.038, 0.068), p(1.638, 0.946, 0.068)],
      [p(2.218, 1.557, 0.068), p(2.218, 1.019, 0.068)]
    ],
    deep
  )
  for (const y of [1.095, 1.175, 1.255])
    m.patch('light', [
      [p(1.964, y, 0.073), p(1.964, y + 0.037, 0.073)],
      [p(2.194, y + 0.101, 0.073), p(2.194, y + 0.146, 0.073)]
    ])
  m.patch('lamp', [
    [p(2.245, 0.962), p(2.245, 0.962, 0.06)],
    [p(2.282, 1.6), p(2.282, 1.6, 0.06)]
  ])
  m.patch(
    'trim',
    [
      [p(0.991, 0.948), p(1.025, 0.924)],
      [p(2.124, 1.661), p(2.273, 1.639)]
    ],
    deep
  )
}
function skyWing(m, s) {
  const p = (x, y, z) => [x * s, y, z]
  for (const z of [1.566, 2.038]) {
    m.solid(
      'trim',
      [p(0.526, 0.825, z), p(0.526, 0.838, z + 0.105), p(0.826, 1.683, 2.128), p(0.8, 1.685, 1.984)],
      [s * 0.048, 0, 0],
      deep
    )
  }
  for (const [width, h] of [
    [1.206, 1.572],
    [1.279, 1.724]
  ]) {
    m.patch(
      h > 1.6 ? 'paint' : 'trim',
      range(9).map(t => {
        const y = h + 0.074 * t * t,
          z = 2.043 - 0.179 * t
        return [
          [-0.161, 0.024],
          [-0.148, 0.069],
          [0.041, 0.078],
          [0.264, 0.132],
          [0.247, 0.063],
          [0.113, 0.032],
          [-0.161, 0.024]
        ].map(([v, u]) => p(width * t, y + u, z + v))
      }),
      deep
    )
    m.solid(
      'trim',
      [
        p(width, h - 0.025, 1.659),
        p(width, h + 0.239, 1.791),
        p(width, h + 0.277, 2.179),
        p(width, h - 0.041, 2.146)
      ],
      [s * 0.023, 0, 0],
      deep
    )
    for (let i = 0; i < 3; i++) {
      const z = 1.817 + 0.092 * i
      m.patch('paint', [
        [p(width + 0.026, h + 0.198, z), p(width + 0.026, h + 0.198, z + 0.053)],
        [p(width + 0.026, h + 0.019, z - 0.084), p(width + 0.026, h + 0.019, z - 0.028)]
      ])
    }
  }
  m.patch(
    'lamp',
    range(10).map(t => [
      p(t * 1.222, 1.822 + 0.074 * t * t, 2.308 - 0.179 * t),
      p(t * 1.222, 1.851 + 0.074 * t * t, 2.314 - 0.179 * t)
    ])
  )
}

const airfoils = new Map()
function spoiler(aero, power) {
  const id = aero === 'sport' ? power : aero
  if (!airfoils.has(id)) {
    const m = new Panels(power)
    for (const s of [-1, 1]) {
      if (aero === 'fin') fins(m, s)
      else if (aero === 'wing') skyWing(m, s)
      else if (aero === 'sport') {
        if (power === 'pursuit') ducktail(m, s)
        else wing(m, s)
      }
    }
    airfoils.set(id, m.geometry())
  }
  return airfoils.get(id)
}

function bakeWheels(m, layout) {
  for (const { sign, x, z, r, depth } of layout) {
    const point = (dx, rad, a) => [x + sign * dx, r + rad * Math.sin(a), z + rad * Math.cos(a)]
    const angles = range(27, 0, tau)
    m.patch(
      'trim',
      angles.map(a => [
        point(-depth, 0, a),
        point(-depth, r, a),
        point(-0.017, r, a),
        point(0, 0.89 * r, a),
        point(0, 0, a)
      ]),
      tire
    )
    m.patch(
      'trim',
      angles.map(a => [point(0.003, 0.79 * r, a), point(0.003, 0.762 * r, a)]),
      silver
    )
    m.patch(
      'trim',
      angles.map(a => [point(0.003, 0.632 * r, a), point(0.003, 0.336 * r, a)]),
      carbon
    )
    m.patch(
      'trim',
      angles.map(a => [point(0.006, 0.075 * r, a), point(0.006, 0, a)]),
      0xffb506
    )
    m.patch(
      'trim',
      range(7, -0.42, 0.42).map(a => [point(0.004, 0.632 * r, a), point(0.004, 0.42 * r, a)]),
      0xcc1e10
    )
    for (const a of range(7, 0, tau).slice(1)) {
      for (const d of [-1, 1]) {
        m.patch(
          'trim',
          [
            [point(0.005, 0.102 * r, a - 0.188), point(0.005, 0.102 * r, a + 0.188)],
            [point(0.008, 0.38 * r, a + d * 0.04 - 0.081), point(0.005, 0.38 * r, a + d * 0.04 + 0.081)],
            [point(0.006, 0.768 * r, a + d * 0.175 - 0.043), point(0.005, 0.768 * r, a + d * 0.175 + 0.043)]
          ],
          0x89929a
        )
      }
    }
  }
}

function tread() {
  const m = new Panels()
  for (const a of range(23, 0, tau).slice(1)) {
    for (const i of [0, 1]) {
      const p = (x, q) => [-0.147 * i - x, 0.376 * Math.sin(q + a), 0.376 * Math.cos(q + a)]
      const d = i ? 0.047 : -0.048
      m.solid(
        'trim',
        [p(0.015, 0), p(0.15, d), p(0.15, d + 0.139), p(0.015, 0.114)],
        [0, -0.029 * Math.sin(a), -0.029 * Math.cos(a)],
        carbon
      )
    }
  }
  return m.geometry().get('trim')
}

const platforms = new Map()
function platform(chassis, detailed) {
  const key = chassis + detailed
  if (platforms.has(key)) return platforms.get(key)
  const frame = new Panels(),
    layout = axleLayout(chassis)
  for (const s of [-1, 1]) {
    if (chassis === 'hover') hoverPods(frame, s, detailed)
    else suspension(frame, s, chassis, detailed)
  }
  if (!detailed) bakeWheels(frame, layout)
  const parts = { layout, body: frame.geometry(), tread: chassis === 'lift' && detailed ? tread() : null }
  platforms.set(key, parts)
  return parts
}

// Shrink and raise the tail around a single, exposed centre-line wheel.
function narrowTail(mesh) {
  const pos = mesh.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const t = THREE.MathUtils.smoothstep(z, 0.49, 1.951)
    pos.setXYZ(i, x * (1 - 0.34 * t), mix(y, 0.715 + 0.565 * y, t), z - Math.max(0, z - 0.6) * 0.255)
  }
  mesh.computeVertexNormals()
}

const versions = new Map()
const rims = new Map()
const doors = new Map()
function model(detailed, power, trike) {
  const key = power + detailed + trike
  if (versions.has(key)) return versions.get(key)
  const m = new Panels(power)
  m.trike = trike
  for (const s of [-1, 1]) {
    const skin = shell(m, s, detailed)
    cockpit(m, s, detailed)
    rear(m, s, detailed, skin.at(-1))
    if (power === 'pursuit') interceptor(m, s)

    if (power === 'flow') driftKit(m, s, detailed)
    nose(m, s, detailed, skin[0])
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
  if (detailed && !rims.has(power)) rims.set(power, wheel(power))
  const result = {
    body: m.geometry(),
    wheel: rims.get(power),
    center: trike && detailed ? wheel(power, true) : null
  }
  for (const g of result.body.values()) {
    wrapCorners(g)
    if (trike) narrowTail(g)
  }
  versions.set(key, result)
  return result
}

function standard(color, metalness, roughness, vertexColors = false) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, vertexColors, side: THREE.DoubleSide })
}
// A sunlit sky band augments the low-dynamic-range panorama. Sample along
// the world-space reflection ray so highlights travel with the camera.
function reflectSky(material, strength) {
  material.onBeforeCompile = shader => {
    shader.uniforms.skyStrength = { value: strength }
    shader.fragmentShader =
      'uniform float skyStrength;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 sight = normalize(vViewPosition);
       vec3 ray = transformDirectionByInverseViewMatrix(reflect(-sight, normal), viewMatrix);
       float edge = 1.0 - clamp(dot(normal, sight), 0.0, 1.0);
       float height = ray.y + 0.055 * ray.x * ray.z;
       float horizon = smoothstep(0.021, 0.066, height) * (1.0 - smoothstep(0.098, 0.245, height));
       float skylight = smoothstep(0.245, 0.58, height) * (1.0 - smoothstep(0.61, 0.99, height));
       float clouds = 0.55 + 0.45 * smoothstep(-0.5, 0.8, ray.x - ray.z);
       vec3 dye=diffuseColor.rgb/max(.12,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
       if(skyStrength < 1.0) outgoingLight *= mix(vec3(.674),vec3(1.126),dye);
       float reflected = smoothstep(.415,.468,height) * (1. - smoothstep(.47,.555,height));
       if(skyStrength > 1.) outgoingLight+=vec3(.061,.139,.19)*reflected*clouds;
       outgoingLight += skyStrength * (0.36 + edge * edge) * clouds *
         (horizon * vec3(0.39, 0.47, 0.53) + skylight * vec3(0.076, 0.131, 0.186));
       #include <opaque_fragment>`
      )
  }
  return material
}

let weave
function carbonFibre() {
  if (weave) return weave
  const map = texture(
    ctx => {
      ctx.fillStyle = '#101016'
      ctx.fillRect(0, 0, 64, 64)
      for (let i = -1; i <= 4; i++)
        for (let j = -1; j <= 4; j++) {
          const x = i * 16,
            y = j * 16
          const strand = ctx.createLinearGradient(x, y, x + 15, y)
          strand.addColorStop(0, '#1c1d23')
          strand.addColorStop(0.5, '#353639')
          strand.addColorStop(1, '#19191e')
          ctx.fillStyle = strand
          if ((i + j) % 2 === 0) ctx.fillRect(x, y, 15, 31)
        }
    },
    64,
    64
  )
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(21, 21)
  map.rotation = Math.PI / 4
  weave = standard(0xc4c8cf, 0.47, 0.35)
  weave.map = map
  return weave
}
const trim = standard(0xffffff, 0.49, 0.44, true)
const hatch = reflectSky(standard(0x071324, 0.61, 0.206), 0.68)
hatch.transparent = true
hatch.opacity = 0.539
hatch.depthWrite = false
hatch.forceSinglePass = true
const glass = standard(0x0e1521, 0.38, 0.1)
const canopy = reflectSky(standard(0x07121f, 0.72, 0.071), 1.24)
const light = new THREE.MeshBasicMaterial({ color: 0xf2fcff, side: THREE.DoubleSide })
const blue = new THREE.MeshBasicMaterial({ color: 0x0cb5ff, side: THREE.DoubleSide })
const plane = new THREE.PlaneGeometry(1, 1)
let contact, singleContact, badge, glow, jets
function texture(draw, w = 512, h = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d', { willReadFrequently: true }))
  const result = new THREE.CanvasTexture(canvas)
  result.colorSpace = THREE.SRGBColorSpace
  result.anisotropy = 4
  return result
}
// Door decals conform to the curved surface, with UVs mirrored on the left.
function doorMark(decal) {
  const map = texture(
    ctx => {
      const dark = '#11141a'
      ctx.fillStyle = dark
      ctx.textAlign = 'center'
      if (decal === 'check') {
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
      } else if (decal === 'flow') {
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
      } else if (decal === 'spark') {
        const bolt = new Path2D('M445 41 H682 L534 153 H672 L292 335 L412 213 H286 Z')
        ctx.lineJoin = 'round'
        for (const [dy, width, ink] of [
          [12, 58, '#fffcdf'],
          [12, 42, '#151534'],
          [12, 22, '#ec245f'],
          [0, 19, '#151534']
        ]) {
          ctx.save()
          ctx.translate(0, dy)
          ctx.strokeStyle = ink
          ctx.lineWidth = width
          ctx.stroke(bolt)
          ctx.restore()
        }
        ctx.fillStyle = '#ffcd19'
        ctx.fill(bolt)
        ctx.fillStyle = '#fff8b0'
        ctx.fill(new Path2D('M445 41 H682 L394 146 Z'))
        ctx.fillStyle = '#22e9ff'
        for (const [x, y] of [
          [125, 92],
          [626, 248]
        ]) {
          ctx.save()
          ctx.translate(x, y)
          ctx.fill(new Path2D('M0 0 H202 L178 25 Z M49 48 H159 L143 65 Z'))
          ctx.restore()
        }
      } else if (decal === 'sun') {
        ctx.translate(480, 192)
        const sea = '#101339'
        const cream = '#fff1cf'
        for (const [y, color, extent] of [
          [-48, '#ff5666', 299],
          [0, '#ffad38', 345],
          [48, '#2ae0df', 299]
        ]) {
          ctx.fillStyle = color
          ctx.fillRect(-extent, y - 15, extent * 2, 30)
        }
        ctx.scale(0.92, 1)
        for (const [r, ink] of [
          [185, cream],
          [174, sea],
          [153, '#fc6477']
        ]) {
          ctx.beginPath()
          ctx.arc(0, 0, r, 0, Math.PI * 2)
          ctx.fillStyle = ink
          ctx.fill()
        }
        ctx.clip()
        const sunset = ctx.createLinearGradient(0, -153, 0, 23)
        sunset.addColorStop(0, '#e52068')
        sunset.addColorStop(1, '#ffb433')
        ctx.fillStyle = sunset
        ctx.fillRect(-160, -155, 320, 200)
        ctx.fillStyle = cream
        ctx.beginPath()
        ctx.arc(0, -12, 81, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = sea
        ctx.fill(new Path2D('M-155 -58 L-90 -21 L-43 15 H51 L161 -50 V160 H-155 Z'))
        ctx.fill(new Path2D('M-31 -65 Q-8 -78 16 -56 Q33 -81 60 -78 Q34 -69 18 -39 Q-2 -60 -31 -65'))
        ctx.fillStyle = '#28eddf'
        ctx.fill(new Path2D('M-165 32 Q-86 -3 1 36 T165 33 V70 Q85 101 0 62 T-165 71 Z'))
        ctx.fillStyle = cream
        ctx.fill(new Path2D('M-139 111 Q-64 62 9 97 T148 93 Q85 153 0 118 T-139 111'))
      } else {
        ctx.transform(1, 0, -0.2, 1, 54, 0)
        ctx.beginPath()
        ctx.roundRect(225, 22, 470, 336, 18)
        ctx.fill()
        ctx.fillStyle = '#da2229'
        ctx.fillRect(227, 22, 468, 26)
        ctx.fillStyle = dark
        ctx.fillRect(182, 28, 21, 324)
        ctx.fillStyle = 'white'
        ctx.font = '900 315px Arial, sans-serif'
        ctx.fillText('07', 456, 297)
      }
    },
    960,
    384
  )
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.09, alphaTest: 0.42 })
  return [-1, 1].map(s => {
    const g = new THREE.PlaneGeometry(0.866, 0.309, 19, 10)
    const pos = g.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const z = -0.307 - s * pos.getX(i),
        y = 0.398 + pos.getY(i)
      const surface = section(z, s)
      const v = Math.max(0, (surface.h - y) / (surface.h - surface.bottom))
      const coord = doorPoint(surface, v, 0.006)
      pos.setXYZ(i, coord[0], y, z)
    }

    return new THREE.Mesh(g, material)
  })
}

function addMarkings(car, trike, power, cabin, tail, livery, decal) {
  if (!contact) {
    const map = texture(ctx => {
      ctx.filter = 'blur(9px)'
      ctx.fillStyle = 'black'
      ctx.beginPath()
      ctx.roundRect(50, 45, 412, 166, 39)
      ctx.fill()
      for (const x of [111, 355]) for (const y of [39, 197]) ctx.fillRect(x, y, 46, 21)
    })
    contact = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.92 })
  }
  if (trike && !singleContact) {
    const map = texture(ctx => {
      ctx.filter = 'blur(12px)'
      ctx.fillStyle = 'black'
      ctx.beginPath()
      ctx.moveTo(51, 43)
      ctx.lineTo(275, 43)
      ctx.lineTo(457, 95)
      ctx.lineTo(457, 160)
      ctx.lineTo(275, 212)
      ctx.lineTo(51, 212)
      ctx.closePath()
      ctx.fill()
    })
    singleContact = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.78 })
  }
  const shadow = new THREE.Mesh(plane, trike ? singleContact : contact)
  shadow.scale.set(5.79, 2.93, 1)
  shadow.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  shadow.position.y = 0.012
  car.add(shadow)
  car.userData.shadow = shadow
  if (decal === 'auto') {
    const stock = power === 'pursuit' ? 'check' : power === 'flow' ? 'flow' : 'seven'
    decal = livery === 'stock' || livery === 'sponsor' ? stock : 'none'
  }
  if (['seven', 'check', 'flow', 'spark', 'sun'].includes(decal)) {
    if (!doors.has(decal)) doors.set(decal, doorMark(decal))
    for (const mark of doors.get(decal)) cabin.add(mark.clone())
  }
  if (!badge) {
    const map = texture(
      ctx => {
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
  plate.position.set(0, 0.526, 2.223)
  tail.add(plate)
}

// Additive gradients keep the LEDs and turbo readable without a bloom pass.
function makeJets() {
  const points = [],
    colors = [],
    faces = []
  const section = [
    [0, 0.061, 0x7dfcff, 1],
    [0.17, 0.066, 0x42baff, 0.89],
    [0.46, 0.041, 0x0051bb, 0.46],
    [0.82, 0, 0x0063ff, 0]
  ]
  for (const s of [-1, 1])
    for (const x of [0.637, 0.788]) {
      for (let i = 0; i <= 10; i++)
        section.forEach(([z, r, color, alpha], j) => {
          const a = (tau * i) / 10,
            n = points.length / 3
          points.push(s * x + r * Math.cos(a), r * Math.sin(a), z)
          colors.push(...new THREE.Color(color).toArray(), alpha)
          if (i && j) faces.push(n - 5, n - 4, n, n - 5, n, n - 1)
        })
    }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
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

// One additive layer for both banks of exhaust, with no fullscreen bloom.
// The first pair of quads faces the eye, the second follows the jets. The
// fifth quad stays at tyre height, even on the raised and hovering bodies.
let spillGeometry
function makeSpill(shadow, tail) {
  if (!spillGeometry) {
    const vertices = [],
      indices = []
    for (const bank of [-1, 1, -2, 2, 0]) {
      const start = vertices.length / 3
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        vertices.push(u, v, bank)
      indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    }
    spillGeometry = new THREE.BufferGeometry()
    spillGeometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    spillGeometry.setIndex(indices)
    spillGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 2.56), 2.25)
  }
  const uniforms = {
    outlet: { value: new THREE.Vector3(0.7125 * tail.scale.x, 0, tail.position.z + 2.363 * tail.scale.z) },
    strength: { value: 1 },
    road: { value: 1 },
    roll: { value: 0 }
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      uniform vec3 outlet;
      uniform float strength;
      uniform float road;
      uniform float roll;
      varying vec2 local;
      varying float energy;
      void main() {
        local=position.xy;
        float axis=position.z;
        vec3 point=vec3(sign(axis)*outlet.x,outlet.y,outlet.z);
        if(axis==0.0) {
          point.x=1.33*local.x;
          point.y=.027-point.x*roll;
          point.z+=.32+local.y*(.90+.63*strength);
          energy=.27*strength*road;
        } else if(abs(axis)==2.0) {
          point.x+=.301*local.x;
          point.z+=(.29+.72*local.y)*strength;
          energy=.60*strength;
        } else {
          point.z+=.12;
          energy=.83*strength;
        }
        vec4 eye=modelViewMatrix*vec4(point,1.);
        if(abs(axis)==1.0) eye.xy+=local*vec2(.47,.269)*strength;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying float energy;
      void main(){
        float falloff=max(0.,1.-dot(local,local));
        float core=falloff*falloff;
        vec3 colour=mix(vec3(.012,.31,1.),vec3(.14,.84,1.),core);
        gl_FragColor=vec4(colour,energy*core);
      }
    `
  })
  const spill = new THREE.Mesh(spillGeometry, mat)
  spill.renderOrder = 2
  spill.visible = false
  spill.userData.dispose = () => {
    mat.dispose()
    if (spill.material !== mat) spill.material.dispose()
  }
  let ground = 1
  spill.onBeforeRender = () => {
    // The world updates the contact shadow after physics for the current frame.
    uniforms.road.value = shadow.visible ? ground : 0
  }
  spill.userData.update = (dt, speed, boosting, roll, phase) => {
    spill.visible = !!boosting
    ground = shadow.visible ? Math.min(1, ground + dt * 10) : 0
    if (!boosting) return
    uniforms.outlet.value.y = tail.parent.position.y + tail.position.y + 0.294 * tail.scale.y
    uniforms.strength.value = 0.64 + 0.36 * Math.min(1, speed / 41) + 0.035 * Math.sin(phase)
    uniforms.roll.value = roll
  }
  return spill
}

function makeGlow() {
  glow ??= texture(ctx => {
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

function finishPaint(color, finish, detailed) {
  if (finish === 'matte') return standard(color, 0.09, 0.93, true)
  if (finish === 'chrome') {
    const m = standard(color, 0.935, 0.075, true)
    m.envMapIntensity = 1.42
    return m
  }
  if (finish === 'pearl') {
    const pearl = { color, metalness: 0.53, roughness: 0.17, vertexColors: true, side: THREE.DoubleSide }
    const m = detailed
      ? new THREE.MeshPhysicalMaterial({
          ...pearl,
          iridescence: 0.94,
          clearcoat: 1,
          clearcoatRoughness: 0.135
        })
      : new THREE.MeshStandardMaterial(pearl)
    m.color.lerp(new THREE.Color(0xdedcff), 0.19)
    return m
  }
  if (!detailed) return reflectSky(standard(color, 0.31, 0.158, true), 0.75)
  return reflectSky(
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.29,
      roughness: 0.145,
      clearcoat: 0.87,
      clearcoatRoughness: 0.08,
      vertexColors: true,
      side: THREE.DoubleSide
    }),
    0.67
  )
}

// Unroll the sides along the shoulder, continuing the same graphic over
// the roof. Every chassis shares the same livery coordinates and textures.
function unwrap(g) {
  const pos = g.getAttribute('position'),
    uv = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const d = x + Math.sign(x) * Math.min(1, x * x * 1.3) * Math.max(0, 0.87 - y) * 1.29
    uv.push(0.5 + z / 5, 0.5 - d / 4)
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
}

const wraps = new Map()
function liveryMaterial(livery) {
  if (wraps.has(livery)) return wraps.get(livery)
  const map = texture(
    ctx => {
      ctx.translate(640, 512)
      function band(color, y, w) {
        ctx.fillStyle = color
        ctx.fillRect(-638, y, 1276, w)
      }
      function star(x, y, r) {
        ctx.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2,
            d = i % 2 ? 0.44 * r : r
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
        }
        ctx.closePath()
        ctx.stroke()
        ctx.fill()
      }
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(1, s)
        if (livery === 'stripes') {
          for (const y of [0, 212, 320]) {
            band('#111424', y, 79)
            band('#f7f3ed', y + 5, 40)
            band('#fb3d2d', y + 56, 16)
          }
        }
        if (livery === 'flame') {
          const fill = ctx.createLinearGradient(-600, 0, 550, 0)
          fill.addColorStop(0, '#ffda18')
          fill.addColorStop(0.34, '#ff5614')
          fill.addColorStop(0.7, '#ea1e36')
          fill.addColorStop(1, '#a70c4c')
          ctx.fillStyle = fill
          for (const [x, y, w] of [
            [-633, 0, 1.19],
            [-623, 145, 0.95],
            [-322, 247, 0.88],
            [-245, 317, 0.77],
            [197, 56, 0.73],
            [184, 219, 0.86]
          ]) {
            ctx.save()
            ctx.translate(x, y)
            ctx.scale(w, w)
            ctx.beginPath()
            ctx.moveTo(0, 11)
            ctx.bezierCurveTo(116, 33, 168, 89, 290, 15)
            ctx.bezierCurveTo(227, 101, 131, 43, 103, 97)
            ctx.bezierCurveTo(157, 145, 243, 64, 348, 99)
            ctx.bezierCurveTo(287, 74, 404, 31, 474, 6)
            ctx.bezierCurveTo(384, 98, 425, 160, 208, 137)
            ctx.bezierCurveTo(211, 170, 304, 167, 322, 215)
            ctx.bezierCurveTo(177, 146, 169, 251, 0, 166)
            ctx.closePath()
            ctx.lineJoin = 'round'
            ctx.lineWidth = 13
            ctx.strokeStyle = '#661126'
            ctx.stroke()
            ctx.lineWidth = 7
            ctx.strokeStyle = '#ffe768'
            ctx.stroke()
            ctx.fill()
            ctx.restore()
          }
        }
        if (livery === 'wave') {
          for (const shift of [-18, 161, 302]) {
            let y = shift
            for (const [color, width] of [
              ['#160b39', 9],
              ['#812ee8', 20],
              ['#ff42a9', 24],
              ['#ffe3b2', 11],
              ['#03ffff', 26],
              ['#191e50', 12]
            ]) {
              ctx.beginPath()
              ctx.moveTo(-660, y)
              ctx.bezierCurveTo(-275, y + 186, 21, y - 58, 267, y + 51)
              ctx.bezierCurveTo(381, y + 83, 511, y + 28, 655, y + 16)
              ctx.strokeStyle = color
              ctx.lineWidth = width
              ctx.stroke()
              y += width * 0.95
            }
          }
        }
        if (livery === 'stars') {
          band('#171332', 5, 33)
          band('#ffbe2d', 38, 6)
          for (let i = 0; i < 9; i++) {
            ctx.strokeStyle = '#171332'
            ctx.lineWidth = 9
            ctx.fillStyle = i % 2 ? '#fffaf0' : '#ffc029'
            star(-546 + i * 134, 121 + ((i * 29) % 65), i % 2 ? 43 : 65)
            star(-533 + i * 128, 268 + ((i * 54) % 141), i % 3 ? 52 : 76)
          }
        }
        if (livery === 'sponsor') {
          band('#12131d', 0, 67)
          band('#fff6ef', 67, 11)
          for (const x of [-561, -491, 113, 192, 271, 350]) {
            ctx.fillStyle = x > 0 ? '#141823' : '#fc4738'
            ctx.beginPath()
            ctx.moveTo(x, 76)
            ctx.lineTo(x + 54, 76)
            ctx.lineTo(x - 174, 514)
            ctx.lineTo(x - 231, 514)
            ctx.fill()
          }
          for (let i = 0; i < 12; i++)
            for (let j = 0; j < 3; j++) {
              ctx.fillStyle = (i + j) % 2 ? '#fbfbfb' : '#151621'
              ctx.fillRect(-525 + i * 26, 174 + j * 26, 26, 26)
            }
        }
        ctx.restore()
      }
      if (livery === 'sponsor') {
        ctx.rotate(-Math.PI / 2)
        ctx.fillStyle = 'white'
        ctx.textAlign = 'center'
        ctx.font = 'italic 900 66px Arial,sans-serif'
        ctx.fillText('TL', 0, 56)
      }
    },
    1280,
    1024
  )
  const material = new THREE.MeshStandardMaterial({
    map,
    side: THREE.DoubleSide,
    alphaTest: 0.39,
    metalness: 0.24,
    roughness: 0.32,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  wraps.set(livery, material)
  return material
}

let hoverLight
function reflectedLight() {
  if (!hoverLight) {
    const map = texture(ctx => {
      for (const x of [98, 414])
        for (const y of [61, 195]) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, 60)
          g.addColorStop(0, '#67ffff')
          g.addColorStop(0.43, '#0e9fff88')
          g.addColorStop(1, '#0055ff00')
          ctx.fillStyle = g
          ctx.fillRect(x - 76, y - 76, 152, 152)
        }
    })
    hoverLight = new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.89
    })
  }
  const glow = new THREE.Mesh(plane, hoverLight)
  glow.renderOrder = 1
  return glow
}

export function createCar(
  color,
  detailed = true,
  power = 'pack',
  chassis = 'street',
  aero = 'sport',
  finish = 'gloss',
  livery = 'stock',
  decal = 'auto'
) {
  const car = new THREE.Group()
  const trike = chassis === 'trike'
  const hover = chassis === 'hover'
  const data = model(detailed, power, trike)
  const frame = platform(chassis, detailed)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xff1327, side: THREE.DoubleSide })
  const materials = {
    paint: finishPaint(color, finish, detailed),
    trim,
    weave: carbonFibre(),
    canopy,
    hatch,
    glass,
    stock: glass,
    lamp,
    light,
    blue
  }
  const cabin = new THREE.Group()
  const rearWing = new THREE.Group()
  const tail = new THREE.Group()
  const lift = chassis === 'lift' ? 0.31 : hover ? 0.289 : 0
  car.add(cabin)
  cabin.position.y = lift
  cabin.add(rearWing, tail)
  if (trike) {
    rearWing.scale.set(0.793, 0.77, 0.745)
    rearWing.position.set(0, 0.495, 0.153)
    tail.scale.set(0.66, 0.565, 0.745)
    tail.position.set(0, 0.715, 0.153)
  }
  function assemble(target, parts, wrapped = false) {
    for (const [name, g] of parts) {
      if (name === 'stock' && livery !== 'stock') continue
      target.add(new THREE.Mesh(g, materials[name]))
      if (name === 'paint' && wrapped && livery !== 'stock') {
        target.add(new THREE.Mesh(g, liveryMaterial(livery)))
      }
    }
  }
  assemble(cabin, data.body, true)
  assemble(rearWing, spoiler(aero, power), true)
  assemble(hover ? cabin : car, frame.body)
  const wheels = []
  car.userData.cabin = cabin
  car.userData.wheels = wheels
  car.userData.rideHeight = lift
  if (detailed)
    for (const { sign, x, z, r, depth } of frame.layout) {
      const single = trike && z > 0
      const mesh = new THREE.Mesh(single ? data.center : data.wheel, trim)
      mesh.scale.set((sign * depth) / (single ? 0.62 : 0.31), r / radius, r / radius)
      mesh.position.set(x, r, z)
      mesh.rotation.order = 'YXZ'
      if (single) {
        const inside = new THREE.Mesh(data.center, trim)
        inside.position.x = -0.62
        inside.scale.x = -1
        mesh.add(inside)
      }
      if (frame.tread) mesh.add(new THREE.Mesh(frame.tread, trim))
      wheels.push(mesh)
      car.add(mesh)
    }
  addMarkings(car, trike, power, cabin, tail, livery, decal)
  if (chassis === 'lift' || chassis === 'six') car.userData.shadow.scale.y = 3.37
  if (hover) {
    const ground = reflectedLight()
    // Parent it to the road shadow so ramps and jumps move both together.
    ground.scale.set(4.57 / 5.79, 3.8 / 2.93, 1)
    ground.position.set(0, 0, 0.005)
    car.userData.shadow.add(ground)
  }
  const brakeGlow = makeGlow()
  jets ??= makeJets()
  const exhaust = jets.clone()
  exhaust.position.set(0, 0.294, 2.363)
  exhaust.visible = false
  tail.add(brakeGlow, exhaust)
  const spill = makeSpill(car.userData.shadow, tail)
  car.add(spill)
  let phase = 0
  car.userData.setColor = hex => {
    materials.paint.color.set(hex)
    if (finish === 'pearl') materials.paint.color.lerp(new THREE.Color(0xdedcff), 0.19)
  }
  car.userData.update = (dt, speed, steer, boosting, braking) => {
    if (!car.userData.chassis)
      for (const wheel of wheels) {
        wheel.rotation.x -= (speed * dt) / wheel.position.y
        if (wheel.position.z < 0) wheel.rotation.y = -steer * 0.23
      }
    lamp.color.setHex(braking ? 0xff8269 : 0xff1327)
    brakeGlow.material.opacity = braking ? 0.83 : 0.24
    exhaust.visible = !!boosting
    phase += dt * 39
    if (hover) cabin.position.y = lift + 0.034 * Math.sin(phase * 0.095)
    spill.userData.update(dt, speed, boosting, car.rotation.z, phase)
    if (boosting) exhaust.scale.z = 0.95 + 0.13 * Math.sin(phase) + 0.1 * Math.cos(phase * 1.93)
  }
  car.userData.dispose = () => {
    materials.paint.dispose()
    lamp.dispose()
    brakeGlow.material.dispose()
    spill.userData.dispose()
  }
  return car
}
