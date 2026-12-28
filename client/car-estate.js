// Brina RS. The shoulder sits above the bonnet on both axles and returns
// to the base of a long glasshouse. The rear mounts are on the roof.
import {
  section,
  doorPoint,
  deckRail,
  deep,
  black,
  silver,
  steel,
  carbon,
  profile,
  mix,
  range,
  loft,
  tau
} from './car-curves.js'
import { interior } from './car-interior.js'
import { cinque } from './car-estate-wheel.js'
import { kit, mount } from './car-estate-aero.js'
import { tail, outlet, apron } from './car-estate-tail.js'
import { valance } from './car-estate-face.js'
import { MathUtils } from 'three'

const { min, max, cos, sin, abs, PI } = Math
const { smoothstep } = MathUtils
const alloy = 0x91a1b2

const panels = [
  // Station, width, bonnet or deck, shoulder, door waist.
  [-2.315, 0.948, 0.749, 0.752, 0.592],
  [-2.202, 0.986, 0.774, 0.795, 0.678],
  [-1.961, 1.014, 0.807, 0.875, 0.747],
  [-1.748, 1.053, 0.832, 0.941, 0.799],
  [-1.435, 1.06, 0.861, 0.962, 0.837],
  [-1.145, 1.049, 0.881, 0.955, 0.831],
  [-0.966, 1.014, 0.897, 0.941, 0.828],
  [-0.692, 0.991, 0.907, 0.932, 0.819],
  [-0.131, 0.98, 0.915, 0.942, 0.824],
  [0.429, 0.986, 0.929, 0.966, 0.841],
  [0.737, 1.01, 0.936, 0.997, 0.85],
  [0.982, 1.055, 0.946, 1.034, 0.865],
  [1.352, 1.068, 0.964, 1.063, 0.882],
  [1.723, 1.061, 0.987, 1.061, 0.888],
  [1.952, 1.031, 1.006, 1.043, 0.874],
  [2.118, 1.011, 1.012, 1.025, 0.85],
  [2.254, 0.991, 1.01, 1.013, 0.774]
]
panels.doorRelief = 0.237

const cabin = [
  // Station, crown, roof edge, sill width and height
  [-1.219, 0.854, 0.762, 0.869, 0.904],
  [-1.062, 0.978, 0.765, 0.885, 0.926],
  [-0.864, 1.121, 0.753, 0.891, 0.931],
  [-0.568, 1.312, 0.729, 0.889, 0.938],
  [-0.349, 1.422, 0.713, 0.888, 0.945],
  [-0.18, 1.467, 0.718, 0.888, 0.952],
  [0.154, 1.489, 0.721, 0.891, 0.959],
  [0.633, 1.49, 0.727, 0.899, 0.98],
  [1.162, 1.477, 0.738, 0.917, 1.027],
  [1.479, 1.463, 0.736, 0.918, 1.053],
  [1.679, 1.433, 0.725, 0.913, 1.062],
  [1.812, 1.389, 0.716, 0.903, 1.063],
  [2.02, 1.207, 0.714, 0.882, 1.048],
  [2.16, 1.062, 0.716, 0.849, 1.022],
  [2.235, 0.992, 0.72, 0.815, 0.969]
]
const screenEnd = -0.238,
  header = 1.777
function crown(z, side, u, lift = 0) {
  const [h, w, , low] = profile(cabin, z)
  const drop = max(0.004, (h - low) * 0.121)
  return [side * w * u, h - drop * (0.69 * u * u + 0.31 * u ** 6) + lift, z]
}
function windowPoint(z, side, t, out = 0) {
  const [h, w, b, low] = profile(cabin, z)
  const a = h - max(0.004, (h - low) * 0.121)
  const x = mix(w, b, t) + 0.029 * sin(t * PI)
  const y = mix(a, low - 0.054, t) + 0.027 * sin(t * PI)
  return [side * (x + out), y + out * 0.48, z]
}

function greenhouse(m, s, detailed) {
  const rows = range(detailed ? 11 : 5)
  const roof = range(detailed ? 19 : 9, screenEnd, header)
  const top = roof.map(z => rows.map(u => crown(z, s, u)))
  m.patch('paint', top, carbon, true)
  m.batches.get('paint').lofts.at(-1).roofSeat = true
  for (const [x0, x1] of m.stripes)
    m.patch(
      'stock',
      roof.map(z => [x0, x1].map(x => crown(z, s, x / profile(cabin, z)[1], 0.003)))
    )

  const windshield = range(detailed ? 17 : 8, -1.219, screenEnd)
  const hatch = range(detailed ? 14 : 6, header, 2.235)
  for (const zs of [windshield, hatch]) {
    m.patch(
      'canopy',
      zs.map(z => rows.map(u => crown(z, s, u))),
      undefined,
      true
    )
    const up = zs === windshield ? 0.057 : 0.046
    m.patch(
      'trim',
      zs.map(z => [1 - up, 1.001].map(u => crown(z, s, u, -0.004))),
      black
    )
    for (const [a, b] of [
      [zs[0], zs[0] + up],
      [zs.at(-1) - up, zs.at(-1)]
    ])
      m.patch(
        'trim',
        [a, b].map(z => rows.map(u => crown(z, s, u, -0.005))),
        black
      )
  }
  const tailLip = range(detailed ? 11 : 5, 0, 0.711)
  m.patch(
    'trim',
    tailLip.map(x => [
      [s * x, 1.019 - 0.017 * x, 2.19],
      [s * x, 1.018 - 0.014 * x, 2.252]
    ]),
    deep
  )
  if (s === 1) interior(m, cabin, screenEnd, detailed)
  const path = range(detailed ? 10 : 5)
  // The D pillar leans forward more than the hatch. Each side pane meets
  // its painted pillar on a shared curve, including in the distant mesh.
  const state = t => {
    const a = -0.276 - 0.651 * t - 0.066 * t * t
    const b = 1.452 + 0.414 * t + 0.054 * sin(t * PI)
    return [a, b]
  }
  const glassPt = (z, t, d = 0) => windowPoint(z, s, t, d)
  const glass = (a, b, finish, color) =>
    m.patch(
      finish,
      path.map(t =>
        range(finish === 'paint' ? (detailed ? 9 : 4) : detailed ? 14 : 6).map(u =>
          glassPt(mix(a(t), b(t), u), t)
        )
      ),
      color,
      true
    )
  glass(
    () => -1.216,
    t => state(t)[0],
    'paint'
  )
  glass(
    t => state(t)[0],
    t => state(t)[1],
    'canopy'
  )
  glass(
    t => state(t)[1],
    () => 2.23,
    'paint'
  )
  const mullion = (f, w) => {
    m.patch(
      'glass',
      range(detailed ? 10 : 3, 0.11, 0.872).map(t =>
        [-w, 0, w].map((x, i) => glassPt(f(t) + x, t, 0.007 + (i === 1 ? 0.004 : 0)))
      )
    )
  }
  mullion(t => state(t)[0] + 0.019, 0.02)
  mullion(t => 0.124 + 0.029 * t, 0.061)
  mullion(t => 0.987 - 0.067 * t, 0.047)
  mullion(t => state(t)[1] - 0.028, 0.028)
  const rails = range(detailed ? 29 : 12)
  const edge = (t, u, out = 0) => glassPt(mix(...state(t), u), t, out)
  const surround = (finish, ts, color) =>
    m.patch(
      finish,
      rails.map(u => ts.map(([t, d]) => edge(t, u, d))),
      color
    )
  surround(
    'paint',
    [
      [0, 0],
      [0.048, 0.011],
      [0.094, 0.008]
    ],
    carbon
  )
  surround('glass', [
    [0.094, 0.008],
    [0.107, 0.007],
    [0.147, 0.007]
  ])
  surround('glass', [
    [0.816, 0.005],
    [0.858, 0.008],
    [0.91, -0.002]
  ])
  surround(
    'trim',
    [
      [0.861, 0.01],
      [0.883, 0.012],
      [0.89, 0.007]
    ],
    silver
  )
  surround(
    'trim',
    [
      [0.084, 0.009],
      [0.1, 0.011],
      [0.112, 0.004]
    ],
    silver
  )
  if (detailed)
    for (const f of [t => state(t)[0], t => state(t)[1]])
      m.patch(
        'trim',
        range(18, 0.11, 0.868).map(t => [-0.008, 0.005].map(dx => glassPt(f(t) + dx, t, 0.012))),
        silver
      )

  // An upholstered parcel tray shields the painted support deck below.
  const parcel = range(detailed ? 17 : 7, 0.523, 2.221)
  m.patch(
    'trim',
    parcel.map(z => {
      const [h, , b] = profile(cabin, z)
      const [, base, shoulder] = profile(panels, z)
      return [0, 0.64, 0.83, 0.95, 0.992].map(t => [
        s * b * t,
        min(h - 0.021, mix(base, shoulder, t * t) + 0.024),
        z
      ])
    }),
    deep
  )
  roofRail(m, s, detailed)
  if (detailed) {
    vent(m, s, state)
    sweepers(m, s)
  }
}

function deckCap(m, row, skin, detailed) {
  const edge = deckRail(row, detailed)
  m.bridge(
    edge,
    skin.map(r => r[0])
  )
  const side = skin.at(-1)
  const w = side.length - 1
  m.patch('paint', [side, side.map((p, i) => doorPoint(row, i / w))])
}
function face(m, s, detailed, row) {
  const points = range(detailed ? 28 : 13, 0, 0.943)
  const ribs = points.map(x => {
    const edge = smoothstep(x, 0.79, 0.943)
    const z = -2.311 - 0.002 * (1 - x * x) + 0.009 * edge
    const at = (h, d) => [s * x, h, z + d]
    return [
      at(0.743 - 0.15 * edge, 0.004),
      at(0.72 - 0.144 * edge, -0.001),
      at(0.634 - 0.088 * edge, 0.002),
      at(0.521, -0.004),
      at(0.327, 0.006),
      at(0.184, -0.008),
      at(0.151, -0.009),
      at(0.113, 0.102)
    ]
  })
  m.patch(
    'paint',
    ribs.map(r => r.slice(0, 6))
  )
  m.patch(
    'weave',
    ribs.map(r => r.slice(5))
  )
  deckCap(m, row, ribs, detailed)
  valance(m, s, detailed)
}
function body(m, s, detailed, skin) {
  greenhouse(m, s, detailed)
  flanks(m, s, detailed)
  mirrors(m, s, detailed)
  bonnet(m, s, detailed)
  face(m, s, detailed, skin[0])
  tail(m, s, detailed, skin.at(-1))
}
export const estate = {
  profile: panels,
  roof: cabin,
  // For wet reflections each aero option gives height, half span and distance forward of the lamps.
  shadowWing: { wing: [2.147, 1.247, 0.53], fin: [1.821, 1, 0.29], sport: [1.52, 0.817, 0.29] },
  bow: 0.189,
  stern: 0.181,
  square: true,
  apron,
  body,
  spokes: cinque,
  aero: kit,
  mount,
  sills: true,
  printHeight: 0.496,
  decal: 'seven',
  stripes: [
    [0.141, 0.207],
    [0.227, 0.239]
  ],
  outlet
}

// Sample the same shoulder and door folds as the painted body. Shallow
// channels follow the panels instead of floating above the recessed doors.
function shoulder(s, z, x, d = 0.004) {
  const row = section(z, s, panels)
  const shape = row.arc.map(([a, y]) => [abs(a), y])
  return [s * x, profile(shape, min(x, row.w))[0] + d, z]
}

function flanks(m, s, detailed) {
  const side = z => section(z, s, panels, m.trike)
  const skin = (z, v, d) => doorPoint(side(z), v, d)
  const path = range(detailed ? 21 : 8, -0.977, 0.973)
  const sill = path.map(z => {
    const power = smoothstep(z, 0.343, 0.972)
    const w = profile(panels, z)[0]
    const p = (dx, y) => [(w + dx) * s, y, z]
    return [
      skin(z, 0.799 - 0.176 * power, -0.006),
      skin(z, 0.853 - 0.163 * power, 0.018),
      p(-0.036, 0.208 + 0.119 * power),
      p(0.002, 0.175 + 0.034 * power),
      p(0.015, 0.168 + 0.029 * power),
      p(0.018, 0.137),
      p(0.007, 0.12),
      p(-0.108, 0.117),
      p(-0.16, 0.155),
      skin(z, 0.831, 0)
    ]
  })
  const band = (kind, i, j, c) =>
    m.patch(
      kind,
      sill.map(row => row.slice(i, j + 1)),
      c
    )
  band('paint', 0, 2)
  band('weave', 2, 4)
  band('trim', 4, 5, steel)
  band('weave', 5, 9)
  for (const row of [sill[0], sill.at(-1)]) m.patch('trim', [row, row.map(() => row[8])], black)
  m.patch(
    'stock',
    path.map(z => {
      const f = smoothstep(z, 0.343, 0.972)
      return [skin(z, 0.824 - f * 0.176, 0.013), skin(z, 0.841 - f * 0.164, 0.021)]
    })
  )
  // The liner turns above the tyre at full compression. Its inside
  // wall shades the underside of the flared shoulder at steering lock.
  for (const axle of [-1.405, 1.41]) {
    if (m.trike && axle > 0) continue
    const edge = range(detailed ? 17 : 6, -0.214, PI + 0.214).map(a => {
      const at = (x, r) => [s * x, 0.366 + r * sin(a), axle + r * cos(a)]
      return [at(0.712, 0.319), at(0.716, 0.409), at(0.915, 0.416), at(1.004, 0.399)]
    })
    m.patch('trim', detailed ? edge : edge.map(row => [row[0], row[3]]), black)
  }
  if (m.trike) {
    // The rear wing becomes a full panel above the central swingarm.
    // Its cooling exit uses the same door surface and follows the taper.
    const vent = range(detailed ? 12 : 5).map(t => {
      const z = 0.981 + 0.816 * t
      const k = Math.sin(t * PI) ** 0.65
      const at = (v, d) => skin(z, 0.603 - 0.197 * t + v * k, d)
      return [
        at(-0.213, -0.009),
        at(-0.195, 0.012),
        at(-0.178, 0.024),
        at(0.179, 0.022),
        at(0.195, 0.008),
        at(0.207, -0.004)
      ]
    })
    m.patch(
      'weave',
      vent.map(r => r.slice(0, 3))
    )
    m.patch(
      'trim',
      vent.map(r => r.slice(2, 4)),
      black
    )
    m.patch(
      'weave',
      vent.map(r => r.slice(3))
    )
    for (const j of [-1, 0, 1]) {
      const fin = range(detailed ? 8 : 4, 0.094, 0.929).map(t => {
        const z = 0.981 + 0.816 * t
        const k = Math.sin(t * PI) ** 0.65
        const at = (v, d) => skin(z, 0.603 - 0.197 * t + (0.087 * j + v) * k, d)
        return [at(-0.028, 0.023), at(-0.013, 0.055), at(0.006, 0.059), at(0.026, 0.024)]
      })
      m.patch(
        'trim',
        fin.map(r => r.slice(0, 2)),
        steel
      )
      m.patch(
        'trim',
        fin.map(r => r.slice(1)),
        carbon
      )
    }
  }
  if (!detailed) return
  for (const [k, top, base] of [
    [0, -0.878, -0.853],
    [1, 0.161, 0.139],
    [2, 1.066, 0.89]
  ]) {
    const curve =
      k === 2
        ? [
            [top, 0],
            [1.009, 0.065],
            [0.943, 0.171],
            [0.901, 0.322],
            [0.876, 0.535],
            [base, 0.727]
          ]
        : [
            [top, 0],
            [top - 0.009, 0.177],
            [base - 0.013, 0.484],
            [base, 0.766],
            [base + 0.022, 0.832]
          ]
    // Transition from a horizontal to a vertical path without collapsing
    // the cut to a point where it turns over the rear arch.
    m.patch(
      'trim',
      loft(curve, 5).map(([z, t]) => {
        const rise = k === 2 ? 0.016 * (1 - smoothstep(t, 0.042, 0.252)) : 0
        const d = k === 2 ? 0.014 : 0.007
        return [skin(z, t, d), skin(z + 0.008, t + rise, d)]
      }),
      deep
    )
    const row = side(top)
    const trim = deckRail(row, true).filter(p => abs(p[0]) > 0.868)
    const run = trim.map(([x, y, z]) => [
      [x + s * 0.006, y + 0.004, z],
      [x + s * 0.006, y + 0.004, z + 0.008]
    ])
    m.patch('trim', run, deep)
  }
  m.patch(
    'trim',
    path.slice(1, -1).map(z => {
      const f = smoothstep(z, 0.343, 0.972)
      return [skin(z, 0.799 - 0.176 * f, 0.015), skin(z, 0.807 - 0.176 * f, 0.016)]
    }),
    deep
  )
  // Recessed grips with brushed pulls and gasketed surrounds.
  for (const z of [-0.034, 0.748]) {
    const recess = range(16, -1, 1).map(t => {
      const h = 0.041 * Math.sqrt(1 - t * t)
      const at = (y, d) => skin(z + 0.118 * t, 0.09 + y, d)
      return [at(-h, 0.003), at(-h * 0.78, 0.008), at(h * 0.81, 0.008), at(h, 0.003)]
    })
    m.patch('trim', recess, deep)
    const handle = range(13, -1, 1).map(t => {
      const d = 0.026 * (1 - 0.9 * t ** 4)
      const h = 0.018 * (1 - 0.528 * t ** 6)
      const at = (y, u) => skin(z + 0.09 * t, 0.083 + y, 0.007 + d + u)
      return [at(-h, -0.028), at(-h, -0.005), at(-h * 0.722, 0), at(h, 0.002), at(h, -0.016)]
    })
    m.patch(
      'paint',
      handle.map(row => row.slice(0, 4))
    )
    m.patch(
      'trim',
      handle.map(row => row.slice(3)),
      alloy
    )
    for (const row of [handle[0], handle.at(-1)]) m.patch('trim', [row, row.map(() => row[0])], steel)
  }
  // The outer wing has a raised return that breaks clear of the rolled
  // wheel lip. The drop from the belt is smaller at the back axle.
  for (const axle of [-1.405, 1.41]) {
    if (m.trike && axle > 0) continue
    const sweep = loft(
      [
        [-0.477, 0.201, 0.949],
        [-0.469, 0.374, 0.974],
        [-0.431, 0.576, 0.995],
        [-0.281, 0.737, 1.005],
        [-0.125, 0.795, 1.014],
        [0.127, 0.795, 1.014],
        [0.291, 0.727, 1.003],
        [0.438, 0.551, 0.995],
        [0.457, 0.367, 0.976],
        [0.48, 0.208, 0.942]
      ],
      4
    )
    const shoulder = sweep.map(([u, h, d]) => {
      const z = axle + u,
        w = profile(panels, z)[0]
      const dir = Math.sign(u)
      const point = (pull, rise, shift) => [s * (w * d + pull), h + rise, z + dir * shift]
      return [
        point(-0.042, 0.03, 0.029),
        point(0.005, 0.021, 0.018),
        point(0.01, -0.003, -0.005),
        point(-0.012, -0.028, -0.033)
      ]
    })
    m.patch('paint', shoulder)
  }
  if (s > 0 && !m.trike) {
    const door = range(29, 0, tau)
    const cap = (t, h, d) => skin(1.944 + 0.077 * h * cos(t), 0.14 + 0.106 * h * sin(t), d)
    m.patch(
      'trim',
      door.map(t => [cap(t, 1.047, 0.003), cap(t, 0.972, 0.008)]),
      deep
    )
    m.patch(
      'paint',
      door.map(t => [cap(t, 0.972, 0.008), cap(t, 0.903, 0.01), cap(t, 0.4, 0.006), cap(t, 0, 0.005)])
    )
  }
}

// The mirror stalk meets the sail panel below the side pane. The lens
// sweeps inboard so the driver can see along the wider rear arch.
function mirrors(m, s, detailed) {
  const pt = (x, y, z) => [s * x, y, z]
  const stalk = [
    [0.819, 0.932, -0.86, 0.091],
    [0.887, 0.938, -0.784, 0.064],
    [0.951, 0.952, -0.711, 0.061],
    [1.008, 0.973, -0.665, 0.046],
    [1.051, 1.014, -0.671, 0.034]
  ].map(([x, y, z, w]) => [
    pt(x, y - 0.041, z - w),
    pt(x, y + 0.024, z - w),
    pt(x, y + 0.036, z - w * 0.51),
    pt(x, y + 0.019, z + w * 0.89),
    pt(x, y - 0.028, z + w),
    pt(x, y - 0.041, z - w)
  ])
  m.patch('glass', stalk)
  for (const end of [stalk[0], stalk.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], black)
  const angles = range(detailed ? 24 : 10, 0, tau)
  const at = (a, u, d) => {
    const t = cos(a),
      b = sin(a)
    const x = 1.08 + 0.129 * u * t
    const z = -0.651 + d + 0.055 * u * t
    const y = 1.018 + 0.065 * u * b * (1 + 0.157 * t) + 0.007 * u * t
    return pt(x, y, z)
  }
  const bands = (kind, parts, c) =>
    m.patch(
      kind,
      angles.map(a => parts.map(([u, d]) => at(a, u, d))),
      c
    )
  bands('paint', [
    [0, -0.149],
    [0.51, -0.138],
    [0.86, -0.109],
    [1, -0.06],
    [1, -0.031]
  ])
  bands('glass', [
    [1, -0.032],
    [0.978, -0.006],
    [0.805, 0.003],
    [0.776, -0.012]
  ])
  bands(
    'trim',
    [
      [0.778, -0.012],
      [0.49, -0.007],
      [0, -0.005]
    ],
    0x85abbd
  )
  if (detailed) {
    const turn = range(14, -0.413, -0.29)
    m.patch(
      'trim',
      turn.map(t => [-0.038, -0.058, -0.097].map((z, i) => at(t, 1.028 - i * 0.042, z))),
      steel
    )
    m.patch(
      'light',
      turn.map(t => [at(t, 1.017, -0.052), at(t, 1.011, -0.063)])
    )
  }
}

function bonnet(m, s, detailed) {
  const lip = range(detailed ? 21 : 8, -2.314, -1.057).map(z => {
    const t = smoothstep(z, -2.315, -1.058)
    const x = 0.469 + 0.236 * t
    return [
      shoulder(s, z, x - 0.039, 0.001),
      shoulder(s, z, x - 0.015, 0.012),
      shoulder(s, z, x, 0.012),
      shoulder(s, z, x + 0.008, 0.007),
      shoulder(s, z, x + 0.029, -0.005)
    ]
  })
  m.patch(
    'paint',
    lip.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    lip.map(r => r.slice(2, 4)),
    deep
  )
  m.patch(
    'paint',
    lip.map(r => r.slice(3))
  )
  // Deep reverse louvres in pairs. The gap between the carbon blades
  // shows the dark extractor below the bonnet.
  const vent = loft(
    [
      [-1.831, 0.314, 0.337],
      [-1.784, 0.305, 0.532],
      [-1.707, 0.318, 0.556],
      [-1.412, 0.363, 0.612],
      [-1.348, 0.523, 0.61],
      [-1.342, 0.596, 0.604]
    ],
    detailed ? 4 : 2
  )
  m.patch(
    'trim',
    vent.map(([z, a, b]) => range(detailed ? 5 : 3, a, b).map(x => shoulder(s, z, x, 0.006))),
    black
  )
  for (const [i, z] of [-1.743, -1.674, -1.605, -1.536, -1.467].entries()) {
    const at = (u, d, y) => shoulder(s, z + d + u * 0.011, 0.324 + 0.011 * i + 0.222 * u, y)
    m.patch(
      'weave',
      range(detailed ? 7 : 3).map(u => [at(u, -0.025, 0.006), at(u, 0.022, 0.035), at(u, 0.024, 0.028)])
    )
    if (detailed)
      m.patch(
        'trim',
        range(7).map(u => [at(u, 0.024, 0.03), at(u, 0.029, 0.029)]),
        steel
      )
  }
}

// Satin aluminium bridge over a shadowed channel. Three rubber isolators
// follow the local roof crown and carry the extrusion at the roof pillars.
function roofRail(m, s, detailed) {
  const p = (z, x, h) => crown(z, s, x / profile(cabin, z)[1], h)
  const stations = loft(
    [
      [-0.102, 0.531, 0.004],
      [-0.059, 0.532, 0.023],
      [0.047, 0.536, 0.064],
      [0.123, 0.538, 0.071],
      [0.816, 0.544, 0.072],
      [1.291, 0.547, 0.073],
      [1.391, 0.548, 0.053],
      [1.469, 0.547, 0.003]
    ],
    detailed ? 2 : 1
  )
  const bar = stations.map(([z, x, h]) => [
    p(z, x - 0.023, h - 0.03),
    p(z, x - 0.024, h - 0.013),
    p(z, x - 0.018, h),
    p(z, x + 0.011, h + 0.002),
    p(z, x + 0.023, h - 0.004),
    p(z, x + 0.026, h - 0.025),
    p(z, x + 0.019, h - 0.036),
    p(z, x - 0.023, h - 0.03)
  ])
  m.patch(
    'trim',
    bar.map(row => row.slice(0, 6)),
    silver
  )
  m.patch(
    'glass',
    bar.map(row => row.slice(5))
  )
  m.patch(
    'trim',
    stations.map(([z, x]) => [p(z, x - 0.041, 0.003), p(z, x + 0.036, 0.003)]),
    deep
  )
  if (detailed)
    m.patch(
      'trim',
      stations.map(([z, x, h]) => [p(z, x + 0.023, h - 0.005), p(z, x + 0.026, h - 0.015)]),
      alloy
    )
  const mounts = [
    [-0.097, 0.164, 0.067],
    [0.749, 0.874, 0.079],
    [1.263, 1.458, 0.066]
  ]
  for (const [a, b, y] of mounts) {
    const block = range(detailed ? 4 : 2).map(t => {
      const z = mix(a, b, t)
      const x = 0.532 + 0.017 * smoothstep(z, -0.06, 1.614)
      const u =
        y *
        (a < 0 ? smoothstep(z, -0.123, 0.06) : a > 1 ? 1 - smoothstep(z, 1.337, 1.461) : 1) *
        (0.425 + 0.353 * sin(t * PI))
      return [
        p(z, x - 0.042, -0.008),
        p(z, x - 0.036, u * 0.61),
        p(z, x - 0.019, u),
        p(z, x + 0.022, u),
        p(z, x + 0.036, u * 0.671),
        p(z, x + 0.044, -0.007)
      ]
    })
    m.patch('trim', block, deep)
    for (const r of [block[0], block.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], black)
  }
}

function vent(m, s, state) {
  // Three shingled extraction slots behind the quarter window. Their
  // leading edges follow the D-pillar rather than the station axis.
  const at = (t, u, d) => windowPoint(state(t)[1] + u, s, t, d)
  for (let i = 0; i < 3; i++) {
    const w = 0.083 + i * 0.069
    const vent = range(10, 0.215 + i * 0.034, 0.668 + i * 0.035).map(t => {
      const k = sin(PI * smoothstep(t, 0.212 + i * 0.034, 0.672 + i * 0.035))
      const f = w + 0.057 * t * t
      return [
        at(t, f - 0.026 * k, 0.002),
        at(t, f - 0.014 * k, 0.011),
        at(t, f + 0.006 * k, 0.017),
        at(t, f + 0.019 * k, 0.004)
      ]
    })
    m.patch(
      'trim',
      vent.map(r => r.slice(0, 3)),
      black
    )
    m.patch(
      'weave',
      vent.map(r => r.slice(2))
    )
  }
}

function sweepers(m, s) {
  const pt = (z, u, h) => crown(z, s, u, h)
  const blade = (path, h) => {
    m.patch(
      'trim',
      path.map(([z, u]) => [
        pt(z - 0.009, u, 0.004 + h),
        pt(z - 0.004, u, 0.013 + h),
        pt(z + 0.005, u, 0.014 + h),
        pt(z + 0.011, u, 0.005 + h)
      ]),
      deep
    )
    m.patch(
      'trim',
      path.map(([z, u]) => [pt(z + 0.002, u, 0.015 + h), pt(z + 0.006, u, 0.015 + h)]),
      steel
    )
  }
  const wiper = t => [-1.072 + 0.052 * t * t + (s > 0 ? 0.054 * t : 0.054 * (1 - t)), 0.039 + 0.857 * t]
  blade(range(12).map(wiper), 0.003)
  m.patch(
    'trim',
    range(8).map(t => {
      const z = mix(-1.099, wiper(0.484)[0], t)
      const u = mix(0.823, 0.459, t)
      return [pt(z - 0.011, u, 0.013), pt(z, u, 0.026), pt(z + 0.009, u, 0.021)]
    }),
    deep
  )
  // The low copper demister and bus bars sit under the backlight.
  for (const z of range(8, 1.86, 2.136)) {
    m.patch(
      'trim',
      range(10, 0, 0.905).map(t => [pt(z, t, -0.004), pt(z + 0.0015, t, -0.004)]),
      0x59423a
    )
  }
  m.patch(
    'trim',
    range(9, 1.842, 2.152).map(z => [pt(z, 0.901, -0.004), pt(z, 0.912, -0.004)]),
    0x59423a
  )
  if (s < 0) return
  const pivot = (r, d) => range(15, 0, tau).map(t => pt(2.158 + 0.72 * r * cos(t), 1.4 * r * sin(t), d))
  m.patch('trim', [pivot(0.03, 0), pivot(0.028, 0.033), pivot(0.021, 0.037), pivot(0, 0.039)], deep)
  m.patch('trim', [pivot(0.013, 0.043), pivot(0.009, 0.046), pivot(0, 0.045)], steel)
  const arm = range(12).map(t => {
    const z = 2.158 - 0.075 * t - 0.007 * sin(t * PI)
    const at = (d, h) => pt(z + d, 0.045 + 0.442 * t, h)
    return [at(-0.011, 0.011), at(-0.009, 0.029), at(0.003, 0.034), at(0.008, 0.027), at(0.008, 0.018)]
  })
  m.patch('trim', arm, deep)
  const rear = range(12).map(t => [2.093 - 0.011 * t - 0.006 * sin(t * PI), 0.148 + 0.631 * t])
  blade(rear, 0.007)
}
