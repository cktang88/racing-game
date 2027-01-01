// Corsa T24. A low glasshouse, flared pressed arches, curved impact beams
// and a short high tail over a competition floor.
import { black, carbon, deep, loft, mix, range, silver, steel, tau } from './car-curves.js'
import { apron, fascia, outlet, tail } from './car-touring-ends.js'
import { aero, raceWheel } from './car-touring-kit.js'
import { bonnet, raceHardware } from './car-touring-panels.js'
import { shape, shell, flank } from './car-touring-shell.js'
import { cabin, roof } from './car-touring-glass.js'

function sills(m, s, fine, skin) {
  // The skirt is one closed section. Its turned ends grow into the rolled
  // beads at both wheels and seal the carbon blade below.
  const contour = range(fine ? 34 : 12, -0.972, m.trike ? 1.82 : 0.977).map(z => {
    const f = Math.min(1, Math.max(0, (Math.abs(z) - 0.538) / 0.433))
    const flare = 0.018 * f * f
    const lip = 0.081 + flare - 0.072 * f ** 4 * (z > 0 ? 1 : 0.81)
    const at = (h, w) => flank(skin, z, h, w)
    return [
      at(0.264 + 0.083 * f ** 2, -0.007),
      at(0.249 + 0.064 * f ** 2, 0.009),
      at(0.226 + 0.051 * f ** 2, lip * 0.32),
      at(0.189 + 0.041 * f ** 2, lip * 0.877),
      at(0.169 + 0.026 * f ** 2, lip + 0.008),
      at(0.153 + 0.008 * f ** 2, lip + 0.009),
      at(0.147, lip + 0.005),
      at(0.137, lip + 0.049),
      at(0.129, lip + 0.055),
      at(0.111, lip + 0.045),
      at(0.109, lip - 0.043),
      at(0.157, -0.092)
    ]
  })
  m.patch(
    'paint',
    contour.map(r => r.slice(0, 3))
  )
  m.patch(
    'weave',
    contour.map(r => r.slice(2))
  )
  for (const r of [contour[0], contour.at(-1)]) {
    const middle = [r[5][0] - s * 0.044, 0.169, r[5][2]]
    const loop = [...r, r[0]]
    m.patch('trim', [loop, loop.map(() => middle)], deep)
  }
  if (fine) {
    const bright = contour.map(r =>
      [0.16, 0.34].map(t => r[6].map((v, i) => mix(v, r[7][i], t) + (i === 1 ? 0.002 : 0)))
    )
    m.patch('trim', bright, steel)
  }
}

function flanks(m, s, fine, skin) {
  const at = (z, y, x) => flank(skin, z, y, x)
  const handle = (u, v, d) => at(0.194 + 0.121 * u, 0.738 + v * 0.036 + 0.008 * u, d)
  const ring = range(fine ? 32 : 10, 0, tau).map(a => {
    const u = Math.sin(a),
      v = Math.cos(a)
    const edge = (k, d) => handle(u * k * Math.sqrt(1 + v * v * 0.84), v * k * Math.sqrt(1 + u * u * 0.73), d)
    return [edge(1, -0.004), edge(0.933, 0.007), edge(0.793, 0.014), edge(0.698, 0.006), edge(0, 0.005)]
  })
  m.patch('trim', ring, black)
  m.patch(
    'trim',
    range(fine ? 12 : 4, -0.714, 0.672).map(t => [
      handle(t, 0.378, 0.011),
      handle(t, 0.407, 0.023),
      handle(t, 0.217, 0.033),
      handle(t, 0.033, 0.032),
      handle(t, -0.078, 0.013)
    ]),
    steel
  )
  if (fine) {
    // The shut line follows the door down over the scallop into the sill.
    const shut = loft(
      [
        [-0.727, 0.78],
        [-0.707, 0.71],
        [-0.688, 0.562],
        [-0.679, 0.409],
        [-0.67, 0.295],
        [-0.622, 0.256],
        [-0.51, 0.249],
        [-0.144, 0.245],
        [0.221, 0.248],
        [0.338, 0.257],
        [0.39, 0.318],
        [0.407, 0.443],
        [0.431, 0.631],
        [0.461, 0.831]
      ],
      5
    )
    const hem = shut.map(([z, y], i) => {
      const a = shut[Math.max(0, i - 1)],
        b = shut[Math.min(shut.length - 1, i + 1)]
      const k = 0.0038 / Math.hypot(a[0] - b[0], a[1] - b[1])
      return [-1, 1].map(t => at(z + t * k * (b[1] - a[1]), y + t * k * (a[0] - b[0]), 0.0045))
    })
    m.patch('trim', hem, deep)
    const line = range(44, -0.727, 0.461).map(z => {
      const y = 0.811 + 0.043 * z
      return [at(z, y - 0.002, 0.003), at(z, y + 0.002, 0.006)]
    })
    m.patch('trim', line, deep)
    const locus = range(16, 0, tau).map(q => {
      const locus = (d, r) => handle(0.727 + r * Math.cos(q), -0.35 + 3 * r * Math.sin(q), d)
      return [locus(0.011, 0.061), locus(0.017, 0.044), locus(0.017, 0)]
    })
    m.patch('trim', locus, silver)
  }
  const duct = (a, k, d) => {
    const x = Math.cos(a),
      y = Math.sin(a)
    return at(
      -0.818 + 0.067 * k * x * Math.sqrt(1 + 0.949 * y * y) + 0.023 * k * y,
      0.523 + 0.162 * k * y * Math.sqrt(1 + 0.88 * x * x),
      d
    )
  }
  const cut = range(fine ? 32 : 12, 0, tau).map(a => [
    duct(a, 1, -0.004),
    duct(a, 0.961, 0.008),
    duct(a, 0.87, 0.017),
    duct(a, 0.803, 0.004),
    duct(a, 0, 0.004)
  ])
  m.patch(
    'weave',
    cut.map(r => r.slice(0, 4))
  )
  m.patch(
    'trim',
    cut.map(r => r.slice(3)),
    black
  )
  for (const f of range(fine ? 5 : 2, -0.67, 0.633)) {
    const y = 0.523 + f * 0.162
    const blade = range(fine ? 6 : 2, -0.052, 0.052).map(t => {
      const z = -0.818 + 0.023 * f + t
      return [at(z, y - 0.011, 0.007), at(z, y, 0.025), at(z, y + 0.008, 0.027), at(z, y + 0.019, 0.008)]
    })
    m.patch('weave', blade)
  }
  // Recessed cooling slots follow the rounded corner into the front
  // brake duct and give the rear valance a second, narrower outlet.
  for (const front of [true, false]) {
    if (m.trike && !front) continue
    const mid = front ? -2.071 : 2.021,
      base = front ? 0.318 : 0.278
    const scale = front ? 0.159 : 0.128,
      rise = front ? 0.068 : 0.058
    const port = (a, r, d) => {
      const u = Math.cos(a),
        v = Math.sin(a)
      return at(
        mid + scale * r * (u * (1 + v * v * 0.429) + v * 0.064),
        base + rise * v * r * (1 + u * u * 0.452) + 0.012 * r * u,
        d
      )
    }
    const lip = range(fine ? 32 : 12, 0, tau).map(a => [
      port(a, 1.021, -0.003),
      port(a, 1, 0.012),
      port(a, 0.931, 0.018),
      port(a, 0.876, 0.015),
      port(a, 0.791, 0.014),
      port(a, 0.422, 0.013),
      port(a, 0, 0.013)
    ])
    m.patch(
      'weave',
      lip.map(r => r.slice(0, 4))
    )
    m.patch(
      'trim',
      lip.map(r => r.slice(3)),
      black
    )
    if (fine)
      for (const y of front ? [-0.375, 0.083, 0.519] : [-0.237, 0.248]) {
        const blade = range(9, -0.74, 0.74).map(u => {
          const z = mid + scale * (u + 0.064 * y),
            h = base + rise * y + 0.012 * u
          return [at(z, h - 0.006, 0.013), at(z, h, 0.022), at(z, h + 0.006, 0.022), at(z, h + 0.011, 0.012)]
        })
        m.patch('trim', blade, carbon)
      }
  }
  sills(m, s, fine, skin)
}

export const touring = {
  profile: shape,
  roof,
  shell,
  ownFloor: true,
  square: true,
  bow: 0.216,
  stern: 0.197,
  stripes: [
    [0.094, 0.139],
    [0.152, 0.162]
  ],
  trikeSpan: 0.67,
  shadowWing: { sport: [1.214, 0.953, 0.146], fin: [1.425, 0.984, 0.184] },
  printCenter: -0.198,
  printHeight: 0.521,
  decal: 'none',
  outlet,
  apron,
  aero,
  spokes: raceWheel,
  body(m, s, fine, skin) {
    cabin(m, s, fine, skin)
    flanks(m, s, fine, skin)
    bonnet(m, s, fine, skin)
    raceHardware(m, s, fine, skin)
    fascia(m, s, fine, skin[0], skin)
    tail(m, s, fine, skin.at(-1), skin)
  }
}
