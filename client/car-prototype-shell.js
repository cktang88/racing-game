// Aster LM. The upper pod, the wheel cut and the lower duct all share
// stations. The inboard side of the tyre still needs the full arch height.
// Dimensions in metres. The nose faces negative Z.
import { MathUtils } from 'three'
import { axles, black, loft, mix, profile, radius, range } from './car-curves.js'

const { sin, cos, PI } = Math
const { smoothstep } = MathUtils
export const shellProfile = [
  // z, half width, central spine, fender crown, shoulder
  [-2.315, 0.955, 0.443, 0.574, 0.468],
  [-2.251, 0.995, 0.464, 0.645, 0.512],
  [-2.08, 1.039, 0.49, 0.731, 0.603],
  [-1.915, 1.057, 0.514, 0.791, 0.667],
  [-1.719, 1.062, 0.535, 0.835, 0.706],
  [-1.394, 1.065, 0.544, 0.866, 0.763],
  [-1.144, 1.056, 0.56, 0.842, 0.729],
  [-0.946, 1.037, 0.576, 0.781, 0.663],
  [-0.719, 0.981, 0.598, 0.693, 0.606],
  [-0.456, 0.954, 0.618, 0.644, 0.578],
  [-0.049, 0.959, 0.621, 0.638, 0.576],
  [0.314, 0.982, 0.629, 0.66, 0.592],
  [0.689, 1.013, 0.638, 0.72, 0.63],
  [0.924, 1.04, 0.657, 0.803, 0.686],
  [1.178, 1.065, 0.694, 0.87, 0.774],
  [1.432, 1.072, 0.722, 0.894, 0.808],
  [1.701, 1.063, 0.753, 0.891, 0.803],
  [1.94, 1.052, 0.779, 0.87, 0.785],
  [2.148, 1.037, 0.8, 0.839, 0.763],
  [2.254, 1.022, 0.808, 0.828, 0.751]
]

// Take a section through the actual triangles. The diagonal is shared by
// (a,b,c) and (a,c,d). Sticking to that diagonal at low resolution keeps
// the lamps, duct lips and slats seated on the coarser traffic surface.
function sample(rows, z, value, wall) {
  let lo = 0,
    hi = rows.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (rows[mid].z <= z) lo = mid
    else hi = mid
  }
  const t = MathUtils.clamp((z - rows[lo].z) / (rows[hi].z - rows[lo].z), 0, 1)
  const key = wall ? 'door' : 'deck'
  const first = rows[lo][key],
    second = rows[hi][key]
  const u = p => (wall ? -p[1] : Math.abs(p[0]))
  const v = p => (wall ? Math.abs(p[0]) : p[1])
  const q = wall ? -value : value
  let i = 1
  while (i < first.length - 1 && mix(u(first[i]), u(second[i]), t) < q) i++
  const a = first[i - 1],
    b = first[i],
    c = second[i],
    d = second[i - 1]
  const cut = mix(u(a), u(c), t)
  const left = q < cut
  const e = left ? a : b,
    f = left ? d : c
  const edge = mix(u(e), u(f), t)
  const amount = edge === cut ? 0 : MathUtils.clamp((q - cut) / (edge - cut), 0, 1)
  return mix(mix(v(a), v(c), t), mix(v(e), v(f), t), amount)
}

function deck(row, fine) {
  const { z, s, w, h, center, peak } = row
  const g = peak - center
  const rail = (u, y) => [s * w * u, y, z]
  // Shoulder and leading edge roll away from the top of the light pod.
  // Bias the inboard rise forward for the low, scalloped centre channel.
  const rise = (1 - smoothstep(z, -0.91, -0.16)) * 0.02
  const rib = [
    rail(0, center),
    rail(0.195, center - 0.003),
    rail(0.382, center - 0.012),
    rail(0.456 - rise, center + g * 0.031),
    rail(0.517 - rise, center + g * 0.237),
    rail(0.567 - rise, center + g * 0.573),
    rail(0.622 - rise, center + g * 0.817),
    rail(0.69, center + g * 0.949),
    rail(0.776, peak),
    rail(0.856, peak - 0.004),
    rail(0.923, mix(peak, h, 0.112)),
    rail(0.968, mix(peak, h, 0.322)),
    rail(0.992, mix(peak, h, 0.626)),
    rail(1, h)
  ]
  return fine ? loft(rib, 2) : rib
}

function side(row, fine) {
  const { s, z, h, bottom, w } = row
  const hollow = smoothstep(z, -1, -0.698) * (1 - smoothstep(z, 0.724, 1))
  const end = smoothstep(Math.abs(z), 1.841, 2.324)
  const arch = smoothstep(bottom, 0.141, 0.286)
  const steps = fine
    ? [0, 0.072, 0.174, 0.31, 0.454, 0.617, 0.762, 0.863, 0.93, 0.974, 1]
    : [0, 0.21, 0.53, 0.815, 1]
  return steps.map(t => {
    const rebate = hollow * (0.031 * t + 0.031 * sin(t * PI) ** 2)
    const roll = smoothstep(t, 0.77, 1)
    const edge = (0.017 + end * 0.047) * t - arch * (0.019 * t + 0.006 * roll)
    const x = w - rebate - edge + 0.004 * sin(t * 2 * PI) - 0.0039 * smoothstep(t, 0.965, 1)
    return [s * x, mix(h, bottom, t), z]
  })
}

const bottomLine = 0.143
const width = 0.668
function liners(m, s, rows) {
  const sole = rows.map(({ z }) => [
    [0, 0.124, z],
    [s * width, 0.124, z]
  ])
  m.patch('trim', sole, black)
  const returnLip = rows.map(({ door, z, bottom, peak }) => {
    const edge = door.at(-1)
    // Fold under the arch, carrying the lining beyond the inside edge of
    // the rubber. The vertical wall seals the dark bay against the floor.
    const y = Math.min(bottom - 0.004, peak - 0.073)
    return [
      edge,
      [edge[0] - s * 0.012, y, z],
      [s * 0.724, y - 0.002, z],
      [s * width, Math.min(0.734, y - 0.012), z],
      [s * width, 0.124, z]
    ]
  })
  m.patch('trim', returnLip, black)
}

export function shell(m, s, fine) {
  const skin = []
  function add(z, bottom = bottomLine) {
    const [w, center, peak, belt] = profile(shellProfile, z)
    const diff = belt - bottom - 0.022
    const h = Math.max(belt, bottom + 0.022) + Math.max(0, 0.075 - Math.abs(diff)) ** 2 / 0.3
    const row = { s, z, w, center, peak, bottom, h }
    row.deck = deck(row, fine)
    row.door = side(row, fine)
    skin.push(row)
  }
  let start = -2.315
  const span = end => {
    const n = Math.ceil((end - start) / (fine ? 0.041 : 0.152))
    for (const z of range(n, start, end)) add(z)
  }
  for (const axle of axles) {
    if (m.trike && axle > 0) break
    const r = 0.41
    span(axle - r - 0.024)
    if (fine) add(axle - r - 0.01, 0.251)
    for (const a of range(fine ? 34 : 12, 0, PI)) add(axle - r * cos(a), radius + r * sin(a))
    if (fine) add(axle + r + 0.01, 0.251)
    start = axle + r + 0.024
  }
  span(2.254)
  function panel(key) {
    m.patch(
      'paint',
      skin.map(row => row[key]),
      undefined,
      true
    )
    const patch = m.batches.get('paint').lofts.at(-1)
    patch[key] = s
    return patch
  }
  const top = panel('deck'),
    flank = panel('door')
  for (let i = 0; i < skin.length; i++)
    m.stitch(top.offset + (i + 1) * top.width - 1, flank.offset + i * flank.width)
  liners(m, s, skin)
  skin.deck = (x, z, lift = 0) => [s * x, sample(skin, z, x, false) + lift, z]
  skin.wall = (y, z, offset = 0) => [s * (sample(skin, z, y, true) + offset), y, z]
  for (const [a, b] of m.stripes)
    m.patch(
      'stock',
      skin.map(({ z }) => [skin.deck(a, z, 0.002), skin.deck(b, z, 0.002)])
    )
  return skin
}
