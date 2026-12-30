import { MID, NEAR, randomSource } from './lido-batch.js'

// Shop, porch, upper wall, ground floor, dado and shutters. Lime render, ochres,
// carbon black and iron reds recur across blocks. Leave the loading court
// and the potter's upper storey in exposed stone.
const trades = [
  ['fuller', 'timber', 0xfff5db, 0xe4dcc0, 0x6b8073, 0x425953],
  ['granary', 'court', 0xffd39d, 0xffdba6, 0x9b4228, 0x8e482a],
  ['tavern', 'timber', 0xffc07a, 0xffe4b5, 0xb23926, 0x633a25],
  ['house', 'arcade', 0xffeed4, 0xecaf67, 0x883528, 0x914638],
  ['potter', 'shed', 0xf5ad7c, 0xffe3bb, 0xde8d4f, 0x5e3c2a],
  ['baker', 'arcade', 0xffdd9e, 0xffefd7, 0xc56935, 0x845133],
  ['merchant', 'columns', 0xd9835b, 0xf7dbad, 0x633829, 0x4d584d]
]

// Give successive lots different trades without advancing the shared plot
// generator. A building's +x end faces oncoming traffic on the right bank.
export function insulaPlot(block, lot, side, s) {
  const index = (Math.floor(block / 28) + (side > 0 ? 2 : 0) + lot * 3) % trades.length
  const [trade, porch, wall, shop, dado, wood] = trades[index]
  const finish = trade === 'granary' || trade === 'potter' ? 'masonry' : 'painted'
  return { trade, porch, wall, shop, dado, wood, finish, side, seed: 1 + Math.floor(s * 1237) }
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
  const opening = randomSource(plot.seed)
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
    if (style() < 0.35 && c - a > 0.65) {
      // The pigment wears off unevenly near the paving. Share both
      // edges of the exposed lime with the surrounding painted face.
      const width = Math.min(1.22, c - a) * (0.41 + style() * 0.51)
      const rows = []
      for (const v of [0, 0.24, 0.34, 0.51, 1]) {
        const y = 0.21 + v * (dado - 0.21)
        const edge = a + width * (0.12 + (0.48 + style() * 0.4) * (1 - v))
        rows.push([a, edge, c].map(x => [...p(x, y), x / 3, y / 3, 0.59 + v * 0.41]))
      }
      b.sheet(
        rows.map(row => row.slice(0, 2)),
        shop,
        finish
      )
      b.sheet(
        rows.map(row => row.slice(1)),
        plot.dado,
        'painted'
      )
    } else b.face([p(a, 0.21), p(c, 0.21), p(c, dado), p(a, dado)], plot.dado, 'painted', null, 0.59)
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
    if (vent) continue
    const rails = end ? [0.5, head - 0.36] : [sill + 0.71 * (head - sill)]
    function leaf(u, z0, v, z1, light) {
      const span = (y, offset) => [p(u, y, z0 + offset), p(v, y, z1 + offset)]
      b.face([...span(sill, 0), ...span(head, 0).reverse()], wood, 'trim', null, 0.58 * light, light, MID)
      for (const y of rails)
        b.face([...span(y, 0.04), ...span(y + 0.13, 0.04).reverse()], 0x44261b, 'trim', null, 0.52, 1, MID)
    }
    // The side gate swings out. Along the street, pairs of tall boards
    // fold into the reveal, leaving the centre landing and arch top open.
    if (vault && !end)
      b.face(
        [p(a, head, -0.07), p(c, head, -0.07), p(c, head + 0.16, -0.07), p(a, head + 0.16, -0.07)],
        0x704029,
        'trim',
        null,
        0.58,
        1,
        MID
      )
    const ajar = end || (!center && style() < 0.46)
    for (const sign of [-1, 1]) {
      const edge = x + sign * r
      const reach = ajar
        ? r * (0.36 + style() * 0.62)
        : center
          ? (r - 0.115 * w) * (0.62 + opening() * 0.38)
          : r * (0.21 + opening() * 0.59)
      const tip = edge - sign * reach
      if (end) leaf(edge, -0.16, tip, 0.26, 1)
      else {
        const hinge = (edge + tip) / 2
        const fold = -0.11 - Math.min(0.65, 0.5 * Math.sqrt(r * r - reach * reach))
        leaf(edge, -0.11, hinge, fold, 0.79)
        leaf(hinge, fold, tip, -0.11, 1.23)
      }
    }
  }
  pier(left, w, top)
}

// Keep clear spans over the same three landings, even on the narrowest
// plots. The potter roofs only two bays, leaving the kiln yard in the sun.
export function portico(b, f, yaw, w, d, plot, roof, balcony) {
  const { porch, side } = plot
  if (porch === 'court') return
  const front = d + 3.15
  const left = porch === 'shed' && side < 0 ? -w / 3 : -w
  const right = porch === 'shed' && side > 0 ? w / 3 : w
  const count = porch === 'columns' ? 5 : porch === 'shed' ? 2 : 3
  const span = (right - left) / count
  const timber = 0x704029
  const stone = 0xffefcb
  const lime = plot.trade === 'house'
  const finish = lime ? 'painted' : 'masonry'
  const color = lime ? plot.shop : 0xf2a77d
  for (let i = 0; i <= count; i++) {
    const x = left + i * span
    if (porch === 'columns') {
      b.beam(f(x, 0.1, front), f(x, 2.92, front), 0.22, 0.166, stone, 8, 'ashlar')
      for (const y of [0.21, 2.85]) b.box(f(x, y, front), 0.56, 0.29, 0.56, stone, yaw, 'ashlar')
    } else if (porch === 'arcade') {
      b.box(f(x, 1.56, front), 0.56, 3, 0.6, color, yaw, finish)
      if (i === count) continue
      const p = (u, y, z = 0) => f(u, y, front + 0.3 + z)
      arch(b, p, x + span / 2, span / 2 - 0.28, 1.78, 1.04, 3.04, 0.6, color, finish)
    } else {
      b.box(f(x, 1.55, front), 0.23, 2.85, 0.26, timber, yaw)
      b.box(f(x, 0.29, front), 0.42, 0.41, 0.47, stone, yaw, 'ashlar')
      for (const sign of [-1, 1]) {
        if ((sign < 0 && !i) || (sign > 0 && i === count)) continue
        b.beam(f(x, 2.16, front), f(x + sign * 0.84, 3, front), 0.14, 0.14, timber, 4, 'trim', MID)
      }
    }
  }
  const lintel = porch === 'arcade' ? 0xc47754 : timber
  b.box(f((left + right) / 2, 3.08, front), right - left + 0.62, 0.31, 0.66, lintel, yaw)
  if (!balcony)
    b.face(
      [
        f(left - 0.62, 3.11, front + 0.48),
        f(right + 0.62, 3.11, front + 0.48),
        f(right + 0.62, 3.81, d),
        f(left - 0.62, 3.81, d)
      ],
      roof,
      'roof',
      [0, 0, (right - left) / 4, 0.77]
    )
}

// A thermopolium's L-shaped stone counter faces both the street and
// the side lane. The rims of the dolia sit flush with the marble slab.
function tavern(b, f, yaw, w, front, side) {
  const at = (x, y, z) => f(side * x, y, front - z)
  for (const [x, z, width, depth] of [
    [0.4 * w, 0.7, 0.41 * w, 0.91],
    [0.605 * w - 0.45, 1.84, 0.9, 1.37]
  ]) {
    b.box(at(x, 0.57, z), width, 0.95, depth, 0xb84929, yaw, 'painted')
    b.box(at(x, 1.11, z), width + 0.12, 0.15, depth, 0xffefcb, yaw, 'ashlar')
  }
  for (const u of [0.275, 0.4, 0.525]) {
    const rim = []
    for (let i = 0; i < 9; i++) {
      const a = (i * 2 * Math.PI) / 9
      rim.push(at(u * w + 0.27 * Math.sin(a), 1.207, 0.7 + 0.27 * Math.cos(a)))
    }
    b.face(rim, 0x45251b, 'trim', null, 1, 1, MID)
  }
}

// Dyed cloth hangs from the outer bays of the fuller's shed. Model a
// few deep folds so the silhouette still reads at a grazing angle.
function linen(b, f, w, front, style) {
  for (const sign of [-1, 1]) {
    for (const j of [-1, 1]) {
      const cloth = []
      const drop = j === sign ? 0.64 + style() * 0.17 : 1.33 + style() * 0.68
      for (let i = -4; i <= 4; i++) {
        const x = w * ((sign * 2) / 3 + j * 0.14 + i * 0.029)
        const fold = Math.cos(i * 2.2 + j)
        const point = v => [
          ...f(x + 0.04 * v, 3.04 - v * (drop + 0.07 * fold), front + 0.31 + v * (0.17 + fold * 0.14)),
          i / 8,
          v,
          0.81 + fold * 0.18
        ]
        cloth.push([point(0), point(0.6), point(1)])
      }
      b.sheet(cloth, j === sign ? 0xfff6dc : sign > 0 ? 0x569499 : 0xd87649, 'canvas')
    }
  }
}

// The Pompeii bread fresco shows unequal stacks of round loaves on a
// wooden counter. Keep a dark crease between loaves even at racing speed.
// Sacks use the same six-sided profile, tapering to a gathered neck.
function stack(b, f, x, z, profile, color) {
  const rows = profile.map(([y, radius, light]) =>
    Array.from({ length: 7 }, (_, i) => {
      const a = (i * Math.PI) / 3
      return [...f(x + radius * Math.cos(a), y, z - radius * Math.sin(a)), i / 6, y, light]
    })
  )
  b.sheet(rows, color, 'trim', MID)
  b.face(rows.at(-1).slice(0, 6), color, 'trim', null, 1, 1, MID)
}

// Set the display behind the outer columns and alongside the customers.
// Leave the centre of the loggia clear all the way to the shop door.
function stock(b, f, yaw, w, front, plot) {
  const { trade, side } = plot
  const x = side * w * (trade === 'baker' ? 0.47 : trade === 'granary' ? 0.35 : 0.4)
  const z = front - (trade === 'granary' ? 1.35 : 0.88)
  const p = (u, v) => f(x + u, 0.106, z + v)
  b.face(
    [p(-1.2, 0.84), p(1.2, 0.84), p(1.2, -0.84), p(-1.2, -0.84)],
    0xffffff,
    'ground',
    [0.51, 0.01, 0.99, 0.49],
    1,
    1,
    NEAR
  )
  if (trade === 'baker') {
    b.box(f(x, 0.52, z), 1.76, 0.84, 0.72, 0x9b5931, yaw, 'trim', MID)
    b.box(f(x, 1, z), 1.9, 0.12, 0.81, 0xe8b97b, yaw, 'trim', MID)
    for (const [u, count] of [
      [-0.57, 3],
      [0, 1],
      [0.57, 2]
    ]) {
      const profile = [[1.06, 0.21, 0.47]]
      for (let j = 0; j < count; j++) {
        const y = 1.06 + 0.14 * j
        profile.push([y + 0.08, 0.26, 1], [y + 0.14, 0.21, 0.49])
      }
      stack(b, f, x + u * side, z, profile, 0xffbe55)
    }
  } else if (trade === 'granary') {
    for (const [u, v, h, color] of [
      [-0.34, 0.29, 0.96, 0xc48f51],
      [0.34, 0.29, 0.82, 0xffdfa4],
      [0, -0.32, 1.2, 0xeac38b]
    ]) {
      stack(
        b,
        f,
        x + side * u,
        z + v,
        [
          [0.1, 0.24, 0.46],
          [0.1 + h * 0.31, 0.33, 0.83],
          [0.1 + h * 0.65, 0.28, 1],
          [h, 0.07, 0.46],
          [h + 0.1, 0.14, 1]
        ],
        color
      )
    }
  } else {
    // Wool bales sit flush on one another with a pair of pale bindings.
    for (const [i, dye] of [0xa73334, 0xe7ac4b, 0x428d91].entries()) {
      const y = 0.3 + i * 0.4
      const u = x + side * (i === 1 ? -0.05 : 0.03)
      const depth = 0.95 - i * 0.08
      b.box(f(u, y, z), 1.5 - i * 0.12, 0.4, depth, dye, yaw, 'trim', MID)
      for (const dx of [-0.39, 0.39]) {
        const band = (h, d, light) => [-0.04, 0.04].map(a => [...f(u + dx + a, y + h, z + d), a, h, light])
        const lip = depth / 2 + 0.01
        b.sheet([band(-0.2, lip, 0.65), band(0.21, lip, 1), band(0.21, -lip, 1)], 0xffe0a4, 'trim', MID)
      }
    }
  }
}

export function shopGoods(b, f, yaw, w, front, plot) {
  const style = randomSource(plot.seed)
  if (plot.trade === 'granary' || plot.trade === 'baker' || plot.trade === 'merchant')
    stock(b, f, yaw, w, front, plot)
  if (plot.trade === 'tavern') tavern(b, f, yaw, w, front, plot.side)
  if (plot.trade === 'fuller') linen(b, f, w, front, style)
  if (plot.trade === 'potter') {
    for (const u of [0.25, 0.41, 0.565]) {
      const x = u * w * plot.side
      const z = front - 0.68 - style() * 0.53
      const scale = 0.66 + style() * 0.6
      const p = y => f(x, 0.1 + y * scale, z)
      for (const [y, r, t] of [
        [0, 0.18, 0.39],
        [0.45, 0.39, 0.15],
        [0.9, 0.15, 0.19]
      ])
        b.beam(p(y), p(y + 0.45), r * scale, t * scale, 0xd67544, 8, 'trim', MID)
    }
  }
}
