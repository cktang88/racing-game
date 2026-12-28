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
  // A short prow on a broad volume. The back corner sweeps into the
  // fender alongside the bonnet shut line.
  const outline = [
    [-2.286, 0.612, 0.612],
    [-2.28, 0.573, 0.676],
    [-2.257, 0.551, 0.751],
    [-2.205, 0.552, 0.836],
    [-2.13, 0.571, 0.891],
    [-2.052, 0.598, 0.923],
    [-1.965, 0.651, 0.933],
    [-1.899, 0.721, 0.928],
    [-1.849, 0.797, 0.91],
    [-1.822, 0.85, 0.892],
    [-1.816, 0.874, 0.874]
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
  const startEdge = m.bridge(deck[0].slice(left, right + 1), band(0))
  const endEdge = m.bridge(band(-1), deck[end].slice(left, right + 1))
  const length = right - left + 1
  // Match the tangent over the ends of the replacement fender strips.
  // The long edges already share the old deck indices.
  for (let i = 0; i < length; i++) {
    m.stitch(offset + left + i, startEdge + i)
    m.stitch(offset + end * width + left + i, endEdge + stride * 2 + i)
  }
  for (let i = 0; i < stride * 2; i++) {
    const a = first + (i >= stride ? (zs.length - 1) * stride : 0) + i
    const b = a + (zs.length - 1) * stride
    m.stitch(shared.get(a) ?? a, startEdge + length + i)
    m.stitch(shared.get(b) ?? b, endEdge + i)
  }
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
  // Three short light cells above a swept brow. The LED die and
  // silver support follow the curved lens, including the far shell.
  const arc = range(fine ? 17 : 7, 0.093, 0.904)
  const blade = (u, z, d = 0) => glass(u, -1.968 + 0.016 * u + 0.009 * u * u + z, d - (fine ? 0 : 0.005))
  m.patch(
    'trim',
    arc.map(u => [
      blade(u, -0.023, -0.024),
      blade(u, -0.016, -0.006),
      blade(u, 0.018, -0.003),
      blade(u, 0.027, -0.029)
    ]),
    alloy
  )
  m.patch(
    'light',
    arc.map(u => [blade(u, -0.004, -0.005), blade(u, 0.005, -0.002), blade(u, 0.023, -0.002)])
  )
  for (const a of [0.154, 0.417, 0.68]) {
    const xs = range(fine ? 4 : 2, a, a + 0.195)
    const cap = (u, z, d) => blade(u, z * (0.111 - 0.021 * u), d)
    m.patch(
      'trim',
      xs.map(u => [cap(u, 0.27, -0.008), cap(u, 0.35, -0.016), cap(u, 0.82, -0.01), cap(u, 0.934, -0.026)]),
      steel
    )
    m.patch(
      'light',
      xs.map(u => [cap(u, 0.341, -0.004), cap(u, 0.623, -0.003), cap(u, 0.829, -0.007)])
    )
    if (fine) {
      m.patch(
        'trim',
        xs.map(u => [cap(u, 0.588, -0.003), cap(u, 0.656, -0.002)]),
        silver
      )
      for (const u of [xs[0], xs.at(-1)]) {
        m.patch(
          'trim',
          [0.24, 0.782, 0.928].map(z => [cap(u - 0.011, z, -0.023), cap(u, z, 0), cap(u + 0.013, z, -0.008)]),
          0x85abbd
        )
      }
    }
  }
  const curl = [
    [-2.266, 0.305, 0.09],
    [-2.245, 0.476, 0.145],
    [-2.218, 0.68, 0.105],
    [-2.188, 0.796, 0.062],
    [-2.137, 0.862, 0.04],
    [-2.078, 0.88, 0.039],
    [-2.022, 0.897, 0.027],
    [-1.969, 0.888, 0.012]
  ]
  const guide = (width, d) =>
    curl.map(([z, u, w]) => [glass(u - w * width, z, d), glass(u, z, d + 0.002), glass(u + w * width, z, d)])
  if (fine) m.patch('trim', guide(1.63, -0.011), silver)
  m.patch('light', guide(1, fine ? -0.006 : -0.012))
  if (fine) {
    m.patch(
      'trim',
      [-1.954, -1.913, -1.887, -1.861].map(z => [0.883, 0.932].map(u => glass(u, z, -0.004))),
      0xffb506
    )
    for (const z of range(6, -2.189, -2.012))
      m.patch(
        'trim',
        [z - 0.008, z + 0.008].map(a => [0.088, 0.166, 0.202].map(u => glass(u, a - 0.015 * u, -0.014))),
        steel
      )
  }
  // The optical axes are staggered out towards the shoulder in plan.
  // Spherical projector cores sit below separate polished reflector cups.
  for (const [x, z, r] of [
    [0.704, -2.108, 0.057],
    [0.75, -2.009, 0.047]
  ]) {
    const [, y] = station(z).shoulder(x, -0.0145)
    const ring = (w, depth) =>
      range(fine ? 32 : 8, 0, tau).map(q => {
        const a = r * w * cos(q),
          v = r * w * sin(q)
        return [
          s * (x + 0.962 * a - 0.169 * v),
          y + 0.225 * a + 0.536 * v - 0.85 * depth,
          z + 0.714 * v + 0.49 * depth
        ]
      })
    if (fine) {
      m.patch('trim', [ring(1.096, 0.042), ring(1.069, 0.006), ring(1, 0.003), ring(0.878, 0.012)], steel)
      m.patch('trim', [ring(1, 0.002), ring(0.92, -0.003), ring(0.815, -0.002), ring(0.741, 0.019)], silver)
      m.patch('glass', [ring(0.786, 0.021), ring(0.71, 0.009), ring(0.553, 0.007), ring(0, 0.004)])
      m.patch('trim', [ring(0.711, 0.007), ring(0.68, 0.002), ring(0.539, 0.003)], 0x85abbd)
      m.patch('trim', [ring(0.667, 0.001), ring(0.61, -0.001)], 0x325785)
      m.patch('trim', [ring(0.94, -0.005).slice(4, 13), ring(0.817, -0.004).slice(4, 13)], 0xcbd3d7)
    } else m.patch('trim', [ring(0.97, 0.01), ring(0.72, 0.007)], steel)
    m.patch('light', [ring(0.442, 0.001), ring(0.386, -0.005), ring(0, -0.011)])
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
  // A low, tapered bulge leaves a pair of concave channels between
  // the cam covers and the front wheel arches.
  const ridge = z => 0.23 + 0.19 * smoothstep(z, -2.185, -0.806)
  const zs = range(fine ? 24 : 9, -2.184, -0.825)
  const skin = (z, u, d = 0) => {
    const ramp = smoothstep(z, -2.184, -1.57) * (1 - smoothstep(z, -1.33, -0.825))
    const y =
      0.033 * (1 - smoothstep(u, 0.504, 0.976)) +
      0.007 * smoothstep(u, 0.45, 0.663) * (1 - smoothstep(u, 0.657, 0.804))
    return pt(u * ridge(z), z, d + 0.0016 + y * ramp)
  }
  const widths = fine
    ? [0, 0.196, 0.428, 0.552, 0.633, 0.669, 0.71, 0.832, 0.898, 0.957, 1]
    : [0, 0.53, 0.669, 0.823, 1]
  m.patch(
    'paint',
    zs.map(z => widths.map(u => skin(z, u))),
    carbon,
    true
  )
  for (const band of m.stripes)
    m.patch(
      'stock',
      zs.map(z => band.map(x => skin(z, x / ridge(z), 0.004)))
    )
  if (fine) {
    const seam = loft(
      [
        [0, -2.231],
        [0.153, -2.228],
        [0.354, -2.217],
        [0.482, -2.191],
        [0.509, -2.15],
        [0.559, -1.955],
        [0.628, -1.649],
        [0.656, -1.322],
        [0.671, -0.952],
        [0.695, -0.798]
      ],
      5
    )
    m.patch(
      'trim',
      seam.map(([x, z]) => [pt(x, z, 0.009), pt(x + 0.004 * smoothstep(x, 0, 0.209), z - 0.004, 0.009)]),
      deep
    )
  }
  // Glazed pressure relief in the trough of each outer shoulder. The
  // louvers sit below the edge, turning up towards the windscreen.
  const opening = (t, u, d = 0) => {
    const z = -1.787 + 0.688 * t + 0.051 * u
    const w = 0.013 + 0.092 * (1 - (1 - t) ** 7) * (1 - t ** 9)
    const x = 0.359 + 0.095 * t + w * u
    return pt(x, z, 0.007 + d)
  }
  const path = range(fine ? 14 : 5)
  m.patch(
    'glass',
    path.map(t => [0, 0.328, 0.766, 1].map(u => opening(t, u, 0.004)))
  )
  for (const u of [0, 1]) {
    const dir = u ? 1 : -1
    m.patch(
      'weave',
      path.map(t => [
        opening(t, u - 0.065 * dir, 0.006),
        opening(t, u, 0.014),
        opening(t, u + 0.076 * dir, 0.007),
        opening(t, u + 0.107 * dir, -0.004)
      ])
    )
  }
  if (fine)
    for (const t of range(6, 0.106, 0.901))
      m.patch(
        'trim',
        [0.047, 0.393, 0.946].map(u => [
          opening(t - 0.065, u, 0.005),
          opening(t, u, 0.011),
          opening(t + 0.01, u, 0.008)
        ]),
        carbon
      )
  // A die-cast wave inset into the clamshell, ahead of the shut line.
  const enamel = loft(
    [
      [0, -0.014, 0.042],
      [0.017, -0.011, 0.044],
      [0.043, 0.001, 0.035],
      [0.079, 0.019, 0.021],
      [0.103, 0.035, 0.002]
    ],
    fine ? 4 : 1
  )
  const at = (x, z, h) => pt(x, -2.288 + z, h)
  m.patch(
    'trim',
    enamel.map(([x, z, w]) => [
      at(x, z - 0.004, 0.003),
      at(x, z, 0.014),
      at(x, z + w, 0.015),
      at(x, z + w + 0.004, 0.003)
    ]),
    silver
  )
  m.patch(
    'trim',
    enamel.map(([x, z, w]) => [at(x, z + 0.119 * w, 0.016), at(x, z + 0.824 * w, 0.016)]),
    deep
  )
  if (fine) {
    for (const t of [0.283, 0.536])
      m.patch(
        'trim',
        enamel.map(([x, z, w]) => [at(x, z + t * w, 0.017), at(x, z + (t + 0.097) * w, 0.018)]),
        alloy
      )
    const diamond = (x, z, d) => at(x, z + 0.008, d)
    m.patch(
      'trim',
      [
        [diamond(0, -0.022, 0.018), diamond(0, 0.021, 0.017)],
        [diamond(0.023, -0.001, 0.021), diamond(0.023, 0.013, 0.02)],
        [diamond(0.021, -0.001, 0.011), diamond(0.021, 0.013, 0.01)]
      ],
      0xcbd3d7
    )
    m.patch(
      'trim',
      [
        [diamond(0, -0.014, 0.02), diamond(0, 0.017, 0.02)],
        [diamond(0.017, 0.002, 0.022), diamond(0.017, 0.01, 0.022)]
      ],
      0x85abbd
    )
  }
}

// Build the upper and lower painted bands and the splitter from the same
// mouth outlines as the two ducts. The narrow outer cheeks then return
// to the curved door rail. All edges share their vertices before wrapping.
function valance(m, s, fine, row) {
  // A deep intake with an arch above each shoulder and a kicked-up outer
  // corner. The two side ducts sit further back in the wheel-arch returns.
  const height = fine
    ? [0, 0.021, 0.063, 0.137, 0.196, 0.288, 0.367, 0.488, 0.589, 0.658, 0.744, 0.813, 0.881, 0.928, 0.972, 1]
    : [0, 0.068, 0.22, 0.431, 0.61, 0.797, 0.921, 1]
  const center = range(fine ? 20 : 9)
  const edge = range(fine ? 7 : 3)
  const face = (x, y, d = 0) => [s * x, y, -2.389 + 0.034 * x * x + d]
  const charge = (u, t, d = 0) => {
    const flare = smoothstep(t, 0.49, 1)
    const w = 0.673 + 0.072 * smoothstep(t, 0, 0.182) - 0.011 * t - 0.181 * flare
    const x = w * u
    const y = mix(0.201 + 0.009 * u * u + 0.051 * u ** 8, 0.658 - 0.013 * u * u - 0.076 * u ** 6, t)
    return face(x, y, d - 0.008 * flare + 0.017 * (1 - t) ** 2 - 0.013 * u ** 4)
  }
  const brake = (u, t, d = 0) => {
    const roll = smoothstep(t, 0.634, 1)
    const a = 0.806 - 0.021 * sin(PI * t) - 0.108 * roll + 0.025 * (1 - smoothstep(t, 0, 0.162))
    const b = 0.843 + 0.063 * smoothstep(t, 0, 0.29) - 0.017 * roll - 0.044 * smoothstep(t, 0.906, 1)
    const x = mix(a, b, u)
    const y = mix(0.234 - 0.015 * u, 0.579 - 0.036 * u ** 3, t)
    return face(x, y, d + 0.016 * u + 0.009 * roll + 0.012 * (1 - t) ** 3)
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
    const z = mix(a[2], b[2], u ** 2.4) - 0.008 * sin(u * PI)
    return [mix(a[0], b[0], u), mix(a[1], b[1], u), z]
  }
  const spar = fine ? [0, 0.071, 0.197, 0.297, 0.41, 0.656, 0.844, 0.959, 1] : [0, 0.14, 0.376, 0.795, 1]
  const cheek = fine ? [0, 0.191, 0.488, 0.757, 0.916, 1] : [0, 0.28, 0.821, 1]
  const paint = m.batches.get('paint')
  const count = () => paint.points.length / 3
  const ribStart = count()
  m.patch(
    'paint',
    height.map(t => spar.map(u => rib(t, u))),
    carbon,
    true
  )
  const cheekStart = count()
  // Use the exact stations of the door skin on the outside edge, so
  // the arch return remains watertight after plan-view curvature.
  const levels = range(fine ? 7 : 4)
  const skin = height.map(t => cheek.slice(0, -1).map(u => side(t, u)))
  m.patch('paint', skin, carbon, true)
  const returnEdge = skin.map(r => r.at(-1))
  const flank = levels.map(t => doorPoint(row, t)).reverse()
  const wall = m.bridge(returnEdge, flank, p => p[1])
  const door = paint.lofts.find(l => l.door === s)
  for (let i = 0; i < flank.length; i++)
    m.stitch(door.offset + flank.length - i - 1, wall + returnEdge.length + i)
  const cheekWidth = cheek.length - 1
  for (let i = 0; i < returnEdge.length; i++) m.stitch(cheekStart + i * cheekWidth + cheekWidth - 1, wall + i)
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
    const roll = smoothstep(k, 0.723, 0.936)
    const bodyZ = -2.315
    const point = (v, u) => {
      const q = mix(u, v ** 1.74, roll)
      return [x, mix(y, h, v), mix(z, bodyZ, q) - 0.003 * sin(q * PI) * (1 - roll)]
    }
    const cap = (v, u) => [x, mix(y, h, v), mix(z, bodyZ, u)]
    return [
      point(0, 0),
      point(0.109, -0.042),
      point(0.307, -0.076),
      point(0.572, -0.071),
      point(0.773, 0.019),
      point(0.891, 0.218),
      point(0.951, 0.546),
      cap(0.985, 0.907)
    ]
  })
  const upperStart = count()
  m.patch('paint', upper, carbon, true)
  const seam = m.bridge(
    top,
    upper.map(r => r.at(-1))
  )
  const deck = paint.lofts.find(l => l.deck === s)
  for (let i = 0; i < top.length; i++) m.stitch(deck.offset + i, seam + i)
  for (let i = 0; i < upper.length; i++)
    m.stitch(upperStart + (i + 1) * upper[0].length - 1, seam + top.length + i)
  const smoothCorners = (start, size, i) => {
    for (let j = 0; j < spar.length; j++) {
      const guide = start + (center.length - 1 + j) * size
      m.stitch(ribStart + i * spar.length + j, guide)
    }
    for (let j = 0; j < cheekWidth; j++) {
      const guide = start + (upper.length - cheek.length + j) * size
      m.stitch(cheekStart + i * cheekWidth + j, guide)
    }
  }
  smoothCorners(upperStart, upper[0].length, height.length - 1)
  const lower = boundary(0).map(([x, y, z]) => {
    const t = abs(x)
    const h = 0.159 + 0.016 * smoothstep(t, 0.359, 0.717) - 0.01 * smoothstep(t, 0.711, 0.873)
    const p = (u, d) => [x, mix(y, h, u), z + d]
    return [p(0, 0), p(0.134, -0.007), p(0.411, -0.004), p(0.791, 0.009), p(1, 0.012)]
  })
  smoothCorners(count(), lower[0].length, 0)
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
    const main = duct === charge
    const columns = main ? center : edge
    // Recessed matte radiator and dark return inside each sculpted lip.
    const depth = main ? 0.144 : 0.102
    m.patch(
      'trim',
      height.map(t => columns.map(u => duct(u, t, depth))),
      black
    )
    const shadow = (path, wall) => {
      const profile = path.map(t => [0, 0.009, 0.026, depth].map(d => wall(t, d)))
      m.patch('trim', profile, deep)
    }
    for (const side of [0, 1]) {
      shadow(columns, (u, d) => duct(u, side, d))
      if (!main || side === 1) shadow(height, (t, d) => duct(side, t, d))
    }
  }
  // Polished horizontal foils sit in front of the dark radiator lattice.
  // They flatten through the centre and fan towards the ends.
  for (const t of range(fine ? 5 : 4, 0.094, 0.91)) {
    const foil = center.map(u => {
      const chin = 0.049 + 0.016 * u * u + 0.009 * t ** 2
      const at = (h, d) => charge(u, t + h, chin + d)
      return [at(-0.017, 0.038), at(-0.008, 0.003), at(0.002, 0), at(0.013, 0.004), at(0.019, 0.045)]
    })
    m.patch(
      'trim',
      foil.map(r => r.slice(0, 2)),
      deep
    )
    m.patch(
      'trim',
      foil.map(r => r.slice(1, 3)),
      silver
    )
    m.patch(
      'trim',
      foil.map(r => r.slice(2, 4)),
      steel
    )
    m.patch(
      'trim',
      foil.map(r => r.slice(3)),
      deep
    )
  }
  if (fine) {
    for (const u of range(8, 0.046, 0.959)) {
      const spine = height
        .filter((_, i) => i % 2 === 0 || i === height.length - 1)
        .map(t => [
          charge(u - 0.01, t, 0.13),
          charge(u - 0.004, t, 0.086),
          charge(u + 0.004, t, 0.086),
          charge(u + 0.01, t, 0.135)
        ])
      m.patch(
        'trim',
        spine.map(q => q.slice(0, 2)),
        deep
      )
      m.patch(
        'trim',
        spine.map(q => q.slice(1, 3)),
        0x23252b
      )
      m.patch(
        'trim',
        spine.map(q => q.slice(2)),
        deep
      )
    }
    // A bevel wraps the intake's outside corner and tucks into the cheek.
    for (const side of [0, 1]) {
      const rail = center.map(u => {
        const h = side ? 1 : -1
        const p = (dy, d) => {
          const [x, y, z] = charge(u, side, d)
          return [x, y + h * dy, z]
        }
        return [p(-0.007, 0.012), p(-0.003, -0.001), p(0.002, -0.002), p(0.008, 0.005)]
      })
      m.patch('trim', rail, 0xcbd3d7)
    }
    m.patch(
      'trim',
      height.map(t => {
        const [x, y, z] = charge(1, t)
        return [
          [x - 0.005 * s, y, z + 0.004],
          [x - 0.002 * s, y, z - 0.003],
          [x + 0.002 * s, y, z - 0.002],
          [x + 0.005 * s, y, z + 0.006]
        ]
      }),
      alloy
    )
    // Thin, swept vanes live inside the outboard brake duct.
    for (const u of [0.309, 0.578]) {
      const vane = height.map(t => [
        brake(u - 0.072, t, 0.096),
        brake(u - 0.022, t, 0.026),
        brake(u + 0.034, t, 0.022),
        brake(u + 0.188, t, 0.075)
      ])
      m.patch(
        'weave',
        vane.map(q => q.slice(0, 2))
      )
      m.patch(
        'trim',
        vane.map(q => q.slice(1, 3)),
        steel
      )
      m.patch(
        'weave',
        vane.map(q => q.slice(2))
      )
    }
  }
}
export function nose(m, s, fine, skin) {
  fender(m, s, fine, skin)
  bonnet(m, s, fine)
  valance(m, s, fine, skin[0])
}
