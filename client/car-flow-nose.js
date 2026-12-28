// The projector and the light guides sit in real pockets in the fenders.
// Their mouths share the painted shoulder coordinates in both detail tiers.
import { MathUtils } from 'three'
import {
  black,
  carbon,
  deep,
  deckRail,
  doorPoint,
  loft,
  mix,
  profile,
  range,
  section,
  silver,
  steel,
  tau
} from './car-curves.js'

const { min, max, sin, cos, abs, PI } = Math
const { smoothstep } = MathUtils
const alloy = 0x91a1b2

function fender(m, s, fine, skin) {
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(row => row.deck === s)
  const end = skin.findIndex(row => row.z > -1.614)
  const deck = skin.slice(0, end + 1).map(row => deckRail(row, fine))
  // Lofted profiles may have subdivided an edge. Locate the two creases
  // by their shared section coordinates instead of a fixed column count.
  const seam = i => deck[0].findIndex(p => abs(p[0] - skin[0].arc[i][0]) < 0.00001)
  const left = seam(2),
    right = seam(9)
  if (left < 0 || right <= left || end < 2) throw Error('Sirena fender rails')
  // Slim leading point, broad lens over the projectors, then a long return.
  const outline = [
    [-2.275, 0.463, 0.463],
    [-2.253, 0.478, 0.602],
    [-2.217, 0.508, 0.743],
    [-2.163, 0.547, 0.838],
    [-2.102, 0.586, 0.881],
    [-2.019, 0.641, 0.913],
    [-1.932, 0.702, 0.921],
    [-1.81, 0.796, 0.91],
    [-1.736, 0.852, 0.903],
    [-1.694, 0.894, 0.894]
  ]
  const start = outline[0][0],
    finish = outline.at(-1)[0]
  const zs = outline.map(r => r[0])
  for (const r of skin.slice(1, end)) if (zs.every(z => abs(z - r.z) > 0.0001)) zs.push(r.z)
  zs.sort((a, b) => a - b)
  const planes = new Map()
  const station = z => {
    if (planes.has(z)) return planes.get(z)
    const row = skin.findIndex(r => r.z >= z)
    const t = (z - skin[row - 1].z) / (skin[row].z - skin[row - 1].z)
    const low = deck[row - 1],
      high = deck[row]
    const at = k => low[k].map((v, i) => mix(v, high[k][i], t))
    const w = abs(mix(low[left][0], high[left][0], t)),
      b = abs(mix(low[right][0], high[right][0], t))
    const heights = deckRail(section(z, s, m.body), fine).map(([x, y]) => [abs(x), y])
    const shoulder = (x, d) => [s * x, profile(heights, x)[0] + d, z]
    const [a, c] = profile(outline, max(start, min(z, finish)))
    const point = { w, b, a, c, at, shoulder }
    planes.set(z, point)
    return point
  }
  const paint = (z, inside) => {
    const { w, b, a, c, at, shoulder } = station(z)
    const x = inside ? a : c
    const u = inside ? w : b
    const r = fine ? [0, 0.201, 0.411, 0.574, 0.729, 0.891, 1] : [0, 0.452, 0.724, 1]
    const ring = r.map(t => shoulder(mix(u, x, t), 0.0067 * t * t * (inside ? 1.3 : 1)))
    ring[0] = at(inside ? left : right)
    return inside ? ring : ring.reverse()
  }
  const l = zs.map(z => paint(z, true)),
    r = zs.map(z => paint(z, false))
  // Subdivide the two retained border triangles at each extra lens
  // station. This keeps their edges sealed when wrapCorners sweeps
  // the fenders back, even in the sparsely sampled traffic shell.
  const first = panel.points.length / 3
  const stride = l[0].length
  m.patch('paint', l, carbon, true)
  m.patch('paint', r, carbon, true)
  const reach = k => (k === left ? first : first + zs.length * stride + stride - 1)
  const shared = new Map(),
    cuts = new Map()
  for (const k of [left, right]) {
    for (let i = 0; i < zs.length; i++) {
      const node = reach(k) + i * stride
      const row = skin.findIndex(p => p.z >= zs[i] - 0.0001)
      const v = offset + row * width + k
      if (abs(skin[row].z - zs[i]) < 0.0001) shared.set(node, v)
      else {
        const a = v - width
        if (!cuts.has(a)) cuts.set(a, [a])
        cuts.get(a).push(node)
      }
    }
  }
  const faces = panel.faces,
    kept = []
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2]
    const j = a - offset
    if (j >= 0 && j < width * end && j % width >= left && j % width < right) continue
    const outer = c === a + width && cuts.get(a)
    const inner = c === b + width && cuts.get(b)
    const chain = outer || inner
    if (chain) {
      chain.push(c)
      for (let h = 1; h < chain.length; h++)
        if (outer) kept.push(chain[h - 1], b, chain[h])
        else kept.push(a, chain[h - 1], chain[h])
    } else kept.push(shared.get(a) ?? a, shared.get(b) ?? b, shared.get(c) ?? c)
  }
  panel.faces = kept
  const band = i => l.at(i).concat(r.at(i))
  m.bridge(deck[0].slice(left, right + 1), band(0))
  m.bridge(band(-1), deck[end].slice(left, right + 1))
  const line = zs.filter(z => z >= start && z <= finish)
  const glass = (u, z, d = 0) => {
    const { a, c, shoulder } = station(z)
    return shoulder(mix(a, c, u), 0.006 + 0.004 * sin(PI * u) + d)
  }
  // A black return hides the backed projection cups behind the clear cover.
  for (const side of [0, 1]) {
    const vec = side ? -1 : 1
    const seal = line.map(z => {
      const q = (u, d) => glass(side + vec * u, z, d)
      return [q(-0.03, 0.004), q(0.004, 0.007), q(0.024, 0.002), q(0.049, -0.013), q(0.105, -0.073)]
    })
    m.patch(
      'trim',
      seal.map(r => r.slice(0, 3)),
      deep
    )
    m.patch(
      'glass',
      seal.map(r => r.slice(2))
    )
    if (fine)
      m.patch(
        'trim',
        line.slice(1, -1).map(z => [0.036, 0.047].map(t => glass(side + vec * t, z, -0.002))),
        alloy
      )
  }
  const cover = range(fine ? 7 : 3)
  m.patch(
    'trim',
    line.map(z => [0, 0.42, 1].map(u => glass(u, z, -0.069))),
    black
  )
  m.patch(
    'canopy',
    line.map(z => cover.map(u => glass(u, z, 0.008 * sin(PI * u)))),
    undefined,
    true
  )
  // The low-iron headlamp cover transmits considerably more light than
  // the tinted side windows, while keeping the same clearcoat draw.
  const dye = m.batches.get('canopy').colors
  const count = line.length * cover.length * 4
  for (let j = dye.length - count + 3; j < dye.length; j += 4) dye[j] = 0.262
  const strip = (path, kind, color) => {
    const height = fine ? 0 : -0.005
    const rows = path.map(([z, u, w]) => [
      glass(u - w, z, height - 0.005),
      glass(u, z, height - 0.003),
      glass(u + w, z, height - 0.005)
    ])
    m.patch(kind, rows, color)
  }
  const drl = [
    [-2.261, 0.125, 0.047],
    [-2.233, 0.406, 0.241],
    [-2.195, 0.701, 0.164],
    [-2.167, 0.828, 0.113],
    [-2.118, 0.861, 0.091],
    [-2.035, 0.86, 0.079],
    [-1.916, 0.844, 0.062],
    [-1.814, 0.754, 0.067],
    [-1.751, 0.62, 0.023]
  ]
  strip(drl, 'light')
  if (fine) {
    strip(
      drl.slice(2, -1).map(([z, u, w]) => [z, u - w - 0.046, 0.019]),
      'trim',
      silver
    )
    strip(
      [
        [-2.21, 0.116, 0.008],
        [-2.131, 0.105, 0.017],
        [-2.023, 0.094, 0.017],
        [-1.912, 0.09, 0.009]
      ],
      'trim',
      alloy
    )
    for (const z of [-1.923, -1.881, -1.839, -1.797])
      m.patch(
        'trim',
        [z, z + 0.021].map(a => [0.114, 0.575].map(u => glass(u, a - 0.022 * u, -0.009))),
        0x85abbd
      )
    m.patch(
      'trim',
      [-1.86, -1.837, -1.802, -1.775].map(z => [0.844, 0.91].map(u => glass(u, z, -0.002))),
      0xffb506
    )
  }
  for (const [u, z, r] of [
    [0.385, -2.107, 0.051],
    [0.363, -2.005, 0.04]
  ]) {
    const [x, y] = glass(u, z, -0.016)
    const ring = (w, depth) =>
      range(fine ? 23 : 8, 0, tau).map(q => {
        const a = r * w * cos(q),
          v = r * w * sin(q)
        return [
          x + s * (0.94 * a - 0.198 * v),
          y + 0.262 * a + 0.656 * v - 0.651 * depth,
          z + 0.715 * v + 0.632 * depth
        ]
      })
    if (fine) {
      m.patch('trim', [ring(1.094, 0.044), ring(1.08, 0), ring(1, 0.003), ring(0.898, 0)], steel)
      m.patch('trim', [ring(1, 0.002), ring(0.913, -0.006), ring(0.806, -0.004), ring(0.736, 0.015)], silver)
      m.patch('glass', [ring(0.787, 0.021), ring(0.71, 0.009), ring(0.553, 0.007), ring(0, 0.004)])
      m.patch('trim', [ring(0.711, 0.007), ring(0.68, 0.002), ring(0.539, 0.003)], 0x85abbd)
      m.patch('trim', [ring(0.667, 0.001), ring(0.616, -0.001)], 0x325785)
      const sector = (a, b, w, d) => ring(w, d).slice(a, b)
      m.patch('trim', [sector(3, 8, 0.93, -0.005), sector(3, 8, 0.779, -0.004)], 0xcbd3d7)
      m.patch('light', [sector(4, 7, 0.68, 0), sector(4, 7, 0.625, -0.003)])
    } else m.patch('trim', [ring(0.97, 0.01), ring(0.721, 0.007)], steel)
    m.patch('light', [ring(0.419, 0.001), ring(0.372, -0.006), ring(0, -0.013)])
  }
}

function bonnet(m, s, fine) {
  const pt = (x, z, d = 0) => {
    const row = section(z, s, m.body)
    const h = profile(
      row.arc.map(([q, y]) => [abs(q), y]),
      x
    )[0]
    return [s * x, h + d, z]
  }
  const contour = fine
    ? loft(
        [
          [0, -2.089],
          [0.183, -2.071],
          [0.302, -2.047],
          [0.341, -2.01],
          [0.445, -1.72],
          [0.512, -1.358],
          [0.539, -0.881],
          [0.553, -0.814]
        ],
        6
      )
    : []
  if (fine)
    m.patch(
      'trim',
      contour.map(([x, z]) => [pt(x, z, 0.009), pt(x + 0.005, z - 0.005, 0.009)]),
      deep
    )
  const zs = range(fine ? 20 : 8, -2.054, -0.811)
  const base = (z, u, d = 0) => {
    const t = smoothstep(z, -2.063, -1.517) * (1 - smoothstep(z, -1.377, -0.811))
    const w = 0.262 + 0.199 * smoothstep(z, -2.052, -0.866)
    const h = (1 - smoothstep(u, 0.553, 0.975)) * t * 0.085
    return pt(u * w, z, h + d + 0.0018)
  }
  const q = fine ? [0, 0.194, 0.48, 0.594, 0.672, 0.71, 0.762, 0.834, 0.937, 1] : [0, 0.521, 0.7, 0.82, 1]
  m.patch(
    'paint',
    zs.map(z => q.map(u => base(z, u))),
    carbon,
    true
  )
  for (const stripe of m.stripes)
    m.patch(
      'stock',
      zs.map(z => stripe.map(x => base(z, x / (0.262 + 0.199 * smoothstep(z, -2.052, -0.866)), 0.004)))
    )
  const opening = (t, u, d = 0) => {
    const z = -1.747 + 0.507 * t + 0.036 * u ** 3
    const w = 0.519 + 0.018 * sin(t * PI)
    return base(z, w * u, 0.012 + d)
  }
  const run = range(fine ? 9 : 3)
  const ribs = range(fine ? 7 : 3)
  m.patch(
    'glass',
    run.map(t => ribs.map(u => opening(t, u)))
  )
  m.patch(
    'trim',
    run.map(t => [
      opening(t, 0.928, 0.002),
      opening(t, 0.987, 0.013),
      opening(t, 1.014, 0.007),
      opening(t, 1.067, -0.013)
    ]),
    deep
  )
  for (const t of range(fine ? 5 : 3, 0.103, 0.94)) {
    m.patch(
      'weave',
      ribs.map(u => [
        opening(t - 0.076, u, 0.004),
        opening(t - 0.009, u, 0.022),
        opening(t, u, 0.017),
        opening(t - 0.006, u, 0.001)
      ])
    )
    if (fine)
      m.patch(
        'trim',
        ribs.map(u => [opening(t - 0.009, u, 0.023), opening(t - 0.004, u, 0.021)]),
        steel
      )
  }
  // A small die-cast gull with separate enamel and polished faces.
  const p = (x, z, h) => pt(x, -2.196 + z, h)
  m.patch(
    'trim',
    [
      [0, 0.059],
      [0.043, 0.036],
      [0.093, 0.047],
      [0.125, 0.055]
    ].map(([x, t]) => {
      const z = 0.063 * smoothstep(x, 0, 0.16)
      return [p(x, z - 0.022, 0.006), p(x, z - 0.017, 0.014), p(x, z + t - 0.013, 0.019), p(x, z + t, 0.008)]
    }),
    silver
  )
  m.patch(
    'trim',
    [
      [0.004, 0.001],
      [0.043, 0.019],
      [0.074, 0.045],
      [0.109, 0.054]
    ].map(([x, z]) => [p(x, z - 0.016, 0.021), p(x, z + (x > 0.093 ? 0.004 : 0.014), 0.021)]),
    s > 0 ? deep : 0xd31a0e
  )
}

// Build the upper and lower painted bands and the splitter from the same
// mouth outlines as the two ducts. The narrow outer cheeks then return
// to the curved door rail. All edges share their vertices before wrapping.
function valance(m, s, fine, row) {
  const height = range(fine ? 7 : 4)
  const center = range(fine ? 15 : 6)
  const edge = range(fine ? 9 : 4)
  const face = (x, y, d = 0) => [s * x, y, -2.391 + 0.051 * x * x + d]
  const charge = (u, t, d = 0) => {
    const root = 0.449 + 0.093 * t - 0.032 * smoothstep(t, 0.846, 1) + 0.019 * smoothstep(t, 0, 0.213)
    const x = root * u
    const y = mix(0.222 + 0.018 * u ** 4, 0.41 + 0.028 * u * u, t)
    return face(x, y, d + 0.004 * (1 - t))
  }
  const brake = (u, t, d = 0) => {
    const a = 0.531 + 0.078 * t + 0.029 * (1 - smoothstep(t, 0, 0.182)) + 0.014 * smoothstep(t, 0.866, 1)
    const b = 0.822 + 0.019 * t - 0.024 * smoothstep(t, 0.816, 1) - 0.023 * (1 - smoothstep(t, 0, 0.195))
    const x = mix(a, b, u)
    const y = mix(0.209 - 0.003 * u, 0.399 + 0.018 * u, t)
    return face(x, y, d + 0.008 * u)
  }
  const inner = (t, u = 1) => charge(u, t)
  const outer = (t, u = 0) => brake(u, t)
  const rib = (t, u) => {
    const a = inner(t),
      b = outer(t)
    return a.map((value, i) => mix(value, b[i], u) - (i === 2 ? 0.007 * sin(u * PI) : 0))
  }
  const side = (t, u) => {
    const a = outer(t, 1),
      b = doorPoint(row, 1 - t)
    const z = mix(a[2], b[2], u * u) - 0.004 * sin(u * PI)
    return [mix(a[0], b[0], u), mix(a[1], b[1], u), z]
  }
  const spar = fine ? [0, 0.121, 0.307, 0.702, 0.896, 1] : [0, 0.301, 0.731, 1]
  const cheek = fine ? [0, 0.118, 0.493, 0.784, 0.913, 1] : [0, 0.51, 0.823, 1]
  m.patch(
    'paint',
    height.map(t => spar.map(u => rib(t, u)))
  )
  m.patch(
    'paint',
    height.map(t => cheek.map(u => side(t, u)))
  )
  const boundary = t => [
    ...center.map(u => inner(t, u)),
    ...spar.slice(1).map(u => rib(t, u)),
    ...edge.slice(1).map(u => outer(t, u)),
    ...cheek.slice(1).map(u => side(t, u))
  ]
  const top = deckRail(row, fine)
  const rail = top.map(([x, y]) => [abs(x), y])
  const upper = boundary(1).map(([x, y, z]) => {
    const k = abs(x)
    const h = profile(rail, min(k, row.w))[0]
    const roll = smoothstep(k, 0.863, 0.934)
    const bodyZ = -2.315
    const point = (v, u) => [x, mix(y, h, v), mix(z, bodyZ, u) - 0.003 * sin(u * PI) * (1 - roll)]
    const cap = (v, u) => [x, mix(y, h, v), mix(z, bodyZ, u)]
    return [
      point(0, 0),
      point(0.072, -0.054),
      point(0.195, -0.089),
      point(0.484, -0.019),
      point(0.692, 0.151),
      point(0.856, 0.379),
      point(0.942, 0.682),
      cap(0.985, 0.907)
    ]
  })
  m.patch('paint', upper, carbon, true)
  m.bridge(
    top,
    upper.map(r => r.at(-1))
  )
  const lower = boundary(0).map(([x, y, z]) => {
    const t = abs(x),
      rise = smoothstep(t, 0.411, 0.573),
      roll = smoothstep(t, 0.738, 0.902)
    const h = 0.163 + 0.009 * rise - 0.007 * roll
    const p = (u, d) => [x, mix(y, h, u), z + d]
    return [p(0, 0), p(0.134, -0.007), p(0.411, -0.004), p(0.791, 0.009), p(1, 0.012)]
  })
  m.patch('paint', lower, carbon, true)
  const toe = doorPoint(row, 1)
  const lip = lower.map(r => {
    const x = r.at(-1)[0]
    const t = abs(x),
      tip = smoothstep(t, 0.661, abs(toe[0]))
    const f = smoothstep(t, 0.371, 0.618)
    const p = (w, h, d) => [
      x * (1 + w * tip),
      0.159 + 0.008 * f + 0.011 * tip + h,
      -2.393 + 0.061 * t * t + d + 0.022 * tip
    ]
    return [
      r.at(-1),
      p(0.046, -0.002, -0.032),
      p(0.11, -0.019, -0.038),
      p(0.112, -0.039, -0.037),
      p(0.088, -0.053, -0.026),
      p(-0.016, -0.009, 0.18)
    ]
  })
  m.patch('weave', lip)
  // Sweep the splitter around the cheek from its exact terminal section.
  // The inside return tucks into the sill forward of the arch.
  const heel = lip.at(-1)
  const sideLip = range(fine ? 17 : 5).map(u => {
    const bend = smoothstep(u, 0.39, 1)
    const z = mix(row.z, -1.899, u)
    const rise = 0.039 * bend + 0.037 * u ** 5
    const x = abs(doorPoint(section(z, s, m.body), 1)[0])
    const p = (index, offset, h, d) => {
      const t = smoothstep(u, 0, 0.49)
      const a = heel[index]
      return [
        s * (x + mix(abs(a[0]) - abs(toe[0]), offset, t)),
        mix(a[1], h, t) + rise,
        z + mix(a[2] - row.z, d, t)
      ]
    }
    return [
      p(0, -0.018, 0.187, 0),
      p(1, 0.056, 0.161, -0.012),
      p(2, 0.096, 0.147, -0.014),
      p(3, 0.093, 0.126, -0.013),
      p(4, 0.062, 0.116, -0.01),
      p(5, -0.063, 0.145, 0)
    ]
  })
  m.patch('weave', sideLip)
  const end = sideLip.at(-1)
  m.patch('weave', [end, end.map(() => end[0])])
  if (fine)
    m.patch(
      'trim',
      lip.concat(sideLip.slice(1)).map(r =>
        r.slice(2, 4).map(([x, y, z], i) => {
          const bias = smoothstep(z, -2.389, -2.25)
          return [x + s * bias * 0.002, y + (i ? 0.013 : 0), z - 0.002 * (1 - bias)]
        })
      ),
      steel
    )
  for (const duct of [charge, brake]) {
    const main = duct === charge,
      columns = main ? center : edge
    const perimeter = [
      ...columns.map(u => duct(u, 0, 0.096)),
      ...height.slice(1).map(t => duct(1, t, 0.096)),
      ...columns
        .slice(0, -1)
        .reverse()
        .map(u => duct(u, 1, 0.096)),
      ...height
        .slice(0, -1)
        .reverse()
        .map(t => duct(0, t, 0.096))
    ]
    const throat = duct(0.5, 0.5, 0.124)
    m.patch('trim', [perimeter, perimeter.map(() => throat)], black)
    for (const side of [0, 1]) {
      if (!main || side === 1)
        m.patch(
          'trim',
          height.map(t => [duct(side, t), duct(side, t, 0.028), duct(side, t, 0.096)]),
          deep
        )
      m.patch(
        'weave',
        columns.map(u => [duct(u, side), duct(u, side, 0.096)])
      )
      if (fine)
        m.patch(
          'trim',
          columns.map(u => [duct(u, side, 0.004), duct(u, side, 0.009)]),
          steel
        )
    }
    const fins = range(fine ? (main ? 4 : 3) : 2, 0.127, 0.867)
    for (const t of fins) {
      const run = columns.map(u => [
        duct(u, t - 0.024, 0.068),
        duct(u, t, 0.024),
        duct(u, t + 0.035, 0.021),
        duct(u, t + 0.091, 0.061)
      ])
      m.patch(main ? 'trim' : 'weave', run, deep)
      if (fine)
        m.patch(
          'trim',
          run.map(r => r.slice(1, 3).map(([x, y, z]) => [x, y, z - 0.0016])),
          main ? deep : carbon
        )
    }
    if (fine && main) {
      for (const u of range(13, 0.026, 0.955))
        m.patch(
          'trim',
          [0.04, 0.971].map(t => [duct(u - 0.011, t, 0.089), duct(u, t, 0.046), duct(u + 0.012, t, 0.089)]),
          carbon
        )
      m.patch(
        'trim',
        columns.map(u => [
          duct(u, 0.295, 0.022),
          duct(u, 0.323, 0.006),
          duct(u, 0.357, 0.003),
          duct(u, 0.386, 0.022)
        ]),
        steel
      )
    }
  }
}
export function nose(m, s, fine, skin) {
  fender(m, s, fine, skin)
  bonnet(m, s, fine)
  valance(m, s, fine, skin[0])
}
