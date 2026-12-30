import { MID, randomSource } from './lido-batch.js'
import { doorsteps } from './doorsteps.js'

const { sin, cos, PI } = Math
const oak = 0xb88150,
  heartwood = 0x70452f,
  flax = 0xfbe4bc

// The eave beam and knees carry the cloth, as in the hall at Lagrasse.
// The outermost panel hangs lower where a corner is tied to the post.
function shelter(b, f, yaw, width, back, slide, dye, rng) {
  const tiles = rng() < 0.19
  const pitch = 3.35 + 0.48 * rng()
  const eave = 2.47 + rng() * 0.42
  const end = width - 0.03
  const post = end - 0.16
  const beam = slide - 0.17
  const crown = beam + back
  const cleat = 0.1 - back
  const top = eave + 0.092
  b.box(f(0, pitch - 0.019, cleat), 2 * end, 0.192, 0.177, heartwood, yaw)
  for (const sign of [-1, 1]) {
    const x = post * sign
    b.box(f(x, eave * 0.5, beam), 0.144, eave, 0.144, heartwood, yaw)
    b.box(f(x, 0.12, beam), 0.22, 0.24, 0.22, 0xc7a37f, yaw, 'trim', MID)
    b.beam(f(x, eave - 0.114, beam), f(x, pitch - 0.084, cleat), 0.093, 0.088, heartwood, 4)
    b.beam(f(x, eave - 0.61, beam), f(x - sign * 0.59, eave, beam), 0.078, 0.074, oak, 4, 'trim', MID)
    b.beam(
      f(x, eave - 0.71, beam),
      f(x, eave - 0.14 + (0.69 * (pitch - eave)) / crown, beam - 0.69),
      0.06,
      0.07,
      oak,
      4,
      'trim',
      MID
    )
  }
  b.box(f(0, eave - 0.097, beam), 2 * end, 0.18, 0.153, heartwood, yaw)
  if (tiles) {
    const ridge = d => eave + 0.12 + ((beam - d) / crown) * (pitch - eave)
    for (const x of [-0.94, 0, 0.94])
      b.beam(f(x, ridge(cleat) - 0.14, cleat), f(x, ridge(slide) - 0.14, slide), 0.085, 0.085, oak, 4)
    const row = d => [f(-width, ridge(d), d), f(width, ridge(d), d)]
    b.face([...row(slide), ...row(cleat).reverse()], 0xe4b59c, 'roof', [0, 0, 1.14, 0.74], 0.8)
    b.box(f(0, ridge(slide) - 0.075, slide), 2 * width, 0.16, 0.087, 0x8b502c, yaw)
    return
  }
  const count = 4 + Math.floor(4 * rng())
  const tied = rng() > 0.5 ? 1 : -1
  const drop = 0.09 + 0.28 * rng()
  const hem = 0.105 + 0.076 * rng()
  const alternating = rng() > 0.48
  for (let j = 0; j < count; j++) {
    const stripe = alternating ? j % 2 : j === 0 || j === count - 1
    const rows = [[], [], [], [], []]
    for (let k = 0; k <= 2; k++) {
      const u = (2 * j + k) / count - 1
      const fold = sin((k * PI) / 2)
      const sag = 1 - u * u
      const weight = Math.max(0, tied * u) ** 8
      const h = top - 0.035 * fold - 0.043 * sag
      const x = u * end
      const tip = slide + 0.027 * fold - 0.02 * sag
      const point = (i, y, z, light) => rows[i].push([...f(x, y, z), u, i, light])
      point(0, pitch + 0.096, cleat, 0.69)
      point(1, (pitch + 0.096 + h) / 2 - 0.17 * sag - 0.055 * fold, cleat + crown / 2, 1 - 0.23 * fold)
      point(2, h, tip, 0.87 + 0.13 * fold)
      const lip = h - hem - 0.035 * fold - weight * drop
      const depth = tip + 0.067 * fold - weight * 0.105
      point(3, lip, depth, 0.62 + 0.26 * fold)
      point(4, lip - 0.034, depth, 0.92)
    }
    b.sheet(rows.slice(0, 4), stripe ? dye : flax, 'canvas')
    b.sheet(rows.slice(3), stripe ? flax : dye, 'trim', MID)
  }
}

// Fold one length of linen over a pair of trestles. A darker stripe
// follows the hanging edge instead of cutting straight across the folds.
function trestle(b, f, yaw, dye, rng) {
  const toe = 1.19 + 0.17 * rng()
  const h = 0.906
  b.face(
    [f(-1.95, 0.003, 1.12), f(1.95, 0.003, 1.12), f(1.95, 0.003, -0.49), f(-1.95, 0.003, -0.49)],
    0xffffff,
    'shade',
    [0.51, 0.01, 0.99, 0.49]
  )
  const width = toe + 0.193
  b.box(f(0, h - 0.058, 0.33), width * 2, 0.116, 0.67, oak, yaw)
  for (const x of [-toe, toe]) {
    for (const sign of [-1, 1])
      b.beam(f(x, -0.013, 0.33 + sign * 0.32), f(x, 0.82, 0.33 + sign * 0.16), 0.095, 0.079, heartwood, 4)
    b.box(f(x, 0.732, 0.33), 0.176, 0.123, 0.63, heartwood, yaw, 'trim', MID)
  }
  b.box(f(0, 0.34, 0.33), 2 * toe + 0.23, 0.088, 0.115, heartwood, yaw, 'trim', MID)
  const fall = 0.28 + 0.41 * rng()
  const drape = rng() > 0.45
  const span = drape ? width - 0.061 : 0.58 + rng() * 0.43
  const shift = (width - span - 0.045) * (rng() * 2 - 1)
  const cloth = drape ? 0xedcea6 : dye
  const braid = drape ? dye : flax
  const phase = 4.8 * rng()
  const rows = [[], [], [], [], []]
  for (let i = 0; i <= 12; i++) {
    const u = i / 12
    const x = shift + (2 * u - 1) * span
    const fold = sin(2.37 * i + phase)
    const tint = 0.83 + 0.16 * cos(2.37 * i + phase)
    const low = h - fall + 0.017 * fold + 0.14 * (u - 0.5) + 0.07 * sin(6 * u + phase)
    const hem = 0.752 + 0.039 * fold
    const point = (i, y, z, light) => rows[i].push([...f(x, y, z), u, i, light])
    point(0, h + 0.009, 0.035, 0.54)
    point(1, h + 0.009, 0.688, 0.92)
    point(2, low + 0.075, hem, tint)
    point(3, low + 0.038, hem, tint)
    point(4, low, hem, tint * 0.71)
  }
  b.sheet(rows.slice(0, 3), cloth, 'trim', MID)
  b.sheet(rows.slice(2, 4), braid, 'trim', MID)
  b.sheet(rows.slice(3), cloth, 'trim', MID)
}

// The counter's rear edge is z=0 and the raised paving is y=0. Its
// uphill edge follows the door sill, even on the climb out of town.
export function marketStall(b, wall, yaw, x, front, dye, soil) {
  const [px, , pz] = wall(x, 0, front)
  const rng = randomSource(1 + Math.abs(Math.floor(px * 281 + pz * 17123)))
  const width = 2.01 + 0.32 * rng()
  // Leave the paving edge behind the nearest chevron foot on the bend.
  const slide = 1.22 + 0.128 * rng()
  const back = 0.96 + 0.51 * rng()
  const f = (u, h, d) => wall(x + u, h - 0.668, front + back + d)
  const depth = slide + back + 0.08
  b.box(f(0, -1.78, slide - depth / 2), 2 * width, 3.56, depth, 0xdbbe9b, yaw, 'ashlar')
  const entry = (u, h, d) => f(width + d, h, 0.58 - back - u)
  doorsteps(b, soil, entry, 0, 0, 0, 0.95, 1.41)
  shelter(b, f, yaw, width, back, slide, dye, rng)
  trestle(b, f, yaw, dye, rng)
  return { origin: f(0, 0, 0), yaw }
}

// Vintners hang a hooped cask from a braced timber, as at Southampton's
// Medieval Merchant's House. The surrounding booths fly trade colours.
export function shopSign(b, wall, x, front, dye) {
  const [px, , pz] = wall(x, 0, front)
  const rng = randomSource(1 + Math.abs(Math.floor(px * 823 + pz * 3413)))
  const height = 4.09 + 0.53 * rng()
  const reach = 1.76 + 0.62 * rng()
  const f = (u, v, d) => wall(x + u, height - v, front + reach + d)
  b.beam(f(0, 0, -reach), f(0, 0, 0), 0.095, 0.081, heartwood)
  b.beam(f(0, 0.91, -reach), f(0, 0, 1.037 - reach), 0.064, 0.061, oak)
  if (rng() < 0.24) {
    const iron = 0x583622
    for (const z of [-0.762, -0.276]) b.beam(f(0, 0, -0.52), f(0, 0.38, z), 0.024, 0.024, iron, 4)
    const rim = (v, r, light, c = oak) =>
      Array.from({ length: 11 }, (_, i) => {
        const a = (PI * i) / 5
        return [...f(r * sin(a), v, r * cos(a) - 0.52), i / 10, v, light * (i % 2 ? 0.86 : 1), c]
      })
    b.sheet(
      [
        rim(0.351, 0.004, 0.61),
        rim(0.35, 0.351, 0.78, iron),
        rim(0.421, 0.36, 0.87),
        rim(0.619, 0.406, 1.06),
        rim(0.681, 0.414, 1, iron),
        rim(0.743, 0.419, 1),
        rim(0.966, 0.403, 0.83),
        rim(1.029, 0.39, 0.65, iron),
        rim(1.105, 0.38, 0.71),
        rim(1.319, 0.337, 0.38, iron),
        rim(1.32, 0.004, 0.61)
      ],
      oak,
      'trim'
    )
    return
  }
  const end = 1.27 + 0.43 * rng()
  const pennon = (v, d) => f(0.064 * sin(5 * d + v * 2) * v, v * end, d - 0.693)
  if (rng() < 0.5) {
    const rows = [0, 0.127, 0.241, 0.762, 0.876, 1].map(v =>
      [-0.586, 0, 0.586].map(d => [...pennon(v, d), v, d, d === 0 ? 0.86 : 1])
    )
    for (let j = 0; j < rows.length - 1; j++) b.sheet(rows.slice(j, j + 2), j % 2 ? flax : dye, 'canvas')
  } else {
    const top = pennon(0.18, 0),
      bottom = pennon(0.97, 0)
    b.face([top, pennon(0.58, 0.39), bottom, pennon(0.58, -0.39)], flax, 'canvas')
    for (const sign of [-1, 1]) {
      const a = pennon(0, sign * 0.586)
      const c = pennon(1, sign * 0.586)
      const flank = pennon(0.58, sign * 0.39)
      b.face([a, pennon(0, 0), top, flank], dye, 'canvas')
      b.face([a, flank, c], dye, 'canvas')
      b.face([c, flank, bottom, pennon(1.34, 0)], dye, 'canvas')
    }
  }
}
