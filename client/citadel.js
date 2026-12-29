// Bellfort's double enceinte. The front is local +Z, towards the approaching
// driver. The curtain wall follows the ridge, but all towers stay plumb.
import { at, frame, tau, randomSource } from './lido-batch.js'

const { cos, sin, PI, hypot, atan2, ceil } = Math
const stone = 0xffefd4,
  chalk = 0xffe7bd,
  sandstone = 0xcfac83,
  dark = 0x322231
const iron = 0x362e32,
  oak = 0x653e2a,
  brass = 0xffb841,
  red = 0xcb1432

function standard(b, f, yaw, w, h) {
  // A pleated, forked field with a lozenge and two narrow orphreys.
  b.box(f(0, 0, 0), w + 0.52, 0.12, 0.14, brass, yaw)
  const p = (u, v, dz = 0) => f((u - 0.5) * w, -h * v, 0.1 + dz + 0.095 * sin(3 * tau * u + v))
  for (let i = 0; i < 14; i++) {
    const u = i / 14,
      v = (i + 1) / 14
    const tip = x => 0.82 + 0.18 * Math.abs(2 * x - 1)
    b.face([p(u, tip(u)), p(v, tip(v)), p(v, 0), p(u, 0)], i === 1 || i === 12 ? brass : red, 'canvas')
  }
  for (const [r, dye, z] of [
    [0.29, brass, 0.13],
    [0.13, red, 0.14]
  ]) {
    b.face([p(0.5, 0.4 - r, z), p(0.5 - r, 0.4, z), p(0.5, 0.4 + r, z), p(0.5 + r, 0.4, z)], dye, 'canvas')
  }
}

function tower(b, pos, radius, h, type, software) {
  const n = software ? 18 : 30
  const f = frame(pos, 0)
  // Use cumulative arc length for level courses around the whole cylinder.
  const shell = (rings, paint, finish = 'ashlar') => {
    b.sheet(
      rings.map(([y, r, q]) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i * tau) / n
          return [...f(sin(a) * r, y, cos(a) * r), (i * Math.round(radius * 1.34)) / n, y * 0.216, q]
        })
      ),
      paint,
      finish
    )
  }
  const r = radius
  shell(
    [
      [-43, r + 1, 0.32],
      [0, r + 1, 0.54],
      [5, r, 0.84],
      [h - 6, r, 1],
      [h - 4, r, 0.48]
    ],
    stone
  )
  shell(
    [
      [4.9, r, 0.48],
      [5.06, r + 0.18, 0.6],
      [5.4, r + 0.18, 1],
      [5.54, r, 1]
    ],
    chalk
  )
  const timber = type === 'hoarding'
  const eave = r + (timber ? 1.45 : 0.54)
  shell(
    [
      [h - 4, r, 0.42],
      [h - 3.6, eave, 0.52],
      [h - 3.2, eave, 1],
      [h - 3.05, eave - 0.15, 0.96],
      [h, eave - 0.15, 0.54]
    ],
    timber ? 0xc0946f : stone,
    timber ? 'bark' : 'ashlar'
  )
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const front = (rad, y, x = 0) => f(rad * sin(a) + x * cos(a), y, rad * cos(a) - x * sin(a))
    const yaw = -a
    b.box(front(eave - 0.15, h - 1.79), 0.56, timber ? 0.38 : 1.47, 0.12, dark, yaw)
    if (timber) {
      b.box(front(eave - 0.14, h - 1.63, 1.11), 0.21, 3.22, 0.28, oak, yaw)
      b.beam(front(r - 0.1, h - 5.6), front(eave - 0.12, h - 3.57), 0.18, 0.18, oak)
    } else {
      b.box(front(eave - 0.15, h - 2.58), 0.8, 0.14, 0.29, sandstone, yaw)
      b.box(front(r + 0.13, h - 4.16), 0.48, 0.98, 0.48, sandstone, yaw)
    }
    for (let y = 8 + 2.2 * (i % 2); y < h - 6; y += 7) {
      b.box(front(r, y), 0.19, 1.39, 0.1, dark, yaw)
      if (!software) b.box(front(r, y + 0.19), 0.67, 0.14, 0.11, dark, yaw, 'trim', 118)
    }
    if (type === 'open') {
      b.box(front(eave - 0.54, h + 0.69), r * 0.3, 1.46, 1.05, stone, yaw, 'ashlar')
    }
  }
  if (type === 'open') {
    shell(
      [
        [h - 0.23, eave - 0.15, 0.6],
        [h, eave, 1],
        [h, 0.01, 0.72]
      ],
      stone
    )
    return
  }
  const top = h + 1.61 * r
  shell(
    [
      [h - 0.22, eave - 0.19, 0.32],
      [h + 0.18, eave + 0.74, 0.8],
      [h + 1.3, eave - 0.67, 1],
      [top, 0.14, 0.88]
    ],
    type === 'tile' ? 0xffd7af : 0x6380a0,
    type === 'tile' ? 'roof' : 'ashlar'
  )
  b.beam(f(0, top - 0.8), f(0, top + 2.62), 0.25, 0.05, brass)
  b.beam(f(0, top + 0.64), f(0, top + 1.11), 0.34, 0.1, brass)
  if (r > 6) {
    const rows = [0, 1].map(v =>
      Array.from({ length: 13 }, (_, i) => {
        const t = i / 12
        return [
          ...f(6 * t, top + 2.45 - 1.36 * (1 - v) * (1 - t * 0.94) + 0.26 * sin(t * 7), 0.39 * sin(9 * t)),
          t,
          v,
          1
        ]
      })
    )
    b.sheet(rows, red, 'canvas')
  }
}

function portal(b, track, station, secondary, software) {
  const p = track.sample(station)
  const f = frame([p.x, p.y, p.z], p.heading)
  const block = (x, y, z, w, h, d, c, mat = 'ashlar') => b.box(f(x, y, z), w, h, d, c, p.heading, mat)
  const h = secondary ? 19 : 23
  // The spring line sits above the jump envelope. Two arcs meet in a
  // shallow point, with voussoirs projected beyond both wall faces.
  const rise = x => 10.8 + 6.7 * Math.sqrt(Math.max(0, 1 - (0.32 + 0.68 * Math.abs(x / 11.8)) ** 2))
  for (let i = 0; i < 32; i++) {
    const a = -11.8 * cos((i * PI) / 32),
      c = -11.8 * cos(((i + 1) * PI) / 32)
    const y = rise(a),
      t = rise(c)
    b.face(
      [f(a, y, -5), f(c, t, -5), f(c, t, 5), f(a, y, 5)],
      sandstone,
      'ashlar',
      [a / 3, 0, c / 3, 2],
      0.53,
      0.57
    )
    for (const side of [-1, 1]) {
      const z = side * 5
      b.face([f(a, y, z), f(c, t, z), f(c, h, z), f(a, h, z)], stone, 'ashlar', [
        a * 0.22,
        y * 0.22,
        c * 0.22,
        t * 0.22,
        c * 0.22,
        h * 0.22,
        a * 0.22,
        h * 0.22
      ])
      const edge = side * 5.18
      b.face(
        [f(a, y, edge), f(c, t, edge), f(c * 1.09, t + 1.04, edge), f(a * 1.09, y + 1.04, edge)],
        i % 2 ? chalk : sandstone
      )
    }
  }
  block(0, h + 0.13, 0, 29, 0.46, 10.8, chalk)
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.45
    block(x, h + 1.06, 4.6, 1.45, 1.57, 1.26, stone)
    block(x, h + 1.89, 4.6, 1.62, 0.17, 1.36, chalk)
    if (Math.abs(i) >= 2) block(x, h - 1.28, 5.01, 0.24, 1.68, 0.14, dark, 'trim')
  }
  for (const side of [-1, 1]) {
    const x = side * 19.8
    block(14 * side, -6, 0, 4.4, 34, 10, stone)
    tower(b, f(x, 0, 0), 7.5, h + (secondary ? 2 : 8), secondary ? 'open' : 'cone', software)
    standard(b, frame(f(x, h + 1, 7.91), p.heading), p.heading, 3.35, 10.6)
    // Chain stays along the two edges of the approach.
    for (let i = 0; i < 16; i++) {
      const point = k => f(side * (13.29 - k * 0.12), 15 - 0.87 * k - 1.24 * sin((k * PI) / 16), 5 + k * 1.34)
      b.beam(point(i), point(i + 1), 0.12, 0.12, iron)
    }
  }
  if (!secondary) {
    standard(b, frame(f(0, h + 1, 5.6), p.heading), p.heading, 3.62, 6)
    for (let i = -12; i <= 12; i++) {
      const x = i * 0.78,
        y = rise(x) - 1.22
      block(x, y + 0.86, 3.7, 0.21, 1.62, 0.23, oak, 'trim')
      b.beam(f(x, y, 3.7), f(x, y - 0.61, 3.7), 0.17, 0.01, iron)
    }
  }
}

function curtain(b, a, c, h, software, step = 3.6) {
  const w = hypot(a[0] - c[0], a[2] - c[2])
  const yaw = atan2(c[2] - a[2], c[0] - a[0])
  const f = frame(a, yaw)
  const p = (t, y, d) => f(w * t, (c[1] - a[1]) * t + y, d)
  const n = ceil(w / step)
  for (const d of [-1.24, 1.24]) {
    b.sheet(
      [
        [-62, 0.38],
        [0, 0.58],
        [h, 0.92]
      ].map(([y, shade]) => [0, 1].map(t => [...p(t, y, d), t * w * 0.23, y * 0.23, shade])),
      stone,
      'ashlar'
    )
  }
  b.face([p(0, h, 1.24), p(1, h, 1.24), p(1, h, -1.24), p(0, h, -1.24)], sandstone)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    b.box(p(t, h + 0.7, 0), (w / n) * 0.57, 1.41, 2.45, stone, yaw, 'ashlar')
    if (!software) b.box(p(t, h + 1.45, 0), (w / n) * 0.57 + 0.14, 0.16, 2.61, chalk, yaw, 'trim', 165)
    if (i % 4 === 0 && h > 6) b.box(p(t, h - 3.5, 0), 1.35, 7, 3.3, sandstone, yaw, 'ashlar')
  }
}

// A high central hall visible from three different approaches along the
// circuit. The flag towers and paired lancets sit above a second enceinte.
function keep(b, software) {
  const yaw = 0.31
  const f = frame([652, 89, -222], yaw)
  const block = (x, y, z, w, h, d, c, mat = 'ashlar') => b.box(f(x, y, z), w, h, d, c, yaw, mat)
  block(0, -20, 0, 94, 53, 70, sandstone)
  block(0, 0, 0, 67, 63, 42, stone)
  for (const s of [-1, 1]) {
    b.face(
      [f(-34, 31.4, s * 22), f(34, 31.4, s * 22), f(34, 45), f(-34, 45)],
      0xffe7cf,
      'roof',
      [0, 0, 17, 6]
    )
    block(0, 29.9, 21 * s, 66, 0.61, 1.21, chalk)
    for (let i = -5; i <= 5; i++) {
      block(i * 5, 24.3, 21 * s, 2.8, 7.43, 0.45, sandstone)
      for (const dx of [-0.53, 0.53]) block(i * 5 + dx, 24.47, 21.28 * s, 0.8, 6.5, 0.18, dark, 'trim')
    }
    for (const side of [-1, 1]) {
      if (s > 0) curtain(b, f(47 * side, 12, -35), f(47 * side, 12, 35), 4, software, 5)
      tower(b, f(33 * side, 0, 21 * s), 7.6, 39 + side * 3, 'cone', software)
      tower(b, f(47 * side, 0, 35 * s), 5, 21, 'open', software)
    }
    curtain(b, f(-47, 12, 35 * s), f(47, 12, 35 * s), 4, software, 5)
  }
  block(0, 44.99, 0, 68, 0.63, 0.84, brass, 'trim')
}

export function citadel(group, track, software, b) {
  const rng = randomSource(1380)
  portal(b, track, 1040, false, software)
  portal(b, track, 1460, true, software)
  keep(b, software)
  for (const side of [-1, 1]) {
    for (let s = 944; s < 1024; s += 20)
      curtain(b, at(track, s, side * 12), at(track, s + 20, side * 12), 1.36, software)
    for (const s of [944, 1024]) tower(b, at(track, s, side * 15.8), 3.8, 6.8, 'open', software)
    for (const s of [1040, 1460]) {
      const f = x => at(track, s, side * x)
      curtain(b, f(20), f(57), 13.6, software)
      tower(b, f(57), 5.1, 18.6, 'tile', software)
    }
  }
  // The outside of the bend is fortified. The inside keeps a wide sightline
  // to the high hall across the parade ground.
  for (let s = 1040; s < 1460; s += 20) {
    const point = station => at(track, station, -21 - 4 * sin(((station - 1040) * PI) / 420))
    curtain(b, point(s), point(s + 20), 10.7, software)
    if ((s - 1040) % 60 === 0 && s > 1040)
      tower(b, point(s), 5.5, 17 + rng() * 5, ['hoarding', 'open', 'tile'][((s - 1040) / 60) % 3], software)
    if (s >= 1060 && s <= 1420) {
      const yaw = track.sample(s).heading - PI / 2
      standard(b, frame(at(track, s, -18.8 - 4 * sin(((s - 1040) * PI) / 420), 10.6), yaw), yaw, 2.55, 6)
    }
  }
}
