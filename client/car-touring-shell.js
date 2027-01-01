// Cross sections through the T24 in metres. The front fender dives into
// the lamp brow while the rear haunch rises above a shallow boot lid.
import { MathUtils } from 'three'
import { axles, black, carbon, deep, loft, mix, profile, radius, range } from './car-curves.js'
const smooth = MathUtils.smoothstep
export const shape = [
  // z, side, centreline, shoulder ridge, break to the door panel
  [-2.315, 0.895, 0.727, 0.764, 0.664],
  [-2.283, 0.926, 0.752, 0.783, 0.677],
  [-2.199, 0.963, 0.777, 0.802, 0.698],
  [-2.049, 0.994, 0.794, 0.827, 0.721],
  [-1.827, 1.014, 0.814, 0.866, 0.766],
  [-1.625, 1.028, 0.83, 0.897, 0.805],
  [-1.405, 1.029, 0.846, 0.909, 0.826],
  [-1.183, 1.018, 0.863, 0.909, 0.819],
  [-0.981, 0.986, 0.878, 0.894, 0.804],
  [-0.8, 0.955, 0.886, 0.89, 0.806],
  [-0.507, 0.94, 0.894, 0.903, 0.814],
  [-0.03, 0.944, 0.909, 0.925, 0.837],
  [0.332, 0.955, 0.926, 0.944, 0.86],
  [0.569, 0.969, 0.936, 0.953, 0.875],
  [0.791, 1.004, 0.945, 0.971, 0.892],
  [1.079, 1.049, 0.948, 1.005, 0.914],
  [1.365, 1.067, 0.954, 1.021, 0.931],
  [1.599, 1.062, 0.959, 1.014, 0.936],
  [1.859, 1.034, 0.964, 1.001, 0.928],
  [2.023, 1.003, 0.961, 0.98, 0.912],
  [2.155, 0.973, 0.946, 0.963, 0.889],
  [2.215, 0.947, 0.934, 0.95, 0.865],
  [2.254, 0.908, 0.917, 0.934, 0.839]
]

const lip = 0.413
function cross(s, z, trike, fine) {
  const [w, h, peak, breakY] = profile(shape, z)
  const p = (x, y) => [x * s, y, z]
  const d = Math.abs(z - axles[+(z > 0)])
  const arch = z < 0 || !trike
  const bottom =
    !arch || d >= lip + 0.023
      ? 0.159
      : d <= lip
        ? radius + Math.sqrt(Math.max(0, lip ** 2 - d * d))
        : mix(radius, 0.159, (d - lip) / 0.023)
  const waist = Math.max(breakY, bottom + 0.052)
  const body = (x, y) => p(x * w, y)
  const top = [
    body(0, h),
    body(0.256, h - 0.004),
    body(0.468, h - 0.014),
    body(0.621, mix(h, peak, 0.133) - 0.012),
    body(0.697, mix(h, peak, 0.447) - 0.008),
    body(0.769, mix(h, peak, 0.852) - 0.003),
    body(0.829, peak),
    body(0.883, peak - 0.004),
    body(0.937, mix(peak, waist, 0.19)),
    body(0.972, mix(peak, waist, 0.439)),
    body(0.993, mix(peak, waist, 0.764)),
    body(1, waist)
  ]
  const deck = fine
    ? loft(top, 2).filter((_, i) => i > 7 || i % 2 === 0)
    : top.filter((_, i) => i !== 3 && i !== 5 && i !== 9)
  const skin = (y, offset = 0) => {
    const v = (waist - y) / (waist - 0.155)
    const high = smooth(y, 0.426, 0.786)
    const door = smooth(z, -1.142, -0.66) * (1 - smooth(z, 0.381, 0.999))
    const turn = smooth(Math.abs(z), 1.867, 2.309)
    const crease = door * 0.022 * Math.exp(-(((y - 0.363) / 0.082) ** 2))
    // Pull the belly in under the shoulder and then roll it out over
    // the rim. The bulge fades into the door before the seam.
    const hollow = door * (0.047 - 0.014 * high) * Math.sin(Math.PI * v) ** 2
    const shoulder = 0.017 * Math.sin(1.68 * Math.PI * v) * (1 - 0.6 * turn)
    const tuck = (0.047 + 0.031 * turn) * (v * v)
    const wheel = Math.hypot(Math.max(0, y - radius), d)
    const roll = arch
      ? 0.047 * (1 - smooth(wheel, lip + 0.006, lip + 0.131)) * (1 - smooth(y, waist - 0.045, waist))
      : 0
    return p(w + shoulder - tuck - hollow + roll - crease + offset, y)
  }
  const levels = fine
    ? [0, 0.083, 0.184, 0.314, 0.471, 0.585, 0.661, 0.755, 0.867, 0.942, 1]
    : [0, 0.156, 0.382, 0.68, 1]
  const side = levels.map(t => skin(mix(waist, bottom, t)))
  return { s, w, z, h: waist, bottom, deck, side, skin, arch: arch && d <= lip + 0.0231 }
}

export function shell(m, s, fine) {
  const zs = range(fine ? 51 : 12, -2.315, 2.254)
  const stops = shape.map(r => r[0])
  for (const a of axles) {
    if (m.trike && a > 0) continue
    for (const f of [-1, 1]) {
      for (const d of fine ? [0.428, 0.436, 0.459, 0.516, 0.609] : [0.436, 0.516]) stops.push(a + f * d)
      if (fine) stops.push(a + f * 0.419)
    }
    for (const t of range(fine ? 40 : 16, 0, Math.PI)) stops.push(a + lip * Math.cos(t))
  }
  const rows = stops
    .concat(zs.filter(z => !stops.some(v => Math.abs(z - v) < (fine ? 0.027 : 0.062))))
    .sort((a, b) => a - b)
    .filter((z, i, values) => !i || z - values[i - 1] > 0.0001)
    .map(z => cross(s, z, m.trike, fine))
  const patch = (key, property) => {
    m.patch(
      'paint',
      rows.map(r => r[key]),
      carbon,
      true
    )
    const block = m.batches.get('paint').lofts.at(-1)
    block[property] = s
    return block
  }
  const deck = patch('deck', 'deck'),
    door = patch('side', 'door')
  for (let i = 0; i < rows.length; i++)
    m.stitch(deck.offset + (i + 1) * deck.width - 1, door.offset + i * door.width)
  for (const [l, r] of m.stripes) {
    m.patch(
      'stock',
      rows.map(({ deck }) =>
        [l, r].map(x => {
          const [w, y, z] = deck[1]
          return [s * x, mix(deck[0][1], y, x / Math.abs(w)) + 0.002, z]
        })
      )
    )
  }
  const liner = rows.map(r => {
    const edge = r.side.at(-1)
    const [x, y, z] = edge
    const shift = r.arch ? 0.008 : 0
    return [edge, [x - s * 0.009, y - shift, z], [x - s * 0.036, y - shift, z], [s * 0.683, y, z]]
  })
  m.patch('trim', fine ? liner : liner.map(r => [r[0], r[2], r[3]]), deep)
  m.patch(
    'trim',
    liner.map(r => [r[3], [s * 0.683, 0.152, r[3][2]]]),
    black
  )
  m.patch(
    'trim',
    rows.map(({ z }) => [
      [0, 0.152, z],
      [s * 0.683, 0.152, z]
    ]),
    black
  )
  for (const a of axles) {
    if (m.trike && a > 0) continue
    const curve = rows.filter(r => r.arch && Math.abs(a - r.z) < 0.44)
    // A rolled bead with a dark return catches a travelling glint. Lower
    // corners terminate on the sill, with no loose flat caps at either end.
    const edge = curve.map(r => {
      const [x, y, z] = r.side.at(-1)
      const ny = Math.max(0, y - radius) / lip
      const nz = (z - a) / lip
      const k = smooth(y, 0.158, 0.254)
      const v = (b, d) => [x + s * b * k, y + ny * d * k, z + nz * d * k]
      return [
        v(-0.017, 0.049),
        v(0.006, 0.037),
        v(0.013, 0.018),
        v(0.012, 0.003),
        v(0.004, -0.004),
        v(-0.011, -0.005)
      ]
    })
    m.patch(
      'paint',
      edge.map(row => (fine ? row.slice(0, 5) : [row[0], row[2], row[4]]))
    )
    m.patch(
      'trim',
      edge.map(row => row.slice(4)),
      deep
    )
  }
  return rows
}

// Sample the same triangulated skin used by the body, even at the coarse
// traffic resolution. Hardware and narrow mouldings stay planted on it.
function cut(a, b, f) {
  return a.map((v, i) => mix(v, b[i], f))
}
export function flank(rows, z, y, offset = 0) {
  let i = rows.findIndex(r => r.z >= z)
  if (i < 0) i = rows.length - 1
  const a = rows[Math.max(0, i - 1)],
    b = rows[i]
  const t = a === b ? 0 : (z - a.z) / (b.z - a.z)
  let j = 1
  const edge = k => cut(a.side[k], b.side[k], t)
  while (j < a.side.length - 1 && edge(j)[1] > y) j++
  const u = edge(j - 1),
    v = edge(j)
  const f = (u[1] - y) / (u[1] - v[1])
  const x = mix(u[0], v[0], f)
  return [x + a.s * offset, y, z]
}

export function panelPoint(rows, x, z, proud = 0) {
  let i = rows.findIndex(r => r.z >= z)
  if (i < 0) i = rows.length - 1
  const a = rows[Math.max(0, i - 1)],
    b = rows[i]
  const t = a === b ? 0 : (z - a.z) / (b.z - a.z)
  const edge = k => cut(a.deck[k], b.deck[k], t)
  let j = 1
  while (j < a.deck.length - 1 && Math.abs(edge(j)[0]) < x) j++
  const c = edge(j - 1),
    d = edge(j)
  return [a.s * x, mix(c[1], d[1], (x - Math.abs(c[0])) / Math.abs(d[0] - c[0])) + proud, z]
}
