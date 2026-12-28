// Sirena R. Seven split turbine blades curl forward from a deep bell,
// with a diamond-cut land around a dark, scooped paint pocket.
import { MathUtils } from 'three'
import { carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'

const { smoothstep } = MathUtils
const { sin, cos, PI } = Math
const alloy = 0x91a1b2
export function spokes(m, polar, traffic) {
  const near = traffic === 'near'
  const profile = [
    // radius, depth, sweep, centre gap, blade half width
    [0.066, -0.03, -0.109, 0.139, 0.151],
    [0.083, -0.025, -0.127, 0.141, 0.14],
    [0.105, -0.016, -0.139, 0.133, 0.126],
    [0.138, -0.006, -0.124, 0.125, 0.113],
    [0.176, 0.002, -0.078, 0.134, 0.092],
    [0.216, 0.007, 0.006, 0.158, 0.069],
    [0.253, 0.007, 0.088, 0.211, 0.058],
    [0.268, 0.005, 0.126, 0.243, 0.065],
    [0.285, 0.001, 0.157, 0.276, 0.088]
  ]
  const strips = traffic ? profile.filter((_, i) => i % (near ? 2 : 4) === 0) : profile
  for (let i = 0; i < 7; i++) {
    const angle = ((i + 0.5) * tau) / 7
    for (const side of [-1, 1]) {
      const blade = strips.map(([r, x, sweep, gap, w]) => {
        const p = (u, h) => polar(x + h, r, angle + sweep + side * (gap + w * u))
        return [
          p(-1.117, -0.027),
          p(-1, -0.005),
          p(-0.84, 0.001),
          p(-0.553, 0.003),
          p(-0.355, 0.0007),
          p(0.425, 0.0001),
          p(0.443, 0.003),
          p(0.857, 0.003),
          p(1, -0.002),
          p(1.127, -0.027)
        ]
      })
      const band = (a, b, c, k) =>
        m.rim(
          blade.map(row => row.slice(a, b + 1)),
          c,
          k
        )
      if (traffic) {
        m.rim(
          blade.map(r => [r[1], r[near ? 6 : 8]]),
          near ? steel : alloy,
          0.669
        )
        if (near)
          m.rim(
            blade.map(r => [r[6], r[8]]),
            silver,
            1
          )
      } else {
        band(0, 1, deep)
        band(1, 2, steel, 0.374)
        band(2, 3, alloy, 0.891)
        band(3, 6, 0x23252b, 0.31)
        band(6, 7, 0xcbd3d7, 1)
        band(7, 8, alloy, 0.832)
        band(8, 9, deep)
      }
    }
    if (!traffic) {
      const arch = range(6, -1, 1).map(t => {
        const r = 0.249 + 0.033 * t * t
        const p = (w, x) => polar(x, r + w, angle + 0.083 + t * 0.203 + 0.078 * t * t)
        return [p(-0.013, -0.024), p(-0.005, 0.001), p(0.003, 0.001), p(0.008, -0.018)]
      })
      m.patch(
        'trim',
        arch.map(q => q.slice(0, 2)),
        deep
      )
      m.rim(
        arch.map(q => q.slice(1, 3)),
        0x896760,
        0.672
      )
      m.patch(
        'trim',
        arch.map(q => q.slice(2)),
        deep
      )
    }
  }
  if (!traffic) {
    const rim = range(52, 0, tau).map(a => [
      polar(0.002, 0.282, a),
      polar(0.007, 0.279, a),
      polar(0.007, 0.274, a),
      polar(-0.004, 0.274, a)
    ])
    m.rim(
      rim.map(q => q.slice(0, 2)),
      alloy,
      0.996
    )
    m.rim(
      rim.map(q => q.slice(1, 3)),
      silver,
      1
    )
    m.patch(
      'trim',
      rim.map(q => q.slice(2)),
      steel
    )
  }
}

function foil(m, s, fine) {
  // The low bridge follows the light guide across the boot. Each pair
  // of splayed supports shares a single flared saddle on the metalwork.
  const path = range(fine ? 30 : 9, 0, 1.001)
  const skin = path.map(x => {
    const shoulder = smoothstep(x, 0.327, 0.69),
      tip = smoothstep(x, 0.764, 1.001)
    const p = (h, z) => [
      s * x,
      1.131 - 0.037 * shoulder + 0.093 * tip + h,
      z - 0.078 * x * x - 0.08 * tip + 0.057 * shoulder
    ]
    return [
      p(-0.003, 2.019),
      p(0.004, 2.003),
      p(0.014, 2.014),
      p(0.021, 2.086),
      p(0.026, 2.172),
      p(0.036, 2.246),
      p(0.048, 2.295),
      p(0.048, 2.307),
      p(0.038, 2.309),
      p(0.014, 2.269),
      p(-0.012, 2.171),
      p(-0.016, 2.103),
      p(-0.008, 2.041),
      p(-0.003, 2.019)
    ]
  })
  m.patch(
    'paint',
    skin.map(r => r.slice(0, 7)),
    carbon,
    true
  )
  m.patch(
    'weave',
    skin.map(r => r.slice(6, 9))
  )
  m.patch(
    'trim',
    skin.map(r => r.slice(8, 10)),
    deep
  )
  m.patch(
    'weave',
    skin.map(r => r.slice(9))
  )
  const cap = skin.at(-1)
  m.patch('weave', [cap, cap.map(() => cap[4])])
  for (const x of [0.337, 0.782]) {
    const out = x > 0.6
    const p = (w, h, z) => [s * (x + w), h + (out ? 0.014 : 0), z - (out ? 0.029 : 0)]
    const saddle = range(fine ? 8 : 3, -1, 1).map(t => {
      const v = 1 - t * t
      const at = (h, z, u) => p(0.059 * t * u, h + 0.011 * v, z)
      return [
        at(0.939, 1.928, 0.62),
        at(0.989, 1.975, 0.717),
        at(1.014, 2.008, 0.94),
        at(1.022, 2.091, 1),
        at(1.023, 2.179, 0.94),
        at(1.004, 2.211, 0.736),
        at(0.935, 2.234, 0.524),
        at(0.939, 1.928, 0.62)
      ]
    })
    m.patch('trim', saddle, deep)
    for (const edge of [saddle[0], saddle.at(-1)]) m.patch('trim', [edge, edge.map(() => edge[0])], deep)
    for (const rear of [false, true]) {
      const support = range(fine ? 6 : 2).map(t => {
        const h = mix(1.001, out ? 1.092 : 1.133, t)
        const z = (rear ? 2.141 : 2.018) + 0.083 * t - 0.03 * sin(t * PI)
        const w = 0.025 - 0.011 * sin(t * PI)
        const at = (x, v) => p(x * w, h, z + v * w)
        return [
          at(-1, 0),
          at(-0.663, -0.948),
          at(0.666, -0.948),
          at(1, 0),
          at(0.715, 1.772),
          at(-0.735, 1.772),
          at(-1, 0)
        ]
      })
      m.patch('weave', support)
      if (fine) {
        m.patch(
          'trim',
          support.map(r => [r[2], r[3]].map(([x, y, z]) => [x + s * 0.001, y, z])),
          steel
        )
        const hole = (r, d) =>
          range(9, 0, tau).map(a => p(0.014 + d, 1.057 + r * sin(a), (rear ? 2.164 : 2.041) + r * cos(a)))
        m.patch('trim', [hole(0.009, 0), hole(0.008, 0.005), hole(0.005, 0.005), hole(0.003, 0.002)], silver)
      }
    }
  }

  // Folded endplate with a polished land and a painted leading slash.
  const end = (v, h, z) => [s * (1.003 + v + 0.235 * (h - 1.174)), h, z]
  const outline = [
    [1.093, 1.89],
    [1.096, 1.843],
    [1.114, 1.832],
    [1.163, 1.867],
    [1.201, 1.931],
    [1.23, 2.097],
    [1.249, 2.184],
    [1.243, 2.211],
    [1.218, 2.209],
    [1.143, 2.159],
    [1.099, 2.069],
    [1.093, 1.89]
  ]
  const ring = (w, x) =>
    loft(outline, fine ? 2 : 1).map(([h, z]) => end(x, mix(1.167, h, w), mix(2.013, z, w)))
  m.patch('weave', [ring(0.955, -0.012), ring(1, -0.007), ring(1, 0.008), ring(0.958, 0.012)])
  m.patch('weave', [ring(0.955, -0.012), ring(0, -0.012)])
  m.patch('weave', [ring(0.958, 0.012), ring(0, 0.012)])
  const line = loft(
    [
      [1.133, 1.894, 0.002],
      [1.151, 1.929, 0.021],
      [1.178, 2.008, 0.029],
      [1.204, 2.112, 0.022],
      [1.226, 2.179, 0.002]
    ],
    fine ? 2 : 1
  )
  m.patch(
    'paint',
    line.map(([h, z, w]) => [end(0.013, h, z), end(0.014, h - w, z + 0.002)])
  )
  if (fine) {
    m.patch(
      'trim',
      line.map(([h, z, w]) => [end(0.015, h - w, z + 0.002), end(0.015, h - w - 0.003, z + 0.002)]),
      alloy
    )
    for (const [h, z] of [
      [1.116, 1.972],
      [1.153, 2.114]
    ]) {
      const pin = (r, d) => range(10, 0, tau).map(a => end(d, h + r * sin(a), z + r * cos(a)))
      m.patch('trim', [pin(0.009, 0.012), pin(0.007, 0.015), pin(0.004, 0.015), pin(0.004, 0.013)], silver)
    }
  }
}

function fin(m, s, fine) {
  // Twin dorsal blades. The saddles start behind the side glass and end
  // inside the flat part of the shortened deck even on the trike.
  const spine = loft(
    [
      [1.368, 0.893, 0.047],
      [1.431, 1.013, 0.067],
      [1.597, 1.113, 0.084],
      [1.782, 1.237, 0.079],
      [1.967, 1.424, 0.063],
      [2.064, 1.487, 0.049],
      [2.132, 1.497, 0.046],
      [2.162, 1.468, 0.042]
    ],
    fine ? 4 : 1
  )
  const section = (z, h, w, v, u) => {
    const x = 0.807 + 0.051 * smoothstep(z, 1.403, 2.13)
    const sweep = 0.137 * (h - 1) * v
    return [s * (x + u * w + sweep), mix(0.871, h, v), z]
  }
  const rail = spine.map(([z, y, w]) => {
    const p = (v, u) => section(z, y, w, v, u)
    return [
      p(0, -0.881),
      p(0.387, -0.643),
      p(0.761, -0.358),
      p(0.926, -0.289),
      p(0.994, -0.154),
      p(1, 0.115),
      p(0.954, 0.246),
      p(0.841, 0.357),
      p(0.438, 0.721),
      p(0.118, 0.917),
      p(0, 0.934),
      p(0, -0.881)
    ]
  })
  m.patch(
    'weave',
    rail.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    rail.map(r => r.slice(3, 7)),
    steel
  )
  m.patch(
    'paint',
    rail.map(r => r.slice(6, 11)),
    carbon,
    true
  )
  m.patch(
    'weave',
    rail.map(r => r.slice(10))
  )
  for (const edge of [rail[0], rail.at(-1)]) {
    m.patch('weave', [edge, edge.map(() => edge[0])])
  }
  const tip = rail.at(-1)
  const strip = (t, v, d) => {
    const l = tip[2],
      r = tip[7]
    const x = mix(l[0], r[0], t)
    return [x + s * 0.065 * (v - 0.68), 0.992 + 0.439 * v, tip[0][2] + d]
  }
  const path = range(fine ? 10 : 3, 0, 0.963)
  m.patch(
    'trim',
    path.map(v => [
      strip(-0.194, v, -0.017),
      strip(-0.021, v, 0.009),
      strip(0.915, v, 0.011),
      strip(1.16, v, -0.014)
    ]),
    deep
  )
  m.patch(
    'lamp',
    path.map(v => [-1, 0, 1].map(t => strip(0.435 + t * 0.356, v, 0.013)))
  )
  if (fine) {
    for (const k of [0.28, 0.45, 0.559]) {
      m.patch(
        'trim',
        rail
          .slice(9, -3)
          .map(r =>
            [k, k + 0.039].map(t => r[7].map((c, i) => mix(c, r[8][i], t) + (i === 0 ? s * 0.002 : 0)))
          ),
        deep
      )
    }
    m.patch(
      'trim',
      rail.slice(6).map(r => [r[4], r[5]].map(([x, y, z]) => [x, y + 0.001, z])),
      alloy
    )
  }
}

export function blades(m, aero, fine) {
  for (const s of [-1, 1]) {
    if (aero === 'sport') foil(m, s, fine)
    if (aero === 'fin') fin(m, s, fine)
  }
}
