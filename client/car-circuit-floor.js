import { black, carbon, deep, mix, range, silver, steel } from './car-curves.js'
import { bar } from './car-interior.js'

// Two-stage nose tray, tyre deflectors and a fenced extraction ramp.
// Everything is static relative to the sprung body. Carbon, anodised
// fittings and the wear strips all fit one shared trim draw.
const edge = 0x48505e
const marker = 0xff5416
const satin = 0x20252c
function band(m, ribs, from, to, dye) {
  m.patch(
    'trim',
    ribs.map(row => row.slice(from, to + 1)),
    dye
  )
}

function splitter(m, p, fine, wide, deepNose) {
  const depth = deepNose ? 2.515 : 2.47
  const span = wide ? 1.111 : 1.081
  const ribs = range(fine ? 20 : 8).map(t => {
    const x = span * t,
      z = depth - 0.162 * t ** 3 - 0.145 * t ** 12
    const end = 0.016 * t ** 6
    const pt = (y, d) => p(x, y + end, d)
    return [
      pt(0.172 - 0.036 * t ** 3, 1.991),
      pt(0.105, 2.218 - 0.21 * t ** 4),
      pt(0.101, z - 0.029),
      pt(0.092, z - 0.006),
      pt(0.086, z),
      pt(0.073, z - 0.004),
      pt(0.076, z - 0.017),
      pt(0.081, 1.976)
    ]
  })
  band(m, ribs, 0, 3, carbon)
  band(m, ribs, 3, 4, edge)
  band(m, ribs, 4, 7, deep)
  if (fine) {
    const tip = ribs.at(-1)
    m.patch('trim', [tip, tip.map(() => tip[2])], deep)
    for (const [x, z] of [
      [0.319, depth - 0.056],
      [0.787, depth - 0.135]
    ]) {
      const mount = p(x - 0.038, 0.342, 2.136)
      const foot = p(x, 0.094, z)
      bar(m, mount, foot, 0.008, silver)
      bar(m, foot, p(x - 0.004, 0.12, mix(z, 2.136, 0.104)), 0.015, steel)
    }
    // Contrasting witness marks around the replaceable splitter clips.
    for (const t of [0.23, 0.77]) {
      const x = span * t,
        z = depth - 0.162 * t ** 3 - 0.145 * t ** 12
      m.patch(
        'trim',
        [x - 0.024, x + 0.024].map(u => [p(u, 0.091, z + 0.002), p(u, 0.073, z + 0.002)]),
        marker
      )
    }
  }
  // The tall outboard fence returns under the lip and the twin planes
  // fold back into the bumper. Stay forward of a steered wheel.
  const panel = range(fine ? 8 : 3).map(u => {
    const x = span - 0.023 + 0.023 * u
    const z = 2.294 - 0.384 * u
    const h = 0.136 + 0.21 * u - 0.069 * u ** 3
    return [
      p(x - 0.03, 0.095, z),
      p(x - 0.013, h, z),
      p(x, h + 0.005, z),
      p(x + 0.003, 0.087, z),
      p(x - 0.207, 0.106, z)
    ]
  })
  band(m, panel, 0, 1, deep)
  band(m, panel, 1, 2, edge)
  band(m, panel, 2, 4, deep)
  m.patch('trim', [panel[0], panel[0].map(() => panel[0][0])], carbon)
  m.patch('trim', [panel.at(-1), panel.at(-1).map(() => panel.at(-1)[0])], carbon)
  for (const h of fine ? [0.254, 0.382] : [0.346]) {
    const blade = range(fine ? 10 : 4).map(u => {
      const x = 0.672 + 0.416 * Math.sin(1.89 * u)
      const z = 2.288 - 0.362 * u ** 1.81
      const y = h - 0.065 + 0.043 * u + 0.071 * u ** 2
      return [
        p(x - 0.241, y - 0.056, z - 0.237 + 0.236 * u),
        p(x, y, z),
        p(x + 0.006, y + 0.009, z - 0.005),
        p(x + 0.004, y + 0.026 * u, z - 0.013)
      ]
    })
    band(m, blade, 0, 1, carbon)
    band(m, blade, 1, 3, edge)
  }
}

function skirts(m, p, fine, wide) {
  const rows = range(fine ? 18 : 8).map(t => {
    const z = mix(-0.931, 0.934, t)
    const waist = (4 * t * (1 - t)) ** 1.25
    const x = (wide ? 1.124 : 1.098) - 0.052 * waist
    const flare = 0.079 * (1 - t) ** 4 + 0.083 * t ** 4
    const pt = (w, y) => p(x + w, y, z)
    return [
      pt(-0.422, 0.222),
      pt(-0.053, 0.187 + flare),
      pt(-0.023, 0.131 + 0.65 * flare),
      pt(-0.042, 0.114),
      pt(0.016, 0.105),
      pt(0.019, 0.088),
      pt(0.009, 0.076),
      pt(-0.452, 0.093)
    ]
  })
  band(m, rows, 0, 1, deep)
  band(m, rows, 1, 2, satin)
  band(m, rows, 2, 4, black)
  band(m, rows, 4, 5, edge)
  band(m, rows, 5, 7, carbon)
  for (const cap of [rows[0], rows.at(-1)]) m.patch('trim', [cap, cap.map(() => cap[2])], deep)
  // Train the sill into the rear wheel arch with an upswept air fence.
  const aft = wide ? 1.124 : 1.098
  const fence = range(fine ? 7 : 3).map(t => {
    const z = 0.321 + 0.597 * t
    const x = aft - 0.045 + 0.048 * t
    const y = 0.111 + 0.208 * t ** 1.54
    return [
      p(x - 0.278, 0.14, z),
      p(x - 0.03, y, z),
      p(x - 0.018, y + 0.008, z),
      p(x, 0.111, z),
      p(x - 0.041, 0.101, z)
    ]
  })
  band(m, fence, 0, 1, black)
  band(m, fence, 1, 2, edge)
  band(m, fence, 2, 4, carbon)
  const cap = fence.at(-1)
  m.patch('trim', [cap, cap.map(() => cap[0])], deep)
  if (fine)
    for (const z of [-0.721, 0.577]) {
      const t = (z + 0.931) / 1.865
      const x = aft - 0.052 * (4 * t * (1 - t)) ** 1.25
      m.patch(
        'trim',
        [z - 0.038, z + 0.038].map(u => [
          p(x - 0.031, 0.118, u),
          p(x + 0.021, 0.108, u),
          p(x + 0.023, 0.087, u),
          p(x, 0.079, u)
        ]),
        marker
      )
    }
}

function diffuser(m, p, fine, wide) {
  // The shallow centre section fits underneath the lowest exhaust bank
  // (Vespro). Only the outer corner rises to frame the extraction slot.
  const lip = range(fine ? 15 : 7).map(t => {
    const x = t * 1.076
    const rise = Math.max(0, (t - 0.791) / 0.209)
    const y = 0.141 + 0.068 * rise
    const z = 2.458 - 0.049 * t ** 2 - 0.22 * t ** 7
    return [
      p(x, 0.189, 1.969),
      p(x, y, z - 0.086),
      p(x, y + 0.011, z - 0.007),
      p(x, y - 0.004, z),
      p(x, y - 0.031, z - 0.062),
      p(x, 0.081, 1.983)
    ]
  })
  band(m, lip, 0, 2, deep)
  band(m, lip, 2, 3, edge)
  band(m, lip, 3, 5, black)
  for (const x of [0.092, 0.307, 0.521, 0.746, 0.908]) {
    const z = 2.457 - 0.058 * x * x - 0.168 * x ** 8
    const blade = [
      p(x, 0.089, 1.978),
      p(x, 0.149, z - 0.147),
      p(x, 0.146, z - 0.015),
      p(x, 0.084, z),
      p(x, 0.075, z - 0.286)
    ]
    if (fine) m.solid('trim', blade, [0.014 * Math.sign(blade[0][0]), 0, 0], satin)
    else m.patch('trim', [blade.slice(1), blade.slice(1).map(() => blade[0])], satin)
    if (fine)
      m.patch(
        'trim',
        [x - 0.001, x + 0.015].map(a => [p(a, 0.144, z - 0.013), p(a, 0.084, z + 0.001)]),
        x === 0.746 ? marker : steel
      )
  }
  const span = wide ? 1.107 : 1.073
  const cheek = range(fine ? 9 : 4).map(t => {
    const x = span - 0.117 * t * t
    const z = 1.914 + 0.339 * t
    const h = 0.162 + 0.082 * t + 0.053 * t * t
    const pt = (d, y) => p(x + d, y, z)
    return [
      p(x - 0.238, 0.268, z - 0.132 * t),
      p(x - 0.109, h + 0.015, z - 0.081 * t),
      pt(-0.03, h - 0.016),
      pt(-0.017, h),
      pt(-0.006, h - 0.002),
      pt(0.002, 0.133),
      pt(-0.009, 0.106),
      pt(-0.282, 0.094)
    ]
  })
  band(m, cheek, 0, 3, carbon)
  band(m, cheek, 3, 4, edge)
  band(m, cheek, 4, 7, deep)
  for (const stop of [cheek[0], cheek.at(-1)]) m.patch('trim', [stop, stop.map(() => stop[1])], deep)
  // The slot in the endplate opens towards the car behind. The curved
  // perimeter meets the folded sheet at the back of the ramp.
  const louvre = range(fine ? 4 : 2, 0.889, span - 0.119)
  m.patch(
    'trim',
    louvre.map(x => [p(x, 0.109, 2.255), p(x, 0.259, 2.255)]),
    black
  )
  for (const y of fine ? [0.132, 0.177, 0.222] : [0.178])
    m.patch(
      'trim',
      louvre.map(x => [p(x, y, 2.251), p(x, y + 0.004, 2.283), p(x, y + 0.014, 2.282)]),
      steel
    )
}

export function circuitFloor(m, sign, fine, wide, deepNose) {
  const p = (x, y, z) => [sign * x, y, z]
  splitter(m, (x, y, z) => p(x, y, -z), fine, wide, deepNose)
  skirts(m, p, fine, wide)
  diffuser(m, p, fine, wide)
}
