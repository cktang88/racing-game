// Sirena R. The tail is one smoked shelf folded round each shoulder.
// A high gull-shaped light follows its upper edge. Separate optics and
// satin letters sit underneath, framed by the rolled metal of the deck.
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
  banks: [0.601, 0.771],
  y: 0.346,
  z: 2.311,
  width: 1.032,
  height: 1.032,
  plate: [0.544, 2.281],
  glow: [0.857, 2.33]
}

const turn = x => smoothstep(x, 0.688, 1.003)
const face = x => 2.301 + 0.019 * x * x - 0.032 * turn(x)
const fold = x => smoothstep(x, 0.278, 0.676)
const upper = x => 0.991 - 0.105 * fold(x) + 0.027 * turn(x) - 0.018 * smoothstep(x, 0.9, 0.979)
const lower = x =>
  0.733 - 0.042 * smoothstep(x, 0.354, 0.671) + 0.041 * turn(x) + 0.04 * smoothstep(x, 0.889, 0.98)

function brake(m, s, fine) {
  const path = [...range(fine ? 19 : 9, 0, 0.729), ...range(fine ? 12 : 6, 0.754, 0.974)]
  const seat = (x, h, z) => [s * x, h, face(x) + z]
  const land = (x, u, d) => seat(x, mix(lower(x), upper(x), u), d)
  // Ground the dark shelf in the rolled return at each side of the car.
  const panel = path.map(x => [
    land(x, -0.045, -0.041),
    land(x, -0.021, -0.009),
    land(x, 0, 0.003),
    land(x, 0.12, 0.004),
    land(x, 0.413, 0.006),
    land(x, 0.787, 0.005),
    land(x, 1, 0.001),
    land(x, 1.051, -0.049)
  ])
  m.patch('glass', panel)
  const edge = panel.at(-1)
  m.patch('trim', [edge, edge.map(([x, y, z]) => [x + s * 0.008, y, z - 0.043])], deep)
  if (fine) {
    m.patch(
      'trim',
      path.map(x => [land(x, 0.021, 0.005), land(x, 0.041, 0.008), land(x, 0.051, 0.006)]),
      steel
    )
    m.patch(
      'trim',
      path.map(x => [land(x, 1.001, 0.001), land(x, 1.014, 0.002), land(x, 1.029, -0.021)]),
      deep
    )
  }
  // The centre guide is thin. It fattens over the outer reflectors.
  const rail = path.slice(0, -1)
  const guide = (x, u, d) => {
    const shoulder = fold(x)
    const width = 0.014 + 0.006 * shoulder
    return seat(x, upper(x) - 0.039 + width * u, d)
  }
  m.patch(
    'trim',
    rail.map(x => [
      guide(x, -1.91, 0.006),
      guide(x, -1.45, 0.019),
      guide(x, 1.39, 0.019),
      guide(x, 1.88, 0.007)
    ]),
    burgundy
  )
  const guideWidth = fine ? [-1, -0.54, 0, 0.54, 1] : [-1, 0, 1]
  m.patch(
    'lamp',
    rail.map(x => guideWidth.map(u => guide(x, u, 0.026 - 0.003 * u * u)))
  )
  if (fine) {
    m.patch(
      'trim',
      rail.map(x => [guide(x, -1.31, 0.02), guide(x, -1.094, 0.022)]),
      0xd31a0e
    )
    m.patch(
      'trim',
      rail.map(x => [guide(x, 1.597, 0.013), guide(x, 1.767, 0.012)]),
      alloy
    )
  }
  // Six swept cuts in the ruby bar below the guide. The bright blades
  // continue to light up at the same time as the centre stop.
  for (const [i, x] of range(5, 0.581, 0.871).entries()) {
    const cut = (t, u, d) => {
      const w = 0.039 + 0.011 * sin((PI * i) / 5)
      const a = x + w * t + 0.031 * u
      const y = mix(lower(a) + 0.022, upper(a) - 0.081, u) + 0.006 * (t - 0.5)
      return seat(a, y, d)
    }
    const rise = fine ? [0, 0.125, 0.498, 0.861, 1] : [0, 1]
    m.patch(
      'trim',
      rise.map(u => [cut(-0.053, u, 0.007), cut(0.157, u, 0.021), cut(0.808, u, 0.021), cut(1.11, u, 0.007)]),
      burgundy
    )
    m.patch(
      'lamp',
      rise.map(u => [-1, 0, 1].map(t => cut(0.49 + 0.276 * t, u, 0.027 - 0.004 * t * t)))
    )
    if (fine) {
      m.patch(
        'trim',
        rise.map(u => [cut(0.824, u, 0.022), cut(0.936, u, 0.019), cut(1.021, u, 0.011)]),
        0xd31a0e
      )
      for (const u of [0.184, 0.397, 0.614, 0.837]) {
        m.patch(
          'trim',
          [0.132, 0.885].map(t => [cut(t, u, 0.028), cut(t, u + 0.021, 0.029)]),
          0xd31a0e
        )
      }
    }
  }
  if (fine) {
    // Clear glass reversing slits in the black recess.
    const reverse = range(7, 0.396, 0.534)
    const at = (x, h, d) => seat(x, lower(x) + 0.043 + h, d)
    m.patch(
      'trim',
      reverse.map(x => [
        at(x, -0.019, 0.006),
        at(x, -0.013, 0.018),
        at(x, 0.013, 0.018),
        at(x, 0.017, 0.006)
      ]),
      steel
    )
    m.patch(
      'trim',
      reverse.map(x => [at(x, -0.008, 0.021), at(x, 0.009, 0.021)]),
      0xcbd3d7
    )
    for (const x of reverse.slice(1, -1)) {
      m.patch(
        'trim',
        [-0.008, 0.009].map(h => [at(x, h, 0.022), at(x + 0.002, h, 0.022)]),
        alloy
      )
    }
  }
  // One compound lens over the running light and the inset slats.
  m.patch(
    'canopy',
    path.map(x => [
      land(x, 0.058, 0.036),
      land(x, 0.377, 0.043),
      land(x, 0.809, 0.041),
      land(x, 0.986, 0.034)
    ]),
    lensTint
  )
}

// Individually stamped chrome letters follow the curve of the rear panel.
// Each point is given on a common 10 × 12 grid in the rear elevation.
function lettering(m, fine) {
  const glyphs = [
    [
      [
        [10, 12],
        [2, 12],
        [0, 10],
        [0, 8],
        [2, 6],
        [8, 6],
        [10, 4],
        [10, 2],
        [8, 0],
        [0, 0]
      ]
    ],
    [
      [
        [5, 0],
        [5, 12]
      ]
    ],
    [
      [
        [0, 0],
        [0, 12],
        [8, 12],
        [10, 10],
        [10, 7],
        [8, 5],
        [0, 5]
      ],
      [
        [5, 5],
        [10, 0]
      ]
    ],
    [
      [
        [10, 12],
        [0, 12],
        [0, 0],
        [10, 0]
      ],
      [
        [0, 6],
        [8, 6]
      ]
    ],
    [
      [
        [0, 0],
        [0, 12],
        [10, 0],
        [10, 12]
      ]
    ],
    [
      [
        [0, 0],
        [5, 12],
        [10, 0]
      ],
      [
        [2, 4],
        [8, 4]
      ]
    ]
  ]
  glyphs.forEach((letter, i) => {
    for (const line of letter) {
      const path = line.map(([u, v], j) => {
        const a = line[Math.max(0, j - 1)]
        const b = line[Math.min(line.length - 1, j + 1)]
        const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
        const x = (i - 2.5) * 0.099 + (u - 5) * 0.005,
          y = 0.798 + 0.0046 * v
        const p = (h, d) => [x - h * sin(angle), y + h * cos(angle), face(Math.abs(x)) + d]
        return fine
          ? [p(-0.006, 0.006), p(-0.004, 0.017), p(0.003, 0.019), p(0.006, 0.008)]
          : [p(-0.005, 0.014), p(0.005, 0.016)]
      })
      m.patch('trim', path, silver)
    }
  })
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
  const xs = [...range(fine ? 25 : 12, 0, 0.907), ...range(fine ? 9 : 5, 0.932, row.w)]
  const section = x => {
    const corner = turn(x),
      edge = smoothstep(x, 0.966, row.w)
    const recess = 1 - smoothstep(x, 0.254, 0.406)
    const seat = smoothstep(x, 0.348, 0.527) * (1 - smoothstep(x, 0.851, 0.957))
    const p = (h, d) => {
      const roll = edge * (1 - smoothstep(h, 0.184, 0.591))
      return [s * (x - 0.063 * roll), h, face(x) + d * (1 - edge) - 0.001 * edge + 0.016 * roll]
    }
    const lip = mix(
      1.058 - 0.094 * fold(x) + 0.015 * corner - 0.053 * smoothstep(x, 0.844, 0.981),
      0.751,
      edge
    )
    const h = mix(upper(x), 0.696, edge)
    const l = mix(lower(x), 0.644, edge)
    const foot = 0.422 + 0.103 * (1 - recess) - 0.038 * corner
    return [
      p(lip, 0.018),
      p(mix(lip, h, 0.219), 0.027),
      p(mix(lip, h, 0.527), 0.024),
      p(mix(lip, h, 0.887), 0.001),
      p(h - 0.007, -0.027),
      p(l + 0.026, -0.03),
      p(l - 0.005, -0.01),
      p(l - 0.024, 0.012 - 0.011 * recess),
      p(mix(l, foot, 0.342), 0.035 - 0.071 * recess),
      p(mix(l, foot, 0.579), 0.043 - 0.085 * recess),
      p(mix(l, foot, 0.883), 0.033 - 0.077 * recess),
      p(foot, 0.023 - 0.071 * recess),
      p(foot - 0.022, 0.004 - 0.077 * recess - 0.031 * seat),
      p(foot - 0.055, -0.058 - 0.005 * recess - 0.056 * seat),
      p(0.356, -0.067 - 0.068 * seat),
      p(0.27, -0.106 - 0.024 * seat),
      p(0.166, -0.112)
    ]
  }
  const sections = xs.map(section),
    waist = 11
  const paint = m.batches.get('paint')
  const bumper = paint.points.length / 3
  m.patch(
    'paint',
    sections.map(r => r.slice(0, waist + 1)),
    carbon,
    true
  )
  m.patch(
    'weave',
    sections.map(r => r.slice(waist))
  )
  const roof = deckRail(row, fine)
  const span = m.bridge(
    roof,
    sections.map(r => r[0])
  )
  // Let reflections continue around the shoulders, but preserve the
  // sharp highlight on the rolled lip directly above the brake light.
  const end = key => {
    const { offset, width, height } = paint.lofts.find(l => l[key] === s)
    return offset + width * (height - 1)
  }
  const deck = end('deck'),
    door = end('door')
  for (let j = 0; j < roof.length; j++) m.stitch(deck + j, span + j)
  for (let j = 0; j < sections.length; j++) {
    if (xs[j] > 0.894) m.stitch(bumper + j * (waist + 1), span + roof.length + j)
  }
  // Use the exact door seam vertices to zip the side to the aperture.
  const cap = sections.at(-1)
  const seam = range(fine ? 7 : 4).map(t => doorPoint(row, t))
  const joint = seam.findIndex(p => p[1] <= cap[waist][1])
  const flank = m.bridge(cap.slice(0, waist + 1), seam.slice(0, joint + 1), p => -p[1])
  for (let i = 0; i <= waist; i++) m.stitch(bumper + (sections.length - 1) * (waist + 1) + i, flank + i)
  for (let i = 0; i <= joint; i++) m.stitch(door + i, flank + waist + 1 + i)
  const edge = [[cap[waist], seam[joint]]]
  let i = waist,
    j = joint
  while (i < cap.length - 1 || j < seam.length - 1) {
    if (j === seam.length - 1 || (i < cap.length - 1 && cap[i + 1][1] > seam[j + 1][1])) i++
    else j++
    edge.push([cap[i], seam[j]])
  }
  m.patch('weave', edge)
  for (const band of m.stripes) {
    m.patch(
      'stock',
      [band.map(x => [s * x, 1.048 - 0.016 * x, 2.254])].concat(
        [0, 1, 2, 3].map(i =>
          band.map(x => {
            const [u, y, z] = section(x)[i]
            return [u, y + 0.003 * (1 - smoothstep(i, 0, 2)), z + 0.005]
          })
        )
      )
    )
  }
  const line = range(fine ? 11 : 4, 0.502, 0.897)
  const reflector = (x, h, d) => [
    s * x,
    0.554 -
      0.025 * turn(x) +
      0.023 * smoothstep(x, 0.802, 0.911) +
      h * (1 - 0.87 * smoothstep(x, 0.829, 0.889)),
    face(x) + d
  ]
  m.patch(
    'trim',
    line.map(x => [
      reflector(x, -0.032, -0.023),
      reflector(x, -0.008, 0.031),
      reflector(x, 0.013, 0.042),
      reflector(x, 0.028, 0.031)
    ]),
    deep
  )
  m.patch(
    'trim',
    line.map(x => [reflector(x, -0.006, 0.038), reflector(x, 0.01, 0.045)]),
    0xb32e1d
  )
  if (fine)
    m.patch(
      'trim',
      line.map(x => [reflector(x, 0.007, 0.045), reflector(x, 0.011, 0.045)]),
      0xd31a0e
    )
  brake(m, s, fine)
  plate(m, s, fine)
  if (s > 0) lettering(m, fine)
}

// Final-space exhaust tips align with the in-game hot jets and their wet
// road proxies. A rolled lip catches light around an otherwise dark bore.
function tips(m, s, fine) {
  const n = fine ? 36 : 12
  const r = 0.0736
  const ring = range(n, 0, tau)
  for (const center of outlet.banks) {
    const port = (w, d) =>
      ring.map(a => [s * (center + w * r * cos(a)), outlet.y + w * r * sin(a), outlet.z + d - 0.011 * sin(a)])
    m.patch('trim', [port(0.932, -0.158), port(1.021, -0.061), port(1.034, -0.017)], 0x23252b)
    m.patch('trim', [port(1.034, -0.017), port(1.017, -0.003), port(0.985, 0), port(0.902, -0.005)], silver)
    m.patch('trim', [port(0.902, -0.005), port(0.889, -0.025), port(0.839, -0.113), port(0, -0.118)], black)
    if (fine) {
      m.patch('trim', [port(1.036, -0.047), port(1.039, -0.037)], 0x896760)
      m.patch('trim', [port(1.039, -0.037), port(1.039, -0.029)], steel)
      m.patch('trim', [port(1.039, -0.029), port(1.034, -0.017)], steel)
      m.patch('trim', [port(0.887, -0.022), port(0.885, -0.031)], carbon)
    }
  }
}
export function apron(m, fine) {
  for (const s of [-1, 1]) {
    tips(m, s, fine)
    // Each pair of pipes floats in a rolled trapezoidal opening. The
    // shield follows the body back around the corner behind the tips.
    const frame = loft(
      [
        [0.489, 0.353],
        [0.509, 0.431],
        [0.552, 0.46],
        [0.639, 0.464],
        [0.794, 0.458],
        [0.87, 0.427],
        [0.889, 0.391],
        [0.881, 0.313],
        [0.865, 0.27],
        [0.825, 0.233],
        [0.731, 0.227],
        [0.608, 0.232],
        [0.533, 0.248],
        [0.5, 0.274],
        [0.489, 0.353]
      ],
      fine ? 2 : 1
    )
    const ring = (w, d) =>
      frame.map(([x, h]) => {
        const a = mix(0.687, x, w)
        return [s * a, mix(outlet.y, h, w), 2.298 - 0.058 * smoothstep(a, 0.671, 0.909) + d]
      })
    m.patch(
      'trim',
      [ring(1.243, -0.141), ring(1.127, -0.026), ring(0.981, -0.009), ring(0.958, -0.127), ring(0, -0.127)],
      black
    )
    m.patch(
      'weave',
      [ring(1.251, -0.109), ring(1.156, -0.019), ring(1.063, 0.003), ring(0.981, -0.009)],
      carbon
    )
    m.patch('trim', [ring(1.089, -0.002), ring(1.053, 0.006), ring(0.993, 0.001), ring(0.969, -0.028)], steel)
    if (fine) m.patch('trim', [ring(1.072, 0.004), ring(1.036, 0.008)], alloy)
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
    // Return under both banks and close into the centre diffuser.
    const skirt = range(fine ? 12 : 5, 0.38, 0.891).map(x => {
      const flare = smoothstep(x, 0.381, 0.601),
        roll = smoothstep(x, 0.719, 0.891)
      const p = (h, z) => [s * x, h + 0.018 * roll - 0.009 * flare, z - 0.038 * flare - 0.081 * roll]
      return [
        p(0.243, 2.19),
        p(0.235, 2.274),
        p(0.201, 2.298),
        p(0.167, 2.287),
        p(0.146, 2.264),
        p(0.157, 2.141)
      ]
    })
    m.patch('weave', skirt)
    if (fine) {
      m.patch(
        'trim',
        skirt.map(r => r.slice(2, 4).map(([x, y, z]) => [x, y + 0.003, z + 0.002])),
        deep
      )
    }
    const scoop = range(fine ? 17 : 6, 0, 0.521).map(x => {
      const end = smoothstep(x, 0.263, 0.521)
      const p = (h, z) => [
        s * x,
        h + 0.027 * end + clearance(x) * (1 - smoothstep(h, 0.151, 0.265)),
        z - 0.027 * end
      ]
      return [
        p(0.369, 2.212),
        p(0.341, 2.263),
        p(0.277, 2.275),
        p(0.168, 2.328),
        p(0.151, 2.326),
        p(0.143, 2.269)
      ]
    })
    m.patch('weave', scoop)
    if (fine) {
      m.patch(
        'trim',
        scoop.map(r => r.slice(3, 5).map(([x, y, z]) => [x, y, z + 0.001])),
        steel
      )
      // Low cooling fins and a small red rain reflector.
      for (const h of [0.245, 0.269, 0.293, 0.317]) {
        const z = 2.315 - 0.257 * (h - 0.2)
        m.patch(
          'trim',
          [0.039, 0.213, 0.441].map(x => [
            [s * x, h, z - 0.021],
            [s * x, h + 0.005, z],
            [s * x, h + 0.009, z - 0.002]
          ]),
          deep
        )
      }
      const line = range(4, 0, 0.113)
      const rain = (x, h, d) => [s * x, 0.337 + 0.019 * smoothstep(x, 0.066, 0.113) + h, 2.289 + d]
      m.patch(
        'trim',
        line.map(x => [
          rain(x, -0.026, -0.019),
          rain(x, -0.018, 0.011),
          rain(x, 0.018, 0.013),
          rain(x, 0.026, -0.053)
        ]),
        black
      )
      m.patch(
        'trim',
        line.map(x => [rain(x, -0.011, 0.014), rain(x, 0.011, 0.015)]),
        0xd31a0e
      )
    }
    for (const x of [0.157, 0.366, 0.875]) {
      const corner = smoothstep(x, 0.658, 0.912)
      const p = (u, y, z) => [
        s * (x + u),
        y + 0.023 * corner + clearance(x) * (1 - smoothstep(y, 0.15, 0.238)),
        z - 0.145 * corner
      ]
      const fin = [
        p(0, 0.134, 1.765),
        p(0, 0.094, 1.983),
        p(0, 0.107, 2.279),
        p(0, 0.124, 2.35),
        p(0, 0.187, 2.356),
        p(0, 0.376, 2.268),
        p(0, 0.324, 2.143)
      ]
      m.solid('weave', fin, [s * 0.027, 0, 0])
      if (fine)
        m.patch(
          'trim',
          [0.003, 0.024].map(u => [
            p(u, 0.107, 2.28),
            p(u, 0.124, 2.351),
            p(u, 0.188, 2.357),
            p(u, 0.376, 2.269)
          ]),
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
