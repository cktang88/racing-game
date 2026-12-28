import { range, mix, loft, deep, steel, black, carbon, silver, tau } from './car-curves.js'
import { MathUtils } from 'three'

const { cos, sin, abs, max, min } = Math
const { smoothstep } = MathUtils
const gunmetal = 0x414853
const palladium = 0x91a1b2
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

function grille(m, p, detailed) {
  // The single opening pinches below the headlamps. The black surround,
  // silver break and radiator matrix are all recessed at different depths.
  const edge = loft(
    [
      [0, 0.671],
      [0.282, 0.676],
      [0.416, 0.687],
      [0.469, 0.659],
      [0.529, 0.545],
      [0.532, 0.487],
      [0.476, 0.286],
      [0.419, 0.197],
      [0.298, 0.182],
      [0, 0.183]
    ],
    detailed ? 3 : 1
  )
  const walls = (r, d) => edge.map(([x, y]) => p(r * x, mix(0.414, y, r), d))
  m.patch('paint', [walls(1.093, -0.043), walls(1.034, 0.009), walls(1.013, 0.014)])
  m.patch(
    'glass',
    detailed
      ? [walls(1.026, 0.014), walls(1, 0.031), walls(0.977, 0.033), walls(0.932, 0.023)]
      : [walls(1.026, 0.014), walls(0.977, 0.033), walls(0.932, 0.023)]
  )
  m.patch('trim', [walls(0.952, 0.028), walls(0.937, 0.032), walls(0.931, 0.023)], steel)
  m.patch('trim', [walls(0.934, 0.027), walls(0.911, -0.012), walls(0.904, -0.029)], black)
  const inner = walls(0.932, -0.015)
  m.patch('trim', [inner, inner.map(() => p(0, 0.415, -0.012))], black)
  // Staggered vent cells cast a line of light across the charge cooler.
  if (detailed) {
    for (let j = -3; j <= 3; j++) {
      const cy = 0.418 + j * 0.057
      const maxX = 0.449 - (j === 3 ? 0.087 : j === -3 ? 0.067 : abs(j) === 2 ? 0.034 : 0)
      for (let i = 0; i < 8; i++) {
        const cx = 0.066 * (i + 0.5 * (j & 1))
        if (cx > maxX) continue
        const ring = range(cx ? 6 : 3, 0, cx ? tau : Math.PI).map(a => {
          const cell = (r, d) => p(max(0, cx + 0.0382 * r * sin(a)), cy + 0.036 * r * cos(a), d)
          return [cell(1, 0.002), cell(0.832, 0.004), cell(0.815, -0.008)]
        })
        m.patch('trim', ring, j === 0 ? gunmetal : 0x2a3036)
      }
    }
    for (const x of [0.184, 0.33])
      m.patch(
        'trim',
        [
          [p(x, 0.225, -0.012), p(x + 0.009, 0.225, -0.012)],
          [p(x, 0.622, -0.012), p(x + 0.009, 0.622, -0.012)]
        ],
        gunmetal
      )
  } else
    for (const y of range(4, 0.27, 0.556)) {
      const x = 0.442 - abs(y - 0.413) * 0.253
      m.patch(
        'trim',
        [
          [p(0, y, 0), p(x, y, 0)],
          [p(0, y + 0.012, 0.003), p(x, y + 0.012, 0.003)]
        ],
        0x353942
      )
    }
  const bar = range(detailed ? 17 : 7, 0, 0.462).map(x => [
    p(x, 0.492, 0.009),
    p(x, 0.506, 0.021),
    p(x, 0.551, 0.022),
    p(x, 0.558, 0.014)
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
  const plaque = (x, h, d) => p(x, 0.526 + h, 0.045 + d)
  crest(m, plaque, 0, 0, 0.199)
  if (detailed) {
    for (let i = 0; i < 3; i++) {
      const u = 0.291 + 0.028 * i
      m.patch(
        'trim',
        [
          [p(u, 0.513, 0.025), p(u + 0.021, 0.513, 0.025)],
          [p(u + 0.017, 0.544, 0.026), p(u + 0.038, 0.544, 0.026)]
        ],
        [0xd31a0e, 0xb32e1d, silver][i]
      )
    }
  }
}

function lamp(m, p, detailed) {
  const outline = opening(
    [
      [0.444, 0.678],
      [0.758, 0.742],
      [0.908, 0.706],
      [0.925, 0.627],
      [0.841, 0.56],
      [0.61, 0.523],
      [0.537, 0.536]
    ],
    detailed
  )
  const wall = (r, d) => outline.map(([x, y]) => p(mix(0.711, x, r), mix(0.634, y, r), d))
  m.patch('paint', [wall(1.104, -0.026), wall(1.04, 0.013), wall(1.02, 0.02)])
  m.patch('glass', [wall(1.033, 0.02), wall(0.986, 0.029), wall(0.94, 0.022), wall(0.916, -0.005)])
  m.patch('trim', [wall(0.918, -0.005), wall(0, -0.006)], black)
  if (detailed) {
    m.patch('trim', [wall(0.94, 0.022), wall(0.924, 0.022)], steel)
    for (const [x, y, r] of [
      [0.64, 0.611, 0.038],
      [0.721, 0.629, 0.047],
      [0.806, 0.635, 0.033]
    ]) {
      const socket = (size, d) =>
        range(12, 0, tau).map(t => p(x + size * r * sin(t), y + size * r * cos(t), d))
      m.patch('trim', [socket(1.02, -0.012), socket(0.99, 0.014), socket(0.803, 0.017)], palladium)
      m.patch('glass', [socket(0.803, 0.017), socket(0.682, 0.008), socket(0.183, 0.012)])
      m.patch('trim', [socket(0.714, 0.009), socket(0.515, 0.018), socket(0.492, 0.018)], steel)
      m.patch('trim', [socket(0.451, 0.014), socket(0.247, 0.021), socket(0, 0.023)], 0x85abbd)
      m.patch('light', [socket(0.447, 0.021), socket(0.346, 0.032), socket(0, 0.038)])
    }
  }
  const path = loft(
    [
      [0.526, 0.621],
      [0.588, 0.552],
      [0.643, 0.551],
      [0.838, 0.59],
      [0.884, 0.625]
    ],
    detailed ? 4 : 2
  )
  m.patch(
    'light',
    path.map(([x, y]) => [p(x, y, 0.039), p(x - 0.004, y + 0.014, 0.041)])
  )
  for (let j = 0; j < 5; j++) {
    const x = 0.547 + j * 0.048,
      y = 0.653 + 0.009 * j
    m.patch('light', [
      [p(x, y, 0.036), p(x + 0.028, y + 0.005, 0.037)],
      [p(x + 0.017, y + 0.015, 0.036), p(x + 0.044, y + 0.02, 0.035)]
    ])
  }
  m.patch(
    'trim',
    [
      [p(0.846, 0.679, 0.02), p(0.881, 0.67, 0.019)],
      [p(0.881, 0.646, 0.02), p(0.898, 0.652, 0.021)]
    ],
    amber
  )
  // The cover sits forward of the light guides. The bowed middle throws
  // a highlight outside the high-output strip.
  if (detailed) m.patch('hatch', [wall(0.961, 0.026), wall(0.675, 0.031), wall(0, 0.035)])
}

function sideVent(m, p, detailed) {
  const corners = opening(
    [
      [0.601, 0.491],
      [0.746, 0.511],
      [0.855, 0.546],
      [0.909, 0.483],
      [0.882, 0.231],
      [0.769, 0.196],
      [0.523, 0.225]
    ],
    detailed
  )
  const loop = (r, d) => corners.map(([x, y]) => p(mix(0.735, x, r), mix(0.339, y, r), d))
  m.patch('paint', [loop(1.105, -0.048), loop(1.057, 0.011), loop(1.014, 0.019)])
  m.patch(
    'weave',
    detailed
      ? [loop(1.023, 0.021), loop(0.917, 0.043), loop(0.877, 0.041), loop(0.849, -0.011)]
      : [loop(1.023, 0.021), loop(0.917, 0.043), loop(0.849, -0.011)]
  )
  m.patch('trim', [loop(0.876, -0.013), loop(0, -0.012)], black)
  for (const y of range(detailed ? 5 : 2, 0.257, 0.45)) {
    const a = 0.579 + (y - 0.248) * 0.446
    const b = 0.858
    const blade = [a, mix(a, b, 0.5), b].map(x => [
      p(x, y - 0.008, -0.009),
      p(x, y + 0.004, 0.009),
      p(x, y + 0.011, 0.007),
      p(x, y + 0.017, -0.01)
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
      carbon
    )
  }
  // Folded, load-bearing diagonal. The outside return picks up the
  // fixed splitter at the lower corner.
  const deflector = loft(
    [
      [0.55, 0.51],
      [0.629, 0.447],
      [0.702, 0.359],
      [0.785, 0.285],
      [0.886, 0.212]
    ],
    detailed ? 3 : 1
  )
  m.patch(
    'paint',
    deflector.map(([x, y]) => [
      p(x - 0.017, y, -0.017),
      p(x - 0.019, y, 0.051),
      p(x + 0.022, y, 0.061),
      p(x + 0.038, y, 0.049)
    ])
  )
  m.patch(
    'weave',
    deflector.map(([x, y]) => [p(x + 0.036, y, 0.049), p(x + 0.045, y, 0.044), p(x + 0.042, y, -0.014)])
  )
}

export function valance(m, s, detailed) {
  const p = (x, y, d) => [s * x, y, -2.34 - 0.026 * (1 - x * x) - d]
  grille(m, p, detailed)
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
    const d = 0.044 + 0.047 * smoothstep(x, 0.454, 0.922)
    const y = 0.012 * (1 - smoothstep(x, 0.23, 0.634))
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
    for (const y of [0.162, 0.347]) {
      const lip = loft(
        [
          [-2.371, 0.887],
          [-2.336, 0.935],
          [-2.275, 0.969],
          [-2.181, 1.001],
          [-2.046, 1.025],
          [-2.007, 1.025]
        ],
        3
      )
      const fold = lip.map(([z, w]) => {
        const t = (z + 2.371) / 0.364
        const at = (x, h) => [s * (w + x), y + 0.087 * t * t + h, z]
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
