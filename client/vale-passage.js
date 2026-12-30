import { doorsteps } from './doorsteps.js'
import { shopWindow } from './market-wares.js'
import { casement, framing } from './vale-timber.js'
import { plankDoor } from './vale-workyards.js'
import { MID } from './lido-batch.js'

const oak = 0x663a29
const sill = -0.7

// The cartway opens at both ends. Carry the floor through to the back
// yard and splay its lips down to the surveyed ground at each mouth.
function cartway(b, f, half, depth, soil) {
  const head = 2.71
  for (const s of [-1, 1]) {
    const x = s * half
    const row = (z, q) => [sill, head].map(h => [...f(x, h, z), z / 3, h / 3, q])
    b.sheet([row(0, 0.83), row(-1.2, 0.28), row(-depth + 1.2, 0.23), row(-depth, 0.64)], 0xd2ad86, 'masonry')
    // Leave both doors folded back against the reveals.
    b.face(
      [
        f(x * 0.94, sill + 0.03, -0.07),
        f(x * 0.81, sill + 0.03, -1.54),
        f(x * 0.81, head - 0.08, -1.54),
        f(x * 0.94, head - 0.08, -0.07)
      ],
      0x8c5133,
      'bark',
      null,
      0.35,
      0.87
    )
    b.beam(f(x, head - 0.76, 0.04), f(x - s * 0.78, head, 0.04), 0.121, 0.172, oak, 4)
  }
  b.face(
    [f(-half, head, 0), f(half, head, 0), f(half, head, -depth), f(-half, head, -depth)],
    oak,
    'bark',
    null,
    0.32,
    0.21
  )
  const row = (d, q, lip = false) =>
    [-half, -0.58, 0, 0.58, half].map(x => {
      const p = f(x, sill, d)
      if (soil && lip) p[1] = soil(p[0], p[2]) - 0.022
      return [...p, x / 3, d / 3, q * (Math.abs(x) === 0.58 ? 0.77 : 1)]
    })
  b.sheet(
    [
      row(1.62, 0.91, true),
      row(0, 0.86),
      row(-depth / 2, 0.23),
      row(-depth, 0.72),
      row(-depth - 1.89, 0.78, true)
    ],
    0xbc9e7c,
    'ashlar'
  )
}

function shopHatch(b, f, yaw, x, r, soil) {
  const depth = 1.49
  const top = 2.29
  for (const u of [x - r, x + r]) {
    b.face(
      [f(u, sill, -depth), f(u, sill), f(u, top), f(u, top, -depth)],
      0xc3a17a,
      'ashlar',
      null,
      0.31,
      0.75
    )
  }
  for (const h of [sill, top])
    b.face(
      [f(x - r, h, -depth), f(x + r, h, -depth), f(x + r, h), f(x - r, h)],
      oak,
      'bark',
      null,
      0.35,
      0.68
    )
  b.face(
    [f(x - r, sill, -depth), f(x + r, sill, -depth), f(x + r, top, -depth), f(x - r, top, -depth)],
    0x392319,
    'bark'
  )
  shopWindow(b, f, yaw, x, sill, 0, r, depth)
  doorsteps(b, soil, f, x, sill, 0, r * 2 + 0.21)
  // A hinged upper shutter gives the open counter its own small pentice.
  for (const s of [-1, 1]) {
    const u = x + s * (r - 0.051)
    b.beam(f(u, 1.29, 0.033), f(u, 1.99, 1.09), 0.051, 0.048, oak, 4, 'trim', MID)
  }
  b.face([f(x - r, 1.99, 1.09), f(x + r, 1.99, 1.09), f(x + r, top), f(x - r, top)], 0xaa7044, 'bark')
  b.beam(f(x - r, 1.99, 1.09), f(x + r, 1.99, 1.09), 0.064, 0.064, oak, 4)
}

// At the market square posts carry the outer wall over a sheltered walk.
// The post plinths are independent of the door thresholds on the climb.
function arcade(b, f, yaw, span, soil) {
  const z = 1.47
  const high = 3.79
  b.box(f(0, high, z), 2 * span + 0.34, 0.27, 0.32, oak, yaw)
  for (const s of [-1, -1 / 3, 1 / 3, 1]) {
    const x = s * span
    const [px, py, pz] = f(x, 0, z)
    const foot = soil ? soil(px, pz) - py + 0.36 : sill
    b.box(f(x, foot - 0.53, z), 0.57, 1.06, 0.56, 0xf1dcad, yaw, 'ashlar')
    b.box(f(x, foot + 0.016, z), 0.62, 0.14, 0.61, 0xc5a97d, yaw, 'ashlar', MID)
    b.box(f(x, (high + foot) / 2, z), 0.321, high - foot, 0.32, 0x9a6f4d, yaw, 'bark')
    for (const d of [-1, 1]) {
      if (d === s) continue
      b.beam(f(x, high - 1.03, z), f(x + d * 1.06, high, z), 0.145, 0.181, oak, 4)
    }
    b.beam(f(x, high - 1.03, z), f(x, high, z - 0.91), 0.135, 0.15, oak, 4)
  }
}

// Keep masonry across the ends of the plot. At the front, cut the actual
// door or hatch out of the wall instead of painting a dark rectangle over it.
export function streetLevel(b, wall, yaw, soil, { half, front, side, shop, tint, shade, walk }) {
  const flip = shop ? 1 : -side
  const f = (u, h, z = 0) => wall(flip * u, h, front + z)
  const frame = framing(b, f)
  const depth = 2 * front
  const opening = shop || !walk
  const r = shop ? Math.min(half * 0.277, 1.39) : 1.48
  const x = shop ? half * 0.658 : half - 2.09
  const top = shop ? 2.29 : 2.71
  const width = opening ? x - r + half : half * 2
  const bay = (a, c, h, z, kind) => {
    const row = (y, q) => [a, c].map(u => [...f(u, y, z), u / 3, y / 3, q])
    b.sheet([row(h, 0.42), row(3.18, 0.95), row(4, 0.38)], tint, kind)
  }
  for (const u of [-half, half]) {
    const row = (y, q) => [0, -depth].map(z => [...f(u, y, z), z / 3, y / 3, q])
    b.sheet([row(sill, 0.34), row(1.7, 0.96), row(3.28, 0.76), row(4, 0.35)], tint, 'ashlar')
  }
  for (const z of [0, -depth]) {
    const kind = z ? 'masonry' : 'walls'
    if (!opening || (shop && z)) bay(-half, half, sill, z, kind)
    else {
      bay(-half, x - r, sill, z, kind)
      bay(x + r, half, sill, z, kind)
      bay(x - r, x + r, top, z, kind)
    }
  }
  if (opening) {
    for (const u of [x - r, x + r]) frame(u, sill, u, 4, 0.224, 0.116)
    frame(x - r - 0.17, top, x + r + 0.17, top, 0.267, 0.144)
    if (shop) shopHatch(b, f, yaw, x, r, soil)
    else cartway(b, (u, h, z) => f(x + u, h, z), r, depth, soil)
  } else arcade(b, f, yaw, half + 0.21, soil)

  const door = -half + width * (walk ? 0.5 : 0.28)
  plankDoor(b, f, shop ? null : soil, door, shade)
  for (const u of [-half + 0.1, half - 0.1, door - 1.07, door + 1.07]) frame(u, sill, u, 4, 0.182, 0.096)
  frame(-half, 3.26, half, 3.26, 0.21, 0.108)
  const light = (a, c) => {
    const centre = (a + c) / 2
    const r = Math.min((c - a) * 0.34, 1.49)
    casement(b, f, centre, 0.37, r, 1.77, centre)
    frame(a, 3.22, a + 0.78, 2.33, 0.171)
    frame(c, 3.22, c - 0.78, 2.33, 0.171)
  }
  light(door + 1.07, -half + width)
  if (walk) light(-half, door - 1.07)
}
