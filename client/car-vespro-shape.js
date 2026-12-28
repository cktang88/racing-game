// Body stations and shared fender-to-bumper joints for Vespro GT.
import { MathUtils } from 'three'
import { profile, range, mix, section, doorPoint, deckRail } from './car-curves.js'
const { abs } = Math
export const shell = [
  // station, half width, spine, fender crown, waist
  [-2.315, 0.899, 0.562, 0.568, 0.478],
  [-2.24, 0.939, 0.577, 0.626, 0.526],
  [-2.06, 0.991, 0.607, 0.782, 0.604],
  [-1.88, 1.025, 0.623, 0.916, 0.641],
  [-1.654, 1.049, 0.661, 0.966, 0.699],
  [-1.415, 1.055, 0.702, 0.974, 0.728],
  [-1.12, 1.028, 0.745, 0.926, 0.723],
  [-0.827, 0.969, 0.783, 0.841, 0.707],
  [-0.443, 0.921, 0.799, 0.824, 0.691],
  [0.028, 0.909, 0.811, 0.823, 0.695],
  [0.462, 0.941, 0.819, 0.864, 0.725],
  [0.874, 1.05, 0.838, 0.967, 0.789],
  [1.22, 1.101, 0.855, 1.044, 0.845],
  [1.454, 1.109, 0.879, 1.057, 0.853],
  [1.745, 1.088, 0.919, 1.022, 0.816],
  [1.959, 1.053, 0.909, 0.978, 0.769],
  [2.137, 1.008, 0.895, 0.941, 0.707],
  [2.254, 0.957, 0.88, 0.89, 0.651]
]
shell.doorRelief = 0.694
// Crease along the top edge of the door recess. Fade away over both
// wheel openings and through the intake before the rear shoulder.
shell.flute = (z, v) => {
  if (v <= 0 || v >= 0.69 || z <= -1.136 || z >= 0.824) return 0
  const ramp = MathUtils.smoothstep
  return (
    ramp(z, -1.136, -0.883) *
    (1 - ramp(z, 0.421, 0.824)) *
    (0.018 * ramp(v, 0, 0.137) * (1 - ramp(v, 0.137, 0.313)) -
      0.011 * ramp(v, 0.199, 0.315) * (1 - ramp(v, 0.315, 0.69)))
  )
}

export const cabin = [
  // The crown sits ahead of the B-pillar. A long unbroken return runs
  // through the backlight into the raised quarters around the flat six.
  [-1.219, 0.744, 0.574, 0.721, 0.749],
  [-1.101, 0.818, 0.601, 0.783, 0.802],
  [-0.83, 1.018, 0.632, 0.799, 0.825],
  [-0.55, 1.213, 0.611, 0.793, 0.828],
  [-0.307, 1.33, 0.587, 0.786, 0.825],
  [-0.124, 1.378, 0.563, 0.787, 0.828],
  [0.102, 1.391, 0.55, 0.792, 0.83],
  [0.393, 1.368, 0.539, 0.786, 0.84],
  [0.629, 1.332, 0.529, 0.766, 0.861],
  [0.906, 1.265, 0.524, 0.748, 0.887],
  [1.2, 1.17, 0.529, 0.73, 0.916],
  [1.472, 1.068, 0.544, 0.729, 0.945],
  [1.64, 1.016, 0.545, 0.73, 0.95],
  [1.75, 0.974, 0.555, 0.74, 0.925]
]
export const blends = (p, q, t) => p.map((a, i) => mix(a, q[i], t))
// Follow the shoulder around the bonnet so that the lamp flange and
// shut lines sit flush even where the fenders rise away from the nose.
export function deck(s, x, z, lift = 0) {
  const row = section(z, s, shell)
  return [
    s * x,
    profile(
      row.arc.map(([u, h]) => [abs(u), h]),
      Math.min(x, row.w)
    )[0] + lift,
    z
  ]
}

export function join(m, last, rows, detailed) {
  // Keep the last vertical part of the fender in the side patch so
  // the top edge can't fold back under the lamp covers.
  const deck = deckRail(last, detailed)
  const end = rows.at(-1)
  const rear = last.z > 0
  const cut = rear ? deck.findLastIndex(([x]) => abs(x) <= abs(end[0][0])) : deck.length - 1
  const { lofts } = m.batches.get('paint')
  const bumper = lofts.at(-1)
  const first = patch => patch.offset + (rear ? patch.height - 1 : 0) * patch.width
  const top = first(lofts.find(l => l.deck === last.s))
  const door = first(lofts.find(l => l.door === last.s))
  const cap = m.bridge(
    deck.slice(0, cut + 1),
    rows.map(row => row[0])
  )
  const side = deck.slice(cut)
  for (const v of range(detailed ? 7 : 4).slice(1)) {
    const p = doorPoint(last, v)
    side.push(p)
    if (p[1] <= end.at(-1)[1]) break
  }
  // The two sides have different sample counts. Connect in height order
  // to use every actual body vertex after the plan-view taper.
  const flank = m.bridge(end, side, p => -p[1])
  // Tie the normals only at the rolled corners. Keep the sharp line
  // running over the rear strip light and the lip of the air intakes.
  for (let i = 0; i <= cut; i++) if (!rear || abs(deck[i][0]) > 0.8) m.stitch(top + i, cap + i)
  for (let i = 0; i < rows.length; i++)
    if (!rear || abs(rows[i][0][0]) > 0.8) m.stitch(bumper.offset + i * bumper.width, cap + cut + 1 + i)
  for (let i = 0; i < end.length; i++)
    m.stitch(bumper.offset + (bumper.height - 1) * bumper.width + i, flank + i)
  const corner = deck.length - cut - 1
  for (let i = 0; i < side.length; i++)
    m.stitch(i <= corner ? top + cut + i : door + i - corner, flank + end.length + i)
  m.stitch(top + deck.length - 1, door)
}

// Remove rectangular cells while retaining the original indices around
// the opening. Their adjoining fillets and painted seams can then use
// exactly the same positions and normals as the rest of the body.
export function inset(m, offset, width, front, back, inner, outer) {
  const panel = m.batches.get('paint')
  const faces = panel.faces
  let length = 0
  for (let i = 0; i < faces.length; i += 3) {
    const k = faces[i] - offset
    if (k >= front * width && k < back * width && k % width >= inner && k % width < outer) continue
    faces[length++] = faces[i]
    faces[length++] = faces[i + 1]
    faces[length++] = faces[i + 2]
  }
  faces.length = length
}
