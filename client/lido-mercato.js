import { at, frame, mix, randomSource, NEAR, MID } from './lido-batch.js'
import { villaTiles } from './lido-town.js'

const { sin, cos, PI } = Math
const cream = 0xfff0cf,
  sea = 0x137e87,
  iron = 0x374148,
  rope = 0x745538,
  brass = 0xd7a250,
  red = 0xda4130,
  ochre = 0xffb523,
  wood = 0x9f5730

// Sling a canopy between pairs of spars. The cloth tugs hard at its
// three corners and billows between them, with a sewn double hem.
function sail(b, a, d, c, paint, rib) {
  const cloth = (u, v) => {
    const w = 1 - u - v
    const fold = sin(8 * PI * u + v) * v * w * 0.43
    const sag = 2.6 * (w * u + u * v + v * w) - fold
    const bend = (x, y, z) => x * y * (z - (x + y) / 2)
    return a.map((x, i) => {
      const y = d[i],
        z = c[i]
      const edge = bend(w, u, z) + bend(u, v, x) + bend(v, w, y)
      return w * x + u * y + v * z + (i === 1 ? -sag : 0.23 * edge)
    })
  }
  // Keep a tiny hem at the tip to preserve a normal on each side.
  const fly = (u, v) => cloth(u * (1 - v), v)
  const divisions = [0.002, 0.022, 0.16, 0.33, 0.5, 0.67, 0.84, 0.978, 0.998]
  const strips = [0.002, 0.022, 0.24, 0.47, 0.68, 0.88, 0.977, 0.998]
  b.sheet(
    strips.map((v, j) =>
      divisions.map((u, i) => {
        const rim = i === 0 || i === 8 || j === 0 || j === 7
        const band = (i === 1 || i === 7 || j === 1) && rib
        return [...fly(u, v), u, v, 0.85 + 0.15 * cos(9 * u + v * 4), rim ? cream : band ? rib : paint]
      })
    ),
    paint,
    'canvas'
  )
  for (const [p, q] of [
    [a, d],
    [d, c],
    [c, a]
  ]) {
    b.beam(p, q, 0.035, 0.039, rope, 4, 'trim', MID)
  }
}

// Broad, folded festival pennants hang at different angles to the wind.
function garland(b, left, right, parity) {
  const count = 15
  const point = (i, h = 0, flip = 0) => {
    const u = i / count
    const a = left.map((p, k) => mix(p, right[k], u))
    a[1] -= 2.15 * sin(PI * u) + h
    a[2] += h * (0.29 + 0.26 * sin(5 * i) + flip)
    a[0] += h * (0.14 + 0.24 * cos(i * 5))
    return a
  }
  for (let i = 0; i < count; i++) {
    b.beam(point(i), point(i + 1), 0.034, 0.035, rope, 4)
    const centre = i + 0.5
    const tone = [sea, cream, red, ochre, cream][(i + parity) % 5]
    const tip = point(centre, 1.5 + 0.26 * cos(i * 4))
    const seam = point(centre, 0.54, 0.34)
    for (const direction of [-1, 1]) {
      const end = point(centre + 0.42 * direction)
      b.face([point(centre), end, seam], tone, 'canvas', null, 1, 0.82)
      b.face([seam, end, tip], tone, 'canvas', null, 0.82, 0.96)
    }
    const socket = point(i + 0.03, 0.09)
    b.beam(socket, point(i + 0.03, 0.29), 0.061, 0.102, 0xffe1a5, 5, 'enamel', MID)
  }
}

function canopies(b, track) {
  const spars = [
    [623, 14.35, 17.26],
    [641, 16.72, 12.85],
    [659, 13.84, 15.8],
    [678, 16.91, 13.17],
    [693, 13.36, 16.49],
    [711, 14.6, 15.51]
  ]
  const frames = spars.map(([s, h, k], index) => {
    const ends = []
    for (const side of [-1, 1]) {
      const x = side < 0 ? -11.97 : 12.12
      const f = y => at(track, s, x, y)
      const head = side < 0 ? h : k
      const yaw = track.sample(s).heading
      b.box(f(0.42), 0.77, 1.79, 0.77, 0xe4c8a6, yaw, 'ashlar')
      b.box(f(1.29), 0.88, 0.14, 0.88, cream, yaw)
      b.beam(f(0.45), f(head + 0.63), 0.164, 0.093, iron, 8)
      for (const [y, r, t] of [
        [1.41, 0.23, 0.25],
        [2.03, 0.22, 0.11],
        [head - 0.14, 0.15, 0.22],
        [head + 0.36, 0.19, 0.27]
      ]) {
        b.beam(f(y), f(y + t), r, r * 0.96, brass, 8)
      }
      b.beam(f(head + 0.63), f(head + 0.92), 0.147, 0.019, brass, 8)
      ends.push(f(head))
    }
    if (index === 0 || index === 3 || index === 5) garland(b, ends[0], ends[1], index)
    return ends
  })
  const [a, c, d, e, f, g] = frames
  sail(b, a[1], c[1], c[0], 0xffc647, red)
  sail(b, c[0], d[0], d[1], cream, 0xffb227)
  sail(b, d[1], e[1], e[0], 0xe1472e, cream)
  sail(b, f[1], f[0], e[0], 0x158490, cream)
  sail(b, f[0], g[0], g[1], 0xffcf65, cream)
}

// Counter, two shelves of market crates and a striped rolling awning.
// The shade below each counter falls on the existing promenade pavers.
function stand(b, track, n, s, tile) {
  const accent = [red, sea, ochre, 0x215b8c][tile - 60]
  const yaw = track.sample(s).heading - PI * 0.5 + 0.076 * sin(s * 4)
  const base = at(track, s, -13.98 + 0.16 * cos(s), -0.31)
  const f = frame(base, yaw)
  const box = (x, y, z, w, h, d, c, detail = 0) => b.box(f(x, y, z), w, h, d, c, yaw, 'trim', detail)
  const frameColor = 0x553225
  n.contact(base, yaw, 3.06, 1.84)
  box(0, 0.59, 0.29, 4.69, 1.56, 1.32, wood)
  box(0, 1.14, 0.31, 5.11, 0.13, 1.51, cream)
  box(0, 0.65, 0.94, 4.65, 0.79, 0.11, accent, MID)
  for (const x of [-1.8, -1.36, -0.92, 0.92, 1.36, 1.8]) {
    box(x, 0.66, 1.01, 0.04, 0.78, 0.039, frameColor, MID)
  }
  box(0, 0.65, 1.03, 1.36, 0.73, 0.07, 0x213f49, MID)
  for (const h of [0.32, 0.99]) box(0, h, 1.076, 1.31, 0.039, 0.02, brass, MID)
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    const p = (ang, w) => f(w * cos(ang), 0.65 + w * sin(ang), 1.077)
    b.face(
      [p(a - 0.39, 0.124), p(a, 0.297), p(a + 0.39, 0.124), p(0, 0)],
      i % 2 ? cream : ochre,
      'trim',
      null,
      1,
      0.88,
      NEAR
    )
  }
  box(0, 1.2, -0.89, 5.03, 3.01, 0.19, frameColor)
  for (const x of [-2.36, 2.36]) {
    for (const z of [-0.87, 1.06]) box(x, 1.55, z, 0.129, 3.74, 0.129, wood)
    b.beam(f(x, 2.05, 0.99), f(x, 3.13, -0.96), 0.058, 0.058, brass, 4, 'trim', MID)
  }
  const stripe = villaTiles[tile]
  const top = (x, z, h) => f(x * 2.72, h + 0.19 * cos(s), z)
  for (const [z1, y1, z2, y2] of [
    [-1.29, 3.91, -0.47, 3.83],
    [-0.47, 3.83, 1.37, 3.27],
    [1.37, 3.27, 1.52, 2.97],
    [1.52, 2.97, 1.56, 2.64]
  ]) {
    b.face(
      [top(-1, z2, y2), top(1, z2, y2), top(1, z1, y1), top(-1, z1, y1)],
      cream,
      'walls',
      stripe,
      0.81,
      1
    )
  }
  for (const side of [-1, 1]) {
    b.face(
      [top(side, -1.27, 2.74), top(side, 1.51, 2.63), top(side, 1.37, 3.26), top(side, -1.27, 3.91)],
      accent
    )
    box(side * 2.6, 3.23, 0.05, 0.15, 0.16, 2.85, brass, MID)
  }
  for (let k = 0; k < 8; k++) {
    const x = -1 + k * 0.25
    b.face(
      [top(x, 1.56, 2.65), top(x + 0.25, 1.56, 2.65), top(x + 0.21, 1.56, 2.5), top(x + 0.04, 1.56, 2.5)],
      k % 2 ? accent : cream,
      'trim',
      null,
      1,
      0.76,
      MID
    )
  }
  if (tile % 2 === 0) {
    const x = 1.79
    box(x, 2.44, 1.26, 0.71, 0.98, 0.056, brass, MID)
    box(x, 2.44, 1.298, 0.63, 0.9, 0.032, 0x253b32, MID)
    box(x, 2.68, 1.32, 0.52, 0.076, 0.044, cream, NEAR)
    for (let k = 0; k < 4; k++) {
      box(x - 0.13, 2.49 - k * 0.11, 1.32, 0.18 + 0.04 * k, 0.028, 0.032, cream, NEAR)
      box(x + 0.2, 2.49 - k * 0.11, 1.32, 0.12, 0.027, 0.032, ochre, NEAR)
    }
  }
  const rand = randomSource(s + 317)
  for (let j = 0; j < 2; j++) {
    const y = 1.26 + j * 0.64,
      z = j ? -0.56 : 0.5
    for (let i = -2; i <= 2; i++) {
      const paint = [0xffbe2f, 0x91be38, 0xe03925, 0xff822d, 0xebdd61][(i + 2 + tile + j) % 5]
      const x = i * 0.93
      box(x, y, z, 0.84, 0.24, 0.79, 0xc99158, MID)
      box(x, y + 0.13, z, 0.72, 0.13, 0.66, paint, MID)
      for (const k of [-1, 0, 1]) {
        const u = x + k * 0.24,
          h = y + 0.19 + 0.05 * rand()
        b.beam(f(u, h - 0.06, z + 0.2), f(u, h + 0.11, z + 0.22), 0.135, 0.079, paint, 5, 'trim', NEAR)
        b.beam(f(u, h + 0.1, z + 0.22), f(u, h + 0.15, z + 0.22), 0.082, 0.012, paint, 5, 'trim', NEAR)
      }
    }
  }
  box(0, 1.83, -0.59, 4.94, 0.09, 0.65, wood, MID)
  for (const x of [-1.72, 0, 1.72]) {
    b.beam(f(x, 3.31, 0.71), f(x, 2.41, 0.7), 0.023, 0.023, iron, 4, 'trim', MID)
    b.beam(f(x, 2.37, 0.7), f(x, 2.56, 0.7), 0.19, 0.034, brass, 6, 'trim', MID)
    b.beam(f(x, 2.26, 0.7), f(x, 2.39, 0.7), 0.09, 0.139, cream, 6, 'enamel', MID)
  }
}

export function mercato(b, track, n) {
  canopies(b, track)
  // Keep the storm bay clear. The two runs of stalls end on either
  // side of the exposed seawall, with the palms between the awnings.
  for (const [s, tile] of [
    [613, 61],
    [629, 60],
    [636, 62],
    [644, 63],
    [655, 61],
    [664, 60],
    [706, 60],
    [717, 62]
  ]) {
    stand(b, track, n, s, tile)
  }
}
