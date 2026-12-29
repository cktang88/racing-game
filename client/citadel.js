// Bellfort's double enceinte. The front is local +Z, towards the approaching
// driver. The curtain wall follows the ridge, but all towers stay plumb.
import { at, frame, tau, randomSource } from './lido-batch.js'

const { cos, sin, PI, hypot, atan2, ceil } = Math
const stone = 0xe6d5bc,
  chalk = 0xffe7bd,
  sandstone = 0xcfac83,
  dark = 0x504339
const iron = 0x362e32,
  oak = 0x845334,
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
  // Keep the paired gate towers round in silhouette even on the light path.
  const hero = radius === 7.5 || radius === 3.8
  const n = hero ? (software ? 36 : 48) : software ? 18 : 30
  const seed = pos[0] * 0.81 + pos[2] * 0.67
  const f = frame(pos, 0)
  // Use cumulative arc length for level courses around the whole cylinder.
  const shell = (rings, paint, finish = 'ashlar') => {
    b.sheet(
      rings.map(([y, r, q]) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i * tau) / n
          // Mineral stains run vertically below the coping. Vary the UV
          // origin between towers while keeping the final column seamless.
          const stain = sin(a * 7 + seed) * sin(a * 5 + y * 0.14) + 0.35 * cos(13 * a - seed)
          const seep = Math.min(1, Math.max(0, stain + 0.13))
          const underSill = Math.exp(-Math.abs(y - h + 3.95) * 0.89)
          const damp = Math.max(0, 1 - y / 5)
          const wash = Math.max(
            0.19,
            0.96 - 0.36 * seep - underSill * (0.18 + seep * 0.22) - Math.min(0.41, damp * 0.38)
          )
          return [
            ...f(sin(a) * r, y, cos(a) * r),
            (i * Math.round(radius * 1.34)) / n + (seed % 1),
            y * 0.216,
            q * wash,
            finish !== 'ashlar' ? paint : y < 1 ? 0x868360 : seep > 0.77 ? 0xb4ae91 : paint
          ]
        })
      ),
      paint,
      finish
    )
  }
  const r = radius
  // Short bridge turrets have only one storey. Their batter must end
  // below the corbels or the return course folds back through the wall.
  const base = Math.min(5, (h - 4) * 0.57)
  shell(
    [
      [-43, r + 1, 0.3],
      [0, r + 1, 0.42],
      [base * 0.52, r + 0.48, 0.77],
      [base, r, 0.55],
      [base + 0.58, r, 0.85],
      ...(hero && h > 20
        ? [
            [9.6, r, 0.94],
            [9.75, r, 0.57],
            [10.12, r + 0.06, 0.63],
            [10.19, r, 0.88],
            [11.42, r, 0.7],
            [13.4, r, 0.93],
            [18.4, r, 0.84],
            [21.5, r, 0.75]
          ].filter(([level]) => level < h - 6)
        : []),
      [h - 4 - Math.min(1.6, (h - 4 - base) * 0.4), r, 1],
      [h - 4, r, 0.41]
    ],
    stone
  )
  shell(
    [
      [base - 0.12, r, 0.4],
      [base + 0.02, r + 0.2, 0.57],
      [base + 0.22, r + 0.2, 0.92],
      [base + 0.37, r, 1]
    ],
    chalk
  )
  if (hero && h > 20) {
    shell(
      [
        [9.48, r, 0.46],
        [9.71, r + 0.16, 0.63],
        [9.91, r + 0.24, 1],
        [10.08, r, 0.88]
      ],
      sandstone
    )
    shell(
      [
        [h - 6.24, r, 0.41],
        [h - 6.07, r + 0.18, 0.62],
        [h - 5.91, r + 0.19, 1],
        [h - 5.77, r, 0.8]
      ],
      chalk
    )
  }
  const timber = type === 'hoarding'
  const eave = r + (timber ? 1.45 : 0.54)
  shell(
    [
      [h - 4, r, 0.42],
      [h - 3.6, eave, 0.52],
      [h - 3.2, eave, 1],
      [h - 3.05, eave - 0.15, 0.78],
      [h - 2.61, eave - 0.15, 0.64],
      [h - 1.94, eave - 0.15, 0.98],
      [h, eave - 0.15, 0.54]
    ],
    timber ? 0xc0946f : stone,
    timber ? 'bark' : 'ashlar'
  )
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    const front = (rad, y, x = 0) => f(rad * sin(a) + x * cos(a), y, rad * cos(a) - x * sin(a))
    const yaw = -a
    if (hero) {
      // Splayed jambs and a stepped pointed hood. The dark throat lies
      // behind the surround, so grazing views reveal the depth of the cut.
      const opening = (w, y, depth, light) =>
        [
          [-w, -0.65],
          [-w, 0.41],
          [-w * 0.68, 0.61],
          [0, 0.83],
          [w * 0.68, 0.61],
          [w, 0.41],
          [w, -0.65]
        ].map(([x, t]) => [...front(eave + depth, h - 1.8 + t * y, x), x, t, light])
      const throat = opening(0.19, 0.93, -0.11, 0.75)
      const lamp = cos(seed + a * 5) > 0.41
      b.face(throat, lamp ? 0xffb25b : 0x92b1be, 'glass', null, 0.34, 0.84)
      b.beam(
        front(eave - 0.038, h - 1.73, -0.19),
        front(eave - 0.038, h - 1.73, 0.19),
        0.027,
        0.027,
        iron,
        4,
        'trim',
        113
      )
      b.beam(front(eave - 0.07, h - 2.34), front(eave - 0.07, h - 1.26), 0.026, 0.026, iron, 4, 'trim', 105)
      b.sheet(
        [
          throat,
          opening(0.31, 1, 0.03, 0.52),
          opening(0.43, 1.21, 0.07, 1),
          opening(0.49, 1.25, -0.21, 0.52)
        ],
        chalk
      )
      b.box(front(eave + 0.01, h - 2.52), 1.02, 0.15, 0.42, stone, yaw, 'ashlar')
      b.box(front(eave - 0.08, h - 2.68), 0.86, 0.17, 0.22, 0x8e735e, yaw)
      // Residual damp under each sill follows the same UV chart as the tower.
      for (const sign of [-1, 1]) {
        const x = sign * 0.3,
          length = 0.19 + 0.08 * sin(a * 3 + seed + sign)
        const u = (i * Math.round(radius * 1.34)) / 12 + (seed % 1)
        const run = (dx, y, shade) => [
          ...front(eave - 0.14, h - y, x + dx),
          u + (x + dx) * 0.216,
          (h - y) * 0.216,
          shade
        ]
        b.sheet(
          [
            [run(-0.08, 2.71, 0.42), run(0.08, 2.71, 0.54)],
            [run(-0.05, 2.71 + length, 0.64), run(0.03, 2.71 + length, 0.66)]
          ],
          0xaaa18b,
          'ashlar',
          95
        )
      }
    } else b.box(front(eave - 0.15, h - 1.79), 0.56, timber ? 0.38 : 1.47, 0.12, dark, yaw)
    if (timber) {
      b.box(front(eave - 0.14, h - 1.63, 1.11), 0.21, 3.22, 0.28, oak, yaw)
      b.beam(front(r - 0.1, h - 5.6), front(eave - 0.12, h - 3.57), 0.18, 0.18, oak)
    } else {
      if (!hero) b.box(front(eave - 0.15, h - 2.58), 0.8, 0.14, 0.29, sandstone, yaw)
      b.box(front(r + 0.13, h - 4.16), 0.48, 0.98, 0.48, sandstone, yaw, 'ashlar')
      if (hero) {
        b.box(front(r + 0.23, h - 4.51), 0.61, 0.21, 0.47, 0x9a8770, yaw, 'ashlar', 122)
        b.box(front(r + 0.31, h - 3.93), 0.7, 0.28, 0.48, chalk, yaw, 'ashlar', 122)
      }
    }
    for (let y = 8 + 2.2 * (i % 2); y < h - 6; y += 7) {
      if (hero) {
        b.box(front(r - 0.07, y - 0.82), 0.63, 0.18, 0.51, sandstone, yaw, 'ashlar')
        for (const side of [-1, 1]) b.box(front(r, y, side * 0.17), 0.12, 1.48, 0.26, 0xc8ae8c, yaw, 'ashlar')
        b.box(front(r, y + 0.79), 0.57, 0.15, 0.32, chalk, yaw, 'ashlar')
      }
      b.box(front(r, y), 0.19, 1.39, 0.1, dark, yaw)
      if (!software) b.box(front(r, y + 0.19), 0.67, 0.14, 0.11, dark, yaw, 'trim', 118)
    }
    if (type === 'open') {
      // Orient the courses in the merlon's own frame. Projection from
      // world X collapses its texture at some angles around the turret.
      const base = front(eave - 0.54, h + 0.69)
      for (let k = 0; k < 4; k++) {
        const g = frame(base, yaw + (k * PI) / 2)
        const w = k % 2 ? 0.525 : r * 0.15,
          d = k % 2 ? r * 0.15 : 0.525
        const offset = i * 0.27 + k * 0.14
        b.face(
          [g(-w, -0.73, d), g(w, -0.73, d), g(w, 0.73, d), g(-w, 0.73, d)],
          stone,
          'ashlar',
          [offset, 0, offset + w * 0.44, 0.32],
          0.53,
          0.9
        )
      }
      b.box(front(eave - 0.54, h + 1.44), r * 0.3 + 0.11, 0.16, 1.18, sandstone, yaw, 'trim')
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
  if (hero) {
    // Overlapping slate courses catch the rim light at the eaves.
    for (const t of [0.08, 0.27, 0.54, 0.78]) {
      const y = h + 1.3 + t * (top - h - 1.3)
      const rad = (eave - 0.67) * (1 - t) + 0.14 * t
      shell(
        [
          [y - 0.13, rad + 0.05, 0.34],
          [y, rad + 0.16, 0.61],
          [y + 0.14, rad - 0.08, 1]
        ],
        0x607081,
        'trim'
      )
    }
  }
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
      // Runoff beneath the parapet follows the curtain to the arch.
      const course = (level, light, paint) =>
        [
          [a, y],
          [c, t]
        ].map(([x, spring]) => {
          const v = level === null ? spring : level
          const damp = Math.max(0, cos(x * 2.57)) * (0.49 + 0.38 * sin(x * 0.91 + 0.78))
          return [...f(x, v, z), x * 0.22, v * 0.22, light * (1 - damp * 0.54), paint]
        })
      b.sheet(
        [
          course(null, 0.61, stone),
          course(h - 1.61, 0.88, stone),
          course(h - 0.79, 0.72, 0xb6a998),
          course(h, 0.32, 0x887a66)
        ],
        stone,
        'ashlar'
      )
      // Moulded archivolt and shadow beneath the outer drip course.
      const arc = (scale, dy, d, light) =>
        [
          [a, y],
          [c, t]
        ].map(([x, level]) => [...f(scale * x, level + dy, side * d), x, level, light])
      b.sheet([arc(1, 0, 5, 0.45), arc(1, 0, 5.18, 0.84)], sandstone)
      b.sheet(
        [
          arc(1.09, 1.04, 5.18, 0.43),
          arc(1.094, 1.08, 5.46, 0.53),
          arc(1.11, 1.32, 5.46, 1),
          arc(1.115, 1.4, 4.99, 0.77)
        ],
        chalk
      )
      const edge = side * 5.18
      b.face(
        [f(a, y, edge), f(c, t, edge), f(c * 1.09, t + 1.04, edge), f(a * 1.09, y + 1.04, edge)],
        i % 2 ? stone : sandstone,
        'ashlar',
        [0.15 * i, 0, 0.15 * i + 0.2, 0.24],
        0.76,
        0.95
      )
    }
  }
  block(0, h + 0.13, 0, 29, 0.46, 10.8, chalk)
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.45
    block(x, h + 1.06, 4.6, 1.45, 1.57, 1.26, stone)
    block(x, h + 1.89, 4.6, 1.62, 0.17, 1.36, chalk)
    block(x, h - 0.34, 5.14, 0.85, 0.66, 0.85, sandstone)
    block(x, h - 0.76, 5.08, 0.57, 0.26, 0.54, chalk)
    if (Math.abs(i) >= 2) {
      block(x, h - 1.41, 5.01, 0.27, 1.53, 0.21, dark, 'trim')
      block(x, h - 2.19, 5.12, 0.65, 0.18, 0.46, sandstone)
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 19.8
    block(14 * side, -6, 0, 4.4, 34, 10, stone)
    // Stepped springers pick up the weight of the outer archivolt.
    for (const z of [-5, 5]) {
      block(12.69 * side, 3.73, z, 1.98, 13.8, 1.23, 0xd0b99a)
      block(12.69 * side, 10.81, z, 2.34, 0.4, 1.58, chalk)
      block(12.69 * side, 10.46, z, 2.12, 0.27, 1.43, sandstone)
      block(12.69 * side, 0, z, 2.4, 4.8, 1.72, 0xae956d)
      block(12.69 * side, 2.44, z, 2.47, 0.28, 1.79, sandstone)
    }
    tower(b, f(x, 0, 0), 7.5, h + (secondary ? 2 : 8), secondary ? 'open' : 'cone', software)
    standard(b, frame(f(x, h + 1, 7.91), p.heading), p.heading, 3.35, 10.6)
    // Only the drawbridge uses stays. The descent has a fixed stone deck.
    if (secondary) continue
    // The approach turrets project inward to 12 m. Keep the stay inside
    // that line and land it on a socket clear of the driving surface.
    block(10.65 * side, -1.5, 26.44, 1.25, 5.32, 1.38, stone)
    block(10.65 * side, 1.13, 26.44, 1.44, 0.26, 1.55, iron, 'trim')
    block(11.45 * side, 15, 5.18, 0.8, 0.85, 0.48, iron, 'trim')
    for (let i = 0; i < 16; i++) {
      const point = k =>
        f(
          side * (11.45 - k * 0.05 - 0.38 * sin((k * PI) / 16)),
          15 - 0.87 * k - 1.24 * sin((k * PI) / 16),
          5 + k * 1.34
        )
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
  // Weathering follows the exposed joints beneath crenellations.
  // Hold a continuous stone chart over the batter, coping and drip lines.
  for (const d of [-1.24, 1.24]) {
    const wall = (y, shade, rain) =>
      Array.from({ length: 4 * n + 1 }, (_, i) => {
        const t = i / (4 * n)
        const damp = (i % 4 === 0 ? 0.81 : 0.15) * (0.71 + 0.27 * cos(a[0] + c[2] + i * 2.33))
        return [
          ...p(t, y, d),
          t * w * 0.23,
          y * 0.23,
          shade * (1 - rain * damp),
          y < 0.81 ? 0xa79e76 : damp > 0.55 && rain > 0.3 ? 0xb1a281 : stone
        ]
      })
    b.sheet(
      [
        wall(-47, 0.35, 0),
        wall(0, 0.44, 0.5),
        wall(h * 0.32, 0.77, 0.31),
        wall(h * 0.63, 0.9, 0.24),
        wall(h * 0.85, 0.93, 0.58),
        wall(h, 0.47, 0.88)
      ],
      stone,
      'ashlar'
    )
  }
  // Cap on both faces, following the slope rather than a row of
  // level boxes. Use the same stone material as the wall beneath.
  for (const side of [-1, 1]) {
    b.sheet(
      [
        [h - 0.23, 1.23, 0.38],
        [h - 0.14, 1.41, 0.54],
        [h + 0.09, 1.41, 1],
        [h + 0.11, 1.19, 1]
      ].map(([y, d, q]) => [0, 1].map(t => [...p(t, y, side * d), t * w * 0.23, y * 0.23, q])),
      chalk,
      'ashlar'
    )
  }
  b.face([p(0, h, 1.24), p(1, h, 1.24), p(1, h, -1.24), p(0, h, -1.24)], sandstone)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    b.box(p(t, h + 0.7, 0), (w / n) * 0.57, 1.41, 2.45, stone, yaw, 'ashlar')
    if (!software || h < 2) b.box(p(t, h + 1.45, 0), (w / n) * 0.57 + 0.14, 0.16, 2.61, chalk, yaw, 'ashlar')
    if (h < 2 && i % 2 === 1) {
      b.box(p(t, h - 1, 0), 0.85, 1.94, 3.09, sandstone, yaw, 'ashlar')
      b.box(p(t, h - 0.18, 0), 1.03, 0.17, 3.24, chalk, yaw, 'ashlar')
    }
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
