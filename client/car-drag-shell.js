// A continuous pressing. The final door row is also the outer edge of
// the return into each tub. No independent arch decal or overlapping liner.
import { MathUtils } from 'three'
import { axles, black, deep, doorPoint, loft, mix, profile, radius, range, section } from './car-curves.js'

const { smoothstep } = MathUtils
const { abs, cos, sin, PI } = Math
export const panels = [
  // z, half width, bonnet height, fender crown, shoulder
  [-2.315, 0.926, 0.729, 0.774, 0.665],
  [-2.242, 0.956, 0.746, 0.799, 0.693],
  [-2.112, 0.991, 0.761, 0.831, 0.727],
  [-1.906, 1.024, 0.778, 0.867, 0.767],
  [-1.586, 1.055, 0.799, 0.906, 0.802],
  [-1.405, 1.064, 0.811, 0.917, 0.808],
  [-1.228, 1.055, 0.822, 0.913, 0.799],
  [-0.981, 1.022, 0.835, 0.892, 0.774],
  [-0.696, 0.985, 0.848, 0.869, 0.749],
  [-0.287, 0.946, 0.855, 0.858, 0.724],
  [0.085, 0.942, 0.856, 0.858, 0.719],
  [0.389, 0.966, 0.86, 0.886, 0.751],
  [0.591, 1, 0.865, 0.933, 0.797],
  [0.842, 1.048, 0.875, 0.992, 0.842],
  [1.19, 1.105, 0.889, 1.035, 0.868],
  [1.445, 1.12, 0.907, 1.038, 0.872],
  [1.697, 1.102, 0.934, 1.019, 0.861],
  [1.924, 1.058, 0.925, 0.993, 0.837],
  [2.12, 1.005, 0.928, 0.971, 0.811],
  [2.254, 0.942, 0.927, 0.945, 0.783]
]
panels.doorRelief = 0.612
panels.flute = (z, t) => {
  const lower = smoothstep(t, 0.46, 1) * smoothstep(abs(z), 1.894, 2.315)
  return 0.009 * sin(PI * t) * Math.exp(-37 * (t - 0.156) ** 2) - lower * 0.069
}

// Match both the printed sheet and the fine edge of the real panel. The
// shallow power bulge ends before the ridge running along each wing.
function deck(row, detailed) {
  const { s, w, z, h, arc } = row
  const c = arc[0][1],
    gap = arc[7][1] - c
  const p = (x, y) => [s * w * x, y, z]
  const cowl = 1 - smoothstep(z, -0.94, -0.716)
  const fold = smoothstep(z, 0.326, 1.01)
  const y = c + gap
  const rail = [
    p(0, c),
    p(0.14, c - 0.0016),
    p(0.277, c - 0.0066),
    p(0.365, c - 0.014 - 0.012 * cowl),
    p(0.439, c - 0.017 - 0.013 * cowl),
    p(0.515, c - 0.013 - 0.008 * cowl + gap * 0.087),
    p(0.624, c + gap * 0.435),
    p(0.711, c + gap * 0.812),
    p(0.774, y - 0.002),
    p(0.826, y - 0.002 - 0.002 * fold),
    p(0.89, mix(y, h, 0.087)),
    p(0.943, mix(y, h, 0.289)),
    p(0.98, mix(y, h, 0.596)),
    p(0.995, mix(y, h, 0.852)),
    p(1, h)
  ]
  return detailed ? loft(rail, 2) : [0, 2, 4, 5, 6, 7, 9, 11, 12, 14].map(i => rail[i])
}

// Evaluate a transverse cut through a tessellated panel, used for surface
// hardware, the injection gasket and the hardtop-to-belt junction.
export function deckHeight(row, x) {
  const rail = row.deck
  if (x >= row.w) return rail.at(-1)[1]
  const i = Math.max(
    1,
    rail.findIndex(p => Math.abs(p[0]) >= x)
  )
  const a = rail[i - 1],
    b = rail[i]
  return mix(a[1], b[1], (x - abs(a[0])) / (abs(b[0]) - abs(a[0])))
}
export function station(skin, z, sample) {
  const i = skin.findIndex(row => row.z >= z)
  if (i <= 0) return sample(skin[i === 0 ? 0 : skin.length - 1])
  const a = skin[i - 1],
    b = skin[i]
  return mix(sample(a), sample(b), (z - a.z) / (b.z - a.z))
}
export const bonnet = (skin, x, z) => station(skin, z, row => deckHeight(row, abs(x)))

const tub = 0.446
function wheelhouse(m, arch, s, fine) {
  const bend = arch.map(row => {
    const { z, angle, bottom, door } = row
    const edge = door.at(-1)
    const lower = smoothstep(bottom, 0.165, 0.375)
    const rise = sin(angle)
    const lip = (r, push) => {
      const d = (tub - r) * (1 - 0.423 * (1 - lower))
      return [edge[0] + s * push * (0.83 + 0.17 * lower), bottom - d * rise, z + d * cos(angle)]
    }
    const inner = lip(0.399, -0.018)
    return [
      edge,
      lip(0.439, 0.003),
      lip(0.43, 0.013),
      lip(0.419, 0.022),
      lip(0.41, 0.022),
      lip(0.404, 0.016),
      inner,
      [s * 0.663, inner[1] - 0.002, inner[2]],
      [s * 0.663, 0.16, inner[2]]
    ]
  })
  const outer = m.batches.get('paint').points.length / 3
  const paint = bend.map(row => (fine ? row.slice(0, 6) : [row[0], row[3], row[5]]))
  m.patch('paint', paint, undefined, true)
  const { offset, width } = m.batches.get('paint').lofts.find(l => l.door === s)
  for (let i = 0; i < arch.length; i++)
    m.stitch(offset + (arch[i].index + 1) * width - 1, outer + i * paint[0].length)
  m.patch(
    'trim',
    bend.map(r => r.slice(5, 8)),
    deep
  )
  m.patch(
    'trim',
    bend.map(r => r.slice(7)),
    black
  )
  for (const row of [bend[0], bend.at(-1)])
    m.patch('trim', [row.slice(0, 8), row.slice(0, 8).map(() => [s * 0.663, 0.16, row[0][2]])], black)
}

export function shell(m, s, fine) {
  const skin = []
  const lines = range(fine ? 13 : 4)
  const arches = []
  function add(z, angle, bottom = 0.165) {
    const row = section(z, s, panels, m.trike)
    row.bottom = bottom
    row.h = Math.max(profile(panels, z)[3], bottom + 0.012)
    row.deck = deck(row, fine)
    row.door = lines.map(t => doorPoint(row, t))
    row.index = skin.length
    row.angle = angle
    skin.push(row)
  }
  let start = -2.315
  const run = (z, end) => {
    const count = Math.ceil((z - start) / (fine ? 0.056 : 0.184))
    for (const q of range(count, start, z).slice(0, end ? undefined : -1)) add(q)
  }
  for (const a of axles) {
    if (a > 0 && m.trike) continue
    const cut = a - tub - 0.021
    run(cut)
    const index = skin.length
    add(cut, 0)
    if (fine) add(a - tub - 0.008, 0, 0.261)
    for (const angle of range(fine ? 38 : 13, 0, PI))
      add(a - tub * cos(angle), angle, radius + tub * sin(angle))
    if (fine) add(a + tub + 0.008, PI, 0.261)
    add(a + tub + 0.021, PI)
    arches.push(skin.slice(index))
    start = a + tub + 0.066
  }
  run(2.254, true)
  const lofted = key => {
    m.patch(
      'paint',
      skin.map(row => row[key]),
      undefined,
      true
    )
    const panel = m.batches.get('paint').lofts.at(-1)
    panel[key] = s
    return panel
  }
  const hood = lofted('deck'),
    side = lofted('door')
  for (const row of skin)
    m.stitch(hood.offset + (row.index + 1) * hood.width - 1, side.offset + row.index * side.width)
  for (const arch of arches) wheelhouse(m, arch, s, fine)
  // Matching inner floor is inset from the tapered front and rear aprons.
  const shoes = skin.filter(r => r.bottom === 0.165)
  m.patch(
    'trim',
    shoes.map(r => [
      [0, 0.16, r.z],
      [s * 0.663, 0.16, r.z]
    ]),
    black
  )
  for (let i = 1; i < shoes.length; i++) {
    const pair = [shoes[i - 1], shoes[i]]
    if (pair[1].index - pair[0].index === 1)
      m.patch(
        'trim',
        pair.map(r => [r.door.at(-1), [s * 0.663, 0.16, r.z]]),
        black
      )
  }
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      skin.map(row => [a, b].map(x => [s * x, deckHeight(row, x) + 0.002, row.z]))
    )
  return skin
}
