// A high, continuous red arc hangs above the inset heat exchangers.
// All lamps, lip sections and grille edges use the same cross stations.
import {
  lensTint,
  black,
  carbon,
  steel,
  silver,
  deep,
  profile,
  range,
  deckRail,
  loft,
  mix
} from './car-curves.js'
import { point, rounded, fan, blend, bend, shift, emblem } from './car-pursuit-panels.js'

const { sin, PI } = Math

export const outlet = {
  banks: [0.451],
  y: 0.427,
  z: 2.371,
  width: 1.67,
  height: 0.965,
  plate: [0.483, 2.354],
  glow: [0.844, 2.387]
}

// Half-width, trailing edge, lower duct edge, diffuser and rearward reach.
// The last station lands at the shoulder of the quarter panel.
const tail = [
  [0, 0.822, 0.648, 0.252, 2.357],
  [0.105, 0.823, 0.644, 0.248, 2.354],
  [0.221, 0.83, 0.633, 0.232, 2.349],
  [0.31, 0.841, 0.616, 0.208, 2.342],
  [0.388, 0.854, 0.589, 0.191, 2.338],
  [0.492, 0.876, 0.553, 0.187, 2.337],
  [0.58, 0.895, 0.535, 0.189, 2.338],
  [0.676, 0.914, 0.523, 0.197, 2.341],
  [0.745, 0.921, 0.52, 0.217, 2.342],
  [0.8, 0.916, 0.537, 0.238, 2.341],
  [0.855, 0.898, 0.573, 0.251, 2.331],
  [0.895, 0.872, 0.617, 0.275, 2.32],
  [0.924, 0.846, 0.678, 0.295, 2.309],
  [0.939, 0.824, 0.715, 0.303, 2.301],
  [0.951, 0.799, 0.748, 0.315, 2.291],
  [0.965, 0.779, 0.752, 0.324, 2.277],
  [0.983, 0.716, 0.704, 0.326, 2.254]
]

// Fit the jet origins in road space. The corners of both pipes follow
// the curve of the rear panel but the flame root stays in a straight bore.
function exhaust(m, s, fine) {
  const p = point(s)
  const [x] = outlet.banks
  const edge = rounded(
    [
      [-0.196, 0.058],
      [-0.176, 0.087],
      [-0.115, 0.093],
      [0.037, 0.091],
      [0.131, 0.056],
      [0.187, 0.022],
      [0.202, -0.025],
      [0.183, -0.078],
      [0.137, -0.09],
      [-0.169, -0.094],
      [-0.195, -0.076]
    ],
    fine,
    0.019
  )
  const outline = edge.filter((_, j) => j % 2 === 0)
  const at = (u, v, d) => {
    const depth = outlet.z + 0.012 + d - 0.024 * u + 0.047 * v
    return p(x + u, outlet.y + v, depth)
  }
  const lip = (k, d) => outline.map(([u, v]) => at(u * k, v * k, d))
  m.patch('weave', [
    lip(1.117, -0.163),
    lip(1.109, -0.046),
    lip(1.09, -0.026),
    lip(1.044, -0.019),
    lip(0.964, -0.026)
  ])
  m.patch('trim', [lip(1.015, -0.033), lip(0.999, -0.005), lip(0.969, 0.001)], steel)
  m.patch('trim', [lip(0.97, 0.001), lip(0.921, 0.004), lip(0.881, 0)], silver)
  m.patch('trim', [lip(0.881, 0), lip(0.832, -0.012), lip(0.798, -0.064), lip(0.788, -0.108)], 0x513446)
  fan(m, 'trim', lip(0.788, -0.108), at(0, 0, -0.11), black)
  if (!fine) return
  // Each bank feeds two separate ceramic linings. Keep the inner
  // baffle towards the short end and away from the flame root.
  for (const [k, d, col] of [
    [0.865, -0.003, 0x965c35],
    [0.843, -0.008, 0x735366],
    [0.817, -0.016, 0x37496e]
  ]) {
    m.patch('trim', [lip(k, d), lip(k - 0.03, d - 0.009)], col)
  }
  const divider = [-0.076, -0.066, -0.028, 0.027, 0.054, 0.066].map(v => {
    const x = 0.102 - 0.081 * v
    const a = (h, d) => at(x + h, v, d)
    return [a(-0.006, -0.105), a(-0.005, -0.031), a(-0.001, -0.024), a(0.004, -0.029), a(0.009, -0.098)]
  })
  m.patch(
    'trim',
    divider.map(r => r.slice(0, 3)),
    0x414958
  )
  m.patch(
    'trim',
    divider.map(r => r.slice(2)),
    steel
  )
  const inside = lip(0.797, -0.043)
  m.patch('trim', [inside, lip(0.757, -0.04), lip(0.738, -0.044)], steel)
  m.patch('trim', [lip(0.738, -0.044), lip(0.706, -0.1)], black)
}

function frame(m, s, fine) {
  const [y, z] = outlet.plate
  const p = (x, v, d) => [s * x, y + v, z + d]
  for (const dir of [-1, 1]) {
    const shape = [
      [0, 0.09],
      [0.183, 0.09],
      [0.217, 0.086],
      [0.229, 0.075],
      [0.237, 0.058],
      [0.237, 0.027],
      [0.237, 0]
    ]
    const rim = (k, h) =>
      (fine ? shape : [shape[0], shape[2], shape[4], shape[6]]).map(([x, v]) => p(x * k, v * dir * k, h))
    m.patch(
      'trim',
      [rim(1.102, -0.061), rim(1.058, -0.009), rim(0.965, 0.009), rim(0.922, 0.008), rim(0.89, -0.009)],
      deep
    )
    if (fine) m.patch('trim', [rim(0.979, 0.009), rim(0.956, 0.012)], steel)
  }
  if (fine) {
    m.patch(
      'light',
      [0.127, 0.171].map(x => [p(x, 0.078, 0.006), p(x, 0.084, 0.009)])
    )
    m.patch(
      'trim',
      [0, 0.091].map(x => [p(x, 0.107, -0.02), p(x, 0.096, 0.005), p(x, 0.093, 0.007)]),
      black
    )
  }
}

// Sweep a dark ruby lens over the tips of the light pipes. A thin
// unbroken guide remains visible even when the cells are subpixel.
function lamps(m, s, fine) {
  const p = point(s)
  const lens = (x, t, d) => {
    const [h, , , z] = profile(tail, x)
    const end = bend(x, 0.79, 0.939)
    const r = 0.044 - 0.016 * end - 0.007 * (1 - bend(x, 0.039, 0.253))
    return p(x, h - r * t, z + d - 0.014 * t - 0.012 * end)
  }
  const steps = range(fine ? 32 : 14).map(u => 0.934 * (u + 0.24 * u * (1 - u)))
  const outer = steps.map(x => {
    const a = (v, d) => lens(x, v, d)
    return [
      a(-0.027, -0.024),
      a(0.118, 0.023),
      a(0.26, 0.028),
      a(0.725, 0.029),
      a(1.179, 0.022),
      a(1.528, 0.011),
      a(1.663, -0.024),
      a(2.116, -0.081)
    ]
  })
  m.patch(
    'trim',
    outer.map(r => r.slice(0, 7)),
    0x49030f,
    true
  )
  m.patch(
    'weave',
    outer.map(r => r.slice(6))
  )
  m.patch(
    'trim',
    steps.map(x => [lens(x, 0.11, 0.024), lens(x, 0.182, 0.03)]),
    0xd31a0e
  )
  const rim = steps.map(x => [lens(x, 0.241, 0.032), lens(x, 0.327, 0.034), lens(x, 0.443, 0.034)])
  m.patch('lamp', rim)
  if (!fine) {
    m.patch(
      'lamp',
      steps.map(x => [0.472, 0.594, 0.697, 0.971, 1.214].map(t => lens(x, t, 0.033)))
    )
    fan(m, 'trim', outer.at(-1), outer.at(-1)[3], 0x4f0614)
    return
  }
  const glass = steps.map(x => [
    lens(x, -0.061, 0.007),
    lens(x, 0.144, 0.032),
    lens(x, 0.313, 0.041),
    lens(x, 0.717, 0.046),
    lens(x, 1.103, 0.041),
    lens(x, 1.481, 0.024),
    lens(x, 1.67, -0.012)
  ])
  m.patch('canopy', glass, lensTint, true)
  fan(m, 'trim', outer.at(-1), outer.at(-1)[3], 0x4f0614)
  m.patch('canopy', [glass.at(-1), outer.at(-1).slice(0, 7)], lensTint)
  // Etched cells grow brighter towards the outside of the arch.
  for (let i = 0; i < 21; i++) {
    const x = 0.0221 + 0.0434 * i
    const r = 0.0154 + 0.0019 * bend(x, 0.402, 0.641)
    const cell = range(2, -1, 1).map(u => {
      const low = 1.244 - 0.143 * u * u + 0.077 * u
      const high = 0.458 + 0.11 * u * u
      return [0, 0.24, 0.55, 0.797, 1].map(t => {
        const a = x + r * u + 0.009 * (0.5 - t)
        return lens(a, mix(high, low, t), 0.032 + 0.005 * (1 - u * u))
      })
    })
    m.patch('lamp', cell)
    m.patch(
      'trim',
      cell.map(r => [shift(r.at(-1), 0, 0, -0.002), shift(r.at(-1), -0.002 * s, -0.005, -0.006)]),
      0x8a1421
    )
  }
  m.patch(
    'trim',
    steps.map(x => [lens(x, 1.586, 0.011), lens(x, 1.688, 0.006)]),
    steel
  )
}

// The grille sweeps upward to the crown at the licence plate. A
// stamped diamond lattice lies in front of a second bank of radiators.
function matrix(m, s) {
  const p = point(s)
  const screen = (x, v, d) => {
    const [h, b, , z] = profile(tail, x)
    const y = mix(b + 0.012, h - 0.039, v)
    return p(x, y, z - 0.089 + d + 0.006 * sin(PI * v))
  }
  const xs = range(32, 0, 0.905)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const ribbon = xs.map((x, j) => {
        const v = 0.079 + 0.134 * i + sign * (j % 2 === 0 ? -0.034 : 0.034)
        return [screen(x, v - 0.011, 0.006), screen(x, v + 0.011, 0.012)]
      })
      m.patch('trim', ribbon, sign < 0 ? 0x20242b : 0x23252b)
    }
  }
  for (const x of [0.026, 0.251, 0.408, 0.57, 0.73, 0.85]) {
    const slat = range(2).map(t => [
      screen(x, t, -0.051),
      screen(x, t, -0.003),
      screen(x + 0.009, t, -0.002),
      screen(x + 0.014, t, -0.048)
    ])
    m.patch('trim', slat, black)
  }
}

function diffuser(m, s, fine) {
  const p = point(s)
  const tabs = m.trike ? [0.312, 0.687, 0.861] : [0.087, 0.312, 0.687, 0.861]
  for (const x of tabs) {
    const u = profile(tail, x)
    const z = u[3] + 0.033 - (x > 0.8 ? 0.071 : 0)
    const root = x < 0.2 ? 0.321 : x < 0.6 ? 0.352 : x < 0.8 ? 0.442 : 0.428
    const plates = range(fine ? 5 : 2).map(t => {
      const a = mix(1.663 + x * 0.172, z, t)
      const y = 0.126 - 0.022 * sin(PI * t) + 0.021 * t * t
      const h = mix(0.159, root, t * t)
      const at = (v, k, d = 0) => p(x * (0.849 + 0.151 * t) + 0.017 * k, mix(y, h, v), a + d)
      return [
        at(1, -1, -0.032),
        at(0.17, -0.862),
        at(0.036, -0.608),
        at(0, -0.244),
        at(0, 0.384),
        at(0.066, 0.727),
        at(0.25, 0.79),
        at(1, 0.909, -0.028)
      ]
    })
    m.patch('weave', plates)
    const end = plates.at(-1)
    fan(m, 'trim', end, blend(end[0], end[5], 0.55), carbon)
    const blade = range(fine ? 3 : 1).map(t => {
      const z0 = z + 0.006 - 0.036 * t * t
      const y = mix(end[4][1] + 0.012, root - 0.012, t)
      const a = (dx, d) => p(x + dx, y, z0 + d)
      return [
        a(-0.014, -0.044),
        a(-0.012, -0.004),
        a(-0.008, 0),
        a(0.007, -0.001),
        a(0.011, -0.004),
        a(0.012, -0.036)
      ]
    })
    m.patch('trim', blade, 0x23252b)
    if (fine)
      m.patch(
        'trim',
        blade.map(q => [shift(q[1], 0, 0, 0.002), shift(q[2], 0, 0, 0.002)]),
        steel
      )
  }

  // Twin Venturi roofs shelter the exhaust bores. The leading edges of
  // the fences follow the floor when the rear wheel is on the centreline.
  const stations = tail.slice(0, -3).map(([x, , b, l, z]) => {
    const a = (h, d) => p(x, h, z + d)
    const tongue = 0.303 - 0.037 * bend(x, 0.204, 0.596) + 0.05 * bend(x, 0.791, 0.93)
    return [
      a(0.152, -0.499),
      a(0.151, -0.341),
      a(0.179, -0.222),
      a(tongue - 0.059, -0.129),
      a(tongue - 0.026, -0.077),
      a(tongue, -0.047),
      a(tongue + 0.021, -0.058),
      a(b - 0.076, -0.151)
    ]
  })
  m.patch('trim', stations, black)
  m.patch(
    'trim',
    stations.map(r => [shift(r[4], 0, 0, 0.002), shift(r[5], 0, 0, 0.003)]),
    0x414958
  )
  const upper = loft(tail.slice(0, -6), fine ? 2 : 1).map(([x, , b, l, z]) => {
    const y = Math.min(0.54 - 0.155 * bend(x, 0.493, 0.903), b - 0.017)
    const a = (h, d) => p(x, y + h, z + d)
    return [
      a(0.038, -0.137),
      a(0.022, -0.05),
      a(0.006, -0.019),
      a(-0.009, -0.023),
      a(-0.019, -0.05),
      a(-0.03, -0.142)
    ]
  })
  m.patch('weave', upper)
  m.patch(
    'trim',
    upper.map(r => [shift(r[2], 0, 0, 0.002), shift(r[3], 0, 0.008, 0.002)]),
    0x414958
  )
  if (fine) {
    for (let i = 0; i < 6; i++) {
      const x = 0.019 + 0.038 * i
      const row = range(1, 0.254, 0.429).map(y => {
        const a = (v, d) => p(x + v, y, 2.286 + d)
        return [a(-0.006, -0.124), a(-0.005, 0), a(0.002, 0.005), a(0.007, 0.002), a(0.011, -0.101)]
      })
      m.patch('trim', row, black)
    }
  }
}

export function back(m, s, fine, last) {
  const p = point(s)
  const cross = loft(tail, fine ? 2 : 1)
  const pieces = cross.map(([x, h, b, l, z]) => {
    const end = bend(x, 0.878, 0.968)
    const a = (y, d) => p(x, y, z + d)
    return [
      a(h + 0.035, -0.041),
      a(h + 0.027, 0.012),
      a(h + 0.021, 0.026),
      a(h + 0.011, 0.028),
      a(h + 0.004, 0.021),
      a(h - 0.021, -0.031),
      a(h - 0.044, -0.095),
      a(mix(h, b, 0.488), -0.123),
      a(b + 0.027, -0.095),
      a(b + 0.012, -0.041),
      a(b + 0.008, -0.003),
      a(b - 0.004, 0.011),
      a(b - 0.016, 0.009),
      a(b - 0.043, -0.026),
      a(b - 0.06, -0.128 + 0.047 * end),
      a(l + 0.041, -0.135 + 0.057 * end),
      a(l, -0.084)
    ]
  })
  const ribbon = (a, b) => pieces.map(r => r.slice(a, b + 1))
  const deck = deckRail(last, fine)
  const bridge = m.bridge(
    deck,
    pieces.map(r => r[0])
  )
  const { points, lofts } = m.batches.get('paint')
  const original = lofts.find(l => l.deck === s)
  const edge = original.offset + original.width * (original.height - 1)
  for (let j = 0; j < deck.length; j++) m.stitch(edge + j, bridge + j)
  const start = points.length / 3
  m.patch('paint', ribbon(0, 4), carbon, true)
  for (let j = 0; j < pieces.length; j++) m.stitch(bridge + deck.length + j, start + 5 * j)
  m.patch('trim', ribbon(4, 6), deep)
  m.patch('trim', ribbon(6, 8), black)
  m.patch('weave', ribbon(8, 11))
  const first = points.length
  m.patch('paint', ribbon(11, 13), carbon, true)
  const limit = points.length
  m.patch('weave', ribbon(13, 14))
  m.patch('trim', ribbon(14, 16), black)
  m.patch(
    'trim',
    pieces.map(r => [shift(r[10], 0, 0.001, 0.002), shift(r[11], 0, 0.002, 0.001)]),
    steel
  )
  const end = pieces.at(-1)
  fan(m, 'trim', end, p(0.934, 0.511, 2.215), deep)

  // Tuck the lower corners underneath the retreating outer end. Use
  // the top of the flare as the rim of the opening over the diffuser.
  const surround = loft(
    [
      [0.684, 0.413, 0.293, 2.224],
      [0.766, 0.459, 0.285, 2.262],
      [0.866, 0.501, 0.292, 2.288],
      [0.914, 0.557, 0.307, 2.301],
      [0.945, 0.617, 0.32, 2.296],
      [0.972, 0.688, 0.346, 2.268],
      [0.984, 0.701, 0.37, 2.192],
      [0.995, 0.658, 0.392, 2.066],
      [1.019, 0.627, 0.442, 1.94]
    ],
    fine ? 3 : 1
  ).map(([x, h, l, z]) => {
    const at = (dx, y, d) => p(x + dx, y, z + d)
    return [
      at(-0.045, h - 0.086, -0.107),
      at(-0.034, h - 0.031, -0.027),
      at(-0.021, h - 0.016, 0.011),
      at(-0.01, h - 0.001, 0.017),
      at(0.009, h + 0.003, 0.012),
      at(0.017, h - 0.004, -0.014),
      at(0.004, h - 0.052 + (h - l) * -0.22, 0.003),
      at(-0.024, l + 0.052, 0.015),
      at(-0.048, l + 0.024, 0.005),
      at(-0.052, l, -0.007),
      at(-0.06, l - 0.029, -0.017),
      at(-0.121, l - 0.066, -0.136)
    ]
  })
  m.patch(
    'weave',
    surround.map(r => r.slice(0, 3))
  )
  m.patch(
    'paint',
    surround.map(r => r.slice(2, 8)),
    carbon,
    true
  )
  m.patch(
    'weave',
    surround.map(r => r.slice(7))
  )
  for (const a of [surround[0], surround.at(-1)]) fan(m, 'trim', a, a[5], deep)
  const valance = loft(
    [
      [0.661, 0.342, 0.166, 2.23],
      [0.763, 0.418, 0.137, 2.247],
      [0.823, 0.458, 0.143, 2.238],
      [0.878, 0.438, 0.155, 2.221],
      [0.908, 0.443, 0.171, 2.167],
      [0.927, 0.422, 0.178, 2.123]
    ],
    fine ? 2 : 1
  ).map(([x, h, l, z]) => [
    p(x, h, z - 0.071),
    p(x, h - 0.048, z + 0.005),
    p(x, 0.151 + l * 0.347, z),
    p(x, l + 0.026, z + 0.012),
    p(x, l + 0.008, z - 0.009),
    p(x, l, z - 0.121)
  ])
  m.patch(
    'trim',
    valance.map(r => r.slice(0, 4)),
    black
  )
  for (const a of [valance[0], valance.at(-1)]) fan(m, 'trim', a, a[2], deep)
  m.patch(
    'weave',
    valance.map(r => r.slice(3))
  )
  if (fine) {
    const flag = surround.slice(13, -4).map((r, j) => {
      const a = blend(r[5], r[6], 0.567 + j * 0.064)
      const b = shift(a, 0.008 * s, 0, 0.003)
      return [shift(b, 0, 0.007, 0), shift(b, 0, 0, 0.003), shift(b, 0, -0.006, 0)]
    })
    m.patch('trim', flag, 0xa91613)
  }
  lamps(m, s, fine)
  exhaust(m, s, fine)
  frame(m, s, fine)
  diffuser(m, s, fine)
  if (fine) matrix(m, s)
  const crest = (x, v, d) => p(x, 0.714 + v, 2.353 + d)
  m.patch(
    'trim',
    [
      [crest(0, -0.066, -0.091), crest(0.094, -0.051, -0.091)],
      [crest(0, -0.041, -0.006), crest(0.086, -0.041, -0.008)],
      [crest(0, 0.042, -0.006), crest(0.084, 0.046, -0.012)],
      [crest(0, 0.076, -0.064), crest(0.105, 0.081, -0.095)]
    ],
    deep
  )
  emblem(m, crest, fine)
  return { first, end: limit }
}

export function apron(m, fine) {
  if (m.trike) return
  for (const s of [-1, 1]) {
    const p = point(s)
    const rail = loft(
      [
        [1.829, 1.003, 0.239, 0.159],
        [1.885, 1.014, 0.258, 0.139],
        [1.951, 1.004, 0.298, 0.149],
        [2.019, 1.001, 0.357, 0.151],
        [2.092, 0.938, 0.338, 0.154],
        [2.141, 0.825, 0.297, 0.147],
        [2.179, 0.742, 0.283, 0.162]
      ],
      fine ? 3 : 1
    ).map(([z, x, h, y]) => [
      p(x - 0.367, 0.141, z),
      p(x - 0.09, y - 0.014, z),
      p(x - 0.014, y + 0.009, z),
      p(x, y + 0.023, z),
      p(x - 0.002, h, z),
      p(x - 0.083, h + 0.073, z)
    ])
    m.patch('weave', rail)
    for (const rim of [rail[0], rail.at(-1)]) fan(m, 'trim', rim, rim[1], deep)
    if (fine)
      m.patch(
        'trim',
        rail.map(r => [shift(r[3], s * 0.002, 0.002, 0), shift(r[3], s * 0.002, 0.008, 0)]),
        steel
      )
  }
}
