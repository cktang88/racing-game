// A three-port injector on a belt-driven Roots case. The plinth uses the
// actual bonnet as its lower surface, even on the coarse traffic body.
import { black, carbon, deep, loft, range, silver, steel, tau } from './car-curves.js'
import { bonnet } from './car-drag-shell.js'
import { bar } from './car-interior.js'

const { cos, sin, PI } = Math
const axis = 1.106
const start = -1.741
const barrel = 0.16

function injector(m, fine) {
  // The ends are real semicircles tangent to the crown, shrinking towards
  // the flared bend at the back. Keep the front open behind the three bores.
  const ring = (z, y, w, h, k) => {
    const half = side => {
      const arc = range(fine ? 14 : 4, -PI / 2, PI / 2).map(q => [
        side * (w - h + h * cos(q)),
        y + side * h * sin(q),
        z
      ])
      const plane = range(fine ? 10 : 2, -1, 1)
        .slice(1)
        .map(t => [-side * (w - h) * t, y + side * (h + k * (1 - t * t)), z])
      return [...arc, ...plane.slice(0, -1)]
    }
    const closed = [...half(1), ...half(-1)]
    return [...closed, closed[0]]
  }
  const mouth = [
    [start + 0.009, axis, 0.247, 0.086, 0.002],
    [start + 0.001, axis, 0.252, 0.092, 0.004],
    [start, axis, 0.259, 0.096, 0.005],
    [start + 0.008, axis, 0.264, 0.101, 0.005],
    [start + 0.021, axis, 0.266, 0.103, 0.005],
    [start + 0.051, axis, 0.263, 0.101, 0.006],
    [start + 0.056, axis, 0.258, 0.097, 0.006],
    [start + 0.062, axis, 0.258, 0.097, 0.006]
  ]
  const back = [
    mouth.at(-1),
    [-1.64, 1.105, 0.259, 0.099, 0.006],
    [-1.582, 1.104, 0.254, 0.101, 0.008],
    [-1.472, 1.095, 0.234, 0.11, 0.012],
    [-1.34, 1.078, 0.212, 0.121, 0.015],
    [-1.238, 1.052, 0.199, 0.124, 0.014],
    [-1.168, 1.013, 0.184, 0.121, 0.012],
    [-1.115, 0.969, 0.164, 0.099, 0.008],
    [-1.085, 0.942, 0.145, 0.076, 0.004],
    [-1.076, 0.94, 0.096, 0.041, 0.001],
    [-1.076, 0.934, 0, 0, 0]
  ]
  const rows = path => path.map(r => ring(...r))
  m.patch('trim', rows(fine ? mouth.slice(0, 7) : [mouth[0], mouth[3], mouth[6]]), silver)
  m.patch('trim', rows(mouth.slice(-2)), black)
  m.patch(
    'trim',
    rows(fine ? loft(back, 2) : [back[0], back[2], back[4], back[6], back[8], back[10]]),
    0xaab6bf,
    true
  )
  const face = ring(...mouth[0])
  // A deep shadow box rather than a flat disk at the mouth of the hat.
  // Bridge each circular opening to the straight shared central web.
  for (const i of [-1, 0, 1]) {
    const around = range(fine ? 36 : 10, 0, tau)
    const port = around.map(q => {
      const x = cos(q),
        y = sin(q)
      const at = (r, z) => [i * barrel + x * r, axis + y * r, start + z]
      const side = i * x > 0
      const r = side ? 0.086 : Math.min(0.08 / Math.abs(x), 0.089 / Math.abs(y))
      return [
        at(r, 0.009),
        at(0.079, 0.004),
        at(0.077, -0.002),
        at(0.073, -0.004),
        at(0.069, -0.001),
        at(0.067, 0.007),
        at(0.065, 0.019),
        at(0.063, 0.081),
        at(0, 0.082)
      ]
    })
    m.patch(
      'trim',
      port.map(r => r.slice(0, 2)),
      steel
    )
    m.patch(
      'trim',
      port.map(r => (fine ? r.slice(1, 6) : [r[1], r[3], r[5]])),
      silver
    )
    m.patch(
      'trim',
      port.map(r => r.slice(5)),
      black
    )
    // Red anodised throttle plates rotate about a live through-shaft.
    // The brass bevel, dark reveal and paired screws remain visible at idle.
    const plate = around.map(q => {
      const a = (r, d) => [
        barrel * i + r * cos(q),
        axis + r * 0.877 * sin(q),
        start + 0.045 + d + 0.48 * r * sin(q)
      ]
      return [a(0.063, 0.003), a(0.063, 0), a(0.061, -0.002), a(0.055, -0.002), a(0, -0.004)]
    })
    if (fine)
      m.patch(
        'trim',
        plate.map(r => r.slice(0, 3)),
        0x896760
      )
    m.patch(
      'trim',
      plate.map(r => r.slice(2)),
      0xb32e1d
    )
    const shaft = x => [barrel * i + x, axis, start + 0.038]
    if (fine) bar(m, shaft(-0.067), shaft(0.067), 0.0064, steel, 9)
    if (fine)
      for (const dx of [-0.033, 0.033])
        m.patch(
          'trim',
          range(6, 0, tau).map(q => {
            const a = (r, z) => [barrel * i + dx + r * cos(q), axis + r * sin(q), start + z]
            return [a(0.007, 0.036), a(0.005, 0.028), a(0, 0.028)]
          }),
          silver
        )
  }
  // Close the tiny cusp between the bezel and the milled webs.
  m.patch('trim', [face, face.map(q => [q[0] * 0.89, axis + (q[1] - axis) * 0.798, q[2] + 0.016])], black)
  if (fine)
    for (const s of [-1, 1]) {
      // The shaft passes through both cheeks to a lever and split link.
      const pivot = range(17, 0, tau).map(q => {
        const a = (x, r) => [s * x, axis + r * cos(q), start + 0.044 + r * sin(q)]
        return [
          a(0.248, 0.021),
          a(0.269, 0.019),
          a(0.273, 0.016),
          a(0.274, 0.011),
          a(0.279, 0.009),
          a(0.279, 0)
        ]
      })
      m.patch(
        'trim',
        pivot.map(r => r.slice(0, 4)),
        0x896760
      )
      m.patch(
        'trim',
        pivot.map(r => r.slice(3)),
        silver
      )
      const link = [s * 0.269, axis - 0.069, start + 0.082]
      bar(m, [s * 0.271, axis, start + 0.044], link, 0.009, 0x896760, 9)
      bar(m, link, [s * 0.208, 0.997, -1.285], 0.004, steel)
      bar(m, [s * 0.251, axis - 0.068, start + 0.08], [s * 0.281, axis - 0.068, start + 0.08], 0.011, silver)
      // Flaring pressure ribs follow the top of the scoop itself.
      const channel = loft(back.slice(0, 7), 2).slice(1)
      for (const k of [0.41, 0.68]) {
        const ridge = channel.map(([z, y, w, h, c]) => {
          const a = (x, v) => [s * (w - h) * x, y + h + c * (1 - x * x) + v, z]
          return [a(k - 0.045, -0.001), a(k, 0.003), a(k + 0.045, -0.001)]
        })
        m.patch('trim', ridge, silver)
      }
    }
}

function drive(m, fine) {
  const circle = range(fine ? 30 : 9, 0, tau)
  const y = 0.891
  const pulley = circle.map(q => {
    const a = (r, z) => [r * cos(q), y + r * sin(q), z]
    return [
      a(0.079, -1.572),
      a(0.079, -1.704),
      a(0.082, -1.706),
      a(0.082, -1.719),
      a(0.078, -1.723),
      a(0.064, -1.724),
      a(0.061, -1.712),
      a(0.028, -1.712),
      a(0.026, -1.728),
      a(0, -1.728)
    ]
  })
  m.patch(
    'trim',
    pulley.map(r => r.slice(0, 3)),
    black
  )
  m.patch(
    'trim',
    pulley.map(r => r.slice(2, 7)),
    silver
  )
  m.patch(
    'trim',
    pulley.map(r => r.slice(6)),
    steel
  )
  for (const s of [-1, 1])
    m.patch(
      'trim',
      [0.765, y].map(h => [
        [s * 0.079, h, -1.704],
        [s * 0.079, h, -1.612]
      ]),
      black
    )
  if (!fine) return
  m.patch(
    'trim',
    range(6, 0, tau).map(q => [
      [0.018 * cos(q), y + 0.018 * sin(q), -1.728],
      [0.018 * cos(q), y + 0.018 * sin(q), -1.741],
      [0, y, -1.741]
    ]),
    silver
  )
  for (const t of range(6, 0, tau).slice(1)) {
    const eye = circle.slice(0, 11).map(q => {
      const a = (r, z) => [0.046 * cos(t) + r * cos(3 * q), y + 0.046 * sin(t) + r * sin(3 * q), z]
      return [a(0.01, -1.71), a(0.009, -1.715), a(0.007, -1.714), a(0, -1.713)]
    })
    m.patch(
      'trim',
      eye.map(r => r.slice(0, 2)),
      silver
    )
    m.patch(
      'trim',
      eye.map(r => r.slice(1)),
      black
    )
  }
}

export function blower(m, fine, skin) {
  const rounded = t => Math.sign(t) * Math.abs(t) ** 0.317
  const around = range(fine ? 36 : 12, 0, tau)
  const flange = around.map(q => {
    const a = (w, l, h, offset) => {
      const x = w * rounded(cos(q)),
        z = -1.355 + l * rounded(sin(q))
      return [x, h ?? bonnet(skin, x, z) + offset, z]
    }
    return [
      a(0.27, 0.426, null, -0.018),
      a(0.269, 0.426, null, 0.004),
      a(0.256, 0.404, null, 0.013),
      a(0.245, 0.39, null, 0.011),
      a(0.227, 0.371, 0.85),
      a(0.221, 0.361, 0.855),
      a(0.191, 0.324, 0.855),
      a(0.177, 0.314, 0.851)
    ]
  })
  m.patch(
    'trim',
    flange.map(r => r.slice(0, 4)),
    black
  )
  m.patch(
    'trim',
    flange.map(r => r.slice(3, 6)),
    steel
  )
  m.patch(
    'trim',
    flange.map(r => r.slice(5)),
    silver
  )
  const caseRow = (q, k, z) => [0.193 * k * rounded(cos(q)), 0.913 + 0.092 * k * rounded(sin(q)), z]
  const casework = around.map(q => [
    caseRow(q, 0, -1.621),
    caseRow(q, 0.91, -1.621),
    caseRow(q, 1, -1.605),
    caseRow(q, 1, -1.064),
    caseRow(q, 0.911, -1.042),
    caseRow(q, 0, -1.042)
  ])
  m.patch('trim', casework, carbon)
  const lid = around.map(q => {
    const a = (w, h) => [w * rounded(cos(q)), h, -1.316 + 0.235 * rounded(sin(q))]
    return [a(0.173, 0.982), a(0.175, 1.005), a(0.16, 1.014), a(0.158, 1.052), a(0, 1.052)]
  })
  m.patch('trim', lid, steel)
  for (const z of range(fine ? 8 : 3, -1.583, -1.086)) {
    const ridge = range(fine ? 20 : 6, 0, PI).map(q => [
      caseRow(q + 0.001, 0.987, z - 0.011),
      caseRow(q, 1.051, z - 0.007),
      caseRow(q, 1.051, z + 0.005),
      caseRow(q, 0.987, z + 0.01)
    ])
    m.patch('trim', ridge, silver)
  }
  drive(m, fine)
  injector(m, fine)
  if (!fine) return
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [s * x, y, z]
    for (const z of range(7, -1.586, -1.119)) {
      const peg = range(6, 0, tau).map(q => {
        const a = (r, h) => p(0.207 + r * cos(q), h, z + r * sin(q))
        return [a(0.008, 0.848), a(0.008, 0.864), a(0.005, 0.867), a(0, 0.867)]
      })
      m.patch('trim', peg, steel)
    }
    // Flexible supply hose from the anodised union on the right and a
    // second return on the far side. Twin ferrules on each end.
    const hose = loft(
      [
        [0.18, 0.89, -1.542],
        [0.239, 0.89, -1.557],
        [0.271, 0.957, -1.519],
        [0.258, 1.032, -1.404],
        [0.201, 1.061, -1.338]
      ],
      3
    )
    m.patch(
      'trim',
      hose.map(([x, y, z]) =>
        range(8, 0, tau).map(q => p(x + 0.009 * cos(q), y + 0.009 * sin(q), z - 0.006 * sin(q)))
      ),
      deep
    )
    for (const [x, y, z] of [
      [0.219, 0.89, -1.551],
      [0.211, 1.056, -1.343]
    ]) {
      bar(m, p(x - 0.028, y, z), p(x + 0.011, y, z), 0.015, 0xb32e1d, 8)
      bar(m, p(x + 0.011, y, z), p(x + 0.02, y, z), 0.016, 0x91a1b2, 6)
    }
  }
}
