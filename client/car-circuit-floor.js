import { black, carbon, deep, mix, range, silver, steel } from './car-curves.js'
import { bar } from './car-interior.js'

// Two-stage nose tray, tyre deflectors and a fenced extraction ramp.
// Everything is static relative to the sprung body. Carbon, anodised
// fittings and the wear strips all fit one shared trim draw.
const edge = 0x48505e
const marker = 0xff5416
const satin = 0x20252c
// Record runs of trim vertices once. A driver can match the outlines and
// clip indicators to the vinyl without adding a second mesh or a draw.
function detail(m, rows, base = marker, field = 'clip') {
  m.patch('trim', rows, base)
  const end = m.batches.get('trim').points.length / 3
  m.outlines.push([end - rows.length * rows[0].length, end, field])
}

function band(m, ribs, from, to, dye, field) {
  const rows = ribs.map(row => row.slice(from, to + 1))
  if (field || dye === edge) detail(m, rows, dye, field ?? 'edge')
  else m.patch('trim', rows, dye)
}

function splitter(m, p, fine, wide, deepNose) {
  const depth = deepNose ? 2.515 : 2.47
  const span = wide ? 1.111 : 1.081
  const ribs = range(fine ? 20 : 8).map(t => {
    const x = span * t - 0.071 * t ** 8,
      z = depth - 0.162 * t ** 3 - 0.145 * t ** 12
    const end = 0.016 * t ** 6
    const pt = (y, d) => p(x, y + end, d)
    return [
      pt(0.172 - 0.079 * t ** 3, 1.991),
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
  band(m, ribs, 4, 7, deep, 'chin')
  if (fine) {
    const tip = ribs.at(-1),
      loop = [...tip, tip[0]]
    m.patch('trim', [loop, loop.map(() => tip[2])], deep)
    // The two deep noses carry their own braced splitter. A second
    // set of rods here would emerge through the radiator and ducts.
    if (!deepNose)
      for (const [x, z, finish] of [
        // The inner pair sit behind the grille on the narrow nose.
        [0.319, depth - 0.056, wide ? silver : deep],
        [0.787, depth - 0.135, silver]
      ]) {
        const mount = p(x - 0.038, 0.342, 2.136)
        const foot = p(x, 0.094, z)
        bar(m, mount, foot, 0.008, finish)
        bar(m, foot, p(x - 0.004, 0.12, mix(z, 2.136, 0.104)), 0.015, steel)
      }
    // Contrasting witness marks around the replaceable splitter clips.
    for (const t of [0.23, 0.77]) {
      const x = span * t - 0.071 * t ** 8,
        z = depth - 0.162 * t ** 3 - 0.145 * t ** 12
      detail(
        m,
        [x - 0.024, x + 0.024].map(u => [p(u, 0.091, z + 0.002), p(u, 0.073, z + 0.002)])
      )
    }
  }
  // The tall outboard fence returns under the lip and the twin planes
  // fold back into the bumper. Stay forward of a steered wheel.
  const panel = range(fine ? 6 : 2).map(u => {
    const x = span - 0.023 + 0.023 * u
    const z = 2.294 - 0.384 * u
    const h = 0.136 + (deepNose ? 0.149 : 0.21) * u - 0.069 * u ** 3
    // Keep one continuous sidewall under the blade. A flat return
    // folds inboard over the tray where the fence comes to an end.
    const seat = p(x - 0.191, 0.126, z)
    return [
      seat,
      p(x - 0.039, 0.122, z),
      p(x - 0.013, h, z),
      p(x, h + 0.005, z),
      p(x + 0.003, 0.091, z),
      p(x - 0.008, 0.082, z),
      p(x - 0.199, 0.082, z),
      seat
    ]
  })
  band(m, panel, 0, 2, deep)
  band(m, panel, 2, 3, edge)
  band(m, panel, 3, 7, deep)
  for (const row of [panel[0], panel.at(-1)]) {
    const centre = [row[0][0] * 0.2 + row[3][0] * 0.8, 0.105, row[0][2]]
    m.patch('trim', [row, row.map(() => centre)], carbon)
  }
  for (const h of fine ? [0.254, 0.382] : [0.346]) {
    const blade = range(fine ? 8 : 3).map(u => {
      if (deepNose) {
        const roll = Math.sin(1.684 * u)
        const x = 0.854 + 0.232 * roll,
          z = 2.198 - 0.274 * u ** 1.51
        // The chrome return on the long nose reaches 0.43m above
        // the road. Anchor the upper blade in the painted wing above it.
        const y = h > 0.32 ? 0.462 + 0.015 * u ** 2 : 0.208 + 0.063 * u ** 2
        const inner = x - 0.091 - 0.125 * roll
        return [
          p(inner, y - 0.029, z - 0.083 * (1 - u)),
          p(x, y, z),
          p(x + 0.006, y + 0.006, z - 0.004),
          p(x + 0.006, y + 0.019 * u, z - 0.014),
          p(inner, y - 0.018, z - 0.075 * (1 - u))
        ]
      }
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
    // Tuck the neutral root into the pressure duct. Only the tip beyond
    // the grille receives the liner, so there is no stray mark on a slat.
    const root = fine ? 2 : 1
    band(m, blade.slice(0, root + 1), 1, 3, satin)
    band(m, blade.slice(root), 1, 3, edge)
    if (deepNose) {
      band(m, blade, 3, 4, satin)
      for (const r of [blade[0], blade.at(-1)]) m.patch('trim', [r, r.map(() => r[0])], deep)
    }
  }
}

// A closed moulding wraps the deeper factory side skirts. Leave the
// rolled wheel lip visible beside each end and fit the wear strip flush.
function sidePod(m, p, fine) {
  function edgeAt(t) {
    const f = (2 * t - 1) ** 4,
      z = mix(-0.934, 0.939, t)
    const x = 1.059 + 0.076 * f
    const a = (d, h) => p(x + d, h, z)
    const rise = 0.081 * f
    return [
      a(-0.303, 0.253 + rise),
      a(-0.064, 0.186 + rise),
      a(-0.046, 0.178 + rise),
      a(-0.018, 0.146 + rise * 0.708),
      a(-0.014, 0.124 + 0.016 * f),
      a(0.009, 0.113),
      a(0.014, 0.108),
      a(0.017, 0.092),
      a(0.011, 0.079),
      a(-0.044, 0.076),
      a(-0.336, 0.091),
      a(-0.303, 0.253 + rise)
    ]
  }
  const rails = range(fine ? 16 : 6).map(edgeAt)
  band(m, rails, 0, 2, deep)
  band(m, rails, 2, 5, satin)
  band(m, rails, 5, 7, edge)
  band(m, rails, 7, 11, black)
  for (const r of [rails[0], rails.at(-1)]) {
    const center = p(0.956, 0.131, r[0][2])
    m.patch('trim', [r, r.map(() => center)], deep)
  }
  if (fine)
    for (const t of [0.112, 0.819]) {
      const clip = [t - 0.014, t + 0.014].map(u =>
        edgeAt(u)
          .slice(4, 9)
          .map(([x, y, z], i) => [x + Math.sign(x) * 0.003, y + 0.002 * (2 - i), z])
      )
      detail(m, clip)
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
      detail(
        m,
        [z - 0.038, z + 0.038].map(u => [
          p(x - 0.031, 0.118, u),
          p(x + 0.021, 0.108, u),
          p(x + 0.023, 0.087, u),
          p(x, 0.079, u)
        ])
      )
    }
}

function diffuser(m, p, fine, wide) {
  // Keep the ramp under the lowest exhaust. Its blade tips, folded metal
  // edging and end fences use the same trailing edge so there are no
  // unsupported strips beyond the mouth of the diffuser.
  const span = wide ? 1.112 : 1.078
  const end = x => {
    const t = x / span
    return 2.458 - 0.048 * t * t - 0.241 * t ** 8
  }
  const lip = range(fine ? 14 : 6, 0, span).map(x => {
    const z = end(x)
    const h = 0.125 + 0.007 * (x / span) ** 4
    return [
      p(x, 0.178 - 0.059 * (x / span) ** 6, 1.91),
      p(x, h, z - 0.079),
      p(x, h + 0.007, z - 0.008),
      p(x, h - 0.005, z),
      p(x, h - 0.023, z - 0.04),
      p(x, 0.082, 1.912)
    ]
  })
  band(m, lip, 0, 2, deep)
  band(m, lip, 2, 3, edge)
  band(m, lip, 3, 5, black)
  const tip = lip.at(-1)
  m.patch('trim', [tip, tip.map(() => tip[0])], satin)
  for (const x of [0.092, 0.292, 0.477, 0.711, 0.889]) {
    const z = end(x + 0.011)
    const blade = [
      p(x, 0.088, 1.934),
      p(x, 0.116, z - 0.174),
      p(x, 0.122, z - 0.016),
      p(x, 0.083, z - 0.008),
      p(x, 0.075, z - 0.26)
    ]
    if (fine) {
      m.solid('trim', blade, [0.014 * Math.sign(blade[0][0]), 0, 0], satin)
      const tip = [x - 0.001, x + 0.015].map(u => [p(u, 0.119, z - 0.014), p(u, 0.083, z - 0.006)])
      if (x === 0.711) detail(m, tip)
      else m.patch('trim', tip, steel)
    } else m.patch('trim', [blade.slice(1), blade.slice(1).map(() => blade[0])], satin)
  }
  // A closed duct wraps round the corner into the lower quarter. The
  // vanes are set inside its reveal, ahead of the rolled upper and lower
  // lips. The inboard wall clears the outer twin pipes on Flow and Estate.
  const path = [
    [0.805, 2.292, 0.226, 0],
    [0.822, 2.303, 0.239, 0],
    [0.849, 2.303, 0.246, 0.078],
    [0.91, 2.287, 0.249, 0.279],
    [0.951, 2.264, 0.247, 0.547],
    [0.98, 2.236, 0.239, 0.78],
    [span - 0.04, 2.184, 0.223, 1.04],
    [span - 0.016, 2.113, 0.206, 1.44],
    [span - 0.01, 2.046, 0.197, 1.526],
    [span - 0.011, 1.96, 0.187, 1.581],
    [span - 0.031, 1.914, 0.186, 1.571]
  ]
  const cut = ([x, z, h, q]) => {
    const a = (w, y) => p(x + w * Math.sin(q), y, z + w * Math.cos(q))
    const root = y => p(mix(x, 0.729, 0.668), y, mix(z, 1.93, 0.674))
    const row = [
      root(0.173),
      a(-0.04, h),
      a(-0.01, h + 0.003),
      a(0.006, h - 0.004),
      a(0.006, h - 0.013),
      a(-0.01, h - 0.022),
      a(-0.01, 0.16),
      a(0.006, 0.15),
      a(0, 0.128),
      a(-0.064, 0.107),
      root(0.107),
      root(0.173)
    ]
    return { row, a }
  }
  const steps = (fine ? path : [0, 1, 3, 5, 10].map(i => path[i])).map(cut)
  const cheek = steps.map(({ row }) => row)
  band(m, cheek, 0, 3, carbon)
  band(m, cheek, 3, 4, edge)
  band(m, cheek, 4, 7, black)
  band(m, cheek, 7, 11, deep, 'outlet')
  for (const cap of [cheek[0], cheek.at(-1)]) m.patch('trim', [cap, cap.map(() => cap[3])], satin)
  const vent = steps.slice(1, fine ? 6 : 4)
  for (const y of fine ? [0.174, 0.206] : [0.19]) {
    m.patch(
      'trim',
      vent.map(({ a }, i) => {
        const d = i === 0 || i === vent.length - 1 ? -0.009 : 0.002
        return fine
          ? [a(-0.013, y), a(d, y + 0.005), a(d, y + 0.009), a(-0.013, y + 0.013)]
          : [a(-0.012, y), a(d, y + 0.008)]
      }),
      steel
    )
  }
}

export function circuitFloor(m, sign, fine, wide, deepNose) {
  const p = (x, y, z) => [sign * x, y, z]
  splitter(m, (x, y, z) => p(x, y, -z), fine, wide, deepNose)
  if (deepNose) sidePod(m, p, fine)
  else skirts(m, p, fine, wide)
  diffuser(m, p, fine, wide)
}
