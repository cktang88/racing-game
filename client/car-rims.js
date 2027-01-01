import { Color } from 'three'
import { castings, castWheel, castRotor } from './car-castings.js'
import { black, deep, steel, silver, range, tau, mix, radius } from './car-curves.js'

// The shape cache is finite. A custom colour gets one short-lived copy per
// wheel profile on this car, shared by every matching axle. Keep the lip,
// wheel nuts, caliper, rotor and tread on their original materials.
export function customiseRim(source, choice, pool, wallInk) {
  const { rimBands, sidewallBand } = source.userData
  const paint = choice !== 'factory' && rimBands
  const print = sidewallBand && wallInk != null
  if (!paint && !print) return source
  if (pool.has(source)) return pool.get(source)
  const result = source.clone()
  const pixels = result.attributes.color.array
  function tint([first, last, tone], dye) {
    const channel = v => Math.round(65535 * Math.min(1, tone ? (v * 0.93 + 0.009) * tone : v))
    const r = channel(dye.r),
      g = channel(dye.g),
      b = channel(dye.b)
    for (let i = first; i < last; i += 3) {
      pixels[i] = r
      pixels[i + 1] = g
      pixels[i + 2] = b
    }
  }
  if (paint) {
    const dye = new Color(choice)
    for (const band of rimBands) tint(band, dye)
  }
  // The transfer takes its exact ink colour, without the metal's tint.
  if (print) tint(sidewallBand, new Color(wallInk))
  pool.set(source, result)
  return result
}

// Alloy surfaces have their own finish in the packed material lookup.
export const bronze = 0xb07e47
export const gold = 0xdba65e

const repeats = { mono: 5, sabre: 7, lace: 12, aero: 18 }

// Radial stations in metres. On the road wheels the calliper occupies
// r=0.15–0.26 and ends at x=-0.030. Keep the rear shoulder clear of it.
function spokes(style, build) {
  const n = repeats[style]
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    if (style === 'mono') {
      build(a, [
        [0.066, -0.018, 0, 0.556],
        [0.08, -0.008, 0, 0.498],
        [0.104, -0.004, 0, 0.338],
        [0.125, 0.002, 0.006, 0.244],
        [0.166, 0.008, 0.014, 0.186],
        [0.221, 0.01, 0.022, 0.133],
        [0.25, 0.008, 0.03, 0.137],
        [0.26, 0.007, 0.031, 0.16],
        [0.277, -0.002, 0.034, 0.224]
      ])
    } else if (style === 'sabre') {
      build(a, [
        [0.068, -0.018, 0, 0.366],
        [0.098, -0.01, -0.032, 0.241],
        [0.155, 0.001, 0.028, 0.174],
        [0.206, 0.005, 0.139, 0.133],
        [0.252, 0.004, 0.288, 0.12],
        [0.283, -0.006, 0.449, 0.124]
      ])
    } else if (style === 'lace') {
      // Adjacent Y branches meet at the same radius. The next pair
      // diverges again, making a diamond with a real opening to the disc.
      for (const side of [-1, 1]) {
        build(
          a,
          [
            [0.074, -0.013, side * 0.033, 0.11],
            [0.096, -0.004, side * 0.126, 0.082],
            [0.133, 0.001, (side * tau) / (2 * n), 0.06],
            [0.166, 0.004, side * 0.399, 0.048],
            [0.195, 0.003, (side * tau) / n, 0.044],
            [0.225, 0.002, side * 0.658, 0.038],
            [0.256, -0.006, (side * tau * 1.5) / n, 0.051]
          ],
          side
        )
      }
    } else {
      build(a, [
        [0.184, 0.002, 0, 0.133],
        [0.206, 0.005, 0.026, 0.117],
        [0.246, 0.008, 0.147, 0.104],
        [0.283, -0.005, 0.303, 0.106]
      ])
    }
  }
}

export function forge(m, polar, style, turned) {
  // A rolled lip, a machined edge and a small radius from the barrel to
  // the spoke heel. Preserve the inboard clearance of the existing tyre.
  const tint = castings[style]?.tint ?? (style === 'mono' ? bronze : style === 'lace' ? gold : steel)
  turned(
    [
      [-0.021, 0.269],
      [-0.009, 0.272],
      [0.002, 0.276],
      [0.006, 0.282],
      [0.004, 0.287]
    ],
    tint,
    40,
    '',
    0.84
  )
  turned(
    [
      [0.006, 0.282],
      [0.007, 0.285],
      [0.005, 0.288]
    ],
    silver,
    40
  )
  if (style !== 'aero' && !castings[style]) {
    turned(
      [
        [-0.016, 0.068],
        [-0.007, 0.078],
        [-0.009, 0.083],
        [-0.023, 0.087]
      ],
      tint,
      25,
      '',
      0.76
    )
  }
  if (castings[style]) return castWheel(m, (r, a, x) => polar(x, r, a), style, 'full')
  if (style === 'lace') {
    turned(
      [
        [-0.014, 0.248],
        [-0.002, 0.252],
        [-0.002, 0.273],
        [-0.006, 0.277]
      ],
      steel,
      48,
      '',
      0.67
    )
    turned(
      [
        [-0.007, 0.271],
        [0.002, 0.275],
        [0.005, 0.28],
        [0.003, 0.286]
      ],
      silver,
      48
    )
    // Recessed two-piece mounting flange and machined fasteners.
    for (let i = 0; i < 24; i++) {
      const a = ((i + 0.5) * tau) / 24
      if (m.fastener) {
        m.fastener(a, 0.263, 0.008, -0.001, silver)
        continue
      }
      m.patch(
        'trim',
        range(6, 0, tau).map(t =>
          [0.008, 0.005, 0].map(r =>
            polar(r === 0.008 ? -0.001 : 0.002, 0.263 + Math.sin(t) * r, a + (Math.cos(t) * r) / 0.263)
          )
        ),
        silver
      )
    }
  }
  if (style === 'aero') {
    // The running legend occupies a separate square in the existing tyre
    // atlas. It turns with the cover and uses the same anisotropic filter.
    turned(
      [
        [-0.016, 0.07],
        [0.002, 0.091],
        [0.006, 0.112],
        [0.01, 0.167],
        [0.009, 0.185],
        [0.007, 0.197],
        [-0.017, 0.197]
      ],
      silver,
      48,
      'legend',
      0.94
    )
    turned(
      [
        [0.008, 0.088],
        [0.009, 0.095],
        [0.008, 0.101]
      ],
      deep,
      40
    )
    turned(
      [
        [0.009, 0.096],
        [0.01, 0.099]
      ],
      steel,
      40,
      '',
      0.49
    )
    turned(
      [
        [0.011, 0.173],
        [0.011, 0.177]
      ],
      deep,
      40
    )
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9
      m.patch(
        'trim',
        range(4, a, a + 0.122).map(t => [polar(0.012, 0.182, t), polar(0.012, 0.19, t + 0.034)]),
        i % 3 ? deep : 0xf14b18
      )
    }
  }

  spokes(style, (a, stations, side) => {
    const wide = style === 'mono',
      fan = style === 'aero',
      braid = style === 'lace'
    const rows = stations.map(([r, x, d, w]) => {
      const p = (t, h) => polar(x + h, r, a + d + t * w)
      // Tilt through the swept face and radius the leading edge. The
      // sun tracks the two distinct chamfers as the assembly turns.
      if (braid)
        return [
          p(-1.06, -0.014),
          p(-0.86, -0.003),
          p(0, side === 1 ? 0.003 : 0.001),
          p(0.86, -0.003),
          p(1.06, -0.014)
        ]
      if (wide)
        return [
          p(-1.13, -0.023),
          p(-1, -0.005),
          p(-0.84, -0.001),
          p(-0.66, 0.003),
          p(-0.535, 0.001),
          p(-0.458, -0.002),
          p(0.47, -0.002),
          p(0.536, 0.001),
          p(0.665, 0.003),
          p(0.837, -0.001),
          p(1, -0.004),
          p(1.13, -0.023)
        ]
      return [
        p(-1.11, -0.021),
        p(-1, -0.004),
        p(-0.796, 0.001),
        p(-0.61, 0.002),
        p(-0.26, 0.0),
        p(0.763, fan ? -0.014 : -0.007),
        p(1, fan ? -0.017 : -0.01),
        p(1.063, -0.022)
      ]
    })
    const band = (from, to, colour, tone = 0) =>
      m.rim(
        rows.map(row => row.slice(from, to + 1)),
        colour,
        tone
      )
    if (braid) {
      band(0, 1, steel, 0.36)
      band(1, 3, gold, 1)
      band(3, 4, steel, 0.36)
    } else if (wide) {
      band(0, 1, deep)
      band(1, 5, bronze, 0.97)
      band(5, 6, 0x896760, 0.71)
      band(6, 10, bronze, 0.97)
      band(10, 11, deep)
    } else {
      band(0, 1, deep)
      band(1, 3, silver)
      band(3, 6, fan ? steel : 0x73757b, 1)
      band(6, 7, black)
    }
  })
}

// The distant cars keep the same spoke count, centre disc and silhouette
// within a single chassis draw. A small depth step clears the baked rotor.
export function projectRim(m, at, style, level = 'far') {
  const near = level === 'near'
  const tiny = level === 'small'
  // Join the reduced spoke ends to the central cap and the barrel. At
  // overtaking distance a disconnected endpoint reads as a broken spoke.
  const ring = (n, inner, outer, tint, tone = 0, depth = 0.009) =>
    m.rim(
      range(n, 0, tau).map(a => [at(inner, a, depth), at(outer, a, depth + 0.001)]),
      tint,
      tone
    )
  if (castings[style]) return castWheel(m, (r, a, x) => at(r / radius, a, x), style, level)
  if (!tiny) ring(12, 0.069, 0.22, steel)
  if (!tiny && style === 'lace') ring(22, 0.677, 0.774, steel, 0.67)
  if (!tiny && style === 'aero') {
    ring(21, 0.19, 0.53, silver, 0.95)
    ring(14, 0.406, 0.435, deep, 0, 0.012)
  }
  spokes(style, (a, stations) => {
    const reduced = tiny
      ? [stations[0], stations.at(-1)]
      : near
        ? stations
        : style === 'lace'
          ? [stations[0], stations[2], stations[4], stations.at(-1)]
          : [stations[0], stations[Math.floor(stations.length / 2)], stations.at(-1)]
    const rows = reduced.map(([r, , d, w], i) => {
      const q = i === reduced.length - 1 && style !== 'lace' ? 0.777 : r / radius
      const x = near ? stations[i][1] : 0.005
      return near
        ? [at(q, a + d - w, x - 0.006), at(q, a + d - 0.32 * w, x + 0.002), at(q, a + d + w, x - 0.003)]
        : [at(q, a + d - w, 0.005), at(q, a + d + w, 0.009)]
    })
    m.rim(rows, style === 'mono' ? bronze : style === 'lace' ? gold : silver, 0.88)
  })
}

// Hovercraft use the same selector. Keep the airflow open across the
// titanium ring of the nacelle, with a different stagger for each rotor.
export function rotor(m, at, style, detailed) {
  const fan = style === 'aero'
  const design = castings[style]
  const hub = design?.hub ?? (fan ? 0.158 : 0.088)
  const n = repeats[style]
  const turned = (rows, tint, tone = 0, finish = 'trim') => {
    const path = range(detailed ? 32 : 16, 0, tau).map(q => rows.map(([r, x]) => at(r, q, x)))
    if (tone) m.rim(path, tint, tone)
    else m.patch(finish, path, tint)
  }
  turned(
    [
      [0.345, 1.178],
      [0.335, 1.187],
      [0.321, 1.19]
    ],
    design?.tint ?? silver,
    0.92
  )
  turned(
    [
      [0.278, 1.141],
      [0.274, 1.173],
      [0.264, 1.174]
    ],
    steel
  )
  turned(
    [
      [hub + 0.008, 1.142],
      [hub, 1.183],
      [0.062, 1.203]
    ],
    design?.tint ?? silver,
    0.92
  )
  turned(
    [
      [0.063, 1.204],
      [0.046, 1.211]
    ],
    null,
    0,
    'blue'
  )
  turned(
    [
      [0.046, 1.211],
      [0, 1.219]
    ],
    deep
  )
  if (design) return castRotor(m, at, style, detailed, turned)
  if (fan)
    turned(
      [
        [0.146, 1.189],
        [0.14, 1.191]
      ],
      deep
    )
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    const bend = style === 'mono' ? 0.154 : style === 'sabre' ? 0.67 : fan ? 0.31 : 0.475
    const width = style === 'lace' ? 0.193 : (0.76 * tau) / n
    for (const k of style === 'lace' ? [-1, 1] : [1]) {
      const blade = range(detailed ? 5 : 2).map(t => {
        const r = mix(hub - 0.004, 0.273, t)
        const q = a + bend * t * t + k * (style === 'lace' ? 0.11 + 0.096 * Math.sin(2 * t * Math.PI) : 0)
        return [
          at(r, q, 1.154),
          at(r, q + 0.12 * width, 1.179),
          at(r, q + 0.29 * width, 1.181),
          at(r, q + 0.87 * width, 1.145),
          at(r, q + width, 1.136)
        ]
      })
      if (detailed) {
        m.rim(
          blade.map(row => row.slice(0, 3)),
          silver,
          1
        )
        m.rim(
          blade.map(row => row.slice(2)),
          steel,
          0.62
        )
      } else
        m.rim(
          blade.map(row => [row[1], row[4]]),
          silver,
          0.88
        )
    }
  }
}
