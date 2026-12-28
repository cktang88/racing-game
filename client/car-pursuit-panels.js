// Falco S. The steel hard points and the rear ends of the doors stay
// fixed as the waist pinches in and the front and rear arches flare.
import { MathUtils } from 'three'
import { section, deckRail, mix, deep, silver, steel, black, range } from './car-curves.js'

export const panels = [
  // Z station, half width, centre, outer fender, top of side panel
  [-2.315, 0.919, 0.427, 0.488, 0.346],
  [-2.227, 0.961, 0.461, 0.546, 0.408],
  [-2.077, 1.015, 0.498, 0.645, 0.501],
  [-1.908, 1.051, 0.533, 0.749, 0.576],
  [-1.728, 1.056, 0.563, 0.818, 0.666],
  [-1.45, 1.061, 0.607, 0.858, 0.741],
  [-1.246, 1.046, 0.641, 0.839, 0.705],
  [-1.045, 1.014, 0.655, 0.791, 0.645],
  [-0.762, 0.967, 0.669, 0.736, 0.616],
  [-0.408, 0.944, 0.683, 0.725, 0.62],
  [-0.057, 0.933, 0.693, 0.742, 0.646],
  [0.247, 0.974, 0.693, 0.799, 0.682],
  [0.576, 1.042, 0.69, 0.891, 0.742],
  [0.86, 1.069, 0.684, 0.96, 0.78],
  [1.081, 1.082, 0.682, 1, 0.822],
  [1.412, 1.091, 0.702, 1.031, 0.856],
  [1.694, 1.087, 0.744, 1.023, 0.857],
  [1.942, 1.064, 0.812, 0.981, 0.815],
  [2.139, 1.025, 0.875, 0.956, 0.75],
  [2.254, 0.995, 0.91, 0.933, 0.716]
]
panels.blade = true
panels.doorRelief = 1.56

export const roof = [
  // Z station, roof crown, glass half-width, outside window, sill
  [-1.426, 0.583, 0.552, 0.686, 0.658],
  [-1.286, 0.681, 0.602, 0.719, 0.693],
  [-1.118, 0.774, 0.64, 0.763, 0.717],
  [-0.89, 0.902, 0.612, 0.796, 0.72],
  [-0.648, 1.031, 0.562, 0.806, 0.723],
  [-0.369, 1.155, 0.491, 0.794, 0.737],
  [-0.169, 1.201, 0.465, 0.777, 0.753],
  [0.048, 1.218, 0.444, 0.76, 0.779],
  [0.289, 1.204, 0.419, 0.74, 0.805],
  [0.487, 1.173, 0.414, 0.731, 0.823],
  [0.761, 1.111, 0.421, 0.719, 0.851],
  [1.047, 1.037, 0.429, 0.703, 0.878],
  [1.361, 0.963, 0.412, 0.687, 0.899],
  [1.564, 0.913, 0.386, 0.665, 0.892],
  [1.772, 0.86, 0.359, 0.626, 0.87],
  [1.914, 0.816, 0.332, 0.558, 0.839]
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
