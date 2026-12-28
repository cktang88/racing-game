// The car is viewed from just outside the cockpit. Keep the visible parts of
// the safety cell, driver and controls in the existing trim and glass batches.
import { loft, mix, profile, range, tau, black, deep, carbon, steel, silver } from './car-curves.js'

const leather = 0x11131b
const padding = 0x23252b
const alloy = 0x73757b

// Cross sections perpendicular to the car's axes. Real thickness on the
// restraints and cage matters through the coupe's large backlight.
export function bar(m, a, b, r, tint = steel, sides = 7) {
  const d = b.map((v, i) => v - a[i])
  const len = Math.hypot(...d)
  const [x, y, z] = d.map(c => c / len)
  const h = Math.hypot(x, z)
  const u = h > 0.01 ? [z / h, 0, -x / h] : [0, 0, 1]
  const v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]]
  m.patch(
    'trim',
    [a, b].map(p =>
      range(sides, 0, tau).map(q => p.map((c, i) => c + r * (Math.sin(q) * u[i] + Math.cos(q) * v[i])))
    ),
    tint
  )
}

function seat(m, origin, tint, detailed) {
  const [x, y, z] = origin
  // Backrest rises above the shoulder belts and wraps around the shell.
  const rails = [
    [-0.334, 0.216, 0.072, 0.092],
    [-0.153, 0.251, 0.13, 0.145],
    [-0.099, 0.219, 0.143, 0.133],
    [-0.071, 0.171, 0.15, 0.057],
    [0.049, 0.173, 0.17, 0.083],
    [0.092, 0.144, 0.184, 0.061],
    [0.104, 0.097, 0.184, 0.038]
  ]
  const rows = detailed ? rails : rails.filter((_, i) => i !== 2 && i !== 5)
  const at = ([h, w, d, p], s, t, u = 0) => [x + s * w * t, y + h, z + d - p * t ** 3 + u]
  for (const s of [-1, 1]) {
    m.patch(
      'trim',
      rows.map(row => [
        at(row, s, 0),
        at(row, s, 0.59),
        at(row, s, 0.836),
        at(row, s, 1),
        at(row, s, 1, 0.045),
        at(row, s, 0.67, 0.055),
        at(row, s, 0, 0.056)
      ]),
      leather
    )
    const top = rows.at(-1)
    m.patch(
      'trim',
      [[0, 0.836, 1].map(t => at(top, s, t)), [0, 0.836, 1].map(t => at(top, s, t, 0.054))],
      padding
    )
    m.patch(
      'trim',
      rows.map(row => [at(row, s, 0.765, -0.006), at(row, s, 0.94, -0.006)]),
      tint
    )
    const grommet = (t, r, d) =>
      range(10, 0, tau).map(a => [
        x + s * (0.068 + t * Math.cos(a)),
        y - 0.089 + r * Math.sin(a),
        z + 0.129 + d + 0.002 * Math.sin(a)
      ])
    if (m.modelId === 'pack') {
      // The backs face the camera through the rear glass. Run the shoulder
      // straps from the recessed belt guides down to the harness rail.
      const span = detailed ? [0.11, 0.48, 0.827] : [0.11, 0.827]
      m.patch(
        'trim',
        rows.map(row => span.map(t => at(row, s, t, 0.063))),
        0x7186a0
      )
      const sling = [
        [0.068, -0.088, 0.212],
        [0.084, -0.108, 0.353],
        [0.106, -0.155, 0.471]
      ]
      m.patch(
        'trim',
        sling.map(([u, h, d]) => [-0.025, 0.025].map(off => [x + s * (u + off), y + h, z + d])),
        x < 0 ? 0xf09d23 : 0x788799
      )
      if (detailed) {
        m.patch('trim', [grommet(0.054, 0.03, 0.067), grommet(0.049, 0.026, 0.082)], silver)
        m.patch('trim', [grommet(0.049, 0.026, 0.082), grommet(0, 0, 0.079)], black)
        m.patch(
          'trim',
          rows.map(r => [at(r, s, 0.827, 0.063), at(r, s, 0.894, 0.061)]),
          alloy
        )
      }
    }
    if (!detailed) continue
    m.patch(
      'trim',
      rows.map(row => [at(row, s, 0.754, -0.008), at(row, s, 0.768, -0.008)]),
      silver
    )
    // Seat insert, harness pass-throughs, border and four point webbing.
    m.patch(
      'trim',
      rows.map(r => [at(r, s, 0, -0.009), at(r, s, 0.46, -0.008), at(r, s, 0.619, -0.007)]),
      padding
    )
    m.patch('trim', [grommet(0.049, 0.026, 0), grommet(0.045, 0.022, -0.003)], alloy)
    m.patch('trim', [grommet(0.045, 0.022, -0.003), grommet(0, 0, -0.003)], black)
    if (x > 0)
      m.patch(
        'trim',
        loft(
          [
            [0.065, -0.089, 0.12],
            [0.069, -0.123, 0.116],
            [0.064, -0.176, 0.084],
            [0.075, -0.305, 0.057]
          ],
          2
        ).map(([u, v, w]) => [-0.022, 0.022].map(off => [x + s * (u + off), y + v, z + w])),
        tint
      )
  }
}

function racer(m, origin, tint, detailed) {
  const [x, y, z] = origin
  const point = (u, v, d) => [x + u, y + v, z + d]
  // A moulded full-face shell with a longer chin and a recessed visor.
  const profile = [
    [-0.125, 0.059, 0.097, -0.028],
    [-0.108, 0.102, 0.137, -0.023],
    [-0.067, 0.125, 0.149, -0.009],
    [0.016, 0.131, 0.145, 0.004],
    [0.078, 0.115, 0.126, 0.009],
    [0.117, 0.079, 0.091, 0.01],
    [0.136, 0, 0, 0.014]
  ]
  const casing = (a, w, d, h, f) => point(w * Math.sin(a), h, f - d * Math.cos(a))
  m.patch(
    'trim',
    profile.map(([h, w, d, f]) => range(detailed ? 21 : 8, 0, tau).map(a => casing(a, w, d, h, f))),
    0xc5c7c6
  )
  const visor = (a, h, depth = 0) => casing(a, 0.132 + depth, 0.152 + depth, h - 0.011 * Math.cos(a), -0.001)
  const angles = range(detailed ? 13 : 6, -1.461, 1.461)
  m.patch(
    'glass',
    angles.map(a => [visor(a, -0.034), visor(a, 0.018, 0.006), visor(a, 0.056)])
  )
  if (!detailed) {
    // Keep the silhouette connected on the simpler shell when looking
    // through the open cabin from beside another car.
    if (m.modelId === 'pack') {
      m.patch(
        'trim',
        [
          [-0.31, 0.18, 0.114],
          [-0.17, 0.184, 0.11],
          [-0.104, 0.087, 0.071]
        ].map(([h, w, d]) => range(5, 0, tau).map(a => casing(a, w, d, h, 0.018))),
        leather
      )
      for (const s of [-1, 1]) {
        const elbow = point(s * 0.177, -0.248, -0.191)
        bar(m, point(s * 0.11, -0.166, 0.015), elbow, 0.069, leather, 4)
        bar(m, elbow, point(s * 0.127, -0.117, -0.43), 0.055, leather, 4)
      }
    }
    return
  }
  for (const [h, r, c] of [
    [0.051, 0.009, deep],
    [0.038, 0.004, 0x85abbd],
    [-0.042, 0.008, deep],
    [-0.064, 0.013, tint]
  ]) {
    m.patch(
      'trim',
      angles.map(a => [visor(a, h, 0.009), visor(a, h + r, 0.01)]),
      c
    )
  }
  for (const s of [-1, 1]) {
    const stripe = (a, h, u) => casing(a, 0.129 + h, 0.151 + h, u, -0.004)
    m.patch(
      'trim',
      range(10, 0.44, 1.655).map(a => [
        stripe(s * a, 0, -0.097 + 0.128 * (a - 0.447)),
        stripe(s * a, 0.004, -0.077 + 0.135 * (a - 0.447))
      ]),
      tint
    )
    // The dark racing suit and contrasting shoulder harness meet the wheel.
    const elbow = point(0.181 * s, -0.249, -0.189)
    const palm = point(s * 0.132, -0.114, -0.427)
    bar(m, point(s * 0.11, -0.17, 0.015), elbow, 0.071, leather)
    m.patch(
      'trim',
      [
        [0.074, 0.071],
        [0.025, 0.077],
        [-0.041, 0.063],
        [-0.068, 0.034],
        [-0.079, 0]
      ].map(([dy, r]) =>
        range(8, 0, tau).map(a => [elbow[0] + Math.cos(a) * r, elbow[1] + dy, elbow[2] + Math.sin(a) * r])
      ),
      leather
    )
    bar(m, elbow, palm, 0.054, leather)
    bar(m, point(s * 0.14, -0.13, -0.404), palm, 0.058, tint)
    bar(m, point(s * 0.137, -0.161, -0.435), point(s * 0.122, -0.08, -0.456), 0.042, padding)
    bar(m, point(s * 0.122, -0.109, -0.454), point(s * 0.102, -0.119, -0.41), 0.023, leather)
    m.patch(
      'trim',
      loft(
        [
          [0.078, -0.12, 0.111],
          [0.104, -0.137, 0.01],
          [0.099, -0.161, -0.061],
          [0.066, -0.301, -0.097]
        ],
        3
      ).map(([p, h, f]) => [-0.026, 0.026].map(u => point(s * (p + u), h, f))),
      tint
    )
    bar(m, point(s * 0.131, 0.005, -0.005), point(s * 0.142, 0.005, -0.005), 0.018, steel)
  }
  m.patch(
    'trim',
    [
      [-0.309, 0.18, 0.112],
      [-0.178, 0.181, 0.105],
      [-0.124, 0.125, 0.083],
      [-0.101, 0.071, 0.065]
    ].map(([h, w, d]) => range(9, 0, tau).map(a => casing(a, w, d, h, 0.019))),
    leather
  )
}

function controls(m, [x, y, z], tint) {
  // The upper arc of a flat-bottom steering wheel reads above the cowl.
  const rim = (a, r, d) => {
    const h = Math.max(-0.11, r * Math.cos(a))
    return [x + r * Math.sin(a), y - 0.166 + h, z - 0.435 + d - 0.23 * h]
  }
  m.patch(
    'trim',
    range(20, 0, tau).map(a =>
      range(5, 0, tau).map(q => rim(a, 0.144 + 0.016 * Math.sin(q), 0.016 * Math.cos(q)))
    ),
    black
  )
  m.patch(
    'trim',
    [-0.071, 0.071].map(a =>
      range(6, 0, tau).map(q => rim(a, 0.144 + 0.019 * Math.sin(q), 0.019 * Math.cos(q)))
    ),
    tint
  )
  for (const angle of [-Math.PI / 2, Math.PI / 2, Math.PI])
    m.patch(
      'trim',
      [0.014, 0.136].map(r => [-0.026, 0.026].map(w => rim(angle + w / r, r, 0.006))),
      carbon
    )
  bar(m, rim(0, 0, 0.014), rim(0, 0, -0.24), 0.047, deep)
  m.patch(
    'trim',
    range(12, 0, tau).map(a => [rim(a, 0.049, -0.083), rim(a, 0.041, -0.081), rim(a, 0, -0.082)]),
    black
  )
  // Instrument cluster, hood and tachometer shift lights.
  m.patch(
    'trim',
    range(12, 0, Math.PI).map(a =>
      [0.024, 0.16].map(d => [
        x + 0.199 * Math.cos(a),
        y - 0.18 + 0.127 * Math.sin(a) - 0.072 * d,
        z - 0.509 - d
      ])
    ),
    padding
  )
  m.patch(
    'trim',
    range(12, 0, Math.PI).map(a =>
      [0, 0.97].map(t => [x + 0.199 * t * Math.cos(a), y - 0.18 + 0.127 * t * Math.sin(a), z - 0.534])
    ),
    black
  )
  m.patch(
    'trim',
    range(12, 0, Math.PI).map(a =>
      [0, 1].map(t => [x + 0.199 * t * Math.cos(a), y - 0.184 + 0.128 * t * Math.sin(a), z - 0.669])
    ),
    leather
  )
  for (let i = -5; i <= 5; i++) {
    const h = y - 0.085 - i * i * 0.00058
    m.patch(
      'trim',
      [-0.006, 0.006].map(w => [0, 0.008].map(v => [x + 0.018 * i + w, h + v, z - 0.531])),
      i < 3 ? 0x48e5fc : 0xff4334
    )
  }
}

export function interior(m, shape, screenEnd, detailed) {
  const jet = m.modelId === 'pursuit',
    coupe = m.modelId === 'flow'
  const headZ = jet ? -0.018 : coupe ? 0.257 : 0.094
  const eye = profile(shape, headZ)[0] - 0.197
  const tint = jet ? 0x3478b0 : coupe ? 0xe14d31 : 0xc7812d
  const cowl = headZ - 0.684
  const end = coupe ? 1.456 : jet ? 0.31 : 0.574
  const start = jet ? -1.326 : coupe ? -0.919 : -1.219
  // The body skin continues underneath the glazing. A fitted dark tub covers
  // the painted deck and carries the same sill all the way to the backlight.
  const stations = range(detailed ? 17 : 9, start, end)
  for (const s of [-1, 1]) {
    const side = stations.map(z => {
      const [h, , b, l] = profile(shape, z)
      const [, center, peak] = profile(m.body, z)
      const y = Math.min(center + 0.023, h - 0.017)
      return [
        [0, y, z],
        [s * 0.449, y, z],
        [s * 0.605, Math.min(h - 0.032, mix(y, peak, 0.39) + 0.012), z],
        [s * (b - 0.057), Math.min(h - 0.044, Math.max(l, peak - 0.016)), z],
        [s * (b - 0.008), l - 0.022, z]
      ]
    })
    m.patch('trim', side, black)
    if (detailed) {
      const sideline = range(14, headZ - 0.651, headZ + 0.29).map(z => {
        const [, , b, l] = profile(shape, z)
        const y = l + 0.021
        return [
          [s * (b - 0.118), y - 0.072, z],
          [s * (b - 0.097), y + 0.012, z],
          [s * (b - 0.015), y + 0.011, z],
          [s * b, y - 0.025, z]
        ]
      })
      m.patch('trim', sideline, leather)
      // The door cap curves down past the seat bolster. A stitched return
      // catches light above the dark insert at the rear three-quarter view.
      const armrest = range(11, -0.558, 0.103).map(z => {
        const [, centre, peak] = profile(m.body, headZ + z)
        const y = mix(centre, peak, 0.34) + 0.047
        const a = Math.sin((Math.PI * (z + 0.558)) / 0.661)
        return [
          [0.425, y - 0.052],
          [0.486, y + 0.022 * a],
          [0.519, y + 0.026 * a],
          [0.582, y + 0.016 * a],
          [0.652, y + 0.008 * a],
          [0.688, y - 0.028]
        ].map(([x, h]) => [s * x, h, headZ + z])
      })
      m.patch('trim', armrest, black)
      m.patch(
        'trim',
        armrest.map(r => [r[2], [r[2][0] + 0.006 * s, r[2][1] + 0.001, r[2][2]]]),
        tint
      )
      m.patch(
        'trim',
        armrest.slice(2, -3).map(r => [r[3], [r[3][0] + 0.027 * s, r[3][1] + 0.005, r[3][2]]]),
        black
      )
      m.patch(
        'trim',
        sideline.map(r => [r[1], r[1].map((x, i) => (i === 1 ? x - 0.004 : i === 0 ? x - s * 0.007 : x))]),
        steel
      )
      const console = range(5, cowl - 0.27, headZ + 0.185).map(z => {
        const y = profile(m.body, z)[1] + 0.045
        return [
          [0, y + 0.007, z],
          [s * 0.089, y, z],
          [s * 0.106, y - 0.043, z]
        ]
      })
      m.patch('trim', console, leather)
    }
    const head = [s * 0.303, eye, headZ]
    seat(m, head, tint, detailed)
    if (s < 0) {
      racer(m, head, tint, detailed)
      if (detailed) controls(m, head, tint)
    }
    const dash = range(detailed ? 11 : 5, 0, 0.729).map(x => {
      const z = cowl - 0.112 * x * x
      const y = eye - 0.191 - 0.062 * x * x
      return [
        [s * x, y - 0.073, z - 0.229],
        [s * x, y - 0.018, z - 0.081],
        [s * x, y, z + 0.077],
        [s * x, y - 0.017, z + 0.116],
        [s * x, y - 0.122, z + 0.148]
      ]
    })
    m.patch('trim', dash, leather)
    if (detailed) {
      m.patch(
        'trim',
        dash.map(r => [r[3], [r[3][0], r[3][1] - 0.009, r[3][2] + 0.009]]),
        steel
      )
      // Defroster slots and stitched upper dash return.
      const lip = range(12, 0.073, 0.622).map(x => {
        const y = eye - 0.191 - 0.062 * x * x
        const z = cowl - 0.112 * x * x
        return [
          [s * x, y - 0.018, z - 0.111],
          [s * x, y - 0.009, z - 0.069]
        ]
      })
      m.patch('trim', lip, black)
      m.patch(
        'trim',
        lip.map(row => [row[1], row[1].map((x, i) => (i === 2 ? x + 0.008 : x))]),
        steel
      )
      const h = profile(shape, screenEnd)[0]
      bar(m, [0, h - 0.071, screenEnd - 0.026], [s * 0.134, h - 0.066, screenEnd - 0.021], 0.029, deep)
      m.patch(
        'trim',
        [
          [0, 0.13].map(x => [s * x, h - 0.055, screenEnd + 0.004]),
          [0, 0.116].map(x => [s * x, h - 0.086, screenEnd + 0.004])
        ],
        steel
      )
      if (s < 0) bar(m, [0, h - 0.069, screenEnd - 0.017], [0, h - 0.012, screenEnd + 0.026], 0.012, black)
    }
    if (coupe) {
      // Main hoop and crossing stays. The brace is easiest to spot at speed.
      bar(m, [0.524 * s, 0.85, 0.72], [0.395 * s, 1.237, 0.686], 0.022, steel)
      bar(m, [0.395 * s, 1.237, 0.686], [0, 1.274, 0.686], 0.022, steel)
      bar(m, [0.38 * s, 1.221, 0.718], [-0.485 * s, 0.87, 1.101], 0.02, alloy)
      bar(m, [0.38 * s, 1.221, 0.718], [0.477 * s, 0.91, 1.217], 0.019, steel)
      if (detailed) bar(m, [0.377 * s, 1.219, 0.718], [0.316 * s, 1.195, 0.747], 0.026, tint)
    } else if (m.modelId !== 'pack') {
      const z = jet ? 0.309 : 0.545
      const [h, w, b, l] = profile(shape, z)
      m.patch(
        'trim',
        [
          [
            [0, 0.707, z],
            [s * b, l - 0.018, z]
          ],
          [
            [0, h - 0.006, z],
            [s * w, h - 0.091, z]
          ]
        ],
        black
      )
    }
  }
}

// Fired-black perimeter on the windscreen and a low-profile pair of wipers.
// Both follow the curved glazing so they stay flush on all three rooflines.
export function windscreenTrim(m, s, rows, cross, screenEnd, detailed) {
  const screen = z => loft(cross(z).slice(0, 4), detailed ? 3 : 1)
  const along = (p, q, t) => p.map((x, i) => mix(x, q[i], t) + (i === 1 ? 0.002 : 0))
  const pane = rows.map(row => loft(row.slice(0, 4), detailed ? 3 : 1))
  m.patch(
    'trim',
    pane.map(row => [row.at(-1), along(row.at(-1), row.at(-2), detailed ? 0.436 : 0.145)]),
    black
  )
  m.patch(
    'trim',
    [screen(screenEnd - 0.029), screen(screenEnd)].map(row => row.map(([x, y, z]) => [x, y + 0.003, z])),
    black
  )
  const start = m.modelId === 'flow' ? -0.917 : m.modelId === 'pursuit' ? -1.316 : -1.187
  const base = range(detailed ? 5 : 2, rows[0][0][2], start + 0.076).map(z =>
    screen(z).map(([x, y, d]) => [x, y - 0.003, d])
  )
  m.patch('trim', base, black)
  if (!detailed) return
  const blade = (t, off, h) => {
    const z = start + 0.097 + 0.061 * t * t + 0.057 * (s < 0 ? t : 1 - t) + off
    const r = screen(z)
    const k = (0.047 + 0.916 * t) * (r.length - 1),
      i = Math.floor(k)
    const [x, y] = along(r[i], r[i + 1], k - i)
    return [x, y + h, z]
  }
  m.patch(
    'trim',
    range(12).map(t => [
      blade(t, 0, 0.005),
      blade(t, 0.006, 0.016),
      blade(t, 0.015, 0.011),
      blade(t, 0.017, 0.003)
    ]),
    deep
  )
  m.patch(
    'trim',
    range(12).map(t => [blade(t, 0.006, 0.016), blade(t, 0.01, 0.016)]),
    steel
  )
  bar(m, blade(0.852, -0.053, 0.004), blade(0.472, 0.009, 0.015), 0.008, deep, 5)
}
