import { doorsteps } from './doorsteps.js'
import { wallVine } from './vale-gardens.js'
import { casement, framing } from './vale-timber.js'
import { MID, tau } from './lido-batch.js'

const { sin, cos } = Math
const oak = 0x6f4327
const iron = 0x483630
const selvedge = 0xffdb9d

// Hang a bolt over the rail. The weight straightens the lower folds
// while one lifted corner shows the darker reverse of the cloth.
export function wool(b, f, x, y, z, width, length, dye) {
  const rows = [[], [], [], [], []]
  for (let i = 0; i <= 8; i++) {
    const u = i / 8
    const dx = width * (u - 0.5)
    const wave = sin(i * 2.35 + x * 31)
    const hem = 0.032 * sin(i + x) + 0.12 * u ** 6
    const fold = z + 0.074 * wave
    const q = 0.79 + 0.27 * cos(i * 2.35 + x * 31)
    rows[0].push([...f(x + dx, y - 0.18, z - 0.19), u, 0, 0.36])
    rows[1].push([...f(x + dx, y + 0.078, z - 0.068), u, 0, 1])
    for (const [j, lift] of [
      [2, 0.19],
      [3, 0.12],
      [4, 0]
    ]) {
      const d = fold + 0.091 * u ** 5 - lift * 0.23
      rows[j].push([...f(x + dx - 0.067 * wave, y - length + hem + lift, d + 0.08), u, j, q])
    }
  }
  b.sheet(rows.slice(0, 3), dye, 'canvas')
  b.sheet(rows.slice(2, 4), selvedge, 'canvas')
  b.sheet(rows.slice(3), dye, 'canvas')
}

// The two broad hoops and the cut heads can still be picked out from
// the bend. Staves taper towards both heads rather than a flat cylinder.
function cask(b, f, x, y, z, r) {
  const ring = (h, width, colour, light) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = (i * tau) / 8
      return [
        ...f(x + r * width * cos(a), y + r * h, z + r * width * sin(a)),
        i,
        h,
        light * (i % 2 ? 0.8 : 1),
        colour
      ]
    })
  b.sheet(
    [
      ring(0, 0.86, oak, 0.42),
      ring(0.34, 0.94, iron, 0.63),
      ring(0.51, 0.96, iron, 1),
      ring(1.31, 1, 0xbd834e, 1),
      ring(2.04, 0.96, iron, 0.98),
      ring(2.23, 0.94, iron, 1),
      ring(2.59, 0.86, oak, 1),
      ring(2.59, 0.004, 0xca9260, 1)
    ],
    oak,
    'trim',
    MID
  )
}

// The sticks are stacked end-on, each row resting between the ends below.
export function woodpile(b, f, x, y, z) {
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 7 - j; i++) {
      const u = x + (i - 3 + j / 2) * 0.345
      const h = y + 0.172 + j * 0.292
      const d = z + 0.081 * sin(3.8 * i + 5.4 * j)
      const r = 0.171 + 0.018 * sin(u * 24)
      b.beam(f(u, h, d - 0.86), f(u, h, d), 0.164, r, 0x654436, 6, 'bark', MID)
      const cap = Array.from({ length: 6 }, (_, k) => {
        const a = (k * tau) / 6
        return f(u + cos(a) * r, h + sin(a) * r, d)
      })
      b.face(cap, (i + j) % 3 ? 0xc68e5f : 0xffce84, 'trim', null, 0.46, 0.92, MID)
    }
  }
}

function pentice(b, f, half, depth, y) {
  const edge = x => f(x, y, depth)
  const cleat = x => f(x, y + 0.62)
  b.face(
    [edge(-half), edge(half), cleat(half), cleat(-half)],
    0xc2a088,
    'roof',
    [0, 0, half / 1.65, 0.51],
    0.86
  )
  b.beam(edge(-half), edge(half), 0.116, 0.116, oak, 4)
  for (const s of [-1, 1]) {
    const x = s * (half - 0.18)
    const top = f(x, y - 0.06, depth - 0.11)
    b.beam(top, cleat(x), 0.095, 0.105, oak, 4)
    b.beam(top, f(x, y - 0.87), 0.09, 0.14, oak, 4)
  }
}

export function plankDoor(b, f, soil, x, colour) {
  const frame = framing(b, f)
  const h = 1.92
  const width = 0.83
  b.face(
    [f(x - width, -0.7, 0.024), f(x + width, -0.7, 0.024), f(x + width, h, 0.024), f(x - width, h, 0.024)],
    colour,
    'bark',
    null,
    0.41,
    0.99
  )
  for (const d of [-1, 1]) frame(x + d * width, -0.73, x + d * width, h, 0.2, 0.13)
  frame(x - 1.07, h, x + 1.07, h, 0.26, 0.19, 0x9c7653)
  for (const dy of [-0.18, 1.49]) frame(x - width, dy, x + 0.24, dy, 0.09, 0.062, iron)
  for (let i = 1; i < 6; i++) {
    const u = x + width * (i / 3 - 1)
    frame(u, -0.7, u, h, 0.022, 0.037, iron)
  }
  doorsteps(b, soil, f, x, -0.7, 0, 1.91, 1.38)
}

// Drivers approach the end of the plot first. These shallow work bays open
// onto the side lanes, behind the garden walls and clear of the shop stairs.
export function workyard(b, wall, yaw, half, side, shade, soil, trade) {
  const f = (u, h, d = 0) => wall(side * (half + d), h, u)
  const endYaw = yaw - (side * Math.PI) / 2
  if (trade === 'cloth') {
    b.beam(f(-2.24, 2.79, 0.46), f(2.56, 2.79, 0.46), 0.072, 0.072, oak, 5)
    for (const x of [-2.12, 2.44]) b.beam(f(x, 2.48), f(x, 2.79, 0.52), 0.071, 0.081, oak, 4)
    wool(b, f, -1.31, 2.79, 0.51, 1.41, 2.52, shade)
    wool(b, f, 0.21, 2.79, 0.51, 1.36, 2.13, 0xffdeb1)
    wool(b, f, 1.75, 2.79, 0.51, 1.22, 2.68, shade === 0x803830 ? 0xe3a446 : 0xad4330)
  } else if (trade === 'wood' || trade === 'wine') {
    const firewood = trade === 'wood'
    const centre = firewood ? 1.16 : 0.64
    const rack = (u, h, d = 0) => f(u + centre, h, d)
    pentice(b, rack, 1.76, 1.42, firewood ? 1.36 : 1.78)
    b.box(rack(0, -2.53, 0.65), 3.27, 4.04, 1.35, 0xcdb287, endYaw, 'masonry')
    b.box(rack(0, -0.47, 0.65), 3.4, 0.1, 1.41, oak, endYaw)
    if (firewood) woodpile(b, rack, 0, -0.42, 1.22)
    else {
      cask(b, rack, -0.65, -0.42, 0.64, 0.56)
      cask(b, rack, 0.59, -0.42, 0.73, 0.49)
    }
    casement(b, f, -2.04, 0.52, 0.78, 1.42, centre)
  } else {
    const door = trade === 'entry'
    if (door) plankDoor(b, f, soil, 1.12, shade)
    else casement(b, f, 1.27, 0.62, 1.05, 1.77, half, true)
    casement(b, f, -1.67, 0.72, 0.76, 1.54, -half)
    if (door) pentice(b, (x, y, d) => f(x + 1.12, y, d), 1.31, 1.17, 2.27)
  }
  if (trade !== 'wood') {
    const root = f(3.29, 0, 0.13)
    const foot = soil ? soil(root[0], root[2]) - root[1] : -1.87
    // Extend the trunk below the leaf cards on the downhill corner.
    const vine = (x, h, d) => f(x, h < -1.86 ? Math.min(h, foot - 0.18) : h, d)
    wallVine(b, vine, 3.29, 3.36)
  }
}
