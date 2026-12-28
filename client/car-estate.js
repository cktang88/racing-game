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
import { dieci } from './car-estate-wheel.js'
import { kit } from './car-estate-aero.js'
import { tail, outlet, apron } from './car-estate-tail.js'
import { valance } from './car-estate-face.js'
import { MathUtils } from 'three'

const { min, max, cos, sin, abs, PI } = Math
const { smoothstep } = MathUtils
const alloy = 0x91a1b2

const panels = [
  // Station, width, bonnet or deck, shoulder, door waist.
  [-2.315, 0.989, 0.749, 0.79, 0.746],
  [-2.202, 1.007, 0.774, 0.821, 0.757],
  [-1.961, 1.024, 0.807, 0.875, 0.765],
  [-1.748, 1.048, 0.826, 0.916, 0.808],
  [-1.435, 1.053, 0.848, 0.927, 0.841],
  [-1.145, 1.045, 0.872, 0.937, 0.845],
  [-0.966, 1.014, 0.897, 0.946, 0.848],
  [-0.692, 0.978, 0.907, 0.957, 0.851],
  [-0.131, 0.971, 0.915, 0.969, 0.853],
  [0.429, 0.979, 0.929, 0.98, 0.86],
  [0.737, 1.014, 0.936, 0.997, 0.871],
  [0.982, 1.064, 0.946, 1.017, 0.882],
  [1.352, 1.086, 0.964, 1.037, 0.891],
  [1.723, 1.078, 0.987, 1.042, 0.898],
  [1.952, 1.052, 1.006, 1.039, 0.897],
  [2.118, 1.026, 1.011, 1.027, 0.904],
  [2.254, 0.991, 0.991, 0.998, 0.923]
]
panels.doorRelief = 0.502
panels.blade = true

const cabin = [
  // Station, crown, roof edge, sill width and height
  [-1.219, 0.862, 0.77, 0.869, 0.904],
  [-1.062, 0.979, 0.768, 0.889, 0.928],
  [-0.864, 1.109, 0.75, 0.89, 0.959],
  [-0.568, 1.286, 0.719, 0.887, 0.969],
  [-0.349, 1.397, 0.702, 0.883, 0.974],
  [-0.18, 1.442, 0.7, 0.883, 0.979],
  [0.154, 1.465, 0.706, 0.885, 0.986],
  [0.633, 1.466, 0.71, 0.899, 1.004],
  [1.162, 1.453, 0.709, 0.908, 1.033],
  [1.479, 1.439, 0.706, 0.91, 1.047],
  [1.679, 1.404, 0.7, 0.902, 1.053],
  [1.812, 1.349, 0.695, 0.895, 1.054],
  [2.02, 1.194, 0.697, 0.876, 1.042],
  [2.16, 1.073, 0.704, 0.849, 1.022],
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
    const a = -0.186 - 0.746 * t - 0.092 * t * t
    const b = 1.271 + 0.636 * t + 0.068 * sin(t * PI)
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
  mullion(t => 0.178 - 0.047 * t, 0.051)
  mullion(t => 0.809 + 0.27 * t, 0.041)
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
  roofChannel(m, s, detailed)
  sail(m, s, state, detailed)
  if (detailed) {
    sweepers(m, s)
  }
}

function body(m, s, detailed, skin) {
  greenhouse(m, s, detailed)
  flanks(m, s, detailed)
  mirrors(m, s, detailed)
  bonnet(m, s, detailed)
  valance(m, s, detailed, skin[0])
  tail(m, s, detailed, skin.at(-1))
}
export const estate = {
  profile: panels,
  roof: cabin,
  // For wet reflections each aero option gives height, half span and distance forward of the lamps.
  shadowWing: { wing: [2.147, 1.247, 0.53], fin: [1.8, 0.975, 0.262], sport: [1.485, 0.793, 0.281] },
  bow: 0.207,
  stern: 0.164,
  square: true,
  apron,
  body,
  spokes: dieci,
  aero: kit,
  roofWing: true,
  printHeight: 0.525,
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

function fender(m, s, detailed, skin) {
  // A deep wing outlet behind each front tyre. Trace the door skin so
  // the carbon inlet frame wraps the flare without crossing the seam.
  const frame = loft(
    [
      [-1.036, 0.693, -0.906, 0.722],
      [-1.021, 0.676, -0.902, 0.705],
      [-0.99, 0.592, -0.9, 0.631],
      [-0.952, 0.518, -0.895, 0.532],
      [-0.937, 0.5, -0.894, 0.499]
    ],
    detailed ? 3 : 1
  )
  const at = (z, y, d) => {
    const { h, bottom } = section(z, s, panels)
    return skin(z, (h - y) / (h - bottom), d)
  }
  const grid = frame.map(([a, b, c, d]) => {
    const p = (t, u) => at(mix(a, c, t), mix(b, d, t), u)
    return [
      p(-0.04, -0.015),
      p(0, 0.043),
      p(0.11, 0.048),
      p(0.24, 0.044),
      p(0.71, 0.033),
      p(0.83, 0.023),
      p(0.93, 0.02),
      p(1, 0.002),
      p(1.03, -0.007)
    ]
  })
  const layer = (finish, a, b, tint) =>
    m.patch(
      finish,
      grid.map(row => row.slice(a, b + 1)),
      tint
    )
  layer('weave', 0, 2)
  layer('trim', 2, 3, steel)
  layer('trim', 3, 5, black)
  layer('glass', 5, 8)
  for (const end of [grid[0], grid.at(-1)]) m.patch('weave', [end, end.map(() => end[0])])
  if (!detailed) return
  const badge = range(7, -1.016, -0.904).map(z => {
    const y = 0.643 + 0.173 * (z + 1.016)
    return [at(z, y - 0.02, 0.018), at(z, y - 0.013, 0.053), at(z, y + 0.014, 0.054), at(z, y + 0.019, 0.013)]
  })
  m.patch('weave', badge)
  // A pair of angled strokes and two inset rings carry the V8 badge.
  const stroke = (z, y, depth) => {
    const station = -0.954 - s * (z + 0.977)
    return at(station, 0.643 + 0.173 * (station + 1.016) + y, depth + 0.008)
  }
  m.patch(
    'trim',
    [
      [stroke(-0.998, 0.009, 0.049), stroke(-0.992, 0.009, 0.049)],
      [stroke(-0.985, -0.012, 0.049), stroke(-0.982, -0.012, 0.049)],
      [stroke(-0.975, 0.009, 0.049), stroke(-0.969, 0.009, 0.049)]
    ],
    silver
  )
  for (const y of [-0.006, 0.005])
    m.patch(
      'trim',
      range(8, 0, tau).map(a =>
        [0.008, 0.004].map(r => stroke(-0.957 + 1.27 * r * cos(a), y + r * sin(a), 0.05))
      ),
      silver
    )
}

function flanks(m, s, detailed) {
  const side = z => section(z, s, panels, m.trike)
  const skin = (z, v, d) => doorPoint(side(z), v, d)
  // Concave lower door under a sharp return. The factory stripe
  // follows the rocker blade and turns upward at the cooling inlet.
  const path = range(detailed ? 28 : 12, -0.973, 0.963)
  const sill = path.map(z => {
    const power = smoothstep(z, 0.607, 0.952)
    const front = 1 - smoothstep(z, -0.969, -0.612)
    const taper = smoothstep(z, -0.917, 0.759)
    const w = profile(panels, z)[0]
    const p = (dx, y) => [(w + dx) * s, y, z]
    const fold = 0.824 + 0.019 * front - 0.028 * taper - 0.121 * power
    const rise = 0.011 * front + 0.016 * taper + 0.065 * power
    const press = 0.013 + taper * 0.009
    return [
      skin(z, fold - 0.044, -0.012),
      skin(z, fold - 0.011, 0.002),
      skin(z, fold + 0.002, 0.016),
      skin(z, fold + 0.036, press),
      p(-0.032, 0.217 + rise),
      p(-0.003, 0.183 + rise * 0.82),
      p(0.012, 0.162 + rise * 0.23),
      p(0.031, 0.144 + rise * 0.21),
      p(0.049, 0.133 + rise * 0.18),
      p(0.051, 0.112),
      p(0.042, 0.101),
      p(-0.108, 0.112),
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
  band('paint', 0, 3)
  band('paint', 3, 5)
  band('weave', 5, 7)
  band('trim', 7, 8, steel)
  band('weave', 8, 13)
  for (const row of [sill[0], sill.at(-1)]) m.patch('trim', [row, row.map(() => row[10])], black)
  m.patch(
    'stock',
    sill.map(row =>
      [3, 4].map(i => {
        const [x, y, z] = row[i]
        return [x + s * 0.003, y + 0.001, z]
      })
    )
  )
  fender(m, s, detailed, skin)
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
  // The shoulder runs straight across the wheel crown before folding
  // into the door. Split the rolled outer edge off the broad top face
  // so the hard line catches a highlight while the body turns.
  for (const axle of [-1.405, 1.41]) {
    if (m.trike && axle > 0) continue
    const sweep = loft(
      [
        [-0.486, 0.192, -0.097, 0.044],
        [-0.46, 0.348, -0.014, 0.075],
        [-0.448, 0.536, 0.014, 0.095],
        [-0.362, 0.682, 0.027, 0.098],
        [-0.221, 0.778, 0.035, 0.096],
        [-0.11, 0.813, 0.038, 0.078],
        [0.117, 0.813, 0.038, 0.078],
        [0.221, 0.779, 0.033, 0.082],
        [0.374, 0.657, 0.026, 0.096],
        [0.442, 0.531, 0.016, 0.09],
        [0.46, 0.342, -0.015, 0.081],
        [0.484, 0.191, -0.091, 0.052]
      ],
      3
    )
    const shell = sweep.map(([u, y, dx, r]) => {
      const dz = Math.sign(u) * (1 - smoothstep(y, 0.4, 0.781))
      const dy = smoothstep(y, 0.37, 0.77)
      const at = (d, shift) => {
        const z = axle + u + dz * shift
        const w = profile(panels, z)[0]
        return [s * (w + dx + d), y + dy * shift, z]
      }
      return [
        at(-0.083, r),
        at(-0.044, r * 0.63),
        at(-0.011, 0.018),
        at(0, 0.004),
        at(0.001, -0.003),
        at(-0.013, -0.02),
        at(-0.051, -0.026)
      ]
    })
    m.patch(
      'paint',
      shell.map(row => row.slice(0, 4))
    )
    m.patch(
      'paint',
      shell.map(row => row.slice(3))
    )
    for (const end of [shell[0], shell.at(-1)]) m.patch('paint', [end, end.map(() => end[1])])
  }
  if (s > 0 && !m.trike) {
    const door = range(29, 0, tau)
    const cap = (t, h, d) => skin(1.943 + 0.068 * h * cos(t), 0.196 + 0.093 * h * sin(t), d)
    m.patch(
      'trim',
      door.map(t => [cap(t, 1.059, 0.011), cap(t, 0.954, 0.011)]),
      deep
    )
    m.patch(
      'paint',
      door.map(t => [cap(t, 0.954, 0.011), cap(t, 0.89, 0.009), cap(t, 0.4, 0.009), cap(t, 0, 0.01)])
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
    const x = 1.08 + 0.132 * u * t
    const z = -0.651 + d + 0.055 * u * t
    const y = 1.023 + 0.071 * u * b * (1 + 0.094 * t) + 0.009 * u * t
    return pt(x, y, z)
  }
  const bands = (kind, parts, c) =>
    m.patch(
      kind,
      angles.map(a => parts.map(([u, d]) => at(a, u, d))),
      c
    )
  bands('weave', [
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
      shoulder(s, z, x - 0.044, -0.005),
      shoulder(s, z, x - 0.015, 0.012),
      shoulder(s, z, x, 0.012),
      shoulder(s, z, x + 0.008, 0.007),
      shoulder(s, z, x + 0.029, -0.005)
    ]
  })
  // Bring the two shut lines together at a flush leading corner.
  lip.unshift([
    [s * 0.429, 0.735, -2.324],
    [s * 0.451, 0.739, -2.324],
    [s * 0.464, 0.741, -2.324],
    [s * 0.472, 0.74, -2.324],
    [s * 0.482, 0.737, -2.324]
  ])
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
  // Recessed slots in a carbon extractor. Taper the edges down
  // to the paint at both ends, leaving a low spine between the slots
  // and the bonnet crease.
  const edge = loft(
    [
      [-1.863, 0.361, 0.483, 0.005],
      [-1.835, 0.318, 0.532, 0.013],
      [-1.776, 0.315, 0.547, 0.016],
      [-1.466, 0.361, 0.614, 0.02],
      [-1.332, 0.426, 0.643, 0.013],
      [-1.298, 0.463, 0.607, 0.009]
    ],
    detailed ? 2 : 1
  )
  const tray = edge.map(([z, left, right, h]) => {
    const p = (t, d) => shoulder(s, z, mix(left, right, t), d)
    return [
      p(0, -0.003),
      p(0.013, h - 0.005),
      p(0.045, h - 0.002),
      p(0.087, h),
      p(0.104, 0.009),
      p(0.202, 0.009),
      p(0.373, 0.009),
      p(0.5, 0.009),
      p(0.703, 0.009),
      p(0.878, 0.009),
      p(0.89, h),
      p(0.954, h - 0.002),
      p(0.982, h - 0.005),
      p(1, -0.003)
    ]
  })
  m.patch(
    'trim',
    tray.map(r => r.slice(3, 11)),
    black
  )
  for (const start of [0, 10]) {
    const rail = tray.map(r => r.slice(start, start + 4))
    m.patch('weave', rail)
  }
  for (const row of [tray[0], tray.at(-1)])
    m.patch('trim', [row, row.map(([x, y, z]) => [x, y - 0.016, z])], deep)
  for (const z of [-1.756, -1.67, -1.584, -1.498]) {
    const grid = range(detailed ? 7 : 3).map(t => {
      const p = (d, h) => {
        const station = z + d + 0.008 * t
        const [left, right] = profile(edge, station)
        return shoulder(s, station, mix(left, right, 0.079 + 0.819 * t), h)
      }
      const h = 0.014 + 0.009 * 4 * t * (1 - t)
      return [p(-0.033, 0.007), p(0.017, h - 0.002), p(0.021, h), p(0.025, h - 0.002), p(0.027, 0.007)]
    })
    m.patch(
      'weave',
      grid.map(r => r.slice(0, 3))
    )
    if (detailed)
      m.patch(
        'trim',
        grid.map(r => r.slice(2, 4)),
        steel
      )
    m.patch(
      'trim',
      grid.map(r => r.slice(detailed ? 3 : 2)),
      deep
    )
  }
  const end = edge.at(-1)[0]
  const caps = range(detailed ? 5 : 2, -1.441, end).map(z => {
    const [left, right, lift] = profile(edge, z)
    return range(detailed ? 7 : 3, 0.061, 0.94).map(t => shoulder(s, z, mix(left, right, t), lift))
  })
  m.patch('weave', caps)
  m.patch('trim', [caps[0], caps[0].map(([x, y, z]) => [x, y - 0.013, z + 0.007])], deep)
}

// Flush roof channels replace luggage rails. The small blade antenna
// straddles the central rib ahead of the spoiler.
function roofChannel(m, s, detailed) {
  const p = (z, x, h) => crown(z, s, x / profile(cabin, z)[1], h)
  const stations = range(detailed ? 22 : 8, -0.232, 1.728)
  const seams = stations.map(z => {
    const x = 0.614 + 0.019 * smoothstep(z, -0.17, 1.422)
    return [
      p(z, x - 0.018, -0.001),
      p(z, x - 0.011, 0.004),
      p(z, x, 0.006),
      p(z, x + 0.022, 0.005),
      p(z, x + 0.028, 0.003),
      p(z, x + 0.03, -0.004)
    ]
  })
  m.patch(
    'trim',
    seams.map(row => row.slice(0, 3)),
    deep
  )
  m.patch(
    'trim',
    seams.map(row => row.slice(2, 4)),
    carbon
  )
  m.patch(
    'trim',
    seams.map(row => row.slice(3)),
    steel
  )

  const base = loft(
    [
      [1.027, 0, 0.002],
      [1.093, 0.036, 0.018],
      [1.151, 0.042, 0.049],
      [1.22, 0.039, 0.077],
      [1.251, 0.034, 0.08],
      [1.261, 0.033, 0.073],
      [1.28, 0.027, 0.024],
      [1.288, 0, 0.004]
    ],
    detailed ? 2 : 1
  )
  const fin = base.map(([z, x, h]) => [
    p(z, 0, h),
    p(z, x * 0.34, h * 0.91),
    p(z, x * 0.52, h * 0.28),
    p(z, x * 0.91, 0.011),
    p(z, x, 0.006),
    p(z, x, -0.003)
  ])
  m.patch(
    'paint',
    fin.map(r => r.slice(0, 5))
  )
  m.patch(
    'trim',
    fin.map(r => r.slice(4)),
    black
  )
}

function sail(m, s, state, detailed) {
  const diagonal = range(detailed ? 17 : 7, 0.023, 0.883).map(t => {
    const z = state(t)[1] + 0.011 + 0.053 * sin(PI * t)
    const at = (u, d) => windowPoint(z + u, s, t, d)
    const w = 0.076 - 0.051 * t
    return [at(-0.021, -0.004), at(0, 0.006), at(0.015, 0.011), at(w, 0.011), at(w + 0.006, 0.001)]
  })
  m.patch(
    'trim',
    diagonal.map(r => r.slice(0, 3)),
    deep
  )
  m.patch(
    'stock',
    diagonal.map(r => r.slice(2))
  )
  const hatch = range(detailed ? 13 : 5, 0.063, 0.913).map(t => {
    const z = 1.71 + 0.378 * t + 0.019 * t * t
    const tip = 0.025 + 0.09 * smoothstep(t, 0.25, 0.81)
    const at = (u, d) => windowPoint(z + u, s, t, d)
    return [at(-0.011, -0.005), at(0, 0.011), at(0.012, 0.018), at(tip, 0.013), at(tip + 0.014, 0.002)]
  })
  m.patch('glass', hatch)
  m.patch(
    'trim',
    hatch.map(r => r.slice(1, 3)),
    carbon
  )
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
