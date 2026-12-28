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

function flyingBlade(m, s, fine, edge, rows) {
  // A bridge runs out from the painted roof edge, leaving a slot of
  // daylight and a second, lower air channel over the wheel arch.
  const p = point(s)
  const rail = z => {
    const [h, w] = profile(roof, z)
    const spread = bend(z, 0.323, 1.649)
    const heel = bend(z, 1.263, 1.774)
    const x = w + 0.012 + 0.192 * spread + 0.19 * heel
    const y = h - 0.048 + 0.092 * spread + 0.028 * heel
    const a = (dx, dy) => p(x + dx, y + dy, z)
    return [
      a(-0.006, -0.048),
      a(-0.004, -0.003),
      a(0.008, 0.003),
      a(0.034, 0.002),
      a(0.072, -0.009),
      a(0.096, -0.035),
      a(0.087, -0.073),
      a(0.064, -0.109),
      a(0.03, -0.091),
      a(-0.006, -0.048)
    ]
  }
  const ribs = rows.map(rail)
  m.patch(
    'weave',
    ribs.map(r => r.slice(0, 2))
  )
  m.patch(
    'paint',
    ribs.map(r => r.slice(1, 6)),
    carbon,
    true
  )
  m.patch(
    'trim',
    ribs.map(r => r.slice(5)),
    deep
  )
  for (const r of [ribs[0], ribs.at(-1)]) fan(m, 'trim', r, r[8], black)
  const base = rows.map(z => {
    const [, w, b] = profile(roof, z)
    const x = Math.max(w + 0.081, Math.min(b - 0.019, 0.663))
    const ledge = upper(s, x, z, fine, 0.008)
    const p0 = edge(z, 1.024, -0.003)
    return [p0, [s * (w + 0.049), p0[1] - 0.018, z], ledge, [s * x, ledge[1] - 0.071, z]]
  })
  m.patch('weave', base)
  if (fine) {
    const sides = rows.slice(6).map(z => {
      const [, w] = profile(roof, z)
      return [upper(s, w + 0.032, z, fine, 0.005), upper(s, w + 0.071, z, fine, 0.008)]
    })
    m.patch('trim', sides, black)
  }
  // C-pillar rises out of the window sill. Its concave trailing edge is
  // separate from the high rail to preserve the through opening at the tip.
  const post = range(fine ? 10 : 4, 0.323, 0.887).map(z => {
    const [h, w, b, l] = profile(roof, z)
    const f = bend(z, 0.413, 0.88)
    const a = rail(z)
    const base = p(b - 0.025 * f, l + 0.021 * f, z)
    return [
      a[5],
      a[6],
      p(mix(w + 0.142, b - 0.051, 0.523), mix(h - 0.11, l, 0.51), z),
      base,
      p(b - 0.082, l - 0.08, z)
    ]
  })
  m.patch('weave', post)
  const closure = post.at(-1)
  fan(m, 'trim', closure, closure[4], black)
  // Each louvre ends short of the outer blade so the dark duct remains open.
  for (const z of fine ? [0.776, 0.94, 1.105, 1.27, 1.435, 1.6] : [0.823, 1.102, 1.381]) {
    const rib = range(fine ? 4 : 1).map(t => {
      const [h, w] = profile(roof, z)
      const x = mix(w + 0.018, w + 0.147, t)
      const y = h - 0.057 + 0.025 * t
      const at = (d, k) => p(x, y + k, z + d - 0.056 * t)
      return [at(0, 0.009), at(0.011, 0.011), at(0.067, -0.027), at(0.081, -0.046)]
    })
    m.patch('trim', rib, carbon)
    if (fine)
      m.patch(
        'trim',
        rib.map(r => [r[0], shift(r[1], 0, 0.002, 0)]),
        steel
      )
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
  flyingBlade(m, s, fine, edge, rows)
  if (fine) block(m, s)
}
