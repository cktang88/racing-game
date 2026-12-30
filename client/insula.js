import { MID, randomSource } from './lido-batch.js'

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

export function shopGoods(b, f, yaw, w, front, plot) {
  const style = randomSource(plot.seed)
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
