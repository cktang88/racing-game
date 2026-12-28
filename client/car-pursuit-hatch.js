// The ten-cylinder engine matches the Falco's two banks of five exhaust
// pulses. The ceramic frit around the panes, castings and charge pipes sit
// below two pieces of clear glass. Only the short central spine is opaque.
import { black, deep, steel, carbon, silver, range, mix, profile, tau } from './car-curves.js'
import { point, bend, shift, roof, upper, fan } from './car-pursuit-panels.js'

const { sin, cos, PI } = Math
const brass = 0xb07e47
const titanium = 0x91a1b2
const red = 0xd8291a
const vermilion = 0x97170c
const bottom = 0.322
const finish = 1.883

function cover(m, s, fine) {
  const p = point(s)
  const rows = range(fine ? 18 : 8, bottom, finish)
  const edge = (z, t, d = 0) => {
    const [h, w] = profile(roof, z)
    const fade = bend(z, 1.15, finish)
    return p(
      t * w,
      h +
        0.013 * sin(((z - bottom) * PI) / (finish - bottom)) -
        (0.048 - 0.027 * fade) * (t * t * 0.47 + t ** 6 * 0.53) +
        d,
      z
    )
  }
  // Rivals use a solid reflective hatch. The central strip and upper
  // rails retain the cross-section of the player car at any distance.
  const pane = rows.map(z =>
    (fine ? [0.062, 0.221, 0.475, 0.717, 0.867, 0.941, 1] : [0.062, 0.532, 0.87, 1]).map(t => edge(z, t))
  )
  m.patch(fine ? 'hatch' : 'glass', pane, carbon, true)
  const spine = rows.map(z => {
    return [
      edge(z, 0, 0.013),
      edge(z, 0.053, 0.006),
      edge(z, 0.068, 0.004),
      edge(z, 0.081, -0.006),
      edge(z, 0.075, -0.024)
    ]
  })
  m.patch(
    'glass',
    spine.map(r => r.slice(0, 3))
  )
  m.patch(
    'trim',
    spine.map(r => r.slice(2)),
    deep
  )
  m.patch(
    'trim',
    rows.map(z => [edge(z, 1, 0.004), edge(z, 1.017, 0.003), edge(z, 1.031, -0.005), edge(z, 0.943, -0.011)]),
    black
  )
  if (fine) {
    m.patch(
      'trim',
      rows.map(z => [edge(z, 1.013, 0.004), edge(z, 1.024, 0.002)]),
      steel
    )
    m.patch(
      'trim',
      rows.map(z => [edge(z, 0.033, 0.01), edge(z, 0.045, 0.009)]),
      titanium
    )
    for (const [z, d] of [
      [bottom, 0.061],
      [finish, -0.053]
    ]) {
      const rim = range(10)
      m.patch(
        'trim',
        rim.map(t => [edge(z, t, -0.004), edge(z + d, t, -0.006)]),
        black
      )
      m.patch(
        'trim',
        rim.map(t => [edge(z, t, 0.002), edge(z + d * 0.151, t, 0.002)]),
        deep
      )
    }
  }
  const turn = rows.map(z => {
    const [h, w] = profile(roof, z)
    const rt = bend(z, 1.497, finish)
    return [
      edge(z, 1.03, -0.005),
      p(w + 0.022, h - 0.064 + 0.029 * rt, z),
      p(w + 0.05, 0.825 - 0.064 * rt, z),
      p(w - 0.034, 0.719, z)
    ]
  })
  // Stop the body colour reflecting up through the engine hatch.
  m.patch('trim', turn, black)
  m.patch(
    'trim',
    rows.map(z => {
      const y = 0.775 + 0.086 * bend(z, 1.47, finish)
      return [p(0, y, z), p(0.387, y - 0.012, z), p(0.473, y + 0.028, z)]
    }),
    deep
  )
  return { edge, rows }
}

// A continuous haunch instead of a wing held clear of the rear glass.
// The first station meets the rolled painted edge of the windshield.
function shoulder(m, s, fine, edge, rows) {
  const p = point(s)
  const panel = z => {
    const [h, w, b, l] = profile(roof, z)
    const shoulder = bend(z, 0.485, 1.46)
    const d = Math.max(0.011, (h - l) * 0.126)
    const dx = mix(0.101, 0.129, shoulder)
    const screen = p(w + dx, h - 1.927 * d, z)
    const x = b + 0.089 * shoulder
    const sill = upper(s, x, z, fine, -0.013)
    const base = p(x, mix(l - 0.021, sill[1], bend(z, 0.32, 0.638)), z)
    const side = t =>
      p(
        mix(w + dx, x, t) + Math.max(0, screen[1] - base[1]) * 0.036 * sin(PI * t),
        mix(screen[1], base[1], t),
        z
      )
    const late = bend(z, 0.71, 1.46)
    const slide = upper(s, x - 0.09, z, fine, 0.021)
    const ledge = (a, t) =>
      a.map((c, i) => mix(c, mix(edge(z, 1.024)[i], slide[i], t) + (i === 1 ? 0.047 * sin(PI * t) : 0), late))
    return [
      edge(z, 1.024, -0.009),
      ledge(p(w + 0.027, h - 1.133 * d, z), 0.117),
      ledge(p(w + 0.057, h - 1.482 * d, z), 0.214),
      ledge(screen, 0.353),
      ledge(side(0.242), 0.521),
      ledge(side(0.523), 0.715),
      ledge(side(0.801), 0.922),
      base,
      p(x - 0.069, base[1] - 0.076, z)
    ]
  }
  const ribs = rows.map(panel)
  // Roll both buttresses down into the rear deck. Turn the last
  // normal through the seam instead of closing it with a flat end.
  const last = ribs.at(-1)
  const rail = [1.917, 1.965, 2.006, 2.052]
  for (const z of rail) {
    const u = bend(z, 1.833, 2.06)
    ribs.push(
      last.map(([x, y], i) => {
        const v = i / 8
        const w = Math.abs(x) + 0.049 * u * v
        const floor = upper(s, w, z, fine, -0.015)[1]
        return p(w, mix(y, floor, u) - 0.013 * u * (1 - v), z)
      })
    )
  }
  m.patch('paint', ribs, carbon, true)
  const inner = ribs
    .slice(-5)
    .map(r => [r[0], shift(r[0], -0.009 * s, -0.009, 0.001), shift(r[0], -0.059 * s, -0.073, 0)])
  m.patch('trim', inner, deep)
  // Turned filler on the left shoulder, tilted to follow the fixed
  // quarter alongside the driver's head. The radial rows share their
  // end points, down to the chamfer inside the black rubber seal.
  if (s < 0) {
    const cap = (y, z, d) => {
      const r = panel(z).slice(3, 8)
      const i = Math.max(
        1,
        r.findIndex(a => y >= a[1])
      )
      const a = r[i - 1],
        b = r[i]
      const x = mix(-a[0], -b[0], (y - a[1]) / (b[1] - a[1]))
      return p(x + d, y, z)
    }
    const rim = (r, d) =>
      range(fine ? 32 : 12, 0, tau).map(a => cap(1.018 + 0.712 * r * sin(a), 0.444 + r * cos(a), d))
    m.patch('trim', [rim(0.075, -0.018), rim(0.074, 0.009), rim(0.065, 0.011), rim(0.062, 0.007)], black)
    m.patch('trim', [rim(0.065, 0.011), rim(0.058, 0.017), rim(0.053, 0.019), rim(0.049, 0.014)], titanium)
    fan(m, 'trim', rim(0.049, 0.014), cap(1.018, 0.444, 0.013), deep)
    if (fine) {
      m.patch('trim', [rim(0.044, 0.016), rim(0.041, 0.018)], steel)
      for (let i = 0; i < 6; i++) {
        const q = (i * PI) / 3
        const y = 1.018 + 0.041 * sin(q),
          z = 0.444 + 0.057 * cos(q)
        const ring = range(6, 0, tau).map(a => cap(y + 0.0025 * sin(a), z + 0.0037 * cos(a), 0.019))
        fan(m, 'trim', ring, cap(y, z, 0.021), black)
      }
      const tab = [-0.018, -0.011, 0.011, 0.018].map(t =>
        [-0.007, 0.007].map(h => cap(1.018 + 0.616 * t + h, 0.444 + 0.481 * t - 0.4 * h, 0.02))
      )
      m.patch('trim', tab, titanium)
    }
  }
  // Cooling louvres punched into the rear buttresses. The blades
  // run parallel to the deck so a highlight steps across the set.
  if (fine) {
    for (const z0 of [0.998, 1.092, 1.186, 1.28, 1.374]) {
      const pieces = [0, 0.011, 0.062, 0.075].map(d => {
        return [1.7, 2, 3, 4, 5, 5.411].map(i => {
          const row = panel(z0 + d - 0.023 * (i - 2))
          const a = row[Math.floor(i)],
            b = row[Math.ceil(i)]
          const v = a.map((q, j) => mix(q, b[j], i % 1))
          return shift(v, s * 0.008, 0.009, 0)
        })
      })
      const pocket = pieces.map(r => r.map(a => shift(a, -s * 0.033, -0.058, 0)))
      m.patch('trim', pieces, black)
      for (const i of [0, 3]) m.patch('trim', [pieces[i], pocket[i]], black)
      for (const i of [0, 5])
        m.patch(
          'trim',
          pieces.map((r, j) => [r[i], pocket[j][i]]),
          black
        )
      const cowl = [-0.001, 0.003, 0.039, 0.057].map((k, j) =>
        pieces[1].slice(1, 5).map((a, i) => {
          const h = [0, 0.017, 0.011, -0.002][j] * (0.772 + 0.226 * sin((i * PI) / 3))
          return shift(a, s * h * 0.621, h, k)
        })
      )
      m.patch('weave', cowl)
      for (const i of [0, 3])
        m.patch(
          'trim',
          cowl.map(row => [row[i], shift(row[i], -0.016 * s, -0.029, 0)]),
          deep
        )
    }
  }
}

function block(m, s) {
  const p = point(s)
  const rise = z => 0.993 - (z - 0.554) * 0.081
  const plenum = range(10, 0.549, 1.432).map(z => {
    const d = 0.061 * (1 - bend(z, 0.549, 0.645)) + 0.052 * bend(z, 1.309, 1.432)
    const at = (x, y) => p(x, rise(z) + y - d, z)
    return [
      at(0.015, -0.067),
      at(0.034, -0.008),
      at(0.051, 0.004),
      at(0.098, 0.006),
      at(0.128, -0.004),
      at(0.147, -0.035),
      at(0.158, -0.11)
    ]
  })
  m.patch(
    'trim',
    plenum.map(r => r.slice(0, 3)),
    vermilion
  )
  m.patch(
    'trim',
    plenum.map(r => r.slice(2, 5)),
    red
  )
  m.patch(
    'trim',
    plenum.map(r => r.slice(4)),
    vermilion
  )
  for (const r of [plenum[0], plenum.at(-1)]) fan(m, 'trim', r, r.at(-1), vermilion)
  for (const x of [0.061, 0.089])
    m.patch(
      'trim',
      range(6, 0.66, 1.31).map(z => [p(x, rise(z) + 0.007, z), p(x + 0.008, rise(z) + 0.008, z)]),
      silver
    )
  const cover = range(10, 0.628, 1.435).map(z => {
    const y = rise(z) - 0.053 - 0.039 * bend(z, 1.314, 1.436)
    return [
      p(0.277, y - 0.044, z),
      p(0.306, y + 0.005, z),
      p(0.345, y + 0.005, z),
      p(0.366, y - 0.021, z),
      p(0.389, y - 0.111, z)
    ]
  })
  m.patch('trim', cover, steel)
  m.patch(
    'trim',
    cover.map(r => [shift(r[1], s * 0.005, 0.002, 0), shift(r[2], -s * 0.004, 0.002, 0)]),
    black
  )
  for (let k = 0; k < 5; k++) {
    const z = 0.682 + k * 0.145
    const bendZ = 0.034 * sin((z - 0.994) * 3)
    const runner = range(7).map(t => {
      const x = 0.102 + 0.191 * t
      const h = rise(z) - 0.032 + 0.052 * sin(t * 2.91) - 0.076 * t * t
      const at = (r, y) => p(x, h + y, z + r + t * bendZ)
      return [
        at(-0.054, -0.069),
        at(-0.052, -0.022),
        at(-0.049, 0.01),
        at(-0.037, 0.021),
        at(0.036, 0.021),
        at(0.049, 0.012),
        at(0.053, -0.022),
        at(0.054, -0.069)
      ]
    })
    m.patch('trim', runner, titanium)
    for (const end of [runner[0], runner.at(-1)]) fan(m, 'trim', end, end[0], steel)
    m.patch(
      'trim',
      runner.map(r => [shift(r[3], 0, 0.002, 0.006), shift(r[3], 0, 0.002, 0.016)]),
      silver
    )
    for (const u of [0.319, 0.934]) {
      const x = 0.335
      const y = rise(z) - 0.044
      const bolt = range(6, 0, tau).map(a => p(x + 0.009 * sin(a), y, z + u * 0.086 + 0.009 * cos(a)))
      fan(m, 'trim', bolt, p(x, y + 0.008, z + u * 0.086), brass)
    }
  }
  // Titanium charge pipe and two rolled clamps above the cast block.
  const hose = (t, q, r) => {
    const y = 1.047 + 0.014 * sin(PI * t) - 0.135 * t ** 2
    const x = 0.12 + 0.292 * Math.sin(t * 1.491)
    const z = 0.501 - 0.111 * sin(t * 2.843) + 0.173 * t ** 3
    return p(x - r * cos(q) * t, y + r * sin(q), z + r * cos(q) * (1 - t))
  }
  const ring = (t, r) => range(9, 0, tau).map(q => hose(t, q, r))
  m.patch(
    'trim',
    range(12).map(t => ring(t, 0.045)),
    titanium
  )
  for (const t of [0.142, 0.783]) {
    m.patch(
      'trim',
      [ring(t - 0.052, 0.045), ring(t - 0.043, 0.052), ring(t + 0.047, 0.052), ring(t + 0.052, 0.045)],
      black
    )
    m.patch('trim', [ring(t - 0.023, 0.054), ring(t + 0.021, 0.054)], silver)
  }
  // Two stays disappear into the trailing return. The visible tips mount
  // onto separate amber anodised collars on the outboard rail.
  const rod = range(10).map(t => {
    const x = mix(0.029, 0.362, t)
    const z = mix(1.637, 0.779, t)
    const y = mix(0.864, 1.031, t) + 0.038 * Math.sin(PI * t)
    return range(7, 0, tau).map(a => p(x + 0.008 * cos(a), y + 0.008 * sin(a), z + 0.004 * cos(a)))
  })
  m.patch('trim', rod, titanium)
  for (const [x, y, z] of [
    [0.029, 0.864, 1.637],
    [0.362, 1.031, 0.779]
  ]) {
    const collar = (r, b) => range(8, 0, tau).map(a => p(x + r * cos(a), y + b, z + r * sin(a)))
    m.patch(
      'trim',
      [collar(0.022, -0.121), collar(0.017, -0.014), collar(0.02, 0.004), collar(0.014, 0.008)],
      steel
    )
    m.patch('trim', [collar(0.014, 0.008), collar(0.008, 0.009)], brass)
    fan(m, 'trim', collar(0.008, 0.009), p(x, y + 0.004, z), black)
  }
  // A red and brass crossmember closes the rear of the block. The bright
  // diagonal cut points towards the centre spine on each bank.
  const bracket = range(7).map(t => {
    const x = 0.019 + t * 0.312
    const y = 0.833 + 0.028 * Math.sin(t * 0.97 * PI)
    const z = 1.574 - 0.105 * t + 0.018 * Math.sin(t * PI)
    return [
      p(x, y - 0.072, z - 0.072),
      p(x, y - 0.003, z - 0.041),
      p(x, y + 0.006, z - 0.021),
      p(x, y - 0.008, z + 0.012),
      p(x, y - 0.076, z + 0.031)
    ]
  })
  m.patch('trim', bracket, vermilion)
  m.patch(
    'trim',
    bracket.map(r => [shift(r[2], 0, 0.002, 0), shift(r[2], 0, -0.002, 0.011)]),
    titanium
  )
  for (const n of [2, 4, 6]) {
    const a = bracket[n][2]
    const stud = range(6, 0, tau).map(t => shift(a, 0.011 * sin(t), 0.005, 0.011 * cos(t)))
    fan(m, 'trim', stud, shift(a, 0, 0.012, 0), brass)
  }
}

export function engine(m, s, fine) {
  const { edge, rows } = cover(m, s, fine)
  shoulder(m, s, fine, edge, rows)
  if (fine) block(m, s)
}
