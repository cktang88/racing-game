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
import { shell, blends, deck, join, inset } from './car-vespro-shape.js'

const { smoothstep } = MathUtils
const { PI, sin, cos, abs } = Math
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
    [-2.027, 0.158, 0.283],
    [-2.016, 0.15, 0.326],
    [-1.944, 0.162, 0.356],
    [-1.895, 0.167, 0.358],
    [-1.606, 0.195, 0.396],
    [-1.561, 0.199, 0.383],
    [-1.543, 0.212, 0.359]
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
  m.patch(
    'trim',
    ramp.map(r => r.slice(1)),
    black
  )
  m.patch(
    'weave',
    ramp.map(r => r.slice(0, 2))
  )
  for (const z of detailed ? [-1.921, -1.838, -1.755, -1.672] : [-1.867, -1.71]) {
    m.patch(
      'trim',
      range(detailed ? 6 : 2, 0.112, 0.903).map(t => [
        turn(z - 0.022, t, -0.068),
        turn(z, t, -0.022),
        turn(z + 0.007, t, -0.018),
        turn(z + 0.012, t, -0.079)
      ]),
      steel
    )
  }
  // The inner vane gathers the air from the leading edge and turns it
  // clear of the windscreen. Its curved face and trailing edge see
  // different parts of the sky as the car turns.
  const vane = range(detailed ? 26 : 10, -2.037, -1.491).map(z => {
    const u = smoothstep(z, -2.037, -1.487)
    const end = 1 - smoothstep(z, -1.574, -1.491)
    const t = smoothstep(z, -2.037, -1.917)
    const rise = t * end
    const line = 0.147 + 0.061 * u
    const crown = rise * (0.015 + 0.069 * u)
    const p = (w, h) => deck(s, line + w, z, h)
    return [
      p(-0.007, -0.01),
      p(-0.01, -0.004 + 0.012 * rise),
      p(-0.005, crown - 0.001),
      p(0.004, -0.003 + crown),
      p(0.018 + 0.018 * u, 0.001 + crown - 0.004 * rise),
      p(0.032 + 0.019 * u, -0.002 + crown - 0.012 * rise),
      p(0.038 + 0.02 * u, -0.021),
      p(0.024, -0.089 * rise)
    ]
  })
  m.patch(
    'weave',
    vane.map(row => row.slice(0, 3))
  )
  m.patch(
    'trim',
    vane.map(row => row.slice(2, 6)),
    carbon
  )
  m.patch(
    'trim',
    vane.map(row => row.slice(5)),
    deep
  )
  for (const row of [vane[0], vane.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], deep)
  if (!detailed) return
  // The shorter blades mount in the side of that guide.
  for (const z of [-1.877, -1.776, -1.671]) {
    const u = smoothstep(z, -2.02, -1.498)
    const w = 0.16 + 0.07 * u
    const bridge = range(6, 0, 1).map(f => {
      const x = mix(w, 0.241 + 0.005 * u, f)
      const p = (dz, d) => deck(s, x, z + dz, (1 - f ** 1.9) * (0.018 + 0.027 * u) + d)
      return [p(-0.024, -0.022), p(-0.016, -0.001), p(0.023, 0.008), p(0.03, 0.005), p(0.057, -0.045)]
    })
    m.patch('weave', bridge)
    m.patch('trim', [bridge.at(-1), bridge.at(-1).map(() => bridge.at(-1)[0])], carbon)
  }
}

function headlamp(m, s, detailed, skin) {
  const theta = range(detailed ? 48 : 20, 0, tau)
  const base = (x, r, d = 0) => [
    s * (0.744 + x + 0.01 * r),
    0.739 + 0.132 * r + 0.112 * x + d * 0.641,
    -2.096 + 0.148 * r - d * 0.768 - 0.124 * x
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
    return Math.atan2(0.78 * (y - 0.739) + 0.67 * (z + 2.096) + 0.05 * dx, dx)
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
    const lower = smoothstep(-sin(t), 0.22, 0.978)
    c[1] = mix(c[1], lip[1] - 0.019, lower)
    c[2] = mix(c[2], lip[2] - 0.025, lower)
    b[1] = mix(b[1], mix(a[1], lip[1], 0.348), lower)
    b[2] = mix(b[2], mix(a[2], lip[2], 0.35), lower)
    c[1] = mix(c[1], lip[1] + 0.044, q)
    c[2] += q * 0.057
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
    steel
  )
  // Dark return behind a single, deep, stepped projection lens.
  // Slit-shaped running lights sit above and below each reflector.
  strip(
    'trim',
    [
      [0.9, 0.016],
      [0.857, 0.021],
      [0.753, 0.019],
      [0.711, 0.012]
    ],
    deep
  )
  strip(
    'trim',
    [
      [0.812, 0.02],
      [0.789, 0.022],
      [0.772, 0.021]
    ],
    steel
  )
  const cell = (a, r, d) => {
    const x = cos(a),
      y = sin(a)
    return base(
      0.072 * r * Math.sign(x) * abs(x) ** 0.79,
      0.013 + 0.312 * r * Math.sign(y) * abs(y) ** 0.74,
      d
    )
  }
  const optic = (f, rings, c) =>
    m.patch(
      f,
      range(detailed ? 34 : 15, 0, tau).map(a => rings.map(([r, d]) => cell(a, r, d))),
      c
    )
  optic(
    'trim',
    [
      [1.324, 0.011],
      [1.242, 0.024],
      [1.19, 0.027],
      [1.076, 0.025],
      [1, 0.014]
    ],
    steel
  )
  optic(
    'trim',
    [
      [1.12, 0.023],
      [1.079, 0.034],
      [0.958, 0.036],
      [0.889, 0.025]
    ],
    0x91a1b2
  )
  optic('glass', [
    [0.961, 0.017],
    [0.902, 0.029],
    [0.736, 0.038],
    [0.454, 0.044],
    [0, 0.046]
  ])
  if (detailed) {
    optic(
      'trim',
      [
        [0.885, 0.035],
        [0.842, 0.036],
        [0.823, 0.034]
      ],
      0x73757b
    )
    // Ribbed reflector bowl picks up a moving highlight through the cover.
    for (const a of range(27, 0, tau).slice(0, -1)) {
      m.patch(
        'trim',
        [a, a + 0.083].map(t => [cell(t, 1.279, 0.02), cell(t, 1.136, 0.028), cell(t, 1.087, 0.029)]),
        0x91a1b2
      )
    }
    for (const a of [0.43, PI + 0.393])
      m.patch(
        'trim',
        range(9, a, a + 0.873).map(t => [cell(t, 0.523, 0.0445), cell(t, 0.496, 0.0447)]),
        0x85abbd
      )
  }
  for (const y of [-1, 1]) {
    const brow = range(detailed ? 16 : 6, -1, 1).map(t => {
      const p = (h, d) => base(t * 0.066, y * (0.539 - 0.061 * t * t + h), d - 0.006 * t * t)
      return [
        p(-0.071, 0.011),
        p(-0.052, 0.025),
        p(-0.031, 0.03),
        p(0.032, 0.034),
        p(0.083, 0.031),
        p(0.106, 0.009)
      ]
    })
    for (const k of [0, 3])
      m.patch(
        'trim',
        brow.map(r => r.slice(k, k + 3)),
        0x73757b
      )
    m.patch(
      'trim',
      brow.map(row => row.slice(2, 4)),
      silver
    )
    if (detailed) {
      for (const x of range(20, -0.063, 0.061)) {
        const p = (t, h) =>
          base(t, y * (0.539 - 0.061 * (t / 0.066) ** 2 + h), 0.034 - 0.006 * (t / 0.066) ** 2)
        m.patch(
          'trim',
          [x, x + 0.0028].map(t => [p(t, -0.017), p(t, 0.085)]),
          0x91a1b2
        )
      }
    }
    for (const k of [-1, 1]) {
      const led = range(detailed ? 10 : 5).map(t => {
        const p = (v, d) =>
          base(k * (0.026 + 0.066 * t), y * (0.599 - 0.188 * t * t + v) + 0.013, d - 0.001 * t)
        return [
          p(-0.067, 0.013),
          p(-0.043, 0.03),
          p(-0.022, 0.033),
          p(0.029, 0.033),
          p(0.045, 0.029),
          p(0.073, 0.014)
        ]
      })
      m.patch(
        'trim',
        led.map(r => r.slice(0, 3)),
        deep
      )
      m.patch(
        'trim',
        led.map(r => r.slice(3, detailed ? 5 : 6)),
        deep
      )
      m.patch(
        'light',
        led.map(r => r.slice(2, 4))
      )
      if (detailed) {
        for (const r of [led[0], led.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], steel)
        m.patch(
          'trim',
          led.map(r => r.slice(4, 6)),
          steel
        )
      }
    }
  }
  const core = range(detailed ? 14 : 7, -1, 1).map(t => {
    const p = (h, d) => base(0.041 * t, 0.021 + h - 0.021 * t * t, d - 0.0017 * t * t)
    return [p(-0.056, 0.047), p(-0.036, 0.048), p(0.017, 0.049), p(0.047, 0.048)]
  })
  m.patch('light', core)
  m.patch(
    'trim',
    range(detailed ? 12 : 4, -0.042, 0.042).map(x => [base(x, -0.044, 0.045), base(x, -0.016, 0.046)]),
    0x91a1b2
  )
  if (!detailed) return
  for (const x of [-1, 1]) {
    const cheek = range(11, -0.348, 0.348).map(t => {
      const p = (k, d) => base(x * (k - 0.128 * t * t), t, d)
      return [p(0.09, 0.011), p(0.097, 0.029), p(0.099, 0.027), p(0.106, 0.02)]
    })
    m.patch(
      'trim',
      cheek.map(r => r.slice(0, 2)),
      steel
    )
    m.patch(
      'trim',
      cheek.map(r => r.slice(2)),
      steel
    )
    m.patch(
      'trim',
      cheek.map(r => r.slice(1, 3)),
      silver
    )
  }
  strip(
    'canopy',
    [
      [0.909, 0.026],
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
    const h = deck(s, x, -2.315)[1] - 0.023 - 0.004 * a
    const nose = smoothstep(x, 0.759, 0.9)
    const eyebrow = 0.372 + 0.066 * rises(x) - 0.101 * nose - 0.024 * smoothstep(x, 0.703, 0.765) * (1 - nose)
    const low = 0.155 + 0.007 * rises(x)
    const at = (y, d, wide) =>
      pt(
        x + wide * rises(x) * (1 - nose) - 0.029 * nose * smoothstep(0.413 - y, 0, 0.298),
        y,
        mix(d, -0.024, nose)
      )
    const p = (y, d = 0) => at(y, d, 0)
    const side = 1 - smoothstep(x, 0.755, 0.789)
    return [
      p(h, -0.001 - 0.004 * a),
      p(mix(h, eyebrow, 0.173), 0.01),
      p(mix(h, eyebrow, 0.484), 0.019),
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
  m.patch(
    'trim',
    funnel.map(row => row.slice(1, 6)),
    black
  )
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
      [0, 0.336],
      [0.224, 0.334],
      [0.451, 0.336],
      [0.492, 0.322],
      [0.513, 0.287],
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
  m.patch(
    'weave',
    surround.map(row => row.slice(0, 4))
  )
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
    // Staggered expanded-metal grille, seated behind the gloss lip.
    // Each rib forms the upper and lower shoulders of adjacent cells.
    const pitch = 0.0114
    for (let row = 0; row < 8; row++) {
      const y = 0.182 + row * 0.018
      const xMax = row === 0 || row === 7 ? 0.426 : 0.453
      const height = i => y + ((i & 1) === (row & 1) ? 0.0048 : -0.0048)
      const line = range(Math.floor(xMax / pitch), 0, Math.floor(xMax / pitch))
      const q = (i, h) => pt(i * pitch, height(i) + h, -0.037)
      m.patch(
        'trim',
        line.map(i => [q(i, -0.0014), q(i, 0.0014)]),
        0x31343b
      )
    }
    for (const x of [0.153, 0.316, 0.428])
      m.patch(
        'trim',
        [0.177, 0.315].map(y => [
          pt(x - 0.009, y, -0.046),
          pt(x, y, -0.028),
          pt(x + 0.006, y, -0.026),
          pt(x + 0.01, y, -0.043)
        ]),
        0x23252b
      )
  }
  // A tapered DRL follows the same arc as the top of the duct.
  const strip = range(detailed ? 18 : 7).map(t => {
    const x = 0.452 + t * 0.311
    const h = 0.339 + 0.062 * smoothstep(t, -0.15, 1.163)
    const r = 0.318 + 0.693 * Math.sin(Math.PI * t) ** 0.47
    const d = 0.021 + 0.004 * sin(t * Math.PI)
    const p = (a, b) => pt(x + a * 0.024 * r, h + a * r, d + b)
    return [
      p(-0.041, -0.08),
      p(-0.032, -0.013),
      p(-0.024, 0.003),
      p(-0.017, 0.004),
      p(-0.005, 0.004),
      p(0.006, 0.004),
      p(0.015, 0.004),
      p(0.023, 0.003),
      p(0.027, -0.008),
      p(0.022, -0.061)
    ]
  })
  m.patch(
    'trim',
    strip.map(r => r.slice(0, 3)),
    black
  )
  m.patch(
    'trim',
    strip.map(r => r.slice(3, 5)),
    deep
  )
  m.patch(
    'trim',
    strip.map(r => r.slice(5, 7)),
    deep
  )
  m.patch(
    'weave',
    strip.map(r => r.slice(7))
  )
  m.patch(
    'trim',
    strip.map(r => r.slice(2, 4)),
    0x35373d
  )
  m.patch(
    'trim',
    strip.map(r => r.slice(6, 8)),
    0x35373d
  )
  m.patch(
    'light',
    strip.map(r => r.slice(4, 6))
  )
  for (const row of [strip[0], strip.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], deep)
  // The two swept shelves keep the brake duct visibly deeper than
  // the light guide and end in the shadow of its curved sidewalls.
  for (const y of [0.21, 0.256]) {
    const shelf = range(detailed ? 12 : 3, 0.495, 0.784).map(x => {
      const t = smoothstep(x, 0.484, 0.778)
      const point = (u, d) => pt(x, y + 0.029 * t * t + u, d)
      return [point(-0.006, -0.097), point(-0.006, -0.044), point(0.002, -0.036), point(0.009, -0.067)]
    })
    m.patch('trim', shelf, deep)
  }
  const outer = range(detailed ? 9 : 4).map(t => {
    const p = (w, d) => pt(0.752 + 0.058 * t + w, 0.413 - 0.255 * t, d - 0.012 * t)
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
      // Follow the rise of the flank over the rear corner of the bonnet.
      const rise = 0.0018 * smoothstep(z, -1.563, -1.438)
      return [deck(s, x, z, 0.0045 + rise), deck(s, x + 0.006, z, 0.005 + rise)]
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
