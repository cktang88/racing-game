// Single-seater. The spine, cockpit and sidepods have independent sections
// so that brake ducts, suspension arms and the floor stay in the open air.
import { black, carbon, deep, loft, mix, profile, range, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'
import { raceHub } from './car-formula-wheel.js'
import { cockpit } from './car-formula-cockpit.js'
import { aero, frontWing, floor, beam } from './car-formula-aero.js'

const nose = [
  // station, half-width, crest, keel, opening in the tub
  [-2.446, 0.053, 0.281, 0.226, 0],
  [-2.424, 0.109, 0.31, 0.196, 0],
  [-2.344, 0.139, 0.344, 0.184, 0],
  [-2.12, 0.159, 0.391, 0.217, 0],
  [-1.86, 0.176, 0.493, 0.287, 0],
  [-1.51, 0.203, 0.612, 0.318, 0],
  [-1.222, 0.247, 0.656, 0.256, 0],
  [-0.898, 0.304, 0.702, 0.17, 0],
  [-0.65, 0.343, 0.739, 0.126, 0],
  [-0.531, 0.357, 0.752, 0.127, 0],
  [-0.48, 0.366, 0.75, 0.127, 0.13],
  [-0.36, 0.374, 0.737, 0.127, 0.21],
  [-0.183, 0.374, 0.739, 0.127, 0.244],
  [0.026, 0.372, 0.794, 0.127, 0.242],
  [0.17, 0.367, 0.853, 0.127, 0.192],
  [0.259, 0.36, 0.863, 0.127, 0.139],
  [0.297, 0.36, 0.862, 0.127, 0]
]

function monocoque(m, p, fine) {
  const row = ([z, w, h, b, i]) => {
    const v = (u, t) => p(mix(i, w, u), mix(h, b, t), z)
    return [
      v(0, 0),
      v(0.46, 0.009),
      v(0.76, 0.036),
      v(0.929, 0.092),
      v(0.997, 0.226),
      v(1, 0.475),
      v(0.946, 0.806),
      v(0.777, 0.965),
      v(0.53, 1),
      p(0, b, z)
    ]
  }
  const path = []
  for (let i = 0; i < nose.length - 1; i++) {
    const [z] = nose[i]
    for (const v of range(fine ? 4 : 1, z, nose[i + 1][0]).slice(0, -1)) {
      const r = profile(nose, v)
      // Splines either side of the cockpit must meet at the centre line.
      if (v <= -0.531) r[3] = 0
      path.push([v, ...r])
    }
  }
  path.push(nose.at(-1))
  const rows = path.map(row)
  m.patch(
    'paint',
    rows.map(r => r.slice(0, 7)),
    carbon,
    true
  )
  m.patch(
    'weave',
    rows.map(r => r.slice(6))
  )
  for (const r of [rows[0], rows.at(-1)]) m.patch('paint', [r, r.map(() => r[0])])
  if (fine) {
    // Duct covers sit behind the front suspension pick-ups.
    for (const z of [-1.083, -1.032, -0.981, -0.93]) {
      const lines = [z, z + 0.023, z + 0.03].map((k, i) => {
        const r = row([k, ...profile(nose, k)])
        return r.slice(3, 5).map(([x, y, z]) => [x * (i === 1 ? 1.04 : 1.01), y + 0.002, z])
      })
      m.patch('trim', lines, deep)
    }
  }
  const edge = rows
    .filter(r => r[0][2] >= -0.531)
    .map(r => {
      const [x, y, z] = r[0]
      return [r[0], [0.94 * x, y - 0.015, z], [0.915 * x, y - 0.128, z], [0, 0.514, z]]
    })
  m.patch('trim', edge, deep)
  // Pinstripes frame the long taper, ending at the front halo pedestal.
  for (const [a, b] of [
    [0.155, 0.4],
    [0.44, 0.49]
  ]) {
    m.patch(
      'stock',
      rows
        .filter(r => r[0][2] < -0.54)
        .map(r => [a, b].map(t => [r[1][0] * t, r[0][1] + 0.0025 + (r[1][1] - r[0][1]) * t, r[0][2]]))
    )
  }
  if (fine) {
    for (const z of [-2.166, -1.64, -0.91]) {
      const ring = [z, z + 0.004].map(k =>
        row([k, ...profile(nose, k)])
          .slice(0, 7)
          .map(([x, y, z]) => [x * 1.006, y + 0.0016, z])
      )
      m.patch('trim', ring, deep)
    }
    for (const z of [-1.36, -1.289, -1.218]) {
      const [, h] = profile(nose, z)
      bar(m, p(0.068, h - 0.005, z), p(0.068, h + 0.021, z - 0.01), 0.004, steel, 5)
    }
  }
}

// An undercut ram-air inlet rolls over into a high shoulder and falls
// inboard over the rear diffuser. Only the continuous outer wall receives
// the number transfer. Its vertices are shared by the paint and sticker.
const radiator = [
  // station, width, shoulder, underside, hollowing of the lower wall
  [-0.611, 0.73, 0.64, 0.439, 0.061],
  [-0.553, 0.823, 0.695, 0.329, 0.052],
  [-0.46, 0.866, 0.697, 0.268, 0.039],
  [-0.21, 0.894, 0.694, 0.236, 0.068],
  [0.119, 0.886, 0.679, 0.238, 0.093],
  [0.359, 0.842, 0.665, 0.249, 0.156],
  [0.544, 0.765, 0.578, 0.235, 0.248],
  [0.718, 0.652, 0.476, 0.204, 0.245],
  [0.91, 0.518, 0.372, 0.159, 0.165],
  [1.137, 0.389, 0.303, 0.136, 0.072],
  [1.48, 0.305, 0.271, 0.129, 0.042]
]
function sidepod(m, s, p, fine) {
  function rib([z, w, h, b, d]) {
    const v = (x, y) => p(x, y, z)
    const a = w - 0.327
    return [
      v(0.212, h - 0.025),
      v(0.253 + a * 0.184, h + 0.017),
      v(0.258 + a * 0.514, h + 0.003),
      v(0.259 + a * 0.812, h + 0.017),
      v(w - 0.043, h + 0.023),
      v(w - 0.008, h - 0.001),
      v(w, h - 0.038),
      v(w - 0.003, mix(h, b, 0.312)),
      v(w - 0.21 * d, mix(h, b, 0.601)),
      v(w - 0.591 * d, mix(h, b, 0.824)),
      v(w - d, b + 0.012),
      v(w - d - 0.039, b),
      v(0.206, b - 0.031)
    ]
  }
  const path = loft(radiator, fine ? 4 : 1)
  const rows = path.map(rib)
  m.patch(
    'paint',
    rows.map(r => r.slice(0, 7)),
    carbon,
    true
  )
  m.patch(
    'paint',
    rows.map(r => r.slice(6, 12)),
    carbon,
    true
  )
  m.batches.get('paint').lofts.at(-1).door = s
  m.patch(
    'weave',
    rows.map(r => r.slice(11))
  )
  // Seal the outlet over the floor. The narrow chine throws a shadow
  // into the undercut ahead of the rear wheel.
  const tip = rows.at(-1)
  m.patch('weave', [tip, tip.map(() => tip[0])])
  const chine = rows
    .filter(r => r[0][2] < 0.904)
    .map(r => {
      const [x, y, z] = r[10]
      return [
        [x, y, z],
        [x + 0.011 * s, y - 0.014, z],
        [x - 0.067 * s, y - 0.018, z]
      ]
    })
  m.patch('weave', chine)
  const mouth = [...rows[0], rows[0][0]]
  const inset = (f, b) => mouth.map(([x, y, z]) => [mix(x, s * 0.526, f), mix(y, 0.546, f), z + b])
  m.patch('paint', [mouth, inset(0.065, -0.012), inset(0.143, -0.004)])
  m.patch('weave', [inset(0.143, -0.004), inset(0.209, 0.062), inset(0.39, 0.121)])
  m.patch('trim', [inset(0.39, 0.121), inset(1, 0.121)], black)
  if (fine) {
    for (const x of range(10, 0.38, 0.675)) bar(m, p(x, 0.469, -0.524), p(x, 0.641, -0.524), 0.003, carbon, 4)
    for (const z of range(8, 0.183, 0.601)) {
      const line = [z, z + 0.026, z + 0.041].map((k, j) => {
        const r = rib([k, ...profile(radiator, k)])
        return r.slice(1, 4).map(([x, y, z]) => [x, y + [0.002, 0.021, 0.008][j], z])
      })
      m.patch('trim', line, deep)
    }
  }
  const hem = rows
    .filter(r => r[0][2] < 1.13)
    .map(r => [0.52, 0.91].map(f => r[4].map((v, i) => mix(v, r[5][i], f) + (i === 1 ? 0.002 : 0))))
  m.patch('stock', hem)
}

function suspension(m, p, fine) {
  for (const z of [-1.405, 1.41]) {
    const front = z < 0
    const x = front ? 0.744 : 0.797
    const hub = (y, d = 0) => p(x, y, z + d)
    const cap = front ? 0.181 : 0.229
    for (const t of [1, -1]) {
      const y = 0.367 + t * 0.099
      const Y = front ? (t > 0 ? 0.53 : 0.342) : t > 0 ? 0.608 : 0.221
      for (const d of [-0.332, 0.317]) {
        const root = p(cap, Y, z + d)
        const end = hub(y, d * 0.061)
        // Wide, flattened carbon arms converge at the upright.
        const blade = [root, end].map(([x, y, z]) => [
          [x, y, z - 0.038],
          [x, y + 0.014, z - 0.017],
          [x, y + 0.01, z + 0.052],
          [x, y - 0.009, z + 0.052],
          [x, y - 0.014, z - 0.017],
          [x, y, z - 0.038]
        ])
        m.patch('weave', blade)
        if (fine) bar(m, end, hub(y), 0.024, steel)
      }
    }
    bar(m, hub(0.221), hub(0.496), 0.034, deep, fine ? 10 : 5)
    bar(m, p(cap, front ? 0.615 : 0.649, z + 0.155), hub(0.241), 0.018, carbon, fine ? 9 : 5)
    bar(m, p(0.115, 0.366, z), hub(0.366), front ? 0.013 : 0.026, steel, fine ? 9 : 5)
    if (!fine) continue
    const ring = range(18, 0, tau).map(a => {
      const at = (d, r) => p(x + d, 0.366 + r * Math.sin(a), z + r * Math.cos(a))
      return [
        at(0.052, 0.174),
        at(-0.003, 0.174),
        at(-0.021, 0.156),
        at(-0.021, 0.059),
        at(-0.016, 0.034),
        at(0.065, 0.034)
      ]
    })
    m.patch('trim', ring, deep)
    m.patch(
      'weave',
      range(12, 1.92, 4.52).map(a => {
        const at = (d, r) => p(x + d, 0.366 + r * Math.sin(a), z + r * Math.cos(a))
        return [at(0.01, 0.197), at(-0.058, 0.185), at(-0.068, 0.143), at(0.022, 0.141)]
      })
    )
  }
}

export const formula = {
  // Silhouettes shared with the ground shadow and wet-road reflection.
  // The projected outer edge passes through the wings and the sidepods.
  profile: [
    [-2.51, 0.081, 0, 0.21],
    [-2.38, 1.109, 0, 0.25],
    [-2.014, 1.138, 0, 0.389],
    [-1.811, 0.177, 0, 0.506],
    [-1.405, 0.224, 0, 0.629],
    [-0.971, 0.482, 0, 0.235],
    [-0.899, 0.829, 0, 0.25],
    [-0.554, 0.828, 0, 0.695],
    [-0.21, 0.894, 0, 0.694],
    [0.119, 0.886, 0, 0.679],
    [0.36, 0.842, 0, 0.661],
    [0.718, 0.657, 0, 0.547],
    [0.986, 0.667, 0, 0.334],
    [1.398, 0.347, 0, 0.639],
    [1.671, 0.265, 0, 0.607],
    [1.918, 0.821, 0, 0.751],
    [2.163, 0.82, 0, 0.744]
  ],
  roof: [
    [-0.533, 0.754, 0.275, 0.358],
    [-0.379, 1.056, 0.129, 0.359],
    [-0.171, 1.043, 0.291, 0.371],
    [0.055, 1.105, 0.114, 0.37],
    [0.259, 1.233, 0.102, 0.309],
    [0.33, 1.302, 0.118, 0.302],
    [0.632, 1.214, 0.061, 0.291],
    [1.11, 1.083, 0.041, 0.264],
    [1.81, 0.698, 0.153, 0.193]
  ],
  square: true,
  bow: 0,
  stern: 0,
  stripes: [],
  shadowWing: { sport: [1.239, 0.802, 0.088], fin: [1.316, 0.85, 0.088] },
  printCenter: -0.05,
  printWidth: 0.8,
  printDepth: 0.285,
  printHeight: 0.465,
  decal: 'none',
  outlet: { banks: [0.064], y: 0.548, z: 2.212, width: 0.938, height: 1.018, glow: [0.359, 2.247] },
  spokes: raceHub,
  aero,
  apron() {},
  body(m, s, fine) {
    const p = (x, y, z) => [x * s, y, z]
    monocoque(m, p, fine)
    sidepod(m, s, p, fine)
    suspension(m, p, fine)
    cockpit(m, p, fine)
    floor(m, p, fine)
    frontWing(m, p, fine)
    beam(m, s, p, fine)
  }
}
