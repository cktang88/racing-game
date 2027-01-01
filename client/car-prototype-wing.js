// Aster LM rear aero. All coordinates are metres in the wing frame.
// The two curved hangers carry the main plane from its pressure side.
// The second element and its trailing lip sit above the clear slot.
import { carbon, loft, mix, range, steel, tau } from './car-curves.js'
import { socket } from './car-aero-studio.js'

const main = [
  [1.905, 1.069],
  [1.91, 1.08],
  [1.939, 1.088],
  [2.017, 1.094],
  [2.114, 1.102],
  [2.178, 1.114],
  [2.225, 1.13],
  [2.232, 1.129],
  [2.232, 1.122],
  [2.174, 1.092],
  [2.104, 1.068],
  [2.032, 1.054],
  [1.961, 1.051],
  [1.922, 1.055],
  [1.907, 1.06],
  [1.905, 1.069]
]
const flap = [
  [2.171, 1.141],
  [2.179, 1.149],
  [2.216, 1.158],
  [2.269, 1.171],
  [2.311, 1.189],
  [2.346, 1.208],
  [2.35, 1.224],
  [2.354, 1.225],
  [2.356, 1.211],
  [2.354, 1.201],
  [2.312, 1.173],
  [2.259, 1.149],
  [2.206, 1.136],
  [2.179, 1.135],
  [2.171, 1.141]
]

function planes(m, fine) {
  const samples = range(m.studio ? 34 : fine ? 16 : 6, -0.989, 0.989)
  const sweep = (x, z, y) => {
    const f = x * x
    return [x, y + f * (0.04 - 0.013 * f * f), z - f * (0.043 - 0.006 * f)]
  }
  // Both elements use the same sweep, so the slot stays open even
  // where the section rises into the endplate.
  function foil(points, paintStart, paintEnd) {
    const k = m.studio ? 3 : 1
    const section = m.studio ? loft(points, k) : points
    const rows = samples.map(x => section.map(([z, y]) => sweep(x, z, y)))
    if (!paintStart) return m.patch('weave', rows, carbon, true)
    m.patch(
      'weave',
      rows.map(r => r.slice(0, paintStart * k + 1))
    )
    m.patch(
      'paint',
      rows.map(r => r.slice(paintStart * k, paintEnd * k + 1)),
      carbon,
      true
    )
    m.patch(
      'weave',
      rows.map(r => r.slice(paintEnd * k))
    )
  }
  const pick = (row, indices) => indices.map(i => row[i])
  foil(fine ? main : pick(main, [0, 2, 5, 7, 8, 10, 12, 15]))
  // Roll the colour over the back of the Gurney flap.
  if (fine) foil(flap, 1, 10)
  else foil(pick(flap, [0, 2, 4, 7, 9, 11, 13, 14]), 1, 4)
  if (!fine) return
  // Short carbon tabs keep the slot spacing constant under load.
  const tab = [
    [2.138, 1.102],
    [2.18, 1.108],
    [2.229, 1.151],
    [2.187, 1.143]
  ]
  for (const x of [-0.743, -0.418, 0.418, 0.743]) {
    m.solid(
      'weave',
      tab.map(([z, y]) => sweep(x - 0.004, z, y)),
      [0.008, 0, 0]
    )
  }
}

// Outer and inner edges of the arched support in side elevation.
// The leading edge rolls into the inlet, wraps over the nose of the
// wing and ends in a shoe that grips the main plane.
const neck = [
  [1.836, 0.707, 2.223, 0.735, 0.036],
  [1.839, 0.783, 2.187, 0.81, 0.033],
  [1.851, 0.837, 2.094, 0.877, 0.022],
  [1.848, 0.933, 1.974, 0.931, 0.016],
  [1.827, 1.019, 1.905, 1.007, 0.016],
  [1.821, 1.098, 1.887, 1.076, 0.015],
  [1.839, 1.159, 1.905, 1.114, 0.016],
  [1.887, 1.202, 1.95, 1.128, 0.017],
  [1.966, 1.211, 1.986, 1.125, 0.018],
  [2.038, 1.19, 2.013, 1.104, 0.018],
  [2.087, 1.146, 2.036, 1.09, 0.019],
  [2.108, 1.09, 2.041, 1.071, 0.021]
]

function hanger(m, p, fine) {
  const arch = m.studio ? loft(neck, 3) : fine ? neck : neck.filter((_, i) => ![1, 3, 5, 8, 10].includes(i))
  const ribs = arch.map(([a, h, b, y, w]) =>
    range(m.studio ? 18 : fine ? 9 : 4, 0, tau).map(q => {
      const t = 0.5 - 0.5 * Math.cos(q)
      const u = Math.sin(q) * (1.27 - 0.49 * t)
      return p(0.418 + w * u, mix(h, y, t), mix(a, b, t))
    })
  )
  m.patch('weave', ribs, carbon, true)
  for (const r of [ribs[0], ribs.at(-1)]) m.patch('weave', [r, r.map(() => r[0])])
  if (!fine) return
  // A metal clevis sandwiches the carbon spar. Its lower edge enters
  // the foil. The outboard face carries a pair of flush adjusters.
  const plate = [
    [1.989, 1.092],
    [2.005, 1.139],
    [2.031, 1.157],
    [2.064, 1.156],
    [2.086, 1.136],
    [2.102, 1.092]
  ]
  for (const sign of [-1, 1]) {
    const x = 0.418 + sign * 0.019
    m.solid(
      'trim',
      plate.map(([z, y]) => p(x, y, z)),
      p(sign * 0.007, 0, 0),
      steel
    )
  }
  if (!m.studio) return
  socket(m, p, 0.444, 1.13, 2.027, 0.011, 0.052)
  socket(m, p, 0.444, 1.13, 2.065, 0.011, 0.052)
  // A continuous foot flares over the cover. Taper the flange before
  // it reaches the step in the deck beside the upper tunnels.
  const base = range(28, 0, tau).map(q => {
    const a = Math.cos(q),
      b = Math.sin(q)
    const at = (r, h) => p(0.418 + 0.067 * r * a, 0.79 + 0.024 * r * b + h, 2.027 + 0.19 * r * b)
    return [
      at(0.995, -0.078),
      at(1, 0.009),
      at(0.948, 0.014),
      at(0.807, 0.018),
      at(0.531, 0.047),
      at(0, 0.075)
    ]
  })
  m.patch('weave', base)
  m.patch('weave', [base.map(row => row[0]), base.map(() => p(0.418, 0.712, 2.027))])
  for (const d of [-1, 1])
    for (const z of [1.941, 2.116]) {
      const y = 0.804 + 0.126 * (z - 2.027)
      socket(m, (h, x, z) => p(x, h, z), y, 0.418 + d * 0.049, z, 0.009, 0.022)
    }
}

// Each wall is one closed carbon section. At the leading and trailing
// edges it tapers to a radius. The paint occupies part of the outer
// skin itself and shares the seam vertices with the carbon return.
// z and height at the front and back, centreline, half-width, paint inset.
const fence = [
  [1.796, 0.747, 2.127, 0.738, 0.925, 0.056, 0.764],
  [1.815, 0.865, 2.116, 0.843, 0.938, 0.043, 0.708],
  [1.825, 0.9, 2.124, 0.918, 0.956, 0.029, 0.688],
  [1.828, 0.923, 2.173, 0.951, 0.974, 0.018, 0.672],
  [1.827, 0.964, 2.248, 0.965, 0.986, 0.014, 0.654],
  [1.825, 1.004, 2.302, 0.962, 0.991, 0.013, 0.591],
  [1.826, 1.055, 2.341, 0.957, 0.993, 0.013, 0.468],
  [1.835, 1.118, 2.352, 1.041, 0.993, 0.013, 0.322],
  [1.863, 1.188, 2.356, 1.153, 0.993, 0.013, 0.22],
  [1.903, 1.24, 2.357, 1.227, 0.993, 0.013, 0.159],
  [1.927, 1.258, 2.353, 1.284, 0.993, 0.013, 0.129],
  [1.944, 1.264, 2.336, 1.291, 0.993, 0.012, 0.119]
]
const vane = [
  [1.653, 0.751, 2.208, 0.751, 0.895, 0.071, 0.91],
  [1.681, 0.858, 2.213, 0.839, 0.906, 0.055, 0.839],
  [1.696, 0.895, 2.222, 0.876, 0.917, 0.043, 0.739],
  [1.733, 0.925, 2.236, 0.921, 0.934, 0.028, 0.629],
  [1.792, 0.953, 2.247, 0.961, 0.952, 0.018, 0.512],
  [1.857, 1.007, 2.254, 1.032, 0.971, 0.015, 0.368],
  [1.914, 1.089, 2.266, 1.109, 0.991, 0.014, 0.244],
  [1.954, 1.149, 2.275, 1.165, 1.003, 0.014, 0.173],
  [1.992, 1.18, 2.277, 1.196, 1.009, 0.013, 0.118],
  [2.032, 1.19, 2.266, 1.213, 1.012, 0.012, 0.105],
  [2.061, 1.195, 2.231, 1.217, 1.014, 0.009, 0.1]
]

function wall(m, p, fine, fin) {
  const profile = fin ? vane : fence
  const k = m.studio ? 3 : 1
  const levels = m.studio
    ? loft(profile, k)
    : fine
      ? profile
      : profile.filter((_, i) => (i % 2 === 0 && i < profile.length - 2) || i === profile.length - 1)
  const ribs = levels.map(([a, h, b, y, x, w, c], i) => {
    const at = (t, u) => p(x + w * u, mix(h, y, t), mix(a, b, t))
    const paintEdge = at(c, 1)
    const fore = at(0.047, 1),
      aft = at(0.946, 1)
    const z = at(0, 0)
    // A turned-in carbon lip follows the fin from the shoulder to the
    // tip. Its width falls to zero ahead of the two closing faces.
    const lip = []
    if (fin && fine) {
      const t = Math.max(0, (i / k - 3) / 7)
      const e = 0.039 * Math.sin(Math.PI * t)
      lip.push(p(x - w - e, y, b - 0.016 * (b - a)), p(x - w - e, y, b - 0.043 * (b - a)))
    }
    return fine
      ? [
          z,
          at(0.011, 0.72),
          fore,
          paintEdge,
          aft,
          at(0.989, 0.71),
          at(1, 0),
          ...lip,
          at(0.946, -1),
          at(0.131, -1),
          at(0.019, -0.79),
          z
        ]
      : [z, fore, paintEdge, aft, at(1, 0), at(0.885, -1), at(0.069, -1), z]
  })
  const a = fine ? 3 : 2
  const from = fine ? (fin ? 2 : 5) * k : fin ? 1 : 3
  const to = fine ? (profile.length - 2) * k : ribs.length - 2
  function band(mat, lo, hi, l = 0, r = ribs.length - 1) {
    m.patch(
      mat,
      ribs.slice(l, r + 1).map(row => row.slice(lo, hi + 1)),
      carbon,
      true
    )
  }
  band('weave', 0, a)
  band('weave', a, a + 1, 0, from)
  band('paint', a, a + 1, from, to)
  band('weave', a, a + 1, to)
  band('weave', a + 1, ribs[0].length - 1)
  for (const row of [ribs[0], ribs.at(-1)]) {
    const center = row[0].map((v, i) => mix(v, row[fine ? 6 : 4][i], 0.5))
    m.patch('weave', [row, row.map(() => center)])
  }
  if (fin || !m.studio) return
  const flush = (x, y, z) => p(x > 1.006 ? 1.006 + (x - 1.006) * 0.46 : x, y, z)
  for (const [y, z] of [
    [1.1, 1.985],
    [1.12, 2.109],
    [1.181, 2.215],
    [1.212, 2.287]
  ]) {
    socket(m, flush, 1.006, y, z, 0.011, 0.026)
  }
}

export function aero(m, id, fine) {
  if (id !== 'sport' && id !== 'fin') return
  const fin = id === 'fin'
  if (!fin) planes(m, fine)
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    if (!fin) hanger(m, p, fine)
    wall(m, p, fine, fin)
  }
}
