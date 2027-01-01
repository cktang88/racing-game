// Aster LM. Central safety cell, two high wheel pods and a low centre
// section. The body follows the same wheel openings and vinyl projection
// as the road cars. Distances are in metres, nose towards negative Z.
import {
  black,
  carbon,
  deep,
  doorPoint,
  mix,
  profile,
  range,
  section,
  silver,
  steel,
  tau
} from './car-curves.js'
import { bar } from './car-interior.js'
import { aero, apron, ends, outlet, spokes } from './car-prototype-kit.js'

const shape = [
  // z, half track, centre, fender peak, waist
  [-2.315, 0.978, 0.344, 0.56, 0.42],
  [-2.23, 1.007, 0.409, 0.652, 0.51],
  [-2.011, 1.041, 0.449, 0.758, 0.591],
  [-1.762, 1.059, 0.466, 0.828, 0.697],
  [-1.389, 1.058, 0.482, 0.862, 0.744],
  [-1.107, 1.048, 0.507, 0.825, 0.696],
  [-0.921, 0.994, 0.528, 0.693, 0.544],
  [-0.729, 0.947, 0.562, 0.557, 0.467],
  [-0.42, 0.944, 0.621, 0.569, 0.512],
  [0.13, 0.96, 0.61, 0.614, 0.569],
  [0.614, 0.995, 0.624, 0.689, 0.609],
  [0.866, 1.028, 0.652, 0.767, 0.644],
  [1.155, 1.058, 0.693, 0.877, 0.771],
  [1.398, 1.069, 0.722, 0.901, 0.818],
  [1.713, 1.055, 0.747, 0.889, 0.804],
  [2.058, 1.042, 0.795, 0.858, 0.78],
  [2.254, 1.028, 0.808, 0.838, 0.755]
]
shape.blade = true
shape.doorRelief = 0.29
// Apex of windscreen, roof rail, sill width, depth of the glazing.
const roof = [
  [-1.246, 0.466, 0.085, 0.201, 0.42],
  [-1.067, 0.56, 0.214, 0.398, 0.441],
  [-0.676, 0.796, 0.275, 0.564, 0.474],
  [-0.378, 0.967, 0.329, 0.602, 0.534],
  [-0.135, 1.066, 0.358, 0.617, 0.558],
  [0.095, 1.114, 0.371, 0.615, 0.553],
  [0.322, 1.119, 0.367, 0.591, 0.565],
  [0.606, 1.068, 0.345, 0.543, 0.584],
  [1.106, 0.92, 0.265, 0.409, 0.611],
  [1.636, 0.783, 0.172, 0.248, 0.667],
  [1.916, 0.724, 0.105, 0.155, 0.682]
]

function cell(m, s, fine) {
  const p = (x, y, z) => [x * s, y, z]
  function hoop(z) {
    const [h, w, b, l] = profile(roof, z)
    const point = (x, f) => p(x, mix(h, l, f), z)
    return [
      point(0, 0),
      point(w * 0.56, 0.01),
      point(w * 0.89, 0.052),
      point(w, 0.095),
      point(mix(w, b, 0.31), 0.192),
      point(mix(w, b, 0.69), 0.423),
      point(mix(w, b, 0.96), 0.719),
      point(b, 0.85),
      point(b * 0.99, 1)
    ]
  }
  // The black border, pillars and leading edge of the roof meet the glass
  // at common stations, avoiding seams as the camera sweeps past.
  function skin(mat, a, b, first, last, count, tint) {
    const rows = range(fine ? count : Math.ceil(count / 2), a, b).map(z => hoop(z).slice(first, last + 1))
    m.patch(mat, rows, tint, true)
  }
  skin('paint', -1.246, -0.993, 0, 8, 4)
  skin('glass', -0.993, -0.943, 0, 8, 2)
  skin('canopy', -0.943, -0.118, 0, 7, 15)
  skin('glass', -0.943, -0.118, 7, 8, 15)
  skin('glass', -0.118, -0.056, 0, 8, 2)
  skin('paint', -0.056, 0.541, 0, 3, 11)
  skin('glass', -0.056, 0.541, 3, 4, 11)
  skin('canopy', -0.056, 0.541, 4, 7, 11)
  skin('trim', -0.056, 0.541, 7, 8, 11, black)
  skin('paint', 0.541, 1.916, 0, 8, 18)

  // High central intake behind the windscreen. A continuous spine tapers
  // down to the engine cover and stops ahead of interchangeable rear wings.
  const intake = [
    [0.015, 1.109, 0.128, 1.032],
    [0.052, 1.187, 0.136, 1.039],
    [0.141, 1.214, 0.141, 1.06],
    [0.443, 1.195, 0.138, 1.02],
    [0.966, 1.057, 0.131, 0.867],
    [1.412, 0.906, 0.092, 0.742],
    [1.751, 0.756, 0.049, 0.709]
  ]
  const intakeRows = range(fine ? 23 : 10, 0.052, 1.751).map(z => {
    const [h, w, l] = profile(intake, z)
    return [p(0, h, z), p(w * 0.76, h - 0.009, z), p(w, h - 0.041, z), p(w + 0.014, l, z)]
  })
  m.patch('paint', intakeRows, carbon, true)
  const edge = intakeRows[0]
  m.patch('trim', [edge, edge.map(([x, y]) => [0.83 * x, 1.119 + (y - 1.119) * 0.76, 0.034])], steel)
  m.patch('glass', [
    edge.map(([x, y]) => [0.83 * x, 1.119 + (y - 1.119) * 0.76, 0.034]),
    edge.map(([x]) => [0.83 * x, 1.07, 0.035])
  ])
  const keel = [
    p(0, 1.15, 0.394),
    p(0, 1.235, 0.72),
    p(0, 1.244, 1.561),
    p(0, 1.178, 1.712),
    p(0, 0.745, 1.594),
    p(0, 0.87, 0.957)
  ]
  m.solid('weave', keel, [s * 0.016, 0, 0])
  m.patch(
    'paint',
    range(4, 0.744, 1.558).map(z => [p(0.017, 1.242, z), p(0.017, 1.197, z)])
  )
  if (fine) {
    // Cross brace, slim bucket and small instrument binnacle under the dome.
    bar(m, p(0.48, 0.596, 0.512), p(0.244, 1.049, 0.427), 0.025, steel)
    bar(m, p(0.244, 1.049, 0.427), p(0, 1.085, 0.432), 0.022, steel)
    m.patch(
      'trim',
      [
        [p(0, 0.614, 0.388), p(0.229, 0.61, 0.371)],
        [p(0, 0.949, 0.477), p(0.187, 0.967, 0.454)]
      ],
      black
    )
    m.patch(
      'trim',
      [
        [p(0, 0.944, 0.441), p(0.098, 0.948, 0.419)],
        [p(0, 0.68, 0.34), p(0.145, 0.681, 0.328)]
      ],
      0x453535
    )
    m.patch(
      'trim',
      range(7, 0, 1).map(t => [
        p(t * 0.5, 0.619, -0.594),
        p(t * 0.51, 0.686, -0.438),
        p(t * 0.536, 0.638, -0.28)
      ]),
      deep
    )
    if (s < 0) bar(m, p(0, 0.642, -0.741), p(0.235, 0.974, -0.23), 0.009, black)
    bar(m, p(0.24, 1.084, 0.322), p(0.239, 1.215, 0.367), 0.005, steel, 5)
  }
}

function flanks(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  // Downward-facing outer air channel and the return lip ahead of the
  // rear wheel. Keep the middle of the sill for numbers and side art.
  const sill = range(fine ? 26 : 9, -1.045, 1.005).map(z => {
    const w = profile(shape, z)[0]
    const flare = Math.max(0, z - 0.086) ** 2
    return [
      p(w - 0.094, 0.206, z),
      p(1.006 + flare * 0.061, 0.155 + flare * 0.132, z),
      p(1.044, 0.138, z),
      p(1.04, 0.104, z),
      p(0.738, 0.132, z)
    ]
  })
  m.patch(
    'weave',
    sill.map(a => a.slice(0, 2)),
    carbon,
    true
  )
  m.patch(
    'weave',
    sill.map(a => a.slice(2)),
    carbon,
    true
  )
  m.patch(
    'paint',
    sill.map(a => a.slice(1, 3))
  )
  for (const start of [-0.989, 0.45]) {
    const duct = range(fine ? 11 : 5).map(t => {
      const z = start + t * (start < 0 ? 0.313 : 0.527)
      const row = section(z, s, shape, m.trike)
      const at = (v, x) => doorPoint(row, v, x)
      const inset = Math.sin(t * Math.PI)
      const taper = start > 0 ? 0.24 * (1 - t) ** 2 : 0.18 * t * t
      const low = start > 0 ? 0.21 * t + 0.07 : 0.043 + t * 0.16
      return [
        at(0.026 + taper, 0.012),
        at(0.089 + taper, 0.026 + inset * 0.063),
        at(0.151 + taper, 0.015),
        at(0.82 - low, 0.017),
        at(0.87 - low, 0.035),
        at(0.94 - low, 0.016)
      ]
    })
    m.patch(
      'paint',
      duct.map(a => a.slice(0, 2))
    )
    m.patch(
      'weave',
      duct.map(a => a.slice(1, 3))
    )
    m.patch(
      'trim',
      duct.map(a => a.slice(2, 4)),
      black
    )
    m.patch(
      'weave',
      duct.map(a => a.slice(3, 5))
    )
    m.patch(
      'paint',
      duct.map(a => a.slice(4, 6))
    )
    if (fine)
      for (let i = 3; i < duct.length - 1; i += 2) {
        const edge = duct[i]
        const blade = [edge[2], edge[3]].map(([x, y, z], j) => [
          [x + s * 0.002, y, z],
          [x + s * 0.018, y, z + 0.025 + j * 0.014],
          [x + s * 0.019, y, z + 0.033 + j * 0.013]
        ])
        m.patch('trim', blade, 0x353944)
      }
  }
  if (fine) {
    // Narrow the heat-extraction louvres along the trailing radius of the engine cover.
    for (let n = 0; n < 9; n++) {
      const z = 0.823 + n * 0.091
      const at = (d, t) => {
        const h = hoopHeight(z + d, t)
        return p(0.223 + t * (0.217 - 0.012 * n), h + 0.013, z + d)
      }
      const hoopHeight = (z, t) => {
        const [h, w, b, l] = profile(roof, z)
        const x = 0.223 + t * (0.217 - 0.012 * n)
        const delta = Math.max(0, Math.min(1, (x - w) / (b - w)))
        return mix(h, l, 0.098 + 0.53 * delta ** 1.6)
      }
      const ribs = range(5).map(t => {
        const tip = at(0.053, t)
        tip[1] += 0.016
        return [at(0, t), tip, at(0.066, t)]
      })
      m.patch('trim', ribs, deep)
    }
  }
  // Carbon mirrors on long cranked stays.
  bar(m, p(0.644, 0.544, -0.55), p(0.846, 0.819, -0.436), 0.019, deep, 5)
  const cap = range(fine ? 12 : 6, 0, tau).map(a => {
    const x = 0.889 + Math.cos(a) * 0.117,
      y = 0.846 + Math.sin(a) * 0.048
    return [p(0.855, 0.855, -0.548), p(x, y, -0.471), p(x, y, -0.391), p(0.889, 0.842, -0.393)]
  })
  m.patch(
    'paint',
    cap.map(a => a.slice(0, 3))
  )
  m.patch(
    'trim',
    cap.map(a => a.slice(2)),
    silver
  )
}

export const prototype = {
  profile: shape,
  roof,
  square: true,
  bow: 0.075,
  stern: 0.055,
  stripes: [
    [0.081, 0.104],
    [0.116, 0.13]
  ],
  trikeSpan: 0.67,
  printHeight: 0.373,
  decal: 'none',
  shadowWing: { sport: [1.178, 1.03, 0.147], fin: [1.192, 0.94, 0.139] },
  outlet,
  spokes,
  aero,
  apron,
  body(m, s, fine, skin) {
    cell(m, s, fine)
    flanks(m, s, fine)
    ends(m, s, fine, skin[0], skin.at(-1))
  }
}
