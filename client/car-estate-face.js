import { range, mix, loft, deep, steel, black, carbon, silver } from './car-curves.js'
import { MathUtils } from 'three'

const { abs, min } = Math
const { smoothstep } = MathUtils
const gunmetal = 0x414853
const amber = 0xffb506

// Roll the corners of a stamped opening, keeping the flats of each fold
// long enough to carry a narrow highlight at the surrounding lip.
function opening(vertices, detail) {
  const ring = []
  for (let i = 0; i < vertices.length; i++) {
    const [x, y] = vertices[i]
    const cut = k => {
      const [u, v] = vertices[(i + k + vertices.length) % vertices.length]
      const t = min(0.223, 0.033 / Math.hypot(u - x, v - y))
      return [mix(x, u, t), mix(y, v, t)]
    }
    const a = cut(-1),
      b = cut(1)
    for (const t of range(detail ? 3 : 1)) {
      ring.push([mix(mix(a[0], x, t), mix(x, b[0], t), t), mix(mix(a[1], y, t), mix(y, b[1], t), t)])
    }
  }
  ring.push(ring[0])
  return ring
}

// A chevron on an enamel mount appears on both ends of the car. The
// bevel and dark base stay legible on chrome and on black panels alike.
export function crest(m, at, x, y, size) {
  const shape = (k, h) =>
    [
      [0.003, -0.278],
      [0.413, 0.248],
      [0.201, 0.248],
      [0, -0.004]
    ].map(([u, v]) => at(x + u * k * size, y + v * k * size, h))
  const ring = (k, h) => {
    const r = shape(k, h)
    return [...r, r[0]]
  }
  m.patch('trim', [ring(1.27, -0.024), ring(1.17, -0.007), ring(1.09, 0)], deep)
  m.patch('trim', [ring(1.1, 0), ring(1, 0.003), ring(0.935, 0.007)], steel)
  const front = shape(0.935, 0.0075)
  m.patch(
    'trim',
    [
      [front[0], front[1]],
      [front[3], front[2]]
    ],
    silver
  )
  m.patch(
    'trim',
    [
      [at(x, y + 0.119 * size, 0.009), at(x + 0.088 * size, y + 0.237 * size, 0.009)],
      [at(x, y + 0.241 * size, 0.011), at(x + 0.088 * size, y + 0.245 * size, 0.008)]
    ],
    0xd31a0e
  )
}

function grille(m, p, detailed, side) {
  // Broad, nearly horizontal hexagonal opening. Leave the shoulders of
  // the nose painted, with the splitter and radiator tucked underneath.
  const edge = loft(
    [
      [0, 0.669],
      [0.278, 0.672],
      [0.43, 0.675],
      [0.467, 0.667],
      [0.546, 0.591],
      [0.613, 0.529],
      [0.617, 0.502],
      [0.568, 0.393],
      [0.479, 0.227],
      [0.45, 0.208],
      [0.327, 0.203],
      [0, 0.201]
    ],
    detailed ? 3 : 1
  )
  const walls = (r, d) => edge.map(([x, y]) => p(r * x, mix(0.439, y, r), d))
  m.patch('paint', [walls(1.123, -0.054), walls(1.076, -0.006), walls(1.054, 0.019)])
  m.patch('weave', [walls(1.054, 0.019), walls(1.035, 0.029), walls(1.003, 0.033)])
  m.patch('trim', [walls(1.003, 0.033), walls(0.996, 0.034), walls(0.983, 0.03)], steel)
  m.patch('glass', [walls(0.983, 0.03), walls(0.957, 0.021), walls(0.937, 0.006), walls(0.91, -0.023)])
  const inner = walls(0.938, -0.017)
  m.patch('trim', [inner, inner.map(() => p(0, 0.43, -0.024))], black)
  if (detailed) {
    // Offset horizontal honeycomb slats. The compressed hexagons show
    // a lighter return on the top edge, with the radiator visible behind.
    const cutoff = y => (y > 0.503 ? 0.591 - (y - 0.503) * 0.978 : 0.591 - (0.503 - y) * 0.553)
    for (let j = -6; j <= 6; j++) {
      const y = 0.437 + j * 0.035
      if (j === 1) continue // Behind the plinth.
      const maxX = cutoff(y) + 0.034
      for (let i = 0; i <= 10; i++) {
        const x = (i + (j & 1) * 0.5) * 0.063
        if (x > maxX) continue
        const points = [
          [-0.0315, -0.0115],
          [-0.0315, 0.0115],
          [0, 0.0235],
          [0.0315, 0.0115]
        ]
        // The grille frame hides the return of each perimeter cell.
        const rim = x > maxX - 0.086 || abs(j) === 6
        const cell = (x ? points : points.slice(2)).map(([a, b]) => {
          const z = y + b
          const edge = cutoff(z)
          const u = min(x + a, edge)
          const lip = [p(u, z, 0.001), p(min(x + 0.91 * a, edge), y + b * 0.8, 0.004)]
          return rim ? lip : [p(u, z, -0.007), ...lip]
        })
        m.patch('trim', cell, j & 1 ? 0x292e37 : 0x343a43)
      }
    }
    for (const x of [0.201, 0.321, 0.421])
      m.patch(
        'trim',
        [
          [p(x, 0.246, -0.015), p(x + 0.007, 0.246, -0.015)],
          [p(x, 0.617, -0.015), p(x + 0.007, 0.617, -0.015)]
        ],
        carbon
      )
  } else {
    for (const y of range(6, 0.254, 0.61)) {
      const x = 0.546 - abs(y - 0.486) * 0.61
      m.patch(
        'trim',
        [
          [p(0, y, 0), p(x, y, 0)],
          [p(0, y + 0.012, 0.003), p(x, y + 0.012, 0.003)]
        ],
        0x353942
      )
    }
  }
  const bar = range(detailed ? 15 : 6, 0, 0.552).map(x => [
    p(x, 0.453, 0.004),
    p(x, 0.469, 0.019),
    p(x, 0.519, 0.021),
    p(x, 0.526, 0.009)
  ])
  m.patch(
    'glass',
    bar.map(row => row.slice(0, 3))
  )
  m.patch(
    'trim',
    bar.map(row => row.slice(-2)),
    gunmetal
  )
  const plaque = (x, h, d) => p(x, 0.493 + h, 0.043 + d)
  crest(m, plaque, 0, 0, 0.184)
  if (detailed && side > 0)
    for (let i = 0; i < 3; i++) {
      const u = 0.328 + 0.028 * i
      m.patch(
        'trim',
        [
          [p(u, 0.479, 0.025), p(u + 0.019, 0.479, 0.025)],
          [p(u + 0.017, 0.51, 0.026), p(u + 0.036, 0.51, 0.026)]
        ],
        [0xd31a0e, 0xb32e1d, silver][i]
      )
    }
}

function lamp(m, p, detailed) {
  const outline = opening(
    [
      [0.499, 0.677],
      [0.701, 0.699],
      [0.808, 0.717],
      [0.943, 0.718],
      [0.96, 0.672],
      [0.902, 0.578],
      [0.83, 0.566],
      [0.624, 0.553]
    ],
    detailed
  )
  const wall = (r, d) => outline.map(([x, y]) => p(mix(0.746, x, r), mix(0.635, y, r), d))
  m.patch('paint', [wall(1.114, -0.057), wall(1.075, -0.004), wall(1.021, 0.014)])
  m.patch('glass', [wall(1.026, 0.015), wall(0.984, 0.023), wall(0.931, 0.016), wall(0.907, -0.005)])
  m.patch('trim', [wall(0.918, -0.005), wall(0, -0.006)], black)
  if (detailed) {
    m.patch('trim', [wall(0.94, 0.017), wall(0.912, 0.021)], steel)
    for (let k = 0; k < 3; k++) {
      const x = 0.662 + 0.074 * k
      const y = 0.615 + 0.004 * k
      const ring = (r, d) =>
        [
          [-1, -0.52],
          [-0.82, -1],
          [0.72, -1],
          [1, -0.42],
          [1, 0.53],
          [0.72, 1],
          [-0.8, 1],
          [-1, 0.61],
          [-1, -0.52]
        ].map(([a, b]) => p(x + a * r * 0.035, y + b * r * 0.022, d))
      m.patch('trim', [ring(1.06, -0.009), ring(1, 0.006), ring(0.84, 0.008)], steel)
      m.patch('glass', [ring(0.87, 0.008), ring(0.721, 0.002), ring(0.03, 0.004)])
      m.patch('trim', [ring(0.737, 0.002), ring(0.413, 0.012), ring(0.11, 0.012)], 0x85abbd)
      m.patch('light', [
        [p(x - 0.022, y - 0.004, 0.014), p(x + 0.019, y - 0.004, 0.014)],
        [p(x - 0.017, y + 0.006, 0.015), p(x + 0.018, y + 0.006, 0.015)]
      ])
    }
  }
  const rail = loft(
    [
      [0.545, 0.667],
      [0.614, 0.661],
      [0.735, 0.664],
      [0.864, 0.672],
      [0.903, 0.671],
      [0.889, 0.631],
      [0.863, 0.606]
    ],
    detailed ? 3 : 1
  )
  m.patch(
    'light',
    rail.map(([x, y]) => [p(x, y, 0.026), p(x + 0.005, y - 0.009, 0.025)])
  )
  for (let j = 0; j < (detailed ? 8 : 5); j++) {
    const x = 0.57 + j * (detailed ? 0.039 : 0.064)
    const t = smoothstep(x, 0.6, 0.837)
    const y = 0.659 + t * 0.009
    const w = 0.016 + t * 0.006
    m.patch('light', [
      [p(x, y, 0.026), p(x + w, y + 0.002, 0.026)],
      [p(x + 0.018, y + 0.014 + t * 0.014, 0.025), p(x + w + 0.018, y + 0.015 + t * 0.014, 0.025)]
    ])
  }
  if (detailed) {
    const end = x => p(x, 0.611 + 0.91 * (x - 0.894), 0.024)
    m.patch(
      'trim',
      [
        [end(0.895), end(0.932)],
        [p(0.902, 0.613, 0.023), p(0.94, 0.65, 0.023)]
      ],
      amber
    )
  }
}

function sideVent(m, p, detailed) {
  const outline = opening(
    [
      [0.7, 0.465],
      [0.908, 0.499],
      [0.942, 0.47],
      [0.929, 0.23],
      [0.91, 0.173],
      [0.859, 0.168],
      [0.578, 0.195],
      [0.545, 0.228]
    ],
    detailed
  )
  const loop = (r, d) => outline.map(([x, y]) => p(mix(0.774, x, r), mix(0.322, y, r), d))
  m.patch('paint', [loop(1.124, -0.075), loop(1.041, -0.006), loop(1.019, 0.01)])
  m.patch('weave', [loop(1.02, 0.01), loop(0.971, 0.032), loop(0.899, 0.023)])
  m.patch('trim', [loop(0.899, 0.023), loop(0.813, -0.008), loop(0, -0.011)], black)
  for (const y of range(detailed ? 6 : 3, 0.237, 0.433)) {
    const a = 0.579 + (y - 0.213) * 0.611
    const b = 0.873
    const blade = [a, mix(a, b, 0.63), b].map(x => [
      p(x, y - 0.007, -0.01),
      p(x, y + 0.002, 0.001),
      p(x, y + 0.009, 0.002),
      p(x, y + 0.016, -0.008)
    ])
    m.patch(
      'trim',
      blade.map(r => r.slice(0, 2)),
      carbon
    )
    m.patch(
      'trim',
      blade.map(r => r.slice(1, 3)),
      gunmetal
    )
    m.patch(
      'trim',
      blade.map(r => r.slice(2)),
      deep
    )
  }
  const vane = loft(
    [
      [0.862, 0.481, -0.016],
      [0.855, 0.471, 0.025],
      [0.824, 0.385, 0.039],
      [0.771, 0.269, 0.04],
      [0.733, 0.199, 0.058],
      [0.676, 0.169, 0.064]
    ],
    detailed ? 3 : 1
  )
  const fin = vane.map(([x, y, d]) => [
    p(x - 0.06, y, -0.012),
    p(x - 0.011, y, d - 0.004),
    p(x, y, d),
    p(x + 0.021, y, d - 0.018),
    p(x + 0.051, y, -0.017)
  ])
  m.patch(
    'weave',
    fin.map(r => r.slice(0, 2))
  )
  m.patch(
    'trim',
    fin.map(r => r.slice(1, 3)),
    steel
  )
  m.patch(
    'weave',
    fin.map(r => r.slice(2))
  )
}

export function valance(m, s, detailed) {
  const p = (x, y, d) => [s * x, y, -2.34 - 0.026 * (1 - x * x) - d]
  grille(m, p, detailed, s)
  lamp(m, p, detailed)
  sideVent(m, p, detailed)
  const corners = range(detailed ? 12 : 5, -2.338, -1.844).map(z => {
    const u = smoothstep(z, -2.338, -1.844)
    const w = 0.93 + 0.085 * u
    const at = (x, h) => [s * (w + x), h, z]
    return [
      at(-0.228, 0.107),
      at(0.033, 0.105),
      at(0.042, 0.126),
      at(0.038, 0.149),
      at(-0.033, 0.169 + 0.031 * u),
      at(-0.122, 0.216),
      at(-0.228, 0.107)
    ]
  })
  m.patch('weave', corners)
  for (const row of [corners[0], corners.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], deep)
  const chin = range(detailed ? 23 : 9, 0, 0.965).map(x => {
    const d = 0.055 + 0.025 * smoothstep(x, 0.291, 0.446) - 0.042 * smoothstep(x, 0.716, 0.968)
    const y = 0.018 * (1 - smoothstep(x, 0.336, 0.681)) + 0.007 * smoothstep(x, 0.827, 0.972)
    return [
      p(x, 0.118, -0.126),
      p(x, 0.094 + y, d - 0.012),
      p(x, 0.099 + y, d),
      p(x, 0.135 + y, d),
      p(x, 0.14 + y, d - 0.007),
      p(x, 0.154, -0.087)
    ]
  })
  m.patch(
    'weave',
    chin.map(row => row.slice(0, 4))
  )
  m.patch(
    'weave',
    chin.map(row => row.slice(4))
  )
  m.patch(
    'trim',
    chin.map(row => row.slice(3, 5)),
    steel
  )
  m.patch('trim', [chin.at(-1), chin.at(-1).map(() => chin.at(-1)[0])], carbon)
  if (detailed) {
    for (const y of [0.165, 0.323]) {
      const lip = loft(
        [
          [-2.318, 0.949],
          [-2.297, 0.963],
          [-2.261, 0.974],
          [-2.181, 1.001],
          [-2.046, 1.032],
          [-2.007, 1.024]
        ],
        3
      )
      const fold = lip.map(([z, w]) => {
        const t = (z + 2.318) / 0.311
        const at = (x, h) => [s * (w + x), y + 0.096 * t * t + h, z]
        return [at(-0.077, 0.035), at(0.005, 0.015), at(0.016, 0.002), at(0.008, -0.01), at(-0.106, -0.027)]
      })
      m.patch(
        'weave',
        fold.map(row => row.slice(0, 3))
      )
      m.patch(
        'weave',
        fold.map(row => row.slice(3))
      )
      m.patch(
        'trim',
        fold.map(row => row.slice(2, 4)),
        steel
      )
      for (const end of [fold[0], fold.at(-1)]) m.patch('trim', [end, end.map(() => end[3])], deep)
    }
  }
}
