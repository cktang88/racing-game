// Sirena R wheel and aero options. Factory wheels use five split Y spars
// with a relieved centre and a polished bevel on each outside edge.
import { MathUtils } from 'three'
import { carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'

const { smoothstep } = MathUtils
const { sin, cos } = Math
const alloy = 0x91a1b2
export function spokes(m, polar, traffic) {
  const near = traffic === 'near'
  for (let i = 0; i < 5; i++) {
    const axis = (tau * (i + 0.5)) / 5
    for (const direction of [-1, 1]) {
      const spine = [
        [0.068, -0.021, 0.116, 0.132],
        [0.092, -0.011, 0.103, 0.114],
        [0.129, -0.004, 0.091, 0.088],
        [0.158, 0.001, 0.1, 0.071],
        [0.204, 0.005, 0.169, 0.054],
        [0.245, 0.008, 0.245, 0.058],
        [0.282, 0.002, 0.285, 0.103]
      ]
      const run = traffic
        ? near
          ? spine.filter((_, i) => i !== 1 && i !== 5)
          : spine.filter((_, i) => i % 3 === 0)
        : spine
      const rows = run.map(([r, x, t, w]) => {
        const p = (q, d) => polar(x + d, r, axis + direction * (t + q * w))
        return [
          p(-1.12, -0.027),
          p(-1, -0.003),
          p(-0.73, 0.001),
          p(0.524, 0.002),
          p(0.84, 0.003),
          p(1, -0.002),
          p(1.244, -0.026)
        ]
      })
      if (traffic) {
        m.rim(
          rows.map(r => [r[1], r[near ? 3 : 5]]),
          alloy,
          0.827
        )
        if (near)
          m.rim(
            rows.map(r => [r[3], r[5]]),
            silver,
            1
          )
      } else {
        m.patch(
          'trim',
          rows.map(r => r.slice(0, 2)),
          deep
        )
        m.rim(
          rows.map(r => r.slice(1, 3)),
          steel,
          0.48
        )
        m.rim(
          rows.map(r => r.slice(2, 4)),
          alloy,
          0.863
        )
        m.rim(
          rows.map(r => r.slice(3, 6)),
          silver,
          1
        )
        m.patch(
          'trim',
          rows.map(r => r.slice(5)),
          deep
        )
        const recess = spine
          .slice(1, -1)
          .map(([r, x, t, w]) =>
            [-0.535, -0.024].map(u => polar(x + 0.0027, r, axis + direction * (t + u * w)))
          )
        m.patch('trim', recess, carbon)
      }
    }
    if (!traffic) {
      const bolt = (x, r, d) => range(8, 0, tau).map(q => polar(x, r + d * cos(q), axis + (d * sin(q)) / r))
      m.patch(
        'trim',
        [
          bolt(-0.009, 0.096, 0.009),
          bolt(-0.003, 0.096, 0.007),
          bolt(-0.003, 0.096, 0.004),
          bolt(-0.007, 0.096, 0)
        ],
        steel
      )
    }
  }
}

function foil(m, s, fine) {
  // The low foil opens above the boot on two pairs of swept spars.
  const path = range(fine ? 21 : 8, 0, 1.012)
  const skin = path.map(x => {
    const tip = smoothstep(x, 0.573, 1.012)
    const edge = smoothstep(x, 0.866, 1.012)
    const p = (y, z) => [s * x, 1.116 + 0.037 * tip + 0.018 * edge + y, z - 0.089 * tip - 0.062 * edge]
    return [
      p(-0.008, 2.039),
      p(0.004, 2.015),
      p(0.015, 2.027),
      p(0.023, 2.117),
      p(0.035, 2.223),
      p(0.048, 2.279),
      p(0.051, 2.294),
      p(0.036, 2.3),
      p(0.009, 2.288),
      p(-0.016, 2.219),
      p(-0.024, 2.138),
      p(-0.008, 2.039)
    ]
  })
  m.patch(
    'paint',
    skin.map(r => r.slice(0, 6))
  )
  m.patch(
    'weave',
    skin.map(r => r.slice(5, 8))
  )
  m.patch(
    'trim',
    skin.map(r => r.slice(7, 9)),
    carbon
  )
  m.patch(
    'weave',
    skin.map(r => r.slice(8))
  )
  const cap = skin.at(-1)
  m.patch('weave', [cap, cap.map(() => cap[4])])
  for (const x of [0.355, 0.797]) {
    const drop = x > 0.6 ? 0.027 : 0
    const p = (w, y, z) => [s * (x + w), y + drop, z - 1.51 * drop]
    const shoe = range(fine ? 6 : 2, -0.072, 0.072).map(w => {
      const rise = 0.017 * (1 - (w / 0.072) ** 2)
      return [
        p(w, 0.956, 1.943),
        p(w, 1.011 + rise, 1.992),
        p(w, 1.021 + rise, 2.101),
        p(w, 1.017 + rise, 2.181),
        p(w, 0.943, 2.214),
        p(w, 0.956, 1.943)
      ]
    })
    m.patch('trim', shoe, deep)
    for (const row of [shoe[0], shoe.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], deep)
    for (const k of [-1, 1]) {
      const rail =
        k < 0
          ? [
              [1.012, 2.023],
              [1.013, 2.086],
              [1.104, 2.159],
              [1.117, 2.116]
            ]
          : [
              [1.013, 2.159],
              [1.012, 2.197],
              [1.139, 2.257],
              [1.139, 2.208]
            ]
      m.solid(
        'weave',
        rail.map(([y, z]) => p(-0.027, y, z)),
        [s * 0.054, 0, 0]
      )
      if (fine) {
        const pin = (r, u) =>
          range(8, 0, tau).map(t => p(0.026 + u, 1.066 + r * cos(t), rail[0][1] + 0.064 + r * sin(t)))
        m.patch('trim', [pin(0.009, 0), pin(0.008, 0.004), pin(0.003, 0.004), pin(0, 0.001)], silver)
      }
    }
  }
  const end = (dx, y, z) => [s * (1.006 + dx + 0.227 * (y - 1.137)), y, z]
  const fins = [
    [1.039, 1.857],
    [1.098, 1.832],
    [1.182, 1.893],
    [1.251, 2.177],
    [1.221, 2.206],
    [1.115, 2.159]
  ]
  m.solid(
    'weave',
    fins.map(([y, z]) => end(-0.011, y, z)),
    [s * 0.019, 0, 0]
  )
  m.patch(
    'paint',
    [
      [1.12, 1.892],
      [1.185, 2.068],
      [1.218, 2.153]
    ].map(([y, z]) => [end(0.011, y, z), end(0.011, y - 0.036, z + 0.021)])
  )
}

function fin(m, s, fine) {
  const spine = loft(
    [
      [1.063, 0.905, 0.131],
      [1.296, 1.056, 0.139],
      [1.611, 1.203, 0.115],
      [1.974, 1.427, 0.066],
      [2.104, 1.511, 0.053],
      [2.151, 1.49, 0.049]
    ],
    fine ? 4 : 1
  )
  const rail = spine.map(([z, y, w]) => {
    const x = 0.796 + 0.133 * smoothstep(z, 1.131, 2.213)
    const p = (v, u) => [s * (x + u * w + 0.156 * (y - 1) * v), mix(0.902, y, v), z]
    return [
      p(0, -0.854),
      p(0.692, -0.372),
      p(0.934, -0.307),
      p(1, -0.126),
      p(1, 0.103),
      p(0.936, 0.276),
      p(0.853, 0.288),
      p(0.442, 0.797),
      p(0, 0.869),
      p(0, -0.854)
    ]
  })
  m.patch(
    'weave',
    rail.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    rail.map(r => r.slice(2, 6)),
    steel
  )
  m.patch(
    'paint',
    rail.map(r => r.slice(5, 9))
  )
  m.patch(
    'weave',
    rail.map(r => r.slice(8))
  )
  for (const r of [rail[0], rail.at(-1)]) m.patch('weave', [r, r.map(() => r[0])])
  const tip = rail.at(-1)
  m.patch(
    'lamp',
    [tip[2], tip[5]].map(([x, y, z]) => [0.118, 0.437, 0.806].map(t => [x, y - t * (y - 0.928), z + 0.004]))
  )
  if (fine)
    for (const k of [0.525, 0.661, 0.79]) {
      m.patch(
        'trim',
        rail
          .slice(7, -2)
          .map(r =>
            [k, k + 0.039].map(t => r[6].map((c, i) => mix(c, r[7][i], t) + (i === 0 ? s * 0.002 : 0)))
          ),
        deep
      )
    }
}

export function blades(m, aero, fine) {
  for (const s of [-1, 1]) {
    if (aero === 'sport') foil(m, s, fine)
    if (aero === 'fin') fin(m, s, fine)
  }
}
