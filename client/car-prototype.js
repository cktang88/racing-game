// Aster LM. Tall wheel pods, a narrow safety cell and a low central spine.
import { MathUtils } from 'three'
import { black, carbon, deep, mix, range, steel, silver, tau } from './car-curves.js'
import { cell, mirror, roof } from './car-prototype-cell.js'
import { shell, shellProfile } from './car-prototype-shell.js'
import { aero } from './car-prototype-wing.js'
import { apron, ends, outlet, spokes } from './car-prototype-kit.js'

function sill(m, s, fine, skin) {
  // Sweep a rolled floor edge from the brake outlet up to the rear inlet.
  const rows = range(fine ? 42 : 13, -0.98, 0.984).map(z => {
    const kick = MathUtils.smoothstep(z, 0.185, 1)
    const back = MathUtils.smoothstep(z, 0.73, 0.988)
    const front = 1 - MathUtils.smoothstep(z, -0.981, -0.72)
    const w = 1.012 + 0.046 * kick + 0.027 * front
    const h = 0.163 + 0.113 * kick + 0.023 * front
    const p = (x, y) => [s * x, y, z]
    return [
      skin.wall(h + 0.018, z, -0.012),
      skin.wall(h + 0.006, z, 0.001),
      p(w - 0.042, h - 0.004),
      p(w - 0.012, h - 0.012),
      p(w, 0.139 + 0.041 * back),
      p(w - 0.008, 0.113),
      p(0.668, 0.124)
    ]
  })
  m.patch(
    'weave',
    rows.map(r => r.slice(0, 4)),
    carbon,
    true
  )
  m.patch(
    'paint',
    rows.map(r => r.slice(3, 5))
  )
  m.patch(
    'weave',
    rows.map(r => r.slice(4)),
    carbon,
    true
  )
  for (const end of [rows[0], rows.at(-1)]) m.patch('trim', [end, end.map(() => end[0])], black)
}

// The safety cell has a removable door below each window. Pick up the
// panel across both the horizontal shoulder and the rising rear intake.
function access(m, s, skin) {
  for (const [base, tilt] of [
    [-0.655, -0.04],
    [0.162, 0.025]
  ]) {
    const seam = range(18).map(t => {
      const z = base + t * tilt
      const y = mix(0.181, 0.592, t)
      return [skin.wall(y, z, 0.0026), skin.wall(y, z + 0.005, 0.0026)]
    })
    m.patch('trim', seam, deep)
  }
  m.patch(
    'trim',
    range(28, -0.695, 0.192).map(z => [skin.wall(0.181, z, 0.002), skin.wall(0.186, z, 0.002)]),
    deep
  )
  // Recessed dry-break fuel socket with four counterbored fixings.
  const ring = range(30, 0, tau).map(q => {
    const point = (r, h) => skin.deck(0.737 + Math.cos(q) * r, 0.409 + Math.sin(q) * r, h)
    return [
      point(0.072, -0.001),
      point(0.067, 0.007),
      point(0.062, 0.011),
      point(0.055, 0.012),
      point(0.048, 0.006),
      point(0.024, 0.005),
      point(0.021, 0.011),
      point(0, 0.012)
    ]
  })
  m.patch(
    'trim',
    ring.map(r => r.slice(0, 3)),
    black,
    true
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(2, 5)),
    silver,
    true
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(4, 7)),
    deep,
    true
  )
  m.patch(
    'trim',
    ring.map(r => r.slice(6)),
    steel,
    true
  )
  for (const a of [0.25, 0.75, 1.25, 1.75]) {
    const x = 0.737 + 0.059 * Math.cos(a * Math.PI),
      z = 0.409 + 0.059 * Math.sin(a * Math.PI)
    m.patch(
      'trim',
      range(7, 0, tau).map(t => [
        skin.deck(x, z, 0.014),
        skin.deck(x + 0.004 * Math.cos(t), z + 0.004 * Math.sin(t), 0.013)
      ]),
      black
    )
  }
}

function inlet(m, s, fine, skin, front) {
  const start = front ? -0.957 : 0.215,
    end = front ? -0.726 : 0.969
  // Stem, return and inner backing follow the door at their own heights.
  const count = fine ? (front ? 11 : 25) : front ? 4 : 9
  function air(t, u, d) {
    const z = mix(start, end, t)
    const f = front ? 1 - t : t
    const y0 = front ? 0.221 + 0.076 * t : 0.235 + 0.105 * t * t
    const h = front ? 0.107 + 0.246 * f : 0.091 + 0.171 * f
    return skin.wall(y0 + h * u, z, d)
  }
  const stages = range(count).map(t => {
    const tip = Math.min(1, 8 * t, 8 - 8 * t)
    const high = (front ? 0.027 : 0.044) * tip
    const low = 0.019 * tip
    return [
      air(t, 1.074, -0.009),
      air(t, 1.026, 0.011 + high * 0.25),
      air(t, 0.95, 0.009 + high),
      air(t, 0.893, 0.014),
      air(t, 0.664, 0.015),
      air(t, 0.385, 0.015),
      air(t, 0.133, 0.012),
      air(t, 0.081, 0.008 + low),
      air(t, 0.01, 0.006),
      air(t, -0.037, -0.007)
    ]
  })
  function layer(mat, a, b, color) {
    m.patch(
      mat,
      stages.map(r => r.slice(a, b + 1)),
      color,
      true
    )
  }
  layer('paint', 0, 2)
  layer('weave', 2, 3)
  layer('trim', 3, 6, black)
  layer('weave', 6, 8)
  layer('paint', 8, 9)
  for (const end of [stages[0], stages.at(-1)]) {
    m.patch('trim', [end, end.map(([x, y, z]) => [x - 0.032 * s, y, z])], deep)
  }
  for (const t of range(fine ? (front ? 4 : 6) : 3).slice(1, -1)) {
    const blades = range(fine ? 6 : 2).map(k => {
      const v = t + (0.5 - k) * (front ? 0.093 : -0.082)
      const y = mix(0.071, 0.964, k)
      return [
        air(v, y, 0.009),
        air(v + 0.016, y, 0.03),
        air(v + (front ? 0.045 : 0.024), y, 0.029),
        air(v + 0.026, y, 0.008)
      ]
    })
    m.patch('trim', blades, front ? steel : deep)
  }
}

export const prototype = {
  profile: shellProfile,
  roof,
  square: true,
  bow: 0.075,
  stern: 0.055,
  shell,
  ownFloor: true,
  stripes: [
    [0.081, 0.104],
    [0.116, 0.13]
  ],
  trikeSpan: 0.67,
  printHeight: 0.38,
  decal: 'none',
  shadowWing: { sport: [1.178, 1.03, 0.147], fin: [1.192, 0.94, 0.139] },
  outlet,
  spokes,
  aero,
  apron,
  body(m, s, fine, skin) {
    cell(m, s, fine, skin)
    mirror(m, s, fine, skin)
    sill(m, s, fine, skin)
    if (fine) access(m, s, skin)
    inlet(m, s, fine, skin, true)
    inlet(m, s, fine, skin, false)
    ends(m, s, fine, skin)
  }
}
