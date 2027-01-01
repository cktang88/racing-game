// Ruggito 440. A pillarless hardtop with a long bonnet, humped quarters
// and a deeply dished short rear deck.
import { MathUtils } from 'three'
import { black, deep, mix, range, silver, steel, tau } from './car-curves.js'
import { bar } from './car-interior.js'
import { bonnet, panels, shell, station } from './car-drag-shell.js'
import { roof, hardtop } from './car-drag-top.js'
import { blower } from './car-drag-induction.js'
import { apron, face, outlet } from './car-drag-ends.js'

const { sin, cos, PI } = Math
const { smoothstep } = MathUtils

function flanks(m, s, fine, skin) {
  const p = (x, y, z) => [s * x, y, z]
  // Edge pulls stay tangent to the actual pressing as it turns under.
  const at = (z, t, d = 0) => {
    const sample = (row, k) => {
      const i = t * (row.door.length - 1)
      const j = Math.min(Math.floor(i), row.door.length - 2)
      return mix(row.door[j][k], row.door[j + 1][k], i - j)
    }
    return [station(skin, z, row => sample(row, 0)) + s * d, station(skin, z, row => sample(row, 1)), z]
  }
  const sill = range(fine ? 31 : 10, -0.938, m.trike ? 1.708 : 0.943)
  const shoe = sill.map(z => {
    const f = smoothstep(z, -0.954, -0.867) * (1 - smoothstep(z, 0.861, 0.956))
    return [
      at(z, 0.897, -0.009),
      at(z, 0.901, 0.013 * f),
      at(z, 0.92, 0.025 * f),
      at(z, 0.945, 0.031 * f),
      at(z, 0.99, 0.035 * f),
      at(z, 1, 0.029 * f),
      at(z, 1, -0.08)
    ]
  })
  m.patch(
    'trim',
    shoe.map(r => r.slice(0, 4)),
    steel
  )
  m.patch(
    'trim',
    shoe.map(r => r.slice(3)),
    deep
  )
  if (fine) {
    m.patch(
      'trim',
      sill.map(z => [at(z, 0.916, 0.025), at(z, 0.924, 0.029)]),
      silver
    )
    for (const z of [-0.664, 0.501]) {
      const seam = range(23, 0, 0.88).map(t => {
        const q = z - Math.sign(z) * 0.081 * (t / 0.88) ** 7
        return [at(q - 0.0028, t, 0.0013), at(q + 0.0028, t, 0.0013)]
      })
      m.patch('trim', seam, deep)
      const roofGap = range(7).map((_, i) => {
        const index = skin[0].deck.length - 1 - i
        const x = station(skin, z, row => row.deck[index][0])
        const y = station(skin, z, row => row.deck[index][1])
        return [
          [x + 0.0016 * s, y + 0.0016, z - 0.0028],
          [x + 0.0016 * s, y + 0.0016, z + 0.0028]
        ]
      })
      m.patch('trim', roofGap, deep)
    }
    m.patch(
      'trim',
      range(20, -0.583, 0.42).map(z => [at(z, 0.875, 0.0017), at(z, 0.885, 0.0017)]),
      deep
    )
    // The amber and red quarter markers have a rolled metal lip and an
    // inset, fluted lens. Both ends follow the swage of the wing.
    for (const z of [-2.049, 2.047]) {
      const lamp = range(22, 0, tau).map(q => {
        const a = (k, d) =>
          at(z + 0.088 * k * Math.sign(cos(q)) * Math.abs(cos(q)) ** 0.5, 0.244 + 0.034 * k * sin(q), d)
        return [
          a(1, -0.003),
          a(0.984, 0.006),
          a(0.919, 0.009),
          a(0.827, 0.009),
          a(0.774, 0.005),
          a(0.64, 0.01),
          a(0, 0.013)
        ]
      })
      m.patch(
        'trim',
        lamp.map(r => r.slice(0, 3)),
        silver
      )
      m.patch(
        'trim',
        lamp.map(r => r.slice(2, 5)),
        black
      )
      m.patch(
        'trim',
        lamp.map(r => r.slice(4)),
        z < 0 ? 0xffb506 : 0xd31a0e
      )
    }
    for (const base of [-0.898, -0.841, -0.784]) {
      const vent = range(13, 0, PI).map(q => {
        const t = 0.465 + 0.173 * cos(q),
          z = base - 0.033 * cos(q)
        const width = sin(q)
        return [
          at(z - 0.012 * width, t, 0.002),
          at(z + 0.008 * width, t, 0.004),
          at(z + 0.014 * width, t, 0.017 * width + 0.002),
          at(z + 0.021 * width, t, 0.017 * width + 0.002),
          at(z + 0.026 * width, t, -0.002)
        ]
      })
      m.patch(
        'trim',
        vent.map(r => r.slice(0, 3)),
        black
      )
      m.patch(
        'trim',
        vent.map(r => r.slice(2)),
        steel
      )
    }
    // Quarter-turn bonnet locks with a recessed washer and release pin.
    const lock = (x, z, h) => p(x, bonnet(skin, x, z) + h, z)
    const catchRing = range(26, 0, tau).map(q => {
      const pt = (r, h) => lock(0.438 + r * cos(q), -2.13 + r * sin(q), h)
      return [
        pt(0.045, -0.004),
        pt(0.044, 0.004),
        pt(0.04, 0.006),
        pt(0.024, 0.006),
        pt(0.021, 0.003),
        pt(0.014, 0.003),
        pt(0.013, 0.017),
        pt(0, 0.017)
      ]
    })
    m.patch(
      'trim',
      catchRing.map(r => r.slice(0, 4)),
      silver
    )
    m.patch(
      'trim',
      catchRing.map(r => r.slice(3, 6)),
      black
    )
    m.patch(
      'trim',
      catchRing.map(r => r.slice(5)),
      steel
    )
    bar(m, lock(0.418, -2.151, 0.012), lock(0.467, -2.106, 0.012), 0.0045, silver)
    const pull = range(15, 0, PI).map(q => {
      const z = 0.355 - 0.084 * cos(q),
        rise = sin(q)
      return [
        at(z, 0.112, -0.003),
        at(z, 0.116, 0.009 + 0.023 * rise),
        at(z, 0.129, 0.013 + 0.023 * rise),
        at(z, 0.156, 0.009 + 0.021 * rise),
        at(z, 0.16, -0.003)
      ]
    })
    m.patch(
      'trim',
      range(13, 0, PI).map(q => {
        const z = 0.355 - 0.078 * cos(q)
        return [at(z, 0.148 - 0.043 * sin(q), 0.002), at(z, 0.148 + 0.045 * sin(q), 0.003)]
      }),
      black
    )
    m.patch('trim', pull, silver)
    const key = range(16, 0, tau).map(q => [
      at(0.404 + 0.013 * cos(q), 0.219 + 0.021 * sin(q), 0.001),
      at(0.404 + 0.011 * cos(q), 0.219 + 0.018 * sin(q), 0.008),
      at(0.404, 0.219, 0.008)
    ])
    m.patch('trim', key, silver)
    m.patch(
      'trim',
      [0.401, 0.406].map(z => [at(z, 0.208, 0.009), at(z, 0.231, 0.009)]),
      deep
    )
  }
  // Cantilevered bullet mirrors with a cast plinth, ball joint and
  // returning lip. Bury the foot under the crown instead of the door.
  const x = 0.865,
    z = -0.469,
    h = bonnet(skin, x, z)
  const around = range(fine ? 32 : 9, 0, tau)
  m.patch(
    'trim',
    around.map(q => {
      const a = (r, y) => {
        const u = x + 0.039 * r * cos(q),
          v = z + 0.072 * r * sin(q)
        return p(u, bonnet(skin, u, v) + y, v)
      }
      return [a(1, -0.011), a(0.95, 0.008), a(0.63, 0.021), a(0.38, 0.026), a(0, 0.026)]
    }),
    steel
  )
  bar(m, p(x, h + 0.015, z), p(1.026, 0.957, -0.436), 0.018, silver, fine ? 13 : 6)
  const mirror = around.map(q => {
    const a = (k, z) => p(1.056 + 0.093 * k * cos(q), 0.97 + 0.057 * k * sin(q), z + 0.011 * k * cos(q))
    return [
      a(0, -0.583),
      a(0.32, -0.579),
      a(0.63, -0.56),
      a(0.916, -0.512),
      a(1, -0.46),
      a(0.994, -0.404),
      a(0.925, -0.392),
      a(0.855, -0.396),
      a(0.833, -0.403),
      a(0.797, -0.407),
      a(0, -0.4)
    ]
  })
  m.patch(
    'paint',
    mirror.map(r => r.slice(0, 6))
  )
  m.patch(
    'trim',
    mirror.map(r => r.slice(5, 8)),
    silver
  )
  m.patch(
    'trim',
    mirror.map(r => r.slice(7, 10)),
    deep
  )
  m.patch(
    'trim',
    mirror.map(r => r.slice(9)),
    0x85abbd
  )
}

function body(m, s, fine, skin) {
  hardtop(m, s, fine, skin)
  flanks(m, s, fine, skin)
  face(m, s, fine, skin[0], false)
  face(m, s, fine, skin.at(-1), true)
  if (s < 0) blower(m, fine, skin)
}

function aero(m, style, fine) {
  if (style === 'clean') return
  for (const s of [-1, 1]) {
    const lip = range(fine ? 35 : 12, 0, 0.868).map(x => {
      const z = 2.254 - 0.186 * x ** 3.8
      const h = 1.045 - 0.071 * smoothstep(x, 0.648, 0.871)
      const p = (d, t) => [s * x, h + d, z + t]
      return [
        p(-0.156, -0.221),
        p(-0.081, -0.095),
        p(-0.037, -0.021),
        p(-0.006, 0.014),
        p(0, 0.028),
        p(-0.007, 0.042),
        p(-0.022, 0.042),
        p(-0.083, 0.014),
        p(-0.163, -0.079)
      ]
    })
    m.patch(
      'paint',
      lip.map(r => r.slice(0, 5))
    )
    m.patch(
      'weave',
      lip.map(r => r.slice(4))
    )
    const end = lip.at(-1)
    m.patch('trim', [end, end.map(() => end[0])], deep)
    if (style === 'fin') {
      const at = (z, h) => [s * (0.759 + (h - 0.991) * 0.173), h, z]
      m.solid(
        'paint',
        [
          at(1.511, 0.926),
          at(1.794, 1.067),
          at(2.068, 1.308),
          at(2.123, 1.353),
          at(2.207, 1.344),
          at(2.096, 0.893)
        ],
        [0.034 * s, 0, 0]
      )
    }
  }
}
// Deep-dish slotted mags. Rounded windows open up through the pressed
// centre. The rear of the turned edge clears the caliper at -30 mm.
function spokes(m, polar, traffic) {
  const count = 5,
    half = PI / count
  const detailed = !traffic
  for (let i = 0; i < count; i++) {
    const axis = (i * tau) / count
    const row = (r, x, w) => {
      const a = (t, d) => polar(x + d, r, axis + w * t)
      if (traffic) return [a(-1, 0), a(1, 0)]
      return [a(-1, -0.013), a(-1, -0.005), a(-0.91, 0), a(0, 0.003), a(0.91, 0), a(1, -0.005), a(1, -0.013)]
    }
    if (traffic === 'far') {
      m.rim([row(0.061, 0.002, half), row(0.264, -0.01, 0.291)], silver, 1.1)
      continue
    }
    const centre = [
      row(0.062, -0.006, half),
      row(0.099, 0.001, half),
      row(0.113, -0.001, 0.381),
      row(0.139, -0.004, 0.257),
      row(0.172, -0.009, 0.216),
      row(0.213, -0.012, 0.211),
      row(0.225, -0.013, 0.244),
      row(0.233, -0.013, 0.367),
      row(0.235, -0.013, half)
    ]
    if (!detailed) {
      m.rim([centre[0], centre[2], centre[4], centre[6], centre[8]], silver, 1.1)
      continue
    }
    m.rim(
      centre.map(r => r.slice(2, 5)),
      0xcbd3d7,
      0.9
    )
    for (const side of [0, 4]) {
      const edge = side === 0 ? 0 : 5
      m.patch(
        'trim',
        centre.map(r => r.slice(edge, edge + 2)),
        steel
      )
      const line = side === 0 ? 1 : 4
      m.rim(
        centre.map(r => r.slice(line, line + 2)),
        silver,
        1.23
      )
    }
    // Two recessed socket-head fasteners per window.
    for (const offset of [-0.22, 0.22]) {
      if (m.fastener) {
        m.fastener(axis + offset, 0.259, 0.012, 0.003, 0xe2ad4d)
        continue
      }
      const rivet = range(7, 0, tau).map(q => {
        const p = (r, x) => polar(x, 0.259 + r * cos(q), axis + offset + (r / 0.259) * sin(q))
        return [p(0.012, 0.001), p(0.011, 0.009), p(0.005, 0.009), p(0.004, 0.005), p(0, 0.005)]
      })
      m.patch(
        'trim',
        rivet.map(r => r.slice(0, 3)),
        0xe2ad4d
      )
      m.patch(
        'trim',
        rivet.map(r => r.slice(2)),
        deep
      )
    }
  }
  if (traffic === 'far') return
  const lip = range(detailed ? 50 : 20, 0, tau).map(a => [
    polar(-0.014, 0.22, a),
    polar(-0.013, 0.233, a),
    polar(-0.025, 0.24, a),
    polar(-0.024, 0.249, a),
    polar(0.003, 0.251, a),
    polar(0.003, 0.267, a),
    polar(-0.012, 0.27, a),
    polar(0.004, 0.278, a),
    polar(0, 0.289, a)
  ])
  if (!detailed)
    m.rim(
      lip.map(r => [r[0], r[4], r[8]]),
      silver,
      1.19
    )
  else {
    m.patch(
      'trim',
      lip.map(r => r.slice(0, 5)),
      deep
    )
    m.rim(
      lip.map(r => r.slice(4, 6)),
      0x34373c,
      0.31
    )
    m.patch(
      'trim',
      lip.map(r => r.slice(5)),
      silver
    )
  }
}

export const drag = {
  profile: panels,
  shell,
  ownFloor: true,
  roof,
  bow: 0.197,
  stern: 0.186,
  square: true,
  shadowWing: { wing: [1.95, 1.247, 0.311], fin: [1.353, 0.864, 0.061], sport: [1.045, 0.868, 0.075] },
  apron,
  body,
  aero,
  trikeSpan: 0.68,
  spokes,
  printHeight: 0.49,
  printCenter: -0.132,
  printWidth: 0.918,
  decal: 'none',
  stripes: [
    [0.045, 0.215],
    [0.226, 0.238]
  ],
  outlet
}
