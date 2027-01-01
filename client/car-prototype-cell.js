// A single curved sweep from the scuttle, through the safety cell and
// under the cover. The bulkhead seals, window frames and wiper all use
// stations of the same surface as the glazing.
import { black, carbon, deep, loft, mix, profile, range, silver, steel, tau } from './car-curves.js'
import { panel } from './car-aero.js'
import { bar } from './car-interior.js'

export const roof = [
  // z, crown height, roof rail, lower width, base of side glass
  [-1.212, 0.505, 0.053, 0.103, 0.46],
  [-1.058, 0.594, 0.199, 0.436, 0.537],
  [-0.876, 0.706, 0.254, 0.54, 0.55],
  [-0.646, 0.857, 0.306, 0.58, 0.573],
  [-0.344, 1.014, 0.339, 0.614, 0.591],
  [-0.124, 1.092, 0.353, 0.622, 0.593],
  [0.104, 1.129, 0.365, 0.611, 0.603],
  [0.334, 1.123, 0.353, 0.601, 0.594],
  [0.59, 1.075, 0.326, 0.568, 0.598],
  [1.038, 0.945, 0.277, 0.493, 0.62],
  [1.349, 0.846, 0.224, 0.393, 0.652],
  [1.707, 0.756, 0.109, 0.209, 0.695],
  [1.886, 0.72, 0.074, 0.166, 0.685]
]

export function cell(m, s, fine, skin) {
  const p = (x, y, z) => [s * x, y, z]
  const n = fine ? 3 : 1
  const hoop = z => {
    const [h, w, b, base] = profile(roof, z)
    const foot = Math.max(base, skin.deck(b, z)[1] - 0.024)
    const point = (x, r) => p(x, mix(h, foot, r), z)
    const arch = [
      point(0, 0),
      point(w * 0.514, 0.017),
      point(w * 0.861, 0.063),
      point(w, 0.112),
      point(mix(w, b, 0.295), 0.209),
      point(mix(w, b, 0.695), 0.438),
      point(mix(w, b, 0.93), 0.713),
      point(b, 0.887),
      point(b * 1.003, 1)
    ]
    return fine ? loft(arch, n) : arch
  }
  const piece = (k, a, b, f, l, count, colour) => {
    const rows = range(fine ? count : Math.ceil(count * 0.37), a, b).map(z => hoop(z).slice(f * n, l * n + 1))
    m.patch(k, rows, colour, true)
    return rows
  }
  piece('paint', -1.212, -1.03, 0, 8, 5)
  piece('glass', -1.03, -0.974, 0, 8, 3)
  const screen = piece('canopy', -0.974, -0.129, 0, 7, 22)
  piece('glass', -0.974, -0.129, 7, 8, 22)
  piece('glass', -0.129, -0.078, 0, 8, 3)
  piece('paint', -0.078, 0.494, 0, 3, 13)
  piece('glass', -0.078, 0.494, 3, 4, 13)
  piece('canopy', -0.078, 0.494, 4, 7, 13)
  piece('glass', -0.078, 0.494, 7, 8, 13)
  piece('glass', 0.494, 0.533, 0, 8, 2)
  piece('paint', 0.533, 1.886, 0, 8, 26)

  // Dark safety tub and rear bulkhead prevent the underlying continuous
  // body (and its printed racing stripes) showing through the glazing.
  const tub = range(fine ? 29 : 10, -1.017, 0.531).map(z => {
    const rim = hoop(z)[7 * n]
    const w = Math.abs(rim[0])
    return [0, 0.27, 0.53, 0.74, 0.892, 0.967].map(u => skin.deck(u * w, z, 0.009)).concat([rim])
  })
  m.patch('trim', tub, black, true)
  const wall = hoop(0.524)
  m.patch('trim', [wall, wall.map(([x, , z]) => [x, 0.598, z])], deep)

  if (fine) {
    // Hand grips, flat bottom and the display in a moulded central boss.
    const rim = range(16, 0, Math.PI).map(t => {
      const x = 0.121 * Math.sin(t)
      const y = Math.min(0.065, Math.max(-0.078, 0.107 * Math.cos(t)))
      return range(8, 0, tau).map(q => {
        const r = 0.012 * Math.cos(q)
        return p(x + r * Math.sin(t), 0.787 + y + r * Math.cos(t), -0.203 - y * 0.216 + 0.012 * Math.sin(q))
      })
    })
    m.patch('trim', rim, deep, true)
    m.solid(
      'trim',
      [
        p(0, 0.728, -0.185),
        p(0.061, 0.728, -0.185),
        p(0.11, 0.769, -0.196),
        p(0.106, 0.825, -0.208),
        p(0, 0.831, -0.211)
      ],
      [0, 0, -0.038],
      black
    )
    if (s < 0) bar(m, p(0, 0.791, -0.217), p(0, 0.645, -0.432), 0.023, steel)
    for (const a of [0.052, 0.082])
      bar(m, p(a, 0.812, -0.203), p(a, 0.812, -0.193), 0.006, a < 0.07 ? 0xff6605 : steel, 8)
  }

  if (fine) {
    // The wiping blade follows the changing windscreen slope, including
    // the steeper last few centimetres at the base of the glass.
    if (s < 0) {
      const blade = screen.slice(1, -2).map((row, j) => {
        const t = 1.8 + j * 0.245
        const i = Math.floor(t)
        const [x, y, z] = row[i].map((a, k) => mix(a, row[i + 1][k], t - i))
        return [
          [x + 0.009, y + 0.002, z - 0.002],
          [x + 0.003, y + 0.011, z - 0.004],
          [x - 0.01, y + 0.006, z - 0.002]
        ]
      })
      m.patch('trim', blade, black, true)
      bar(m, p(0.029, 0.606, -1.006), blade[Math.floor(blade.length * 0.46)][1], 0.007, deep)
      bar(m, p(0.032, 0.593, -1.013), p(0.033, 0.611, -1.009), 0.019, steel, 12)
    }
    // Interior cage and bucket. Feet tuck under the exposed scuttle.
    bar(m, p(0.457, 0.594, 0.47), p(0.282, 1.022, 0.439), 0.017, steel)
    bar(m, p(0.282, 1.022, 0.439), p(0, 1.07, 0.439), 0.017, steel)
    bar(m, p(0.444, 0.615, -0.529), p(0.432, 0.905, -0.287), 0.013, black)
    bar(m, p(0.432, 0.905, -0.287), p(0.334, 1.013, 0.018), 0.012, deep)
    const seat = range(12, 0, 1).map(t => {
      const x = 0.207 * t
      const z = 0.44 - 0.083 * t ** 3
      return [
        p(x, 0.604, z - 0.103),
        p(x, 0.724, z - 0.041),
        p(x, 0.912, z),
        p(x * 0.84, 0.965, z + 0.01),
        p(x * 0.8, 0.968, z + 0.049)
      ]
    })
    m.patch('trim', seat, deep, true)
    const dash = range(10).map(t => [
      p(0.46 * t, 0.609, -0.65),
      p(0.48 * t, 0.671, -0.47),
      p(0.498 * t, 0.665, -0.386),
      p(0.48 * t, 0.603, -0.342)
    ])
    m.patch('trim', dash, black, true)
    // The leading roll, louvres and rear seal of the heat outlet use
    // the same hoop subdivisions, with no exposed paper-thin ends.
    const gap = 0.072
    for (let j = 0; j < 8; j++) {
      const z = 0.64 + j * gap
      const edges = Array.from({ length: 10 }, (_, i) => i + 8)
      const sets = [hoop(z), hoop(z + 0.01), hoop(z + 0.049), hoop(z + 0.057)]
      const vents = edges.map(i =>
        sets.map((r, k) => {
          const a = r[i]
          const taper = Math.min(1, (i - 8) * 0.71, (17 - i) * 0.71)
          const d = [-0.005, 0.014, 0.012, -0.004][k] * taper
          return [a[0] + s * (d + 0.003) * 0.5, a[1] + d + 0.003, a[2]]
        })
      )
      m.patch('trim', vents, black, true)
    }
    // Antenna masts seat in small turned collars.
    const [x, y, z] = hoop(0.247)[4]
    m.patch(
      'trim',
      range(10, 0, tau).map(q => [
        [x + 0.014 * Math.cos(q), y - 0.006, z + 0.014 * Math.sin(q)],
        [x + 0.012 * Math.cos(q), y + 0.01, z + 0.012 * Math.sin(q)],
        [x + 0.005 * Math.cos(q), y + 0.018, z + 0.005 * Math.sin(q)]
      ]),
      deep
    )
    bar(m, [x, y, z], [x, y + 0.139, z + 0.041], 0.0034, black, 6)
  }

  // A rounded leading return around a recessed charcoal throat. The
  // intake blends back into the cover before reaching the tailplane.
  const scoop = [
    [-0.002, 1.226, 0.132, 1.073],
    [0.062, 1.248, 0.15, 1.066],
    [0.216, 1.254, 0.154, 1.055],
    [0.452, 1.212, 0.151, 1.032],
    [0.826, 1.118, 0.14, 0.955],
    [1.164, 0.985, 0.12, 0.84],
    [1.42, 0.868, 0.093, 0.78],
    [1.708, 0.746, 0.062, 0.695]
  ]
  const run = range(fine ? 33 : 13, -0.002, 1.708).map(z => {
    const [y, w, base] = profile(scoop, z)
    const line = [
      p(0, y, z),
      p(w * 0.51, y - 0.004, z),
      p(w * 0.79, y - 0.014, z),
      p(w * 0.956, y - 0.035, z),
      p(w, y - 0.063, z),
      p(w + 0.012, mix(base, y, 0.352), z),
      p(w + 0.021, base, z)
    ]
    return fine ? loft(line, 2) : line
  })
  m.patch('paint', run, carbon, true)
  const rim = run[0]
  const ring = (k, z) => rim.map(([x, y]) => [x * k, 1.151 + (y - 1.151) * k, z])
  const lip = ring(0.871, -0.015)
  m.patch('paint', [rim, ring(0.973, -0.009), ring(0.935, -0.014), lip], carbon, true)
  const inside = ring(0.787, 0.031)
  m.patch('weave', [lip, ring(0.828, -0.011), inside])
  m.patch('glass', [inside, inside.map(([x]) => [x, 1.075, 0.034])])
  if (fine) {
    for (let i = 0; i < 5; i++) {
      const x = 0.012 + 0.019 * i
      bar(m, p(x, 1.109, 0.024), p(x, 1.208 - 0.012 * (i / 4) ** 2, 0.022), 0.0019, deep, 5)
    }
  }
  // Low dorsal fin terminates ahead of every interchangeable wing.
  if (s === 1) {
    panel(
      m,
      p,
      [
        [0.34, 1.195],
        [0.593, 1.228],
        [1.577, 1.238],
        [1.759, 1.179],
        [1.656, 0.739],
        [1.009, 0.916],
        [0.482, 1.124]
      ],
      -0.013,
      0.013,
      'weave',
      fine
    )
  }
  const rail = range(fine ? 16 : 5, 0.658, 1.531).map(z => {
    const h = 1.217 + (z - 0.658) * 0.0093
    return [p(0.014, h, z), p(0.014, h - 0.028, z)]
  })
  m.patch('paint', rail)
}

// Mirrors are shells around an actual rim and inset reflecting glass.
// The stanchion lands in a small plinth on the shoulder.
export function mirror(m, s, fine, skin) {
  const p = (x, y, z) => [s * x, y, z]
  const z = -0.55,
    x = 0.812
  const seat = skin.deck(x, z, -0.009),
    tip = p(0.943, 0.887, -0.454)
  bar(m, seat, tip, 0.015, black, fine ? 11 : 6)
  bar(m, seat, skin.deck(x, z, 0.023), 0.034, deep, fine ? 15 : 7)
  if (fine) bar(m, p(0.87, 0.764, -0.51), p(0.94, 0.884, -0.55), 0.009, steel)
  const circle = range(fine ? 30 : 12, 0, tau)
  const rim = (d, r) =>
    circle.map(t => {
      const dx = 0.118 * r * Math.cos(t)
      const a = 0.054 * r * Math.sin(t)
      return p(0.948 + dx, 0.92 + a - 0.061 * dx, -0.428 + d - 0.249 * dx)
    })
  const lip = rim(0, 1)
  const dish = fine
    ? [rim(-0.165, 0), rim(-0.153, 0.351), rim(-0.13, 0.652), rim(-0.079, 0.917), rim(-0.029, 1), lip]
    : [rim(-0.165, 0), rim(-0.118, 0.726), lip]
  m.patch('paint', dish, carbon, true)
  const glass = rim(0.002, 0.832)
  m.patch('trim', [lip, rim(0.008, 0.967), rim(0.009, 0.881), glass], black, true)
  m.patch('trim', [glass, rim(0.004, 0.36), rim(0.004, 0)], silver, true)
}
