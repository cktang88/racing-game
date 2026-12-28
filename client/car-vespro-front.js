// Vespro GT front clip, matrix lights and radiator ducts.
import { MathUtils } from 'three'
import {
  lensTint,
  profile,
  range,
  tau,
  loft,
  mix,
  section,
  doorPoint,
  deep,
  black,
  silver,
  steel,
  carbon
} from './car-curves.js'
import { shell, blends, deck, join } from './car-vespro-shape.js'

const { smoothstep } = MathUtils
const { PI, sin, cos, abs } = Math
// Remove rectangular cells while retaining the original indices around
// the opening. Their adjoining fillets and painted seams can then use
// exactly the same positions and normals as the rest of the body.
function inset(m, offset, width, front, back, inner, outer) {
  const panel = m.batches.get('paint')
  const faces = panel.faces
  let length = 0
  for (let i = 0; i < faces.length; i += 3) {
    const k = faces[i] - offset
    if (k >= front * width && k < back * width && k % width >= inner && k % width < outer) continue
    faces[length++] = faces[i]
    faces[length++] = faces[i + 1]
    faces[length++] = faces[i + 2]
  }
  faces.length = length
}

function extraction(m, s, detailed, skin) {
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(p => p.deck === s)
  const front = skin.findLastIndex(r => r.z <= -2.081),
    back = skin.findIndex(r => r.z >= -1.482)
  inset(m, offset, width, front, back, 0, 2)
  const border = [
    ...[0, 1, 2].map(i => front * width + i),
    ...range(back - front - 1, front + 1, back).map(i => Math.round(i) * width + 2),
    ...[1, 0].map(i => back * width + i),
    ...range(back - front - 1, back - 1, front).map(i => Math.round(i) * width)
  ].map(n => offset + n)
  const shape = [
    [-2.027, 0.162, 0.185],
    [-2.016, 0.15, 0.268],
    [-1.944, 0.155, 0.34],
    [-1.895, 0.159, 0.358],
    [-1.606, 0.203, 0.382],
    [-1.561, 0.228, 0.369],
    [-1.543, 0.266, 0.321]
  ]
  const samples = skin.slice(front, back + 1).map(r => r.z)
  const remap = z => mix(shape[0][0], shape.at(-1)[0], (z - samples[0]) / (samples.at(-1) - samples[0]))
  const turn = (z, lo, v = 0) => {
    const [a, b] = profile(shape, z)
    const x = mix(a, b, lo)
    return deck(s, x, z, v)
  }
  const rim = [
    ...[0, 0.5, 1].map(t => turn(-2.027, t)),
    ...samples.slice(1).map(z => turn(remap(z), 1)),
    ...[0.5, 0].map(t => turn(-1.543, t)),
    ...samples
      .slice(0, -1)
      .reverse()
      .map(z => turn(remap(z), 0))
  ]
  const start = panel.points.length / 3
  const opening = rim.map(([x, h, z], i) => {
    const a = panel.points.slice(3 * border[i], 3 * border[i] + 3)
    const b = [x, h, z]
    const t = smoothstep(z, -1.982, -1.645)
    const seat = (f, v) => [mix(x, s * 0.251, f), h + v, mix(z, -1.77, f)]
    // Roll the opening up into a small Gurney at its back edge.
    return [
      a,
      blends(a, b, 0.581),
      seat(-0.057, 0.006 + 0.012 * t),
      seat(0, 0.003 + 0.014 * t),
      seat(0.054, -0.003 + 0.011 * t)
    ]
  })
  m.patch('paint', opening, carbon, true)
  const cols = opening[0].length
  for (let i = 0; i < border.length; i++) m.stitch(border[i], start + i * cols)
  const ramp = opening.map((a, i) => {
    const [x, h, z] = rim[i]
    const q = smoothstep(z, -2.028, -1.665)
    const floor = (k, y) => [mix(x, 0.253 * s, k), h + y - q * 0.061, mix(z, -1.775, k)]
    return [
      a.at(-1),
      floor(0.071, 0.012),
      floor(0.142, -0.031),
      floor(0.255, -0.073),
      [s * 0.252, 0.49, -1.763]
    ]
  })
  m.patch('trim', ramp, black)
  m.patch(
    'weave',
    ramp.map(r => r.slice(0, 2))
  )
  for (const z of detailed ? [-1.921, -1.838, -1.755, -1.672] : [-1.867, -1.71]) {
    m.patch(
      'trim',
      range(detailed ? 6 : 2, 0.112, 0.903).map(t => [
        turn(z - 0.022, t, -0.068),
        turn(z, t, -0.014),
        turn(z + 0.007, t, -0.013),
        turn(z + 0.012, t, -0.079)
      ]),
      carbon
    )
  }
}

function headlamp(m, s, detailed, skin) {
  const theta = range(detailed ? 48 : 20, 0, tau)
  const base = (x, r, d = 0) => [
    s * (0.744 + x + 0.01 * r),
    0.759 + 0.139 * r + 0.147 * x + d * 0.487,
    -2.143 + 0.116 * r - d * 0.882 - 0.21 * x
  ]
  const point = (t, w, d) => base(0.153 * w * cos(t), w * sin(t), d)
  // Pull the fender skin up to the lens seat. A collar laid over the
  // bonnet shows a hard line around the pod and hides the lower rim at
  // shallow angles. Retain every boundary vertex, even on distant cars.
  const panel = m.batches.get('paint')
  const { offset, width } = panel.lofts.find(p => p.deck === s)
  const end = skin.findIndex(r => r.z >= -1.575)
  const left = 2,
    right = width - 2
  const boundary = [
    ...range(right - left, left, right),
    ...range(end - 1, 1, end).map(i => i * width + right),
    ...range(right - left - 1, right - 1, left).map(k => end * width + k),
    ...range(end - 2, end - 1, 1).map(i => i * width + left),
    left
  ].map(n => offset + Math.round(n))
  inset(m, offset, width, 0, end, left, right)
  const contour = boundary.map(i => panel.points.slice(3 * i, 3 * i + 3))
  const angle = contour.map(([x, y, z]) => {
    const dx = abs(x) - 0.744
    return Math.atan2(0.78 * (y - 0.759) + 0.625 * (z + 2.143) + 0.05 * dx, dx)
  })
  for (let i = 1; i < angle.length; i++) if (angle[i] < angle[i - 1] - PI) angle[i] += tau
  // Even out the densely sampled corners before the final circular rim.
  const n = angle.length - 1
  const stops = detailed ? [0, 0.147, 0.315, 0.505, 0.684, 0.828, 0.932, 1] : [0, 0.38, 0.72, 0.9, 1]
  const collar = contour.map((a, i) => {
    const t = [-2, -1, 0, 1, 2].reduce(
      (v, j) => v + ((angle[(i + j + n) % n] + tau * Math.floor((i + j) / n)) * (3 - abs(j))) / 9,
      0
    )
    const lip = point(t, 1.024, 0.002)
    const b = blends(a, lip, 0.347)
    const across = smoothstep(abs(a[0]), 0.46, 0.74)
    b[1] = mix(a[1] + 0.017, deck(s, abs(b[0]), b[2])[1], across)
    const c = point(t, 1.127, -0.044)
    const q = smoothstep(sin(t), 0.03, 0.87)
    c[1] = mix(c[1], lip[1] + 0.027, q)
    c[2] += q * 0.092
    const rows = stops.map(u => {
      const r = blends(a, b, u),
        k = blends(b, c, u),
        v = blends(c, lip, u)
      return blends(blends(r, k, u), blends(k, v, u), u)
    })
    return [...rows, point(t, 0.976, 0.014), point(t, 0.933, 0.012)]
  })
  collar[n] = collar[0]
  const start = panel.points.length / 3
  const stride = collar[0].length
  m.patch('paint', collar, carbon, true)
  for (let i = 0; i <= n; i++) m.stitch(boundary[i], start + i * stride)
  for (let i = 1; i < stride; i++) m.stitch(start + i, start + n * stride + i)
  const strip = (kind, rings, col) =>
    m.patch(
      kind,
      theta.map(t => rings.map(([v, d]) => point(t, v, d))),
      col
    )
  strip(
    'trim',
    [
      [0.956, 0.013],
      [0.921, 0.02],
      [0.88, 0.021],
      [0.82, 0.017],
      [0.78, 0.008],
      [0, 0.01]
    ],
    black
  )
  strip(
    'trim',
    [
      [0.949, 0.016],
      [0.927, 0.023],
      [0.909, 0.022]
    ],
    silver
  )
  strip('light', [
    [0.864, 0.024],
    [0.823, 0.023],
    [0.817, 0.02]
  ])
  if (!detailed) {
    strip('glass', [
      [0.739, 0.02],
      [0, 0.043]
    ])
    return
  }
  strip(
    'trim',
    [
      [0.758, 0.01],
      [0.74, 0.022],
      [0.713, 0.02]
    ],
    steel
  )
  // A pair of matrix projectors behind a convex cover. The lower
  // field is a ribbed reflector. A short metal brow shades each cell.
  for (const y of [-1, 1]) {
    const cell = (a, r, d) => {
      const x = cos(a),
        u = sin(a)
      return base(
        0.069 * r * Math.sign(x) * abs(x) ** 0.654,
        0.293 * y + 0.231 * r * Math.sign(u) * abs(u) ** 0.653,
        d
      )
    }
    const lens = (f, rings, col) =>
      m.patch(
        f,
        range(24, 0, tau).map(a => rings.map(([r, d]) => cell(a, r, d))),
        col
      )
    lens(
      'trim',
      [
        [1.17, 0.01],
        [1.13, 0.022],
        [1.06, 0.031],
        [0.923, 0.033],
        [0.85, 0.023]
      ],
      steel
    )
    lens(
      'trim',
      [
        [1.02, 0.034],
        [0.941, 0.035]
      ],
      silver
    )
    lens('glass', [
      [0.917, 0.028],
      [0.76, 0.039],
      [0.49, 0.049],
      [0, 0.052]
    ])
    lens('light', [
      [0.492, 0.051],
      [0.315, 0.053]
    ])
    m.patch(
      'light',
      range(8, -0.034, 0.034).map(x => {
        const p = u => base(x, 0.293 * y + u, 0.054 - 0.003 * (x / 0.034) ** 2)
        return [p(-0.015), p(0.015)]
      })
    )
    m.patch(
      'trim',
      range(8, 0.19, PI - 0.19).map(a => [cell(a, 1.08, 0.034), cell(a, 0.927, 0.04), cell(a, 0.9, 0.034)]),
      0x91a1b2
    )
    for (const u of [-1, 1]) {
      const x0 = 0.089 * u
      const at = (a, r, d) => base(x0 + r * 0.015 * cos(a), y * 0.264 + r * 0.106 * sin(a), d)
      const ring = (part, outline, col) =>
        m.patch(
          part,
          range(10, 0, tau).map(a => outline.map(([r, d]) => at(a, r, d))),
          col
        )
      ring(
        'trim',
        [
          [1.285, 0.012],
          [1.14, 0.024],
          [0.888, 0.028],
          [0, 0.021]
        ],
        steel
      )
      ring('light', [
        [0.723, 0.029],
        [0.448, 0.031],
        [0, 0.032]
      ])
    }
  }
  const face = (x, t, d) => base(x, t - 0.626 + 0.066 * (x / 0.054) ** 2, d)
  m.patch(
    'trim',
    range(12, -0.058, 0.058).map(x => [
      face(x, -0.086, 0.016),
      face(x, -0.069, 0.025),
      face(x, 0.028, 0.03),
      face(x, 0.032, 0.02)
    ]),
    0x91a1b2
  )
  for (const x of range(13, -0.052, 0.052)) {
    m.patch(
      'trim',
      [x - 0.002, x + 0.002].map(x => [face(x, -0.058, 0.027), face(x, 0.022, 0.031)]),
      silver
    )
  }
  for (const a of [-0.18, PI + 0.18]) {
    m.patch(
      'trim',
      range(5, a - 0.076, a + 0.076).map(t => [
        point(t, 0.69, 0.014),
        point(t, 0.712, 0.024),
        point(t, 0.785, 0.017)
      ]),
      steel
    )
  }
  strip(
    'canopy',
    [
      [0.909, 0.024],
      [0.661, 0.05],
      [0.4, 0.062],
      [0, 0.064]
    ],
    lensTint
  )
}

export function front(m, s, detailed, skin) {
  const row = skin[0]
  const pt = (x, h, d) => [s * x, h, -2.348 + 0.032 * x * x - d - 0.051 * smoothstep(x, 0.525, 0.9)]
  const span = range(detailed ? 24 : 12, 0, 0.759)
  const rises = x => smoothstep(x, 0.411, 0.74)
  const rows = [...span, 0.781, 0.804, 0.827, 0.845, 0.861, 0.878, 0.887].map(x => {
    const a = smoothstep(x, 0.621, 0.894)
    const h = deck(s, x, -2.315)[1] - 0.012 - 0.006 * a
    const nose = smoothstep(x, 0.759, 0.9)
    const eyebrow = 0.361 + 0.058 * rises(x) - 0.074 * nose
    const low = 0.155 + 0.007 * rises(x)
    const at = (y, d, wide) =>
      pt(
        x + wide * rises(x) * (1 - nose) - 0.005 * nose * smoothstep(0.423 - y, 0, 0.277),
        y,
        mix(d, -0.009, nose)
      )
    const p = (y, d = 0) => at(y, d, 0)
    const side = 1 - smoothstep(x, 0.759, 0.794)
    return [
      p(h, -0.001 - 0.004 * a),
      p(mix(h, eyebrow, 0.169), 0.014),
      p(mix(h, eyebrow, 0.476), 0.026),
      p(mix(h, eyebrow, 0.822), 0.026),
      p(mix(h, eyebrow, 0.944), 0.018),
      p(eyebrow, 0.01 - 0.01 * side),
      at(eyebrow - 0.017, 0.006 - 0.051 * side, 0.009),
      at(low + 0.028, 0.014 - 0.059 * side, 0.051),
      at(low + 0.009, 0.015 - 0.022 * side, 0.056),
      at(low, 0.014, 0.061),
      at(0.14, 0.025, 0.059)
    ]
  })
  const start = m.batches.get('paint').points.length / 3
  m.patch('paint', rows, carbon, true)
  // One continuous rolled opening. The dark returns start on the exact
  // underside of the painted bumper. Leave the ends attached to the wing.
  const lipIndex = span.length - 1
  inset(m, start, rows[0].length, 0, lipIndex, 5, 9)
  join(m, row, rows, detailed)
  const opening = rows.slice(0, span.length)
  const funnel = opening.map((row, i) => {
    const x = span[i],
      t = rises(x)
    const p = (w, h, d) => pt(x + w * t, h, d)
    return [
      row[5],
      p(0, 0.33 + 0.056 * t, -0.019),
      p(0.009, 0.301 + 0.054 * t, -0.064),
      p(0.023, 0.22 + 0.03 * t, -0.078),
      p(0.042, 0.18 + 0.011 * t, -0.049),
      p(0.054, 0.166 + 0.006 * t, -0.018),
      row[9]
    ]
  })
  m.patch('trim', funnel, black)
  m.patch(
    'weave',
    funnel.map(r => r.slice(0, 2))
  )
  m.patch(
    'weave',
    funnel.map(r => r.slice(5))
  )
  const side = rows[lipIndex].slice(5, 10)
  const returnEdge = funnel.at(-1)
  m.patch('trim', [[side[0], side[1], side[1], side[2], side[2], side[3], side[4]], returnEdge], deep)
  const lipFront = rows.map(r => {
    const x = abs(r.at(-1)[0])
    const e = smoothstep(x, 0.41, 0.76)
    return [
      r.at(-1),
      pt(x, 0.147, 0.032 + e * 0.017),
      pt(x, 0.135, 0.043 + e * 0.013),
      pt(x, 0.106, 0.04 + e * 0.011),
      pt(x, 0.112, -0.086)
    ]
  })
  const lip = range(detailed ? 12 : 6, -2.315, -1.851).map(z => {
    const [x] = doorPoint(section(z, s, shell), 1)
    const f = smoothstep(-z, 1.85, 2.315)
    const p = (d, y) => [x + s * (0.012 + 0.036 * f + d), y, z - 0.014 * f]
    return [p(-0.071, 0.176), p(0.009, 0.165), p(0.021, 0.137), p(0.013, 0.114), p(-0.082, 0.111)]
  })
  const cheek = range(3, 0.25, 0.75).map(t =>
    lip[0].map((v, i) => {
      const [x, h, z] = blends(lipFront.at(-1)[i], v, t)
      return [x + s * 0.013 * sin(t * PI), h, z - 0.017 * sin(t * PI)]
    })
  )
  m.patch('weave', [...lipFront, ...cheek, ...lip])
  m.patch('weave', [lip.at(-1), lip.at(-1).map(() => lip.at(-1)[0])])
  // A radiused centre frame tapers at the upper corners, leaving
  // room on each end for deep sculpted brake ducts.
  const corners = loft(
    [
      [0, 0.325],
      [0.224, 0.322],
      [0.451, 0.327],
      [0.49, 0.317],
      [0.506, 0.287],
      [0.522, 0.211],
      [0.512, 0.186],
      [0.471, 0.167],
      [0.352, 0.164],
      [0.195, 0.16],
      [0, 0.159]
    ],
    detailed ? 4 : 1
  )
  const surround = corners.map(([x, y]) => {
    const arc = (r, d) => pt(x * r, 0.241 + (y - 0.241) * r, d)
    return [
      arc(1.101, -0.064),
      arc(1.072, -0.011),
      arc(1.045, 0.012),
      arc(1.011, 0.013),
      arc(0.974, 0.005),
      arc(0.912, -0.045),
      arc(0.87, -0.048)
    ]
  })
  m.patch('weave', surround)
  m.patch(
    'trim',
    surround.map(r => r.slice(3)),
    deep
  )
  m.patch(
    'trim',
    surround.map(r => [r.at(-1), pt(0, 0.241, -0.052)]),
    black
  )
  if (detailed) {
    for (const y of [0.197, 0.222, 0.247, 0.272, 0.297]) {
      const line = range(35, 0, 0.454)
      const p = (x, off) => pt(x, y + off + (Math.round((x * 35) / 0.454) % 2 ? 0.007 : -0.008), -0.029)
      m.patch(
        'trim',
        line.map(x => [p(x, -0.0024), p(x, 0.0024)]),
        steel
      )
    }
    for (const x of [0.216, 0.432])
      m.patch(
        'trim',
        [0.18, 0.309].map(y => [
          pt(x - 0.013, y, -0.041),
          pt(x, y, -0.015),
          pt(x + 0.009, y, -0.013),
          pt(x + 0.012, y, -0.04)
        ]),
        carbon
      )
  }
  const cornersX = range(detailed ? 12 : 6, 0.498, 0.768)
  const guide = x => {
    const t = smoothstep(x, 0.498, 0.768)
    const p = (h, d = 0) => pt(x, 0.341 + 0.046 * t + h, d)
    return [
      p(0.029, -0.035),
      p(0.032, 0.021),
      p(0.022, 0.027),
      p(-0.014, 0.026),
      p(-0.018, 0.022),
      p(-0.032, -0.049)
    ]
  }
  m.patch('trim', cornersX.map(guide), black)
  m.patch(
    'weave',
    cornersX.map(x => guide(x).slice(0, 3))
  )
  m.patch(
    'light',
    cornersX.map(x => {
      const h = 0.343 + 0.046 * smoothstep(x, 0.498, 0.768)
      return [pt(x, h, 0.027), pt(x, h + 0.009, 0.028)]
    })
  )
  for (const y of [0.17, 0.225, 0.279]) {
    m.patch(
      'trim',
      range(detailed ? 8 : 3, 0.49, 0.797).map(x => {
        const t = smoothstep(x, 0.49, 0.797)
        const p = (u, d) => pt(x + 0.012 - 0.026 * t, u + y + 0.008 * t + 0.021 * t * t, d)
        return [p(-0.004, -0.057), p(-0.008, -0.013), p(0.003, -0.009), p(0.009, -0.056)]
      }),
      carbon
    )
  }
  const outer = range(detailed ? 9 : 4).map(t => {
    const p = (w, d) => pt(0.757 + 0.058 * t + w, 0.414 - 0.251 * t, d - 0.007 * t)
    return [
      p(-0.015, -0.049),
      p(-0.016, 0.008),
      p(-0.012, 0.024),
      p(0.011, 0.025),
      p(0.019, 0.011),
      p(0.022, -0.05)
    ]
  })
  m.patch('weave', outer)
  for (const r of [outer[0], outer.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], black)
  headlamp(m, s, detailed, skin)
  extraction(m, s, detailed, skin)
  if (!detailed) return
  m.patch(
    'trim',
    range(32, -2.298, -1.155).map(z => {
      const x = profile(shell, z)[0] * 0.418 - 0.008 + 0.133 * smoothstep(z, -1.523, -1.14)
      return [deck(s, x, z, 0.0045), deck(s, x + 0.006, z, 0.005)]
    }),
    deep
  )
  m.patch(
    'trim',
    range(12, 0, 0.377).map(x => [deck(s, x, -2.297, 0.005), deck(s, x, -2.303, 0.005)]),
    deep
  )
  const sigil = (x, z, h) => deck(s, x, z, h)
  m.patch(
    'trim',
    [
      [sigil(0, -2.223, 0.007), sigil(0.045, -2.173, 0.007)],
      [sigil(0, -2.175, 0.01), sigil(0.038, -2.16, 0.01)]
    ],
    steel
  )
  m.patch(
    'trim',
    [
      [sigil(0, -2.221, 0.01), sigil(0.04, -2.173, 0.011)],
      [sigil(0, -2.203, 0.014), sigil(0.041, -2.165, 0.01)]
    ],
    silver
  )
}
