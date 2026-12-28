// Falco S. The steel hard points and the rear ends of the doors stay
// fixed as the waist pinches in and the front and rear arches flare.
import { MathUtils } from 'three'
import { section, deckRail, mix, deep, silver, steel, black, range } from './car-curves.js'

export const panels = [
  // Z station, half width, centre, outer fender, top of side panel
  [-2.315, 0.885, 0.492, 0.546, 0.376],
  [-2.241, 0.934, 0.514, 0.611, 0.416],
  [-2.055, 1.012, 0.545, 0.741, 0.513],
  [-1.843, 1.042, 0.576, 0.832, 0.614],
  [-1.634, 1.063, 0.64, 0.882, 0.691],
  [-1.421, 1.064, 0.682, 0.908, 0.739],
  [-1.259, 1.054, 0.703, 0.904, 0.723],
  [-1.018, 1.018, 0.741, 0.871, 0.695],
  [-0.798, 0.978, 0.779, 0.845, 0.681],
  [-0.557, 0.949, 0.806, 0.842, 0.678],
  [-0.289, 0.937, 0.809, 0.852, 0.687],
  [0.074, 0.945, 0.812, 0.867, 0.705],
  [0.34, 0.97, 0.817, 0.885, 0.725],
  [0.588, 1.021, 0.812, 0.914, 0.77],
  [0.838, 1.071, 0.797, 0.963, 0.811],
  [1.12, 1.094, 0.787, 1.006, 0.842],
  [1.409, 1.107, 0.792, 1.019, 0.852],
  [1.695, 1.103, 0.806, 1.007, 0.855],
  [1.958, 1.063, 0.855, 0.979, 0.819],
  [2.139, 1.01, 0.874, 0.954, 0.781],
  [2.254, 0.983, 0.858, 0.92, 0.716]
]
panels.doorRelief = 0.972
// Pull the waist in under the intake, leaving the wheel lip undisturbed.
// Match the position and first derivative at both ends of each blend.
panels.flute = (z, v) => {
  const cut = MathUtils.smoothstep
  if (z < -0.983 || z > 0.923 || v <= 0 || v >= 1) return 0
  const hollow = cut(z, 0.361, 0.57) * (1 - cut(z, 0.713, 0.921))
  const scoop = cut(v, 0, 0.172) * (1 - cut(v, 0.404, 0.852))
  const edge = cut(z, -0.954, -0.662) * (1 - cut(z, 0.144, 0.478))
  return (
    -0.056 * hollow * scoop +
    edge *
      (0.012 * cut(v, 0, 0.134) * (1 - cut(v, 0.134, 0.476)) -
        0.013 * cut(v, 0.266, 0.547) * (1 - cut(v, 0.547, 0.85)))
  )
}

export const roof = [
  // A steep crown to the A-pillar, then a single curve into the haunch.
  [-1.426, 0.642, 0.554, 0.68, 0.737],
  [-1.286, 0.711, 0.616, 0.707, 0.761],
  [-1.133, 0.793, 0.644, 0.747, 0.793],
  [-0.954, 0.878, 0.665, 0.79, 0.837],
  [-0.68, 0.99, 0.645, 0.825, 0.865],
  [-0.433, 1.111, 0.597, 0.839, 0.877],
  [-0.195, 1.196, 0.543, 0.844, 0.882],
  [0.062, 1.234, 0.507, 0.841, 0.886],
  [0.316, 1.232, 0.492, 0.835, 0.895],
  [0.505, 1.207, 0.484, 0.825, 0.911],
  [0.755, 1.155, 0.46, 0.79, 0.928],
  [1.013, 1.086, 0.435, 0.768, 0.943],
  [1.362, 0.997, 0.417, 0.739, 0.921],
  [1.565, 0.955, 0.405, 0.731, 0.912],
  [1.785, 0.914, 0.393, 0.714, 0.883],
  [1.914, 0.87, 0.37, 0.668, 0.872]
]

export const bend = MathUtils.smoothstep
export const point = side => (x, y, z) => [side * x, y, z]
export const blend = (a, b, t) => a.map((q, i) => mix(q, b[i], t))
export const shift = (p, x, y, z) => [p[0] + x, p[1] + y, p[2] + z]

// Interpolate the actual section vertices to place seals, ornaments and
// optical assemblies on the curved fender at either level of detail.
export function upper(s, x, z, fine, h = 0) {
  const row = section(z, s, panels)
  const nodes = deckRail(row, fine)
  const j = Math.max(
    1,
    nodes.findIndex(p => Math.abs(p[0]) >= x)
  )
  const a = nodes[j - 1],
    b = nodes[j]
  const y = x > row.w ? row.h : mix(a[1], b[1], (x * s - a[0]) / (b[0] - a[0]))
  return [s * x, y + h, z]
}

export function rounded(path, fine, d = 0.019) {
  const ring = []
  for (let i = 0; i < path.length; i++) {
    const a = path[i]
    const cut = k => {
      const b = path[(i + path.length + k) % path.length]
      return blend(a, b, Math.min(0.312, d / Math.hypot(b[0] - a[0], b[1] - a[1])))
    }
    const b = cut(-1),
      c = cut(1)
    for (const v of range(fine ? 3 : 1)) ring.push(blend(blend(b, a, v), blend(a, c, v), v))
  }
  ring.push(ring[0])
  return ring
}

export function fan(m, finish, ring, centre, col) {
  m.patch(finish, [ring, ring.map(() => centre)], col)
}

// Two raised metal strokes, with a darker pocket behind each one. The
// facets converge at the tip, leaving the paint visible down the middle.
export function emblem(m, at, fine) {
  const path = [
    [0.002, -0.036],
    [0.052, 0.022],
    [0.087, 0.029],
    [0.036, 0.031],
    [0.002, -0.007]
  ]
  const band = (v, h) => path.map(([x, y]) => at(x * v, y * v, h))
  const edge = (v, h) => {
    const a = band(v, h)
    a.push(a[0])
    return a
  }
  m.patch('trim', [edge(1.12, -0.012), edge(1.103, 0), edge(0.964, 0.004)], deep)
  const r = band(0.967, 0.005)
  m.patch(
    'trim',
    [
      [r[0], r[1], r[2]],
      [r[4], r[3], r[3]]
    ],
    silver
  )
  if (!fine) return
  m.patch('trim', [edge(0.972, 0.006), edge(0.82, 0.008)], steel)
  const inner = [at(0, -0.017, 0.01), at(0.027, 0.018, 0.009)]
  m.patch('trim', [inner, [at(0, -0.009, 0.012), at(0.021, 0.019, 0.011)]], black)
}
