// The wheel echoes the sweep of the tail lights. Five
// branching spokes end in wide feet on the inside of the rim.
import { deep, black, steel, silver, range, mix, tau } from './car-curves.js'
import { point, bend, rounded, fan, shift } from './car-pursuit-panels.js'

const alloy = 0x91a1b2

export function forged(m, polar, traffic) {
  const full = !traffic
  const close = traffic === 'near'
  for (let i = 0; i < 5; i++) {
    const angle = ((i + 0.5) * tau) / 5
    // Radius, depth in the barrel, sweep, spoke half-angle.
    const head = [
      [0.051, -0.021, -0.011, 0.266],
      [0.079, -0.012, 0.019, 0.224],
      [0.11, -0.003, 0.061, 0.217],
      [0.139, 0.004, 0.121, 0.196],
      [0.185, 0.006, 0.199, 0.134],
      [0.236, 0.004, 0.318, 0.087],
      [0.264, 0.002, 0.362, 0.133],
      [0.284, -0.004, 0.371, 0.196]
    ]
    const fork = [
      [0.087, -0.014, 0.016, 0.126],
      [0.113, -0.011, -0.084, 0.127],
      [0.14, -0.006, -0.183, 0.116],
      [0.191, 0.001, -0.298, 0.088],
      [0.221, 0.002, -0.296, 0.081],
      [0.258, 0.002, -0.23, 0.065],
      [0.284, 0.001, -0.161, 0.087]
    ]
    for (const blade of [head, fork]) {
      const major = blade === head
      const ribs = blade.map(([r, x, t, w]) => {
        const p = (u, d) => polar(x + d, r, angle + t + w * u)
        return [
          p(-1.128, -0.029),
          p(-1, -0.004),
          p(-0.83, 0),
          p(-0.487, 0.002),
          p(0.512, 0.001),
          p(0.855, 0),
          p(1, -0.004),
          p(1.071, -0.029)
        ]
      })
      const rows = close || full ? ribs : [ribs[0], ribs[3], ribs.at(-1)]
      if (full) {
        for (const k of [0, 6])
          m.patch(
            'trim',
            rows.map(r => r.slice(k, k + 2)),
            deep
          )
        m.rim(
          rows.map(r => r.slice(1, 3)),
          steel,
          0.53
        )
        m.rim(
          rows.map(r => r.slice(2, 4)),
          major ? silver : alloy,
          1
        )
        m.rim(
          rows.map(r => r.slice(4, 6)),
          major ? alloy : steel,
          0.88
        )
        m.rim(
          rows.map(r => r.slice(5, 7)),
          steel,
          0.45
        )
        if (major)
          m.rim(
            rows.map(r => r.slice(3, 5)),
            0x292b33,
            0.367
          )
        else
          m.rim(
            rows.map(r => r.slice(3, 5)),
            alloy,
            0.951
          )
      } else if (close) {
        m.rim(
          rows.map(r => [r[1], r[3]]),
          major ? silver : steel,
          0.97
        )
        m.rim(
          rows.map(r => [r[3], r[6]]),
          major ? steel : alloy,
          0.537
        )
      } else
        m.rim(
          rows.map(r => [r[1], r[6]]),
          major ? alloy : steel,
          0.83
        )
    }
    if (full || close) {
      // Scalloped yoke between the two branches, machined on the front.
      const loop = range(full ? 9 : 5).map(t => {
        const r = 0.186 + 0.067 * Math.sin(t * Math.PI) ** 0.65
        const p = (dr, x) => polar(x, r + dr, angle + mix(-0.284, 0.238, t))
        return [p(-0.005, -0.018), p(0, 0), p(0.006, 0.001), p(0.013, -0.004), p(0.014, -0.026)]
      })
      if (full) {
        m.patch(
          'trim',
          loop.map(r => r.slice(0, 2)),
          deep
        )
        m.rim(
          loop.map(r => r.slice(1, 4)),
          silver,
          0.932
        )
        m.patch(
          'trim',
          loop.map(r => r.slice(3)),
          deep
        )
      } else
        m.rim(
          loop.map(r => [r[1], r[3]]),
          alloy,
          0.985
        )
    }
  }
}

function sport(m, s, fine) {
  const p = point(s)
  const post = range(fine ? 6 : 2).map(t => {
    const x = 0.814 + 0.018 * t
    const y = mix(0.818, 1.107, t)
    const z = 1.693 + 0.143 * t
    const w = 0.028 - 0.013 * t + 0.009 * t ** 7
    return [
      p(x - w, y, z),
      p(x - 0.7 * w, y, z - 0.008),
      p(x + 0.8 * w, y, z + 0.009),
      p(x + w, y, z + 0.018),
      p(x + w, y, z + 0.145),
      p(x - w, y, z + 0.146),
      p(x - w, y, z)
    ]
  })
  m.patch('weave', post)
  if (fine) {
    m.patch(
      'trim',
      post.map(r => [shift(r[4], -s * 0.003, 0, 0.001), shift(r[4], -s * 0.009, 0, 0.002)]),
      steel
    )
  }
  const ribs = range(fine ? 17 : 8).map(t => {
    const tip = bend(t, 0.774, 1)
    const at = (d, y) =>
      p(0.984 * t, 1.033 + 0.041 * t * t + 0.089 * tip + y, 1.969 - 0.263 * t ** 2.8 + d * (1 - 0.464 * tip))
    return [
      at(0, 0.009),
      at(0.018, 0.022),
      at(0.069, 0.033),
      at(0.153, 0.046),
      at(0.271, 0.081),
      at(0.298, 0.087),
      at(0.318, 0.084),
      at(0.322, 0.063),
      at(0.29, 0.057),
      at(0.17, 0.019),
      at(0.026, -0.003),
      at(0, 0.009)
    ]
  })
  m.patch(
    'weave',
    ribs.map(r => r.slice(0, 4))
  )
  m.patch(
    'paint',
    ribs.map(r => r.slice(3, 8))
  )
  m.patch(
    'weave',
    ribs.map(r => r.slice(7))
  )
  const tip = ribs.at(-1)
  fan(m, 'trim', tip, tip[3], deep)
  if (fine) {
    m.patch(
      'trim',
      ribs.map(r => [r[9], r[9].map((v, k) => (k === 1 ? v - 0.004 : k === 2 ? v + 0.011 : v))]),
      steel
    )
    m.patch(
      'trim',
      ribs.map(r => [r[7], r[7].map((v, k) => (k === 1 ? v - 0.005 : k === 2 ? v + 0.002 : v))]),
      black
    )
  }
  // The light projects through its own slot in the trailing edge.
  const led = range(fine ? 9 : 3).map(t => {
    const x = 0.273 * t
    const y = 1.095 + 0.041 * (x / 0.984) ** 2
    const z = 2.294 - 0.263 * (x / 0.984) ** 2.8
    return [p(x, y - 0.008, z - 0.005), p(x, y, z), p(x, y + 0.012, z), p(x, y + 0.016, z - 0.003)]
  })
  m.patch('lamp', led)
}

// Two reverse-rake fins. The opening between the blades stays clear
// from the side and both feet land on the narrowed three-wheel deck.
function fins(m, s, fine) {
  const p = point(s)
  const side = (z, y, w) => p(0.822 + 0.267 * (y - 0.895) + w, y, z)
  const foot = range(fine ? 7 : 3).map(t => {
    const z = 1.759 + 0.308 * t
    const w = 0.032 - 0.004 * t
    const at = (x, v) => side(z, v, x * w)
    return [
      at(-0.96, 0.809),
      at(-0.977, 0.939),
      at(-0.646, 0.981),
      at(0.76, 0.967),
      at(1, 0.925),
      at(0.973, 0.809)
    ]
  })
  m.patch('weave', foot)
  for (const r of [foot[0], foot.at(-1)]) fan(m, 'trim', r, r[0], deep)
  // An aluminium edging catches the light along the inside face.
  const edge = (points, c) => {
    const rim = rounded(points, fine, 0.037)
    const ring = (k, x) => rim.map(([z, y]) => side(mix(z, c[0], k), mix(y, c[1], k), x))
    m.patch('weave', [
      ring(0.058, -0.032),
      ring(0.019, -0.026),
      ring(0, 0.012),
      ring(0.041, 0.026),
      ring(0.113, 0.026)
    ])
    fan(m, 'trim', ring(0.058, -0.032), side(...c, -0.032), deep)
    fan(m, 'trim', ring(0.113, 0.026), side(...c, 0.026), deep)
    if (fine) m.patch('trim', [ring(0.031, -0.031), ring(0.076, -0.033)], steel)
  }
  edge(
    [
      [1.533, 0.992],
      [1.738, 1.327],
      [1.972, 1.493],
      [2.194, 1.541],
      [2.023, 1.249],
      [1.817, 1.107],
      [1.941, 0.927],
      [1.767, 0.874]
    ],
    [1.756, 1.171]
  )
  edge(
    [
      [1.728, 0.878],
      [1.991, 1.059],
      [2.198, 1.133],
      [2.117, 0.936],
      [2.006, 0.876]
    ],
    [1.991, 0.964]
  )
  // A swept rib and a chamfered inner pocket under the three red feathers.
  const blade = range(fine ? 12 : 4).map(t => {
    const z = 1.621 + 0.51 * t
    const y = 1.095 + 0.414 * t + 0.061 * Math.sin(t * Math.PI)
    const h = 0.059 * Math.sin(t * Math.PI) + 0.018
    return [
      side(z, y, 0.023),
      side(z + 0.017, y, 0.042),
      side(z + 0.026, y - h, 0.051),
      side(z + 0.019, y - h - 0.021, 0.022)
    ]
  })
  m.patch('paint', blade)
  const bladeEnd = blade.at(-1)
  for (const r of [blade[0], bladeEnd]) fan(m, 'trim', r, r[1], steel)
  const led = range(fine ? 7 : 3).map(t => {
    const y = 1.292 + 0.19 * t
    const z = 2.054 + 0.111 * t
    return [
      side(z - 0.021, y, -0.023),
      side(z + 0.005, y, -0.01),
      side(z + 0.007, y, 0.004),
      side(z - 0.015, y, 0.016)
    ]
  })
  m.patch('lamp', led)
  if (fine) {
    for (const sign of [-1, 1]) {
      const ridge = range(8).map(t => {
        const z = 1.739 + 0.36 * t
        const y = 1.196 + 0.228 * t
        const v = sign === 1 ? 0.029 : -0.034
        return [side(z, y, v), side(z, y + 0.017, v + sign * 0.005), side(z, y + 0.044, v)]
      })
      m.patch('weave', ridge)
      m.patch(
        'trim',
        ridge.map(r => [shift(r[0], 0.001 * s * sign, 0.004, 0), shift(r[0], 0.002 * s * sign, 0.009, 0)]),
        steel
      )
    }
  }
  for (const k of [0, 1, 2]) {
    const z = 1.769 + k * 0.066
    const y = 1.204 + k * 0.047
    m.patch('lamp', [
      [side(z, y, 0.03), side(z + 0.017, y, 0.038), side(z + 0.03, y, 0.031)],
      [side(z - 0.025, y - 0.071, 0.03), side(z - 0.017, y - 0.071, 0.036), side(z - 0.006, y - 0.071, 0.031)]
    ])
  }
  if (!fine) return
  const rail = range(6).map(t => {
    const y = 0.904 + 0.162 * t
    const z = 1.839 + 0.314 * t
    return [side(z, y, 0.028), side(z, y + 0.015, 0.032), side(z, y + 0.036, 0.026)]
  })
  m.patch('trim', rail, alloy)
  for (const [z, y] of [
    [1.661, 1.092],
    [1.923, 1.301],
    [2.067, 0.984]
  ]) {
    const bolt = (r, d) => range(7, 0, tau).map(a => side(z + r * Math.sin(a), y + r * Math.cos(a), d))
    m.patch('trim', [bolt(0.011, 0.024), bolt(0.009, 0.032), bolt(0.003, 0.032)], steel)
    fan(m, 'trim', bolt(0.003, 0.032), side(z, y, 0.031), black)
  }
}

export function kit(m, aero, fine) {
  for (const s of [-1, 1]) {
    if (aero === 'sport') sport(m, s, fine)
    if (aero === 'fin') fins(m, s, fine)
  }
}
