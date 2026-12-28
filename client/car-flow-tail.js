// The tail has two guide blades behind each smoked cover. Trim returns
// into the quarter-panel extractors above a central four-port exhaust.
import { MathUtils } from 'three'
import {
  lensTint,
  black,
  carbon,
  deep,
  deckRail,
  doorPoint,
  loft,
  mix,
  range,
  silver,
  steel,
  tau
} from './car-curves.js'
const { smoothstep } = MathUtils
const { sin, cos, PI } = Math
const burgundy = 0x530b17,
  alloy = 0x91a1b2

export const outlet = {
  banks: [0.08, 0.24],
  y: 0.356,
  z: 2.352,
  width: 1.032,
  height: 1.032,
  plate: [0.557, 2.277],
  glow: [0.797, 2.351]
}

const turn = x => smoothstep(x, 0.707, 1.003)
const face = x => 2.305 + 0.018 * x - 0.047 * turn(x)

function brake(m, s, fine) {
  // Each red guide wraps back beneath its own polished upper reflector.
  for (const out of [false, true]) {
    const a = out ? 0.63 : 0.324
    const width = out ? 0.276 : 0.263
    const p = (t, u, d = 0) => {
      const x = a + t * width - 0.061 * (u - 0.5) + 0.006 * sin(PI * t)
      const y = 0.714 + 0.163 * u + 0.024 * t + (out ? 0.024 : 0) - 0.021 * turn(x)
      return [s * x, y, face(x) + d]
    }
    const surround = [
      [0.092, 0.063],
      [0.036, 0.128],
      [0.02, 0.226],
      [0.004, 0.875],
      [0.031, 0.966],
      [0.102, 0.986],
      [0.901, 0.99],
      [0.961, 0.961],
      [0.99, 0.885],
      [0.982, 0.215],
      [0.94, 0.119],
      [0.876, 0.061],
      [0.092, 0.063]
    ]
    const cover = fine ? surround : surround.filter((_, i) => [0, 2, 3, 5, 6, 8, 9, 10, 11, 12].includes(i))
    const ring = (w, z) => cover.map(([t, v]) => p(mix(0.5, t, w), mix(0.5, v, w), z))
    m.patch('glass', [
      ring(1.118, -0.032),
      ring(1.084, 0.008),
      ring(0.966, 0.019),
      ring(0.874, 0.011),
      ring(0, 0.004)
    ])
    m.patch('trim', [ring(0.936, 0.014), ring(0.81, 0.016), ring(0, 0.012)], burgundy)
    const path = [
      [0.087, 0.753, -0.032, 0.009],
      [0.09, 0.358, -0.059, 0.007],
      [0.133, 0.22, -0.063, -0.037],
      [0.249, 0.174, 0, -0.088],
      [0.772, 0.174, 0, -0.088],
      [0.882, 0.245, 0.067, -0.043],
      [0.92, 0.361, 0.065, -0.002],
      [0.921, 0.752, 0.059, 0.014],
      [0.898, 0.851, 0.056, 0.064],
      [0.807, 0.886, 0.015, 0.074],
      [0.293, 0.886, 0, 0.039]
    ]
    const guide = (t, v, tx, ty, u, d) => p(t + tx * u * 0.91, v + ty * u * 0.923, d)
    if (fine) {
      m.patch('trim', [ring(1.072, 0.012), ring(1.052, 0.013)], steel)
      m.patch('trim', [ring(1.023, 0.016), ring(0.994, 0.018)], deep)
    }
    if (fine)
      m.patch(
        'trim',
        path.map(q => [-1.38, 1.38].map(u => guide(...q, u, 0.02))),
        0xd31a0e
      )
    m.patch(
      'lamp',
      path.map(q =>
        (fine ? [-1, -0.632, 0, 0.631, 1] : [-1, 0, 1]).map(u => guide(...q, u, 0.026 - 0.001 * u * u))
      )
    )
    if (fine) {
      for (const t of range(10, 0.231, 0.761)) {
        m.patch(
          'trim',
          [0.469, 0.738].map(v => [p(t, v, 0.014), p(t + 0.029, v, 0.024), p(t + 0.052, v, 0.014)]),
          t > 0.6 ? 0xd31a0e : steel
        )
      }
      const rail = range(7, 0.199, 0.799)
      m.patch(
        'trim',
        rail.map(t => [p(t, 0.347, 0.015), p(t, 0.374, 0.024), p(t, 0.421, 0.023), p(t, 0.438, 0.016)]),
        silver
      )
      m.patch(
        'trim',
        rail.map(t => [p(t, 0.388, 0.023), p(t, 0.407, 0.024)]),
        0xcbd3d7
      )
    }
    m.patch('canopy', [ring(0.996, 0.033), ring(0.735, 0.037), ring(0, 0.039)], lensTint)
  }
  // A recessed, louvered cooling channel wraps around the outer blade.
  const vent = (t, u, d = 0) => {
    const x = mix(0.774 + 0.122 * t, 0.959 - 0.028 * t, u)
    const y = mix(0.772 - 0.148 * t, 0.874 - 0.252 * t, u)
    return [s * x, y, face(x) + d + 0.023 * t]
  }
  const path = range(fine ? 9 : 3)
  m.patch(
    'glass',
    path.map(t => [vent(t, 0), vent(t, 0.487), vent(t, 1)])
  )
  m.patch(
    'trim',
    path.map(t => [vent(t, 1, 0), vent(t, 1.046, 0.007), vent(t, 1.093, -0.024)]),
    deep
  )
  if (fine) {
    for (const u of [0, 1])
      m.patch(
        'trim',
        path.map(t => [vent(t, u, 0.003), vent(t, u + (u ? 0.024 : -0.047), 0.005)]),
        carbon
      )
    for (const t of range(4, 0.18, 0.798))
      m.patch(
        'trim',
        [0.067, 0.574, 0.961].map(u => [
          vent(t, u, 0.003),
          vent(t + 0.043, u, 0.009),
          vent(t + 0.053, u, 0.002)
        ]),
        steel
      )
  }
}

function crest(m, s, fine) {
  const a = (x, y, d) => [s * 0.84 * x, 0.807 + y * 0.84, face(0.84 * x) + d * 0.79]
  const guide = [
    [0, -0.065, 0.014],
    [0.041, -0.018, 0.055],
    [0.106, 0.014, 0.071],
    [0.167, 0.039, 0.051]
  ]
  m.patch(
    'trim',
    guide.map(([x, lo, hi]) => [
      a(x, lo, -0.009),
      a(x, lo, 0.026),
      a(x, 0.5 * (lo + hi), 0.032),
      a(x, hi, 0.021),
      a(x, hi, -0.008)
    ]),
    silver
  )
  m.patch(
    'trim',
    guide.map(([x, lo, hi]) => [a(x, 0.712 * lo + 0.288 * hi, 0.035), a(x, 0.772 * hi + 0.228 * lo, 0.035)]),
    s > 0 ? deep : 0xd31a0e
  )
  if (fine) {
    const stops = [
      [0, 0.01],
      [0.015, 0.022],
      [0.048, 0.049],
      [0.078, 0.059]
    ]
    m.patch(
      'trim',
      stops.map(([x, y]) => [a(x, y + 0.018, 0.021), a(x, y + 0.026, 0.023)]),
      silver
    )
  }
}
function plate(m, s, fine) {
  const [h, z] = outlet.plate
  const path = loft(
    [
      [0, 0.083],
      [0.168, 0.083],
      [0.212, 0.081],
      [0.229, 0.072],
      [0.235, 0.05],
      [0.235, 0]
    ],
    fine ? 2 : 1
  )
  for (const k of [-1, 1]) {
    const ring = (w, d) => path.map(([x, y]) => [s * x * w, h + y * w * k, z + d])
    m.patch(
      'trim',
      [ring(1.119, -0.047), ring(1.048, -0.009), ring(1.015, 0.007), ring(0.943, 0.007), ring(0.893, -0.006)],
      deep
    )
    if (fine) m.patch('trim', [ring(1.021, 0.009), ring(0.993, 0.009)], alloy)
  }
  if (fine) {
    const edge = [0.042, 0.119].map(x => [
      [s * x, h + 0.08, z + 0.012],
      [s * x, h + 0.088, z + 0.017],
      [s * x, h + 0.092, z + 0.006]
    ])
    m.patch('trim', edge, 0xcbd3d7)
    const lens = (r, d) =>
      range(10, 0.5 * PI, 1.5 * PI).map(a => [s * r * cos(a), h + 0.1 + r * sin(a), z + d])
    m.patch('glass', [lens(0.018, -0.004), lens(0.014, 0.018), lens(0.012, 0.021), lens(0, 0.018)])
    m.patch('trim', [lens(0.005, 0.019), lens(0.004, 0.022), lens(0, 0.023)], 0x85abbd)
  }
}

export function tail(m, s, fine, row) {
  const xs = [...range(fine ? 22 : 10, 0, 0.876), ...range(fine ? 9 : 4, 0.888, row.w)]
  const sections = xs.map(x => {
    const corner = turn(x),
      recess = 1 - smoothstep(x, 0.303, 0.388)
    const z = face(x)
    const arc = smoothstep(x, 0.914, row.w)
    const p = (h, d) => {
      const roll = arc * (1 - smoothstep(h, 0.19, 0.599))
      return [s * (x - 0.054 * roll), h, z + d * (1 - arc) - 0.002 * arc + 0.017 * roll]
    }
    return [
      p(1.003 - 0.281 * arc, -0.009),
      p(0.982 - 0.27 * arc, 0.006),
      p(0.962 - 0.262 * arc, 0.004),
      p(0.936 - 0.246 * arc, -0.017),
      p(0.908 - 0.231 * arc, -0.027),
      p(0.718 - 0.064 * corner, -0.024),
      p(0.672 - 0.05 * corner, -0.007 - 0.03 * recess),
      p(0.639 - 0.04 * corner, 0.013 - 0.092 * recess),
      p(0.602 - 0.028 * corner, 0.028 - 0.102 * recess),
      p(0.574 - 0.016 * corner, 0.027 - 0.093 * recess),
      p(0.511 - 0.014 * corner, 0.019 - 0.106 * recess),
      p(0.372 + 0.007 * corner, -0.002 - 0.089 * recess),
      p(0.283 + 0.016 * corner, -0.045 - 0.077 * recess),
      p(0.168, -0.09 - 0.043 * recess)
    ]
  })
  m.patch(
    'paint',
    sections.map(r => r.slice(0, 10))
  )
  m.patch(
    'weave',
    sections.map(r => r.slice(9))
  )
  m.bridge(
    deckRail(row, fine),
    sections.map(r => r[0])
  )
  // Zip the last section to the door rail in descending height order.
  // Both borders use the exact same points as the neighbouring panels.
  const cap = sections.at(-1)
  const seam = range(fine ? 7 : 4).map(t => doorPoint(row, t))
  let i = 0,
    j = 0
  const edge = [[cap[i], seam[j]]]
  let join
  while (i < cap.length - 1 || j < seam.length - 1) {
    if (j === seam.length - 1 || (i < cap.length - 1 && cap[i + 1][1] > seam[j + 1][1])) i++
    else j++
    if (i === 9) join = edge.length
    edge.push([cap[i], seam[j]])
  }
  m.patch('paint', edge.slice(0, join + 1))
  m.patch('weave', edge.slice(join))
  for (const [a, b] of m.stripes) {
    m.patch(
      'stock',
      [[a, b].map(x => [s * x, 1.011 - 0.016 * x, 2.255])].concat(
        [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i =>
          [a, b].map(x => {
            const [_, y, z] = sections[0][i]
            return [s * x, y + 0.003 * (1 - smoothstep(i, 0, 2)), z + 0.007 + 0.018 * x]
          })
        )
      )
    )
  }
  if (fine) {
    const seam = loft(
      [
        [0.235, 0.947, 0],
        [0.242, 0.823, -0.013],
        [0.254, 0.732, -0.017],
        [0.282, 0.7, -0.008],
        [0.386, 0.691, -0.007],
        [0.619, 0.694, -0.009],
        [0.798, 0.695, -0.009]
      ],
      4
    )
    m.patch(
      'trim',
      seam.map(([x, y, d]) => [-0.002, 0.003].map(w => [s * (x + w), y - w, face(x) + d])),
      deep
    )
  }
  const cooling = range(fine ? 6 : 2).map(t => {
    const edge = 0.911 - 0.046 * t
    const point = (u, d) => [s * (edge + 0.08 * u), 0.508 - 0.246 * t + 0.043 * u, face(edge) + d - 0.03 * t]
    return [
      point(-0.882, 0.015),
      point(-0.711, 0.031),
      point(-0.492, 0.027),
      point(0.441, 0.021),
      point(0.714, 0.026),
      point(0.819, -0.033)
    ]
  })
  m.patch('trim', cooling, deep)
  if (fine)
    for (const t of range(8, 0.109, 0.944)) {
      const x = 0.908 - 0.044 * t
      const blade = (u, d) => [
        s * (x + u),
        0.508 - 0.246 * t + u * 0.43 + d * 0.37,
        face(x) + 0.034 - 0.029 * t + d
      ]
      m.patch(
        'trim',
        [-0.041, 0.031].map(u => [blade(u, -0.012), blade(u, 0.01), blade(u, 0.016)]),
        steel
      )
    }
  const line = range(fine ? 12 : 5, 0.392, 0.839)
  const reflector = (x, d, up) => [s * x, 0.518 - 0.031 * turn(x) + up, face(x) + d]
  m.patch(
    'trim',
    line.map(x => [reflector(x, 0.022, -0.024), reflector(x, 0.032, 0.003), reflector(x, 0.031, 0.031)]),
    deep
  )
  m.patch(
    'trim',
    line.map(x => [reflector(x, 0.039, 0.001), reflector(x, 0.04, 0.021)]),
    0xb32e1d
  )
  if (fine)
    m.patch(
      'trim',
      line.map(x => [reflector(x, 0.041, 0.018), reflector(x, 0.041, 0.021)]),
      0xd31a0e
    )
  brake(m, s, fine)
  plate(m, s, fine)
  crest(m, s, fine)
}

// Final-space exhaust tips align with the in-game hot jets and their wet
// road proxies. A rolled lip catches light around an otherwise dark bore.
function tips(m, s, fine) {
  const n = fine ? 28 : 12
  const r = 0.0736
  const ring = range(n, 0, tau)
  for (const center of outlet.banks) {
    const port = (w, d) =>
      ring.map(a => [s * (center + w * r * cos(a)), outlet.y + w * r * sin(a), outlet.z + d - 0.011 * sin(a)])
    m.patch('trim', [port(0.932, -0.158), port(1.021, -0.061), port(1.034, -0.017)], steel)
    m.patch('trim', [port(1.034, -0.017), port(1.017, -0.003), port(0.985, 0), port(0.902, -0.005)], silver)
    m.patch('trim', [port(0.902, -0.005), port(0.889, -0.025), port(0.839, -0.113), port(0, -0.118)], black)
    if (fine) {
      m.patch('trim', [port(1.036, -0.047), port(1.039, -0.037)], 0x896760)
      m.patch('trim', [port(1.039, -0.037), port(1.039, -0.029)], 0x85abbd)
      m.patch('trim', [port(1.039, -0.029), port(1.034, -0.017)], alloy)
      m.patch('trim', [port(0.887, -0.022), port(0.885, -0.031)], carbon)
    }
  }
}
export function apron(m, fine) {
  for (const s of [-1, 1]) {
    tips(m, s, fine)
    const frame = loft(
      [
        [0, 0.369],
        [0.228, 0.369],
        [0.331, 0.354],
        [0.356, 0.324],
        [0.358, 0.26],
        [0.343, 0.191],
        [0.321, 0.163],
        [0.271, 0.154],
        [0, 0.154]
      ],
      fine ? 3 : 1
    )
    const ring = (w, z) => frame.map(([x, y]) => [s * x * w, outlet.y + (y - 0.262) * w, z])
    m.patch(
      'trim',
      [ring(1.178, 2.195), ring(1.009, 2.309), ring(0.965, 2.316), ring(0.922, 2.234), ring(0, 2.23)],
      black
    )
    m.patch('trim', [ring(1.072, 2.279), ring(1.044, 2.31), ring(0.998, 2.32), ring(0.969, 2.317)], steel)
    // Raise the diffuser above the rear mudguard on the trike. The four
    // outlet lips stay in the same space as the hot jet emitters.
    const clearance = x => (m.trike ? 0.068 * (1 - smoothstep(x, 0.347, 0.426)) : 0)
    // Keep the outer channel inboard of the return below the belt.
    const floor = range(fine ? 15 : 6, 0, 0.905).map(x => {
      const f = smoothstep(x, 0.32, 0.568),
        end = smoothstep(x, 0.689, 0.905)
      const p = (h, d) => [
        s * x,
        h + 0.024 * f + 0.023 * end + clearance(x),
        2.275 + 0.012 * f - 0.221 * end + d
      ]
      return [
        p(0.145, -0.591),
        p(0.104, -0.246),
        p(0.121, 0.016),
        p(0.149, 0.026),
        p(0.168, -0.032),
        p(0.214, -0.11)
      ]
    })
    m.patch('weave', floor)
    if (fine)
      m.patch(
        'trim',
        floor.map(r => r.slice(2, 4).map(([x, y, z]) => [x, y - 0.001, z + 0.002])),
        carbon
      )
    const scoop = range(fine ? 17 : 6, 0, 0.408).map(x => {
      const end = smoothstep(x, 0.239, 0.408)
      const p = (y, z) => [
        s * x,
        y + 0.006 * end + clearance(x) * (1 - smoothstep(y, 0.151, 0.265)),
        z - 0.022 * end
      ]
      return [
        p(0.235, 2.214),
        p(0.209, 2.279),
        p(0.197, 2.294),
        p(0.159, 2.309),
        p(0.151, 2.301),
        p(0.123, 2.264)
      ]
    })
    m.patch('weave', scoop)
    if (fine && !m.trike)
      for (const y of [0.177, 0.194]) {
        m.patch(
          'trim',
          range(16, 0, 0.294).map(x => [
            [s * x, y, 2.303],
            [s * x, y + 0.005, 2.305]
          ]),
          deep
        )
      }
    for (const x of [0.391, 0.522, 0.692, 0.851]) {
      const corner = smoothstep(x, 0.658, 0.912)
      const p = (u, y, z) => [s * (x + u), y + 0.024 * corner, z - 0.135 * corner]
      const fin = [
        p(0, 0.157, 1.762),
        p(0, 0.107, 1.983),
        p(0, 0.104, 2.278),
        p(0, 0.13, 2.338),
        p(0, 0.316, 2.27),
        p(0, 0.307, 2.143)
      ]
      m.solid('weave', fin, [s * 0.022, 0, 0])
      if (fine)
        m.patch(
          'trim',
          [0, 0.022].map(u => [p(u, 0.105, 2.279), p(u, 0.13, 2.34), p(u, 0.315, 2.273)]),
          steel
        )
    }
    // A low return joins the wheel opening to the swept lower valance.
    const lip = loft(
      [
        [0.985, 0.159, 1.796],
        [1.018, 0.145, 1.856],
        [1.004, 0.141, 1.963],
        [0.98, 0.137, 2.068],
        [0.949, 0.135, 2.135],
        [0.91, 0.133, 2.183],
        [0.848, 0.134, 2.217],
        [0.807, 0.148, 2.225]
      ],
      fine ? 2 : 1
    ).map(([x, y, z]) => {
      const t = smoothstep(z, 2.082, 2.224)
      const p = (w, h) => [s * (x - w * (1 - 0.8 * t)), y + h, z - 0.85 * t * w]
      return [
        p(0.086, 0.018),
        p(0.019, 0),
        p(0, 0.006),
        p(-0.002, 0.024),
        p(0.011, 0.042),
        p(0.096, 0.065),
        p(0.086, 0.018)
      ]
    })
    m.patch(
      'weave',
      lip.map(r => r.slice(0, 4))
    )
    m.patch(
      'trim',
      lip.map(r => r.slice(3, 6)),
      deep
    )
    m.patch(
      'weave',
      lip.map(r => r.slice(5))
    )
    for (const end of [lip[0], lip.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], deep)
  }
}
