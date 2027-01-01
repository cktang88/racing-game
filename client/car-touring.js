// Corsa T24. The thin pillars, long rain gutters and short, high boot put
// this saloon's glasshouse between two sets of box-flared touring arches.
import {
  black,
  carbon,
  deep,
  doorPoint,
  loft,
  mix,
  profile,
  range,
  section,
  silver,
  steel
} from './car-curves.js'
import { bar, interior, windscreenTrim } from './car-interior.js'
import { apron, fascia, outlet, tail } from './car-touring-ends.js'
import { aero, raceWheel } from './car-touring-kit.js'
import { bonnet, returns, raceHardware } from './car-touring-panels.js'

const shape = [
  // z, half width, crown of bonnet, top of fender, door waist
  [-2.315, 0.938, 0.788, 0.799, 0.75],
  [-2.238, 0.963, 0.812, 0.828, 0.762],
  [-2.067, 0.994, 0.825, 0.846, 0.773],
  [-1.849, 1.039, 0.843, 0.862, 0.783],
  [-1.405, 1.042, 0.861, 0.888, 0.807],
  [-1.068, 1.034, 0.877, 0.9, 0.818],
  [-0.941, 1.024, 0.878, 0.901, 0.816],
  [-0.761, 0.938, 0.871, 0.904, 0.82],
  [-0.526, 0.929, 0.868, 0.907, 0.826],
  [0.181, 0.925, 0.874, 0.92, 0.838],
  [0.542, 0.932, 0.883, 0.931, 0.852],
  [0.727, 0.955, 0.892, 0.943, 0.858],
  [0.971, 1.048, 0.914, 0.957, 0.869],
  [1.411, 1.061, 0.963, 0.981, 0.885],
  [1.802, 1.055, 0.976, 0.986, 0.884],
  [2.026, 0.994, 0.978, 0.986, 0.889],
  [2.19, 0.968, 0.98, 0.984, 0.886],
  [2.254, 0.948, 0.964, 0.974, 0.875]
]
shape.blade = true
shape.doorRelief = 0.07

const roof = [
  // z, roof height, width to glass seam, width at base of window, waist
  [-1.245, 0.844, 0.741, 0.878, 0.889],
  [-1.147, 0.912, 0.718, 0.872, 0.897],
  [-0.845, 1.163, 0.681, 0.855, 0.908],
  [-0.593, 1.366, 0.655, 0.85, 0.917],
  [-0.491, 1.427, 0.651, 0.848, 0.919],
  [-0.353, 1.454, 0.65, 0.845, 0.923],
  [0.094, 1.469, 0.65, 0.843, 0.933],
  [0.662, 1.463, 0.645, 0.844, 0.949],
  [0.798, 1.451, 0.642, 0.85, 0.96],
  [0.917, 1.403, 0.642, 0.859, 0.964],
  [1.195, 1.202, 0.651, 0.867, 0.969],
  [1.461, 0.996, 0.673, 0.876, 0.97],
  [1.554, 0.938, 0.683, 0.896, 0.973]
]

const front = -0.48,
  back = 0.814
function cabin(m, s, fine) {
  // Keep the sharp break from windscreen into roof separate from the
  // longitudinal crease at the gutter. Both panes roll under the rubber.
  function cross(z) {
    const [h, w, b, low] = profile(roof, z)
    const pt = (x, y) => [s * x, y, z]
    const line = h - 0.049
    const edge = w + 0.064
    return [
      pt(0, h),
      pt(w * 0.516, h - 0.004),
      pt(w * 0.852, h - 0.012),
      pt(w, h - 0.024),
      pt(w + 0.035, h - 0.03),
      pt(edge - 0.007, line + 0.012),
      pt(edge, line),
      pt(mix(edge, b, 0.28) + 0.007, mix(line, low, 0.28)),
      pt(mix(edge, b, 0.72) + 0.005, mix(line, low, 0.72)),
      pt(b, low),
      pt(b + 0.013, low - 0.013),
      pt(b + 0.014, low - 0.062)
    ]
  }
  const rows = (n, a, b) => range(fine ? n : Math.ceil(n / 3), a, b).map(cross)
  const screen = rows(16, -1.181, front)
  const top = rows(12, front, back)
  const rear = rows(15, back, 1.507)
  const body = screen.slice(0, -1).concat(top.slice(0, -1), rear)
  const pane = rows => rows.map(row => loft(row.slice(0, 4), fine ? 3 : 1))
  if (s > 0) interior(m, roof, front, fine)
  windscreenTrim(m, s, screen, cross, front, fine)
  m.patch('canopy', pane(screen))
  m.patch('paint', pane(top))
  m.patch('hatch', pane(rear))
  m.patch(
    'paint',
    body.map(r => r.slice(3, 7))
  )
  m.patch(
    'paint',
    rows(7, -1.181, -0.96).map(r => r.slice(6, 10))
  )
  m.patch(
    'canopy',
    rows(27, -0.96, 0.949).map(r => r.slice(6, 10))
  )
  m.patch(
    'paint',
    rows(13, 0.949, 1.507).map(r => r.slice(6, 10))
  )
  m.patch(
    'trim',
    body.map(r => r.slice(9)),
    black
  )
  // The thin A post overlaps the edges of the screen. The rear quarter
  // returns sharply into a wide, slanted C pillar.
  const edge = (z, t, proud) => {
    const line = cross(z)
    const i = t < 0.28 ? 0 : t < 0.72 ? 1 : 2
    const p = line[i + 6],
      q = line[i + 7],
      stop = [0, 0.28, 0.72, 1]
    const u = (t - stop[i]) / (stop[i + 1] - stop[i])
    return [mix(p[0], q[0], u) + s * proud, mix(p[1], q[1], u), z]
  }
  const strip = (a, b, color, material = 'trim') => {
    m.patch(
      material,
      range(fine ? 10 : 4).map(t => [a(t), b(t)].map(z => edge(z, t, 0.009))),
      color
    )
  }
  strip(
    t => -1.065 + t * 0.074,
    t => -0.824 + t * 0.149,
    deep
  )
  strip(
    t => 0.281 + 0.046 * t,
    t => 0.372 + 0.046 * t,
    black
  )
  strip(
    t => 0.653 + 0.274 * t,
    t => 0.955 + 0.166 * t,
    null,
    'paint'
  )
  strip(
    t => 0.625 + 0.274 * t,
    t => 0.653 + 0.274 * t,
    black
  )
  const gutter = rows(28, -1.048, 1.121).map(r => {
    const [x, y, z] = r[6]
    return [
      [x - s * 0.016, y + 0.009, z],
      [x + s * 0.009, y + 0.009, z],
      [x + s * 0.006, y - 0.017, z]
    ]
  })
  m.patch('trim', gutter, deep)
  if (fine) {
    m.patch(
      'trim',
      gutter.map(([a, b]) => [a, b].map(([x, y, z]) => [x, y + 0.002, z])),
      steel
    )
    for (const z of range(7, 0.951, 1.368))
      m.patch(
        'trim',
        pane([cross(z), cross(z + 0.003)]).map(row => row.map(([x, y, z]) => [x, y - 0.003, z])),
        0x8d5e36
      )
    // Sliding polycarbonate race window and flush quarter latch.
    const vent = (z, t) => edge(z + t * 0.079, t, 0.016)
    for (const z of [-0.22, 0.119])
      m.patch(
        'trim',
        range(4, 0.31, 0.8).map(t => [vent(z, t), vent(z + 0.009, t)]),
        steel
      )
    for (const t of [0.31, 0.8])
      m.patch(
        'trim',
        range(6, -0.277, 0.258).map(z => [vent(z, t), vent(z, t + 0.021)]),
        carbon
      )
    m.patch(
      'trim',
      range(3, 0.469, 0.622).map(t => [vent(0.059, t), vent(0.082, t)]),
      silver
    )
  }
  // The safety cell is visible through both the clear rear window and
  // the quarterlights. Cross the backstays behind the driver tub.
  const tube = (a, b, r = 0.022) => bar(m, a, b, r, 0xe1dfd1, fine ? 7 : 4)
  const shoulder = [s * 0.592, 1.355, 0.638]
  tube([s * 0.731, 0.866, 0.647], shoulder)
  tube(shoulder, [0, 1.38, 0.638])
  tube(shoulder, [-s * 0.56, 0.935, 1.304 + s * 0.025])
  tube(shoulder, [s * 0.65, 0.94, 1.313])
  if (fine) {
    tube(shoulder, [s * 0.633, 1.351, -0.416])
    tube([s * 0.633, 1.351, -0.416], [s * 0.761, 0.881, -0.905])
  }
  m.patch(
    'trim',
    range(fine ? 11 : 4, 0.49, 1.482).map(z => {
      const [h, , b, l] = profile(roof, z)
      const y = Math.min(h - 0.056, profile(shape, z)[1] + 0.038)
      return [
        [0, y, z],
        [s * 0.579, y, z],
        [s * (b - 0.016), l - 0.022, z]
      ]
    }),
    black
  )
  for (const [a, b] of [
    [-1.192, -1.111],
    [0.807, 0.839],
    [1.419, 1.528]
  ]) {
    const paneRows = pane(rows(4, a, b))
    m.patch(
      'trim',
      paneRows.map(r => r.map(([x, y, z]) => [x, y + 0.003, z])),
      deep
    )
  }
}

function flanks(m, s, fine) {
  const skin = (z, y, proud = 0) => {
    const row = section(z, s, shape, m.trike)
    return doorPoint(row, (row.h - y) / (row.h - row.bottom), proud)
  }
  const path = range(fine ? 25 : 11, -0.944, 0.948)
  m.patch(
    'paint',
    path.map(z => [
      skin(z, 0.258, -0.012),
      skin(z, 0.225, 0.021),
      skin(z, 0.185, 0.052),
      skin(z, 0.137, 0.081),
      skin(z, 0.125, 0.071),
      skin(z, 0.145, -0.09)
    ])
  )
  m.patch(
    'weave',
    path.map(z => [
      skin(z, 0.159, -0.058),
      skin(z, 0.117, 0.132),
      skin(z, 0.096, 0.132),
      skin(z, 0.104, -0.057)
    ])
  )
  if (fine) {
    for (const z of [-0.741, 0.392]) {
      const line = (t, d) => skin(z + 0.063 * t - 0.04 * t ** 2 + d, mix(0.837, 0.221, t), 0.004)
      m.patch(
        'trim',
        range(16).map(t => [line(t, 0), line(t, 0.0065)]),
        deep
      )
    }
    m.patch(
      'trim',
      range(8, 0.153, 0.321).map(z => [skin(z, 0.758, 0.004), skin(z, 0.712, 0.008)]),
      black
    )
    m.patch(
      'trim',
      range(8, 0.161, 0.317).map(z => [skin(z, 0.757, 0.019), skin(z, 0.735, 0.021), skin(z, 0.729, 0.007)]),
      steel
    )
  }
  // Tall, inset pressure outlet where the front flare meets the door.
  const duct = (u, t, d) => skin(mix(-0.919, -0.817, u) + 0.028 * t, mix(0.348, 0.706, t), d)
  m.patch(
    'trim',
    range(8).map(t => [duct(0, t, 0.019), duct(0.5, t, 0.02), duct(1, t, 0.019)]),
    black
  )
  if (fine)
    for (const t of range(6, 0.047, 0.824)) {
      m.patch(
        'weave',
        range(4, 0.032, 0.972).map(u => [
          duct(u, t, 0.017),
          duct(u, t + 0.056, 0.037),
          duct(u, t + 0.078, 0.032)
        ])
      )
    }
  mirror(m, s, fine)
}

function mirror(m, s, fine) {
  const p = (x, y, z) => [s * x, y, z]
  bar(m, p(0.831, 0.925, -0.787), p(1.005, 1.024, -0.787), 0.021, deep)
  const rib = range(fine ? 12 : 6, 0, Math.PI * 2).map(a => {
    const point = (w, h, z) => p(1.044 + w * Math.cos(a), 1.042 + h * Math.sin(a), z + 0.03 * Math.cos(a))
    return [
      point(0, 0, -0.902),
      point(0.093, 0.039, -0.881),
      point(0.132, 0.062, -0.826),
      point(0.138, 0.066, -0.748),
      point(0.122, 0.054, -0.738),
      point(0, 0, -0.744)
    ]
  })
  m.patch(
    'weave',
    rib.map(r => r.slice(0, 3))
  )
  m.patch(
    'paint',
    rib.map(r => r.slice(2, 4))
  )
  m.patch(
    'trim',
    rib.map(r => r.slice(3, 5)),
    black
  )
  m.patch(
    'trim',
    rib.map(r => r.slice(4)),
    silver
  )
}

export const touring = {
  profile: shape,
  roof,
  square: true,
  bow: 0.092,
  stern: 0.077,
  stripes: [
    [0.104, 0.142],
    [0.153, 0.167]
  ],
  trikeSpan: 0.67,
  shadowWing: { sport: [1.214, 0.953, 0.146], fin: [1.425, 0.984, 0.184] },
  printHeight: 0.521,
  decal: 'none',
  outlet,
  apron,
  aero,
  spokes: raceWheel,
  body(m, s, detailed, skin) {
    cabin(m, s, detailed)
    flanks(m, s, detailed)
    bonnet(m, s, detailed)
    const [nose, boot] = returns(m, s, detailed)
    raceHardware(m, s, detailed)
    fascia(m, s, detailed, skin[0], nose)
    tail(m, s, detailed, skin.at(-1), boot)
  }
}
