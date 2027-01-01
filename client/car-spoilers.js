import { range, loft, mix, carbon, deep, steel, silver, black, tau } from './car-curves.js'
import { overhead, section, web } from './car-aero-studio.js'
import { panel, pin, seatHeight, shoe } from './car-aero.js'
import { tailKits } from './aero-layout.js'

// Half-span stations give the trailing edge (x, y, z), chord, thickness,
// incidence and optional bank of the section, all in local deck space.
// The thin brake lens follows the trailing edge and shares the car's
// brake circuit. No per-frame meshes or materials are needed for a kit.
function foil(m, p, detailed, stations, finish, lamp = false, curved = false) {
  const skin = detailed && finish === 'weave' ? 'weave' : finish === 'paint' ? 'paint' : 'trim'
  const span = curved && detailed ? loft(stations, m.studio ? 8 : 3) : stations
  const rows = span.map(([x, y, z, chord, width, rise, bank = 0]) => {
    const dx = width * Math.sin(bank),
      dy = width * Math.cos(bank)
    return (u, v, offset = 0) => p(x + v * dx, y + v * dy - (1 - u) * rise, z - (1 - u) * chord + offset)
  })
  const patch = (key, profile, tint) =>
    m.patch(
      key,
      rows.map(at => profile.map(uv => at(...uv))),
      tint
    )
  const top = [
    [1, 0.32],
    [0.74, 0.42],
    [0.32, 0.48],
    [0.12, 0.43],
    [0.025, 0.26],
    [0, 0]
  ]
  const lower = [
    [0, 0],
    [0.028, -0.24],
    [0.172, -0.45],
    [0.38, -0.5],
    [0.68, -0.47],
    [1, -0.32]
  ]
  const [upper, bottom] = m.studio
    ? section(lamp)
    : detailed
      ? [top, lower]
      : [
          [top[0], top[2], top[5]],
          [lower[0], lower[3], lower[5]]
        ]
  patch(skin, upper, carbon)
  patch('trim', bottom, deep)
  patch('trim', [bottom.at(-1), upper[0]], steel)
  if (lamp)
    patch('lamp', [
      [1, -0.29, 0.001],
      [1, -0.19, 0.005],
      [1, 0, 0.006],
      [1, 0.19, 0.005],
      [1, 0.29, 0.001]
    ])
  for (const row of [rows[0], rows.at(-1)]) {
    if (row(1, 0)[0] === 0) continue
    const edge = [...upper, ...bottom.slice(1), upper[0]].map(uv => row(...uv))
    m.patch('trim', [edge, edge.map(() => row(0.5, 0))], carbon)
  }
}

// The top and base can follow different sweep angles. One bevel on each
// corner lets a painted pillar catch the thin light strips in the garage.
function strut(m, p, stations, finish, detailed) {
  if (m.studio) return web(m, p, stations, finish === 'paint')
  const rows = stations.map(([x, y, z, width, chord]) => {
    const at = (a, b) => p(x + a * width, y, z + b * chord)
    return detailed
      ? [
          at(-0.66, -1),
          at(0.66, -1),
          at(1, -0.87),
          at(1, 0.79),
          at(0.64, 1),
          at(-0.64, 1),
          at(-1, 0.79),
          at(-1, -0.87),
          at(-0.66, -1)
        ]
      : [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), at(-1, -1)]
  })
  m.patch(finish, rows, carbon)
  const cap = rows.at(-1)
  m.patch('trim', [cap, cap.map(() => cap[0])], deep)
}

function lip(m, p, seat, detailed, width) {
  const rows = range(m.studio ? 41 : detailed ? 24 : 10).map(t => {
    const x = width * t,
      base = x * (m.modelId === 'estate' ? 0.765 : 0.87)
    const z = 2.149 - 0.16 * t ** 4
    const front = z - 0.152,
      h = seat(base, z),
      y = seat(base, front)
    // A dropped centre and two kicked-up tips leave a low saddle for
    // the engine vents. The factory lip runs across the whole tail.
    const dip = Math.min(1, Math.max(0, (t - 0.236) / 0.297))
    const tip = Math.max(h, y) + 0.065 + dip * dip * (3 - 2 * dip) * 0.102 + 0.04 * t ** 4
    return [
      p(base, y - 0.017, front),
      p(base, y + 0.009, front + 0.038),
      p(base * 0.55 + x * 0.45, mix(y, tip, 0.44), z + 0.006),
      p(x, tip - 0.013, z + 0.088),
      p(x + 0.002, tip, z + 0.106),
      p(x + 0.002, tip - 0.004, z + 0.124),
      p(x, tip - 0.025, z + 0.128),
      p(base, h + 0.028, z + 0.016),
      p(base, h - 0.016, z)
    ]
  })
  const skins = m.studio ? rows.map(row => loft(row, 4)) : rows
  const k = m.studio ? 4 : 1
  m.patch(
    'paint',
    skins.map(r => r.slice(0, 3 * k + 1))
  )
  m.patch(
    detailed ? 'weave' : 'trim',
    skins.map(r => r.slice(3 * k, 6 * k + 1)),
    carbon
  )
  m.patch(
    'paint',
    skins.map(r => r.slice(6 * k))
  )
  const tip = skins.at(-1)
  m.patch('trim', [tip, tip.map(() => tip[0])], deep)
}

// A one-piece engine cover with a raised rubber perimeter and real slots
// between the aluminium louvres. The outer corners cantilever off the plinth.
function whale(m, p, seat, detailed, width) {
  const h = seat(0, 2.05)
  const body = range(m.studio ? 24 : detailed ? 15 : 6).map(t => {
    const x = 0.706 * t
    const z = 2.15 - t ** 4 * 0.044
    return [
      p(x, seat(x, 1.81) - 0.014, 1.81),
      p(x * 1.044, h + 0.123, 1.963),
      p(x * 1.128, h + 0.155, 2.274 - t * t * 0.04),
      p(x * 1.121, h + 0.119, 2.288 - t * t * 0.041),
      p(x, seat(x, z) + 0.019, z + 0.039),
      p(x, seat(x, z) - 0.022, z)
    ]
  })
  m.patch('paint', body)
  const tip = body.at(-1)
  m.patch('paint', [tip, tip.map(() => tip[0])])
  foil(
    m,
    p,
    detailed,
    [
      [0, h + 0.228, 2.412, 0.467, 0.09, 0.101],
      [0.73, h + 0.226, 2.388, 0.454, 0.096, 0.092],
      [0.926, h + 0.254, 2.307, 0.428, 0.112, 0.1],
      [width, h + 0.243, 2.171, 0.296, 0.089, 0.108]
    ],
    'trim',
    false,
    true
  )
  // The vent insert has its own recessed border. It meets the curved
  // rubber upper skin at either side of the louvres.
  const cover = [0.013, 0.625].map(x => [
    p(x, h + 0.166, 1.97),
    p(x, h + 0.23, 2.331),
    p(x, h + 0.215, 2.346)
  ])
  m.patch('trim', cover, deep)
  const count = detailed ? 7 : 4
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1),
      z = mix(1.987, 2.295, t),
      y = h + 0.175 + t * 0.064
    const slat = [0.017, 0.607 - 0.053 * t].map(x => [
      p(x, y - 0.021, z),
      p(x, y + 0.022, z + 0.02),
      p(x, y + 0.022, z + 0.032)
    ])
    m.patch(
      'trim',
      slat.map(r => r.slice(0, 2)),
      black
    )
    m.patch(
      'trim',
      slat.map(r => r.slice(1)),
      steel
    )
  }
}

function arch(m, p, seat, detailed) {
  // Continuous curved pillars turn through ninety degrees into the bridge.
  const base = seat(0.665, 1.988)
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.359, 2.173, 0.302, 0.098, 0.038, 0],
      [0.498, 1.355, 2.158, 0.287, 0.102, 0.039, 0.04],
      [0.703, 1.329, 2.129, 0.263, 0.109, 0.035, 0.38],
      [0.79, 1.262, 2.109, 0.239, 0.115, 0.023, 1.02],
      [0.797, 1.169, 2.106, 0.227, 0.106, 0.009, 1.68],
      [0.744, base + 0.089, 2.106, 0.212, 0.109, 0, 2.04],
      [0.644, base - 0.071, 2.113, 0.253, 0.169, 0, 2.15]
    ],
    'paint',
    false,
    true
  )
  m.patch(
    'lamp',
    range(detailed ? 6 : 3).map(t => {
      const x = t * 0.428,
        z = 2.175 - t * t * 0.013
      return [-0.02, -0.012, 0, 0.012, 0.02].map(y =>
        p(x, 1.358 + y - 0.003 * t, z + 0.005 * (1 - Math.abs(y) / 0.02))
      )
    })
  )
}

function split(m, p, seat, detailed, width) {
  shoe(m, p, seat, detailed)
  strut(
    m,
    p,
    [
      [0.571, seat(0.571, 1.982) + 0.012, 1.982, 0.046, 0.124],
      [0.603, 1.073, 1.961, 0.037, 0.096],
      [0.724, 1.185, 1.926, 0.046, 0.092]
    ],
    'trim',
    detailed
  )
  foil(
    m,
    p,
    detailed,
    [
      [0.38, 1.144, 2.247, 0.194, 0.067, 0.054, 0],
      [0.613, 1.183, 2.164, 0.339, 0.109, 0.079, -0.235],
      [0.915, 1.274, 2.002, 0.401, 0.088, 0.098, -0.517],
      [1.088, 1.429, 1.913, 0.292, 0.059, 0.083, -0.91],
      [width, 1.613, 1.888, 0.146, 0.034, 0.052, -1.083]
    ],
    'paint',
    true,
    true
  )
}

function swan(m, p, seat, detailed, width) {
  shoe(m, p, seat, detailed)
  if (m.studio) overhead(m, p, seat)
  else {
    const base = seat(0.571, 1.91)
    strut(
      m,
      p,
      [
        [0.571, base + 0.014, 1.938, 0.042, 0.097],
        [0.571, 1.074, 1.902, 0.023, 0.048],
        [0.571, 1.248, 1.789, 0.016, 0.042],
        [0.571, 1.426, 1.793, 0.017, 0.048],
        [0.571, 1.484, 1.913, 0.021, 0.168]
      ],
      'trim',
      detailed
    )
    panel(
      m,
      p,
      [
        [1.796, 1.49],
        [1.93, 1.363],
        [2.112, 1.378],
        [2.131, 1.472],
        [2.065, 1.505]
      ],
      0.548,
      0.594,
      'trim',
      detailed,
      detailed
    )
  }
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.47, 2.305, 0.433, 0.058, 0.106],
      [0.64, 1.481, 2.313, 0.431, 0.063, 0.108],
      [width - 0.014, 1.429, 2.239, 0.488, 0.067, 0.119]
    ],
    m.sprintSwan ? 'paint' : 'weave',
    false,
    true
  )
  panel(
    m,
    p,
    [
      [1.593, 1.355],
      [1.714, 1.251],
      [2.083, 1.249],
      [2.308, 1.351],
      [2.369, 1.576],
      [1.964, 1.493]
    ],
    width - 0.032,
    width,
    'paint',
    detailed,
    detailed
  )
  if (detailed) {
    const edge = [
      [1.749, 1.292, 1.272],
      [2.064, 1.294, 1.266],
      [2.266, 1.373, 1.353],
      [2.321, 1.507, 1.494]
    ]
    m.patch(
      'weave',
      edge.map(([z, y, low]) => [p(width + 0.002, y, z), p(width + 0.002, low, z)])
    )
    if (!m.studio) {
      pin(m, p, 0.594, 1.451, 1.959, 0.015, 0.05)
      pin(m, p, 0.594, 1.458, 2.066, 0.015, 0.05)
    }
    pin(m, p, width, 1.345, 1.859, 0.016, 0.054)
    pin(m, p, width, 1.397, 2.137, 0.016, 0.054)
  }
}

function vector(m, p, seat, detailed, width) {
  shoe(m, p, seat, detailed)
  strut(
    m,
    p,
    [
      [0.571, seat(0.571, 2.047) + 0.011, 2.047, 0.05, 0.066],
      [0.503, 1.121, 2.108, 0.048, 0.036],
      [0.487, 1.169, 2.144, 0.089, 0.044]
    ],
    'trim',
    detailed
  )
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.344, 2.107, 0.351, 0.093, 0.079],
      [0.443, 1.197, 2.282, 0.317, 0.092, 0.081],
      [0.544, 1.183, 2.307, 0.339, 0.093, 0.058],
      [0.862, 1.51, 2.157, 0.282, 0.079, 0.062],
      [0.927, 1.539, 2.124, 0.275, 0.074, 0.061],
      [width, 1.509, 2.024, 0.198, 0.034, 0.021]
    ],
    'paint',
    true
  )
}

// Box-section rally uprights carry the wide upper plane and a short,
// independently angled lower flap. Air passes through the clear slot.
function rally(m, p, seat, detailed, width) {
  const base = Math.min(seat(0.61, 1.963) - 0.053, seat(0.533, 1.807) - 0.012, seat(0.675, 2.135) - 0.012)
  strut(
    m,
    p,
    [
      [0.604, base, 1.971, 0.071, 0.164],
      [0.717, 1.098, 1.975, 0.052, 0.136],
      [0.821, 1.445, 2.084, 0.047, 0.125],
      [0.842, 1.486, 2.117, 0.064, 0.135]
    ],
    'paint',
    detailed
  )
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.513, 2.281, 0.334, 0.074, 0.071],
      [0.803, 1.514, 2.281, 0.326, 0.074, 0.071],
      [width, 1.526, 2.227, 0.242, 0.048, 0.048]
    ],
    'paint'
  )
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.246, 2.176, 0.232, 0.053, 0.034],
      [0.768, 1.245, 2.178, 0.232, 0.057, 0.036]
    ],
    'weave',
    true
  )
  if (detailed) {
    for (const x of [0.106, 0.286, 0.466, 0.646]) {
      panel(
        m,
        p,
        [
          [1.979, 1.458],
          [2.176, 1.492],
          [2.142, 1.568]
        ],
        x - 0.008,
        x + 0.008,
        'trim',
        false,
        false
      )
    }
    if (m.studio) return
    const edge = (t, u) =>
      p(0.771 + 0.099 * t, 1.098 + 0.347 * t, 1.975 + 0.109 * t + u * (0.136 - 0.011 * t))
    m.patch('weave', [
      [edge(0.11, -0.74), edge(0.11, 0.53)],
      [edge(0.46, 0.13), edge(0.46, 0.68)],
      [edge(0.94, 0.55), edge(0.94, 0.72)]
    ])
  }
}

function drag(m, p, seat, detailed, width) {
  // Rearward shelf braced by adjustable round stays, with its own fences.
  foil(
    m,
    p,
    detailed,
    [
      [0, 1.146, 2.477, 0.49, 0.056, 0.139],
      [0.596, 1.147, 2.453, 0.473, 0.061, 0.138],
      [width - 0.011, 1.133, 2.316, 0.501, 0.054, 0.114]
    ],
    'paint'
  )
  panel(
    m,
    p,
    [
      [1.784, 1.029],
      [1.927, 0.969],
      [2.334, 1.091],
      [2.404, 1.285],
      [2.068, 1.176]
    ],
    width - 0.023,
    width,
    'trim',
    detailed,
    detailed
  )
  const base = seat(0.571, 1.813)
  // Side flanges join the two hard points under the shelf.
  panel(
    m,
    p,
    [
      [1.935, seat(0.57, 1.935) - 0.024],
      [2.118, seat(0.57, 2.118) - 0.028],
      [2.312, 1.087],
      [1.989, 1.033]
    ],
    0.551,
    0.591,
    'trim',
    detailed,
    detailed
  )
  const point = (t, r, a) =>
    p(0.571 + r * Math.cos(a), mix(base + 0.162, 1.166, t) + r * Math.sin(a), mix(1.813, 2.398, t))
  panel(
    m,
    p,
    [
      [1.8, Math.min(base - 0.014, seat(0.55, 1.8) - 0.013)],
      [1.868, Math.min(base - 0.017, seat(0.55, 1.868) - 0.013)],
      [1.851, base + 0.164],
      [1.819, base + 0.187],
      [1.789, base + 0.157]
    ],
    0.55,
    0.592,
    'trim',
    detailed,
    detailed
  )
  panel(
    m,
    p,
    [
      [2.354, 1.112],
      [2.424, 1.132],
      [2.418, 1.184],
      [2.394, 1.197],
      [2.372, 1.18]
    ],
    0.549,
    0.593,
    'trim',
    detailed,
    detailed
  )
  const cylinder = (lo, hi, r, tint) =>
    m.patch(
      'trim',
      range(m.studio ? 22 : detailed ? 8 : 4, 0, tau).map(a => [point(lo, r, a), point(hi, r, a)]),
      tint
    )
  cylinder(0, 1, 0.011, silver)
  if (detailed) {
    pin(m, p, 0.592, base + 0.152, 1.817, 0.016, 0.048)
    pin(m, p, 0.593, 1.166, 2.396, 0.016, 0.048)
    pin(m, p, width, 1.031, 1.943, 0.014, 0.043)
    pin(m, p, width, 1.117, 2.229, 0.014, 0.043)
    cylinder(0, 0.124, 0.022, carbon)
    cylinder(0.3, 0.49, 0.016, steel)
    cylinder(0.93, 1, 0.02, carbon)
    if (m.studio) {
      for (const t of [0.307, 0.459]) {
        const collar = range(6, 0, tau).map(a => [
          point(t - 0.008, 0.011, a),
          point(t, 0.021, a),
          point(t + 0.028, 0.021, a),
          point(t + 0.036, 0.011, a)
        ])
        m.patch('trim', collar, steel)
      }
    }
  }
}

const styles = { duck: lip, whale, bridge: arch, split, swan, vector, rally, drag }

export function sculptWing(m, style, detailed, deck, frame) {
  const seat = seatHeight(deck, frame, -0.001, 0.8)
  for (const side of [-1, 1]) {
    const point = (x, y, z) => [side * x, y, z]
    styles[style](m, point, seat, detailed, tailKits[style].span)
  }
}
