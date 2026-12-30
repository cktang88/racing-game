import { MID, randomSource } from './lido-batch.js'

// Shop, upper wall, ground floor, dado and shutters. Lime render, ochres,
// carbon black and iron reds recur across blocks. Leave the loading court
// and the potter's upper storey in exposed stone.
const trades = [
  ['fuller', 0xfff5db, 0xe4dcc0, 0x6b8073, 0x425953],
  ['granary', 0xffd39d, 0xffdba6, 0x9b4228, 0x8e482a],
  ['tavern', 0xffc07a, 0xffe4b5, 0xb23926, 0x633a25],
  ['house', 0xffeed4, 0xecaf67, 0x883528, 0x914638],
  ['potter', 0xf5ad7c, 0xffe3bb, 0xde8d4f, 0x5e3c2a],
  ['baker', 0xffdd9e, 0xffefd7, 0xc56935, 0x845133],
  ['merchant', 0xd9835b, 0xf7dbad, 0x633829, 0x4d584d]
]

// Give successive lots different trades without advancing the shared plot
// generator. A building's +x end faces oncoming traffic on the right bank.
export function insulaPlot(block, lot, side, s) {
  const index = (Math.floor(block / 28) + (side > 0 ? 2 : 0) + lot * 3) % trades.length
  const [trade, wall, shop, dado, wood] = trades[index]
  const finish = trade === 'granary' || trade === 'potter' ? 'masonry' : 'painted'
  return { trade, wall, shop, dado, wood, finish, side, seed: 1 + Math.floor(s * 1237) }
}

// A segmental brick arch, including the shaded return. The same opening
// can lead to a dark shop or right through a free-standing arcade.
function arch(b, p, x, r, spring, rise, top, depth, tone, finish) {
  const wall = [],
    soffit = [],
    ring = []
  for (let i = 0; i <= 8; i++) {
    const t = (i * Math.PI) / 8
    const u = x - r * Math.cos(t),
      y = spring + rise * Math.sin(t)
    const lip = [...p(u, y), u / 3, y / 3, 0.81]
    wall.push([lip, [...p(u, top), u / 3, top / 3, 0.8]])
    soffit.push([
      [...p(u, y, -depth), i / 8, 0, 0.12],
      [...p(u, y), i / 8, depth / 3, 0.5]
    ])
    ring.push([
      [...p(u, y, 0.045), i / 4, 0, 0.63],
      [...p(u - 0.24 * Math.cos(t), y + 0.24 * Math.sin(t), 0.048), i / 4, 0.16, 1]
    ])
  }
  b.sheet(wall, tone, finish)
  b.sheet(soffit, tone, finish)
  b.sheet(ring, finish === 'masonry' ? 0xffc888 : 0xb85737, 'ashlar', MID)
}

// Distant batches keep the backing so the openings stay dark after
// shutters and sills have culled. Farms need only the flat backing.
export function recess(b, p, a, c, sill, head, depth, color, finish, shade, rise = 0) {
  const frame = (z, h) => [p(a, sill, z), p(c, sill, z), p(c, h, z), p(a, h, z)]
  const inside = frame(-depth, head)
  b.face(rise ? frame(-depth, head + rise) : inside, shade, 'masonry', null, 0.87, 0.31)
  if (!depth) return
  const rim = frame(0, head)
  for (let j = 0; j < 4; j++) {
    if (rise && j === 2) continue
    const k = (j + 1) % 4
    b.face([inside[j], inside[k], rim[k], rim[j]], color, finish, null, 0.09, j === 2 ? 0.29 : 0.78)
  }
}

// Turn the shops into the side lanes. A wide gate admits carts to the
// granary. Elsewhere only the leading end has a service door, with high
// slit windows towards the rear. Keep the dado continuous around returns.
export function shopWall(b, p, w, plot, soil, end = 0) {
  const { trade, shop, wood, finish } = plot
  const style = randomSource(plot.seed + (end + 1) * 31903)
  const gate = trade === 'granary'
  // The far side of a hillside lot may be several metres above grade.
  // A loading door can meet a cart bed, a foot entrance only a low step.
  let service = false
  if (end === plot.side) {
    const [x, y, z] = p(gate ? 0 : w / 2, 0.21, 0.41)
    const step = y - soil(x, z)
    service = step > -0.18 && step < (gate ? 1.32 : 0.65)
  }
  const bays = end ? (gate && service ? 1 : 2) : trade === 'merchant' ? 5 : 3
  const pitch = (2 * w) / bays
  const dado = 1.21 + (plot.seed % 11) * 0.038
  const top = 3.71
  function panel(a, c, lo, hi) {
    b.face([p(a, lo), p(c, lo), p(c, hi), p(a, hi)], shop, finish, null, 0.78, 0.94)
  }
  function pier(a, c, hi) {
    panel(a, c, dado, hi)
    let foot = a
    if (style() < 0.35) {
      // Flaking pigment exposes an irregular wedge of lime at the foot.
      foot += (c - a) * (0.24 + 0.43 * style())
      b.face([p(a, 0.21), p(foot, 0.21), p(a, dado)], shop, finish, null, 0.6)
    }
    b.face([p(foot, 0.21), p(c, 0.21), p(c, dado), p(a, dado)], plot.dado, 'painted', null, 0.59)
  }
  let left = -w
  for (let i = 0; i < bays; i++) {
    const center = i === (bays - 1) / 2
    const vent = end ? !service || i < bays - 1 : trade === 'house' && !center
    const vault = !vent && (gate || trade === 'house' || (end && trade === 'baker'))
    const x = (i + 0.5) * pitch - w
    const r = vent ? 0.47 + 0.34 * style() : end ? (gate ? 1.94 : 0.89) : pitch * (center ? 0.34 : 0.29)
    const a = x - r,
      c = x + r
    const sill = vent ? 1.76 : 0.21
    const head = vent ? 2.59 : vault ? 2.04 : 2.92
    const depth = vent ? 0.42 : end ? 0.64 : 0.91
    pier(left, a, top)
    if (vent) pier(a, c, sill)
    left = c
    const rise = vault ? 1.12 : 0
    if (vault) arch(b, p, x, r, head, rise, top, depth, shop, finish)
    else panel(a, c, head, top)
    recess(b, p, a, c, sill, head, depth, shop, finish, 0x50372a, rise)
    if (!vent && (end || (!center && style() < 0.46))) {
      // Double leaves folded to different depths leave a strip of shade.
      for (const sign of [-1, 1]) {
        const edge = x + sign * r
        const u = edge - sign * r * (0.36 + style() * 0.62)
        const point = (y, z) => [p(edge, y, z), p(u, y, z + 0.42)]
        for (const y of [sill, 0.5, head - 0.36]) {
          const door = y === sill
          const z = door ? -0.16 : -0.12
          b.face(
            [...point(y, z), ...point(door ? head : y + 0.13, z).reverse()],
            door ? wood : 0x44261b,
            'trim',
            null,
            0.52,
            1,
            MID
          )
        }
      }
    }
  }
  pier(left, w, top)
}
