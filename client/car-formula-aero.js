// The half-sections of each foil describe its leading edge, chord and
// incidence. Return along the underside to catch light on both faces.
import { black, carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'
import { panel, pin } from './car-aero.js'
import { bar } from './car-interior.js'

function wing(m, fine, material, sections) {
  const curve = fine
    ? [
        [0, 0],
        [0.035, 0.51],
        [0.158, 0.91],
        [0.4, 0.96],
        [0.7, 0.71],
        [1, 0.22],
        [1, -0.14],
        [0.66, -0.54],
        [0.28, -0.86],
        [0.071, -0.68],
        [0, 0]
      ]
    : [
        [0, 0],
        [0.33, 1],
        [1, 0.22],
        [1, -0.14],
        [0.3, -0.8],
        [0, 0]
      ]
  const ribs = sections.map(at => curve.map(([u, v]) => at(u, v)))
  m.patch(material, ribs, carbon)
  const cap = ribs.at(-1)
  m.patch('trim', [cap, cap.map(() => cap[1])], deep)
}

export function frontWing(m, p, fine) {
  const span = 1.078
  const sections = range(fine ? 22 : 9)
  const at = (t, k, u, v) => {
    const aft = t * t
    const bend = 0.032 * Math.cos(2.1 * Math.PI * t) + 0.043 * t ** 7
    const x = t * span
    const z = -2.51 + 0.163 * aft
    const y = 0.161 + bend
    const plane = [
      [0, 0.243, 0.0, 0.018],
      [0.209, 0.115, 0.053, 0.049],
      [0.303, 0.098, 0.119, 0.057],
      [0.38, 0.077, 0.194, 0.06]
    ][k]
    const [offset, chord, rise, attack] = plane
    const turn = 1 - 0.236 * aft
    return p(
      x,
      y + turn * (rise + attack * (u * 0.66 + u * u * 0.34)) + (k === 0 ? 0.021 : 0.009) * v,
      z + turn * (offset + u * chord)
    )
  }
  for (let i = 0; i < 4; i++) {
    const points = sections.map(t => (u, v) => at(t, i, u, v))
    wing(m, fine, i === 1 || i === 3 ? 'paint' : 'weave', points)
    if (i === 0) continue
    if (fine)
      for (const t of [0.218, 0.419, 0.718, 0.936]) {
        bar(m, at(t, i, 0, 0), at(t, i - 1, 0.83, 0), 0.006, steel, 5)
      }
  }
  // End fence turns outwards into the foot plate and the trailing flick.
  const fence = [
    [-2.382, 0.114],
    [-2.321, 0.246],
    [-2.075, 0.399],
    [-1.925, 0.397],
    [-1.912, 0.165],
    [-2.02, 0.114]
  ]
  panel(m, p, fence, span - 0.012, span + 0.014, 'paint', fine, fine)
  const edge = range(fine ? 11 : 4).map(t => {
    const z = mix(-2.357, -1.908, t)
    const h = 0.103 + 0.042 * t ** 4
    return [
      p(span - 0.029, h + 0.024, z),
      p(span + 0.015, h + 0.013, z),
      p(span + 0.063, h + 0.014, z),
      p(span + 0.066, h, z),
      p(span - 0.035, h, z)
    ]
  })
  m.patch('weave', edge)
  m.patch(
    'light',
    range(3).map(t => [
      p(span + 0.018, 0.199 + 0.128 * t, -2.306 + 0.221 * t),
      p(span + 0.018, 0.183 + 0.128 * t, -2.306 + 0.221 * t)
    ])
  )
  if (fine) {
    for (const a of [0.33, 0.56]) {
      const fence = range(6).map(t => {
        const foot = at(a + 0.028 * t, 0, t, 1)
        return [foot, [foot[0], foot[1] + 0.05 * Math.sin(Math.PI * t), foot[2]]]
      })
      m.patch('weave', fence)
    }
    pin(m, p, span + 0.014, 0.346, -2.023, 0.014, 0.014)
  }
}

export function floor(m, p, fine) {
  // Outer floor ends just short of the rear tyres. The tunnel floor rises
  // into a kick line between the rear uprights and vanes.
  const stations = [
    [-1.114, 0.258, 0.126],
    [-0.966, 0.531, 0.109],
    [-0.894, 0.829, 0.106],
    [-0.791, 0.958, 0.104],
    [-0.554, 0.976, 0.104],
    [0.242, 0.981, 0.104],
    [0.734, 0.981, 0.105],
    [0.889, 0.931, 0.108],
    [0.988, 0.659, 0.112],
    [1.149, 0.623, 0.124],
    [1.483, 0.623, 0.157],
    [1.725, 0.646, 0.219],
    [1.908, 0.708, 0.28],
    [2.179, 0.742, 0.346]
  ]
  const section = ([z, w, y]) => {
    const v = (x, h = 0) => p(w * x, y + h, z)
    return [
      v(0, 0.036),
      v(0.53, 0.034),
      v(0.809, 0.036),
      v(0.937, 0.055),
      v(0.975, 0.076),
      v(1, 0.073),
      v(1, 0.036),
      v(0.91),
      v(0.575),
      v(0)
    ]
  }
  const rows = loft(stations, fine ? 3 : 1).map(section)
  m.patch('weave', rows)
  for (const end of [rows[0], rows.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], deep)
  // Floor edge fences shield the tunnels from front tyre wake.
  if (fine)
    for (const f of [0.795, 0.889]) {
      const ribs = range(13).map(t => {
        const x = f - 0.07 * Math.sin(Math.PI * t)
        const y = 0.134 + 0.042 * Math.sin(Math.PI * t)
        const z = mix(-0.658, 0.936, t)
        return [p(x, 0.129, z), p(x + 0.016, y, z), p(x + 0.033, y - 0.001, z), p(x + 0.044, 0.129, z)]
      })
      m.patch('weave', ribs)
    }
  const board = range(fine ? 11 : 4).map(t => {
    const z = mix(-0.751, 0.837, t)
    const x = 0.949 + 0.021 * Math.sin(t * 3)
    const lip = 0.149 + 0.154 * (1 - t) ** 7 + 0.062 * t ** 6
    return [
      p(x, 0.137, z),
      p(x + 0.021, lip + 0.014, z),
      p(x + 0.057, lip + 0.018, z),
      p(x + 0.067, lip, z),
      p(x + 0.034, 0.129, z)
    ]
  })
  m.patch('weave', board)
  m.patch(
    'paint',
    board.map(r => [
      r[1].map((v, i) => (i === 1 ? v + 0.003 : v)),
      r[2].map((v, i) => (i === 1 ? v + 0.003 : v))
    ])
  )
  for (const x of [0.388, 0.523, 0.682, 0.852]) {
    m.patch(
      'weave',
      range(fine ? 8 : 3).map(t => {
        const z = mix(-0.9, -0.423, t)
        const h = 0.143 + 0.191 * (1 - (2 * t - 1) ** 2)
        const a = x - 0.049 + 0.097 * t + 0.071 * Math.sin(3.14 * t)
        return [p(a, 0.135, z), p(a, h, z), p(a + 0.009, h, z), p(a + 0.012, 0.142, z)]
      })
    )
  }
  for (const x of [0.106, 0.287, 0.475, 0.607]) {
    const ribs = range(fine ? 9 : 4).map(t => {
      const z = mix(1.16, 2.178, t)
      const h = 0.1 + 0.09 * t ** 5
      const a = x * (1 + 0.209 * t * t)
      return [
        p(a, h, z),
        p(a, 0.146 + 0.211 * t * t, z),
        p(a + 0.013, 0.146 + 0.211 * t * t, z),
        p(a + 0.013, h, z)
      ]
    })
    m.patch('weave', ribs)
    m.patch('trim', [ribs.at(-1), ribs.at(-1).map(() => ribs.at(-1)[0])], steel)
  }
}

export function beam(m, s, p, fine) {
  // The beam is the structural mounting surface for every optional wing.
  // Include the outer fastenings of the low ducktail and the twin towers.
  const deck = range(fine ? 8 : 4, 1.789, 2.163).map(z =>
    range(fine ? 11 : 6, 0, 0.821).map(x => {
      const u = (z - 1.789) / 0.374
      return p(x, 0.697 + 0.023 * u + 0.02 * Math.sin(Math.PI * u) + 0.041 * x * x, z)
    })
  )
  m.patch('paint', deck, carbon, true)
  m.batches.get('paint').lofts.at(-1).deck = s
  const lower = deck.map(r =>
    r.map(([x, y, z]) => [x, y - 0.021 - 0.024 * Math.sin(((z - 1.789) * Math.PI) / 0.374), z])
  )
  m.patch('weave', lower)
  for (const i of [0, deck.length - 1]) m.patch('trim', [deck[i], lower[i]], carbon)
  m.patch(
    'weave',
    deck.map((r, i) => [r.at(-1), lower[i].at(-1)])
  )

  const wall = [
    [1.803, 0.677],
    [1.869, 0.719],
    [2.129, 0.748],
    [2.177, 0.682],
    [2.167, 0.352],
    [1.926, 0.273]
  ]
  panel(m, p, wall, 0.674, 0.696, 'weave', fine, fine)
  const strut = range(4).map(t => {
    const x = mix(0.571, 0.435, t)
    const y = 0.709 - 0.452 * t
    return [p(x, y, 1.9), p(x + 0.021, y, 1.9), p(x + 0.021, y, 2.09), p(x, y, 2.09), p(x, y, 1.9)]
  })
  m.patch('weave', strut)
  // Gearbox, paired ceramic outlets and high-intensity rain light.
  const caseRows = [
    [1.35, 0.222, 0.636, 0.165],
    [1.685, 0.227, 0.677, 0.228],
    [1.938, 0.218, 0.696, 0.272],
    [2.138, 0.19, 0.686, 0.297],
    [2.193, 0.167, 0.652, 0.314]
  ].map(([z, w, h, b]) => [
    p(0, h, z),
    p(w * 0.77, h, z),
    p(w, h - 0.064, z),
    p(w * 0.7, b, z),
    p(0, b - 0.064, z)
  ])
  m.patch('weave', caseRows)
  const back = caseRows.at(-1)
  m.patch('trim', [back, back.map(() => back[0])], black)
  const rim = range(fine ? 21 : 9, 0, tau).map(a => {
    const u = (r, z) => p(0.064 + r * Math.cos(a), 0.548 + r * Math.sin(a), z)
    return [
      u(0.064, 2.108),
      u(0.064, 2.204),
      u(0.061, 2.216),
      u(0.054, 2.216),
      u(0.052, 2.21),
      u(0.05, 2.198),
      u(0, 2.198)
    ]
  })
  m.patch(
    'trim',
    rim.map(r => r.slice(0, 5)),
    silver
  )
  m.patch(
    'trim',
    rim.map(r => r.slice(4)),
    black
  )
  m.solid(
    'trim',
    [p(0, 0.256, 2.183), p(0.082, 0.256, 2.183), p(0.082, 0.454, 2.183), p(0, 0.454, 2.183)],
    [0, 0, 0.052],
    deep
  )
  for (const y of range(fine ? 5 : 2, 0.28, 0.43)) {
    const d = fine ? 0.011 : 0.027
    m.patch(
      'lamp',
      [0, 0.029, 0.062].map(x => range(4, -d, d).map(k => p(x, y + k, 2.238)))
    )
  }
}

// Multi-plane, rolled endplates for Sport. Fins keeps the tail open
// between two much shorter, independent winglets.
export function aero(m, id, fine) {
  if (id === 'clean') return
  for (const side of [1, -1]) {
    const p = (x, y, z) => [side * x, y, z]
    const split = id === 'fin'
    const width = split ? 0.837 : 0.789
    const inner = split ? 0.357 : 0
    const up = split ? 0.077 : 0
    const x = split ? 0.525 : 0.129
    panel(
      m,
      p,
      [
        [1.923, 0.7],
        [1.996, 0.698],
        [2.014, 0.965 + up],
        [2.107, 1.016 + up],
        [2.036, 1.068 + up],
        [1.886, 0.989 + up]
      ],
      x - 0.018,
      x + 0.018,
      'weave',
      fine,
      fine
    )
    const sections = range(fine ? 17 : 6, inner, width)
    for (const upper of [0, 1]) {
      wing(
        m,
        fine,
        upper ? 'paint' : 'weave',
        sections.map(x => (u, v) => {
          const f = x / width,
            tip = f ** 8
          const y = (upper ? 1.097 : 1.002) + up + 0.047 * f * f + 0.027 * tip + 0.004 * f
          const z = (upper ? 2.071 : 1.823) - 0.041 * f * f
          return p(
            x,
            y + (upper ? 0.109 : 0.085) * u ** 1.27 + v * (upper ? 0.016 : 0.027),
            z + (upper ? 0.207 : 0.293) * u
          )
        })
      )
    }
    const blade = [
      [1.78, 0.735],
      [1.896, 0.704],
      [2.168, 0.732],
      [2.287, 1.166 + up],
      [2.232, 1.281 + up],
      [1.911, 1.169 + up],
      [1.765, 1.064 + up]
    ]
    panel(m, p, blade, width - 0.012, width + 0.013, 'paint', fine, fine)
    m.patch(
      'weave',
      [
        [1.824, 0.954],
        [1.949, 0.875],
        [2.156, 0.898],
        [2.194, 0.996]
      ].map(([z, h]) => [p(width + 0.015, h, z), p(width + 0.015, h + 0.064, z)])
    )
    if (fine) {
      for (const z of [1.993, 2.043, 2.093]) {
        const gill = [p(width + 0.016, 0.804, z), p(width + 0.016, 0.865, z + 0.022)]
        m.patch('trim', [gill, gill.map(([x, y, z]) => [x, y, z + 0.017])], deep)
      }
    }
    // Vertical LED arrays in each endplate.
    for (const y of range(fine ? 6 : 2, 0.784, 1.065)) {
      const z = 2.169 + (y - 0.732) * 0.274
      const d = fine ? 0.016 : 0.048
      m.patch(
        'lamp',
        [width - 0.015, width + 0.015].map(x => range(4, -d, d).map(k => p(x, y + k, z + 0.006 + 0.274 * k)))
      )
    }
    if (fine) {
      pin(m, p, width + 0.014, 1.134 + up, 2.182, 0.013, 0.018)
      pin(m, p, width + 0.014, 1.052 + up, 1.93, 0.013, 0.018)
      if (!split) {
        bar(m, p(0.019, 1.027, 1.917), p(0.019, 1.207, 2.187), 0.018, deep)
        bar(m, p(0.019, 1.207, 2.187), p(0.019, 1.179, 2.232), 0.016, steel)
      }
    }
  }
}
