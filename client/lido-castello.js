import { finishBuild } from './build-steps.js'
import { villaTiles } from './lido-town.js'
import { at, frame, tau, MID } from './lido-batch.js'

const { sin, cos, PI, min, max, hypot } = Math
const limestone = 0xf5ddbb
const travertine = 0xd6bc93
const umber = 0x8e684f
const iron = 0x293341
const slate = 0x48596a
const cream = 0xfff5d6
const gold = 0xffc452

export function masonry(b, anchor, yaw) {
  const { face, sheet, box } = b
  const f = frame(anchor, yaw)
  function band(x, y, w, h, d, paint, shade = 0.71, lod = 0) {
    box(f(x, y + h * 0.5), w, h, d, paint, yaw, 'trim', lod, shade)
  }
  // Keep the UV chart vertical on the front, ends and back, even where
  // the foot is wider than the cornice. The summit hides below the cap.
  function shaft(x, levels, paint) {
    const rings = levels.map(([y, w, d, q]) =>
      [
        [x - w / 2, -d / 2],
        [x + w / 2, -d / 2],
        [x + w / 2, d / 2],
        [x - w / 2, d / 2]
      ].map(([a, z]) => [a, y, z, q])
    )
    for (let i = 0; i < 4; i++) {
      const p = ([a, y, z, q]) => [...f(a, y, z), (i % 2 ? z : a) * 0.226, y * 0.226, q]
      sheet(
        rings.map(r => [p(r[i]), p(r[(i + 1) % 4])]),
        paint,
        'ashlar'
      )
    }
  }
  // Three distinct surfaces lock together at the spring line. The shaded
  // return is a real vault. Light passes through it from either direction.
  function arch(x, y, top, r, d, ring, segments, paint, details) {
    const n = segments
    const q = (a, depth, s = 0.75) => [
      ...f(x + r * cos(a), y + r * sin(a), depth),
      r * a * 0.226,
      depth * 0.226,
      s
    ]
    const arc = Array.from({ length: n + 1 }, (_, i) => (PI * i) / n)
    sheet(
      arc.map(a => [q(a, -d, 0.49), q(a, 0, 0.24), q(a, d, 0.57)]),
      0xcbb696,
      'ashlar'
    )
    for (const side of [-1, 1]) {
      const z = d * side
      sheet(
        arc.map(a => {
          const u = x + r * cos(a),
            v = y + r * sin(a)
          return [
            [...f(u, v, z), u * 0.226, v * 0.226, 0.64],
            [...f(u, top, z), u * 0.226, top * 0.226, 0.89]
          ]
        }),
        paint,
        'ashlar'
      )
      const lip = (a, w, h) => f(x + (r + w) * cos(a), y + (r + w) * sin(a), z + h * side)
      for (let i = 0; i < n; i++) {
        const key = i * 2 === n - 1
        const h = ring * (key ? 0.32 : 0.15)
        const w = ring * (key ? 1.22 : 1)
        const a = arc[i],
          c = arc[i + 1]
        const tint = key ? cream : [0xe0c9aa, 0xd3ba90, 0xe7d3aa, 0xe5c7a6, 0xc3af90][i % 5]
        face([lip(a, -0.03, h), lip(c, -0.03, h), lip(c, w, h), lip(a, w, h)], tint, 'trim', null, 0.74, 1)
        face(
          [lip(a, -0.03, h), lip(c, -0.03, h), lip(c, 0, -0.01), lip(a, 0, -0.01)],
          umber,
          'trim',
          null,
          0.82,
          0.53
        )
        face([lip(a, w, h), lip(c, w, h), lip(c, w, -0.01), lip(a, w, -0.01)], travertine)
        if (!details) continue
        const joint = 0.048 / r
        face(
          [
            lip(a, -0.024, h + 0.009),
            lip(a + joint, -0.024, h + 0.009),
            lip(a + joint, w, h + 0.009),
            lip(a, w, h + 0.009)
          ],
          umber,
          'trim',
          null,
          0.31,
          0.74,
          MID
        )
      }
    }
  }
  return { f, shaft, band, arch }
}

// One aqueduct crosses the climb and the return. The two arcs follow
// the same physical line between the two artificial headlands.
function aqueduct(b, track, stone, n) {
  const a = at(track, 1506),
    q = at(track, 2554)
  const yaw = Math.atan2(q[2] - a[2], q[0] - a[0])
  const pitch = hypot(q[2] - a[2], q[0] - a[0]) / 3
  const { f, band, shaft, arch } = masonry(b, [a[0], 0, a[2]], yaw)
  const paint = 0xffecdc
  const neck = 4.6,
    r = (pitch - neck) * 0.5
  const depth = 4.25
  for (let i = -1; i <= 6; i++) {
    const x = (i - 0.5) * pitch
    const offshore = i < 1 || i >= 5
    const y = offshore ? 1 : 11
    shaft(
      x,
      [
        [-2, neck + 2.7, depth + 2.8, 0.45],
        [y, neck + 1.6, depth + 1.4, 0.76],
        [23.6, neck, depth, 0.91],
        [39.7, neck, depth, 0.85]
      ],
      paint
    )
    band(x, 23.05, neck + 0.5, 0.19, depth + 0.48, umber)
    band(x, 23.24, neck + 0.89, 0.57, depth + 0.81, travertine)
    band(x, 23.81, neck + 0.66, 0.19, depth + 0.46, limestone)
    for (const side of [-1, 1]) {
      for (const dx of [-1.57, 0, 1.57]) {
        const block = (y, w, h, d, paint) =>
          b.box(f(x + dx, y, side * (depth * 0.5 + d * 0.36)), w, h, d, paint, yaw, 'trim', MID)
        block(22.77, 0.64, 0.5, 0.56, travertine)
        block(22.45, 0.48, 0.17, 0.35, umber)
      }
      if ((i + (side > 0 ? 1 : 0)) % 3 === 0) {
        const y = 24 + sin(i) * 1.5
        for (let j = 0; j < 4; j++) {
          const a = x - 1.43 + 0.8 * j
          const h = 1.74 + (j % 3) * 0.91
          n.foliage(f(a, y - h, side * (depth * 0.5 + 0.34)), 1.21, h, 4, 2, 0.77)
        }
      }
    }
    if (offshore) {
      band(x, 0.31, neck + 3.01, 1.47, depth + 3.2, 0x8e8876, 0.48)
      band(x, 1.78, neck + 3.25, 0.36, depth + 3.39, travertine)
    }
    if (i === 6) break
    arch(i * pitch, 24, 39.63, r, depth * 0.5, 1.34, 19, paint, true)
    band(i * pitch, 39.48, pitch, 0.49, depth + 0.28, umber, 0.5)
    band(i * pitch, 39.97, pitch, 0.35, depth + 0.69, limestone)
    for (let k = -1; k <= 1; k++) {
      const w = pitch / 3,
        u = i * pitch + k * w
      shaft(
        u - w * 0.5,
        [
          [40.3, 2.67, 3.83, 0.7],
          [42.17, 2.42, 3.42, 1],
          [47.33, 2.42, 3.42, 0.88]
        ],
        paint
      )
      arch(u, 42.17, 47.33, (w - 2.42) * 0.5, 1.71, 0.69, 9, paint, false)
      band(u - w * 0.5, 41.84, 2.78, 0.33, 3.81, travertine)
    }
    band(i * pitch, 47.32, pitch, 0.32, 3.88, travertine)
    band(i * pitch, 47.64, pitch, 1.38, 3.54, 0xd9c29c, 0.51)
    band(i * pitch, 49.02, pitch, 0.3, 3.84, limestone)
  }
  shaft(
    5.5 * pitch,
    [
      [40.3, 2.67, 3.83, 0.7],
      [42.17, 2.42, 3.42, 1],
      [47.33, 2.42, 3.42, 0.88]
    ],
    paint
  )
  for (const i of [-1.5, 5.5]) {
    const sign = i < 0 ? -1 : 1
    const x = i * pitch + sign * 5.29
    shaft(
      x,
      [
        [0, 12.8, 14.8, 0.33],
        [38, 9.9, 11.8, 0.96],
        [49.48, 9.9, 11.8, 0.87]
      ],
      paint
    )
    band(x, 48.6, 10.37, 0.56, 12.51, travertine)
    band(x, 49.24, 10.78, 0.57, 12.8, limestone)
    for (let k = 0; k < 6; k++) {
      const angle = yaw + (k % 2) * PI * 0.5
      b.box(f(x + sign * 4.8, 22.8 + k * 4.4, -2.8 + 1.4 * (k % 4)), 0.57, 1.26, 0.56, iron, angle)
    }
    const o = f(x, -1)
    stone.stack(o, yaw, 15.4, 14, 31, 'crag')
    for (const k of [-1, 1]) {
      const p = f(x + sign * 8.7, -1, k * 9.7)
      const top = stone.stack(p, yaw, 13.4, 10.2, 23 - 7 * k, 'fault')
      n.foliage(top, 3.7, 5.6, 0, 3, 0.77)
    }
  }
}

// A swallowtail with stitched gold edging and the eight-point wind rose.
// Keep it above eye height. Only the folds, ties and border catch sun.
function gonfalon(b, p, yaw, w, h, paint) {
  const f = frame(p, yaw)
  b.beam(f(-w * 0.66, 0.07), f(w * 0.66, 0.07), 0.087, 0.087, iron, 6)
  for (const sign of [-1, 1])
    b.beam(f(w * 0.42 * sign, 0.09), f(w * 0.42 * sign, 0.09, -0.81), 0.086, 0.083, iron, 5)
  // Sew the applique on a flat centre panel. Wrinkles start at its
  // outer seams, so the points cannot disappear inside a crease.
  const fold = (u, v, z = 0) => {
    const crease = min(1, max(0, Math.abs(u) * 12 - 4.61, Math.abs(v - 0.43) * 6 - 1.15))
    return f(w * u, -h * v, w * crease * (0.082 * v ** 2 + 0.031 * sin(u * 16 - v * 4.7)) + z)
  }
  const tip = u => 0.957 + 0.073 * min(1, Math.abs(u) * 3.5)
  const vs = [0, 0.13, 0.26, 0.43, 0.59, 0.78, 0.9, 1]
  const us = [-0.5, -0.46, -0.427, -0.38, -0.28, -0.18, -0.09, 0, 0.09, 0.18, 0.28, 0.38, 0.427, 0.46, 0.5]
  const rows = vs.map(v => us.map(u => [...fold(u, v * tip(u)), u, v, 0.86 + 0.139 * cos(u * 16 - v * 4.7)]))
  b.sheet(rows, paint, 'enamel')
  for (const i of [1, us.length - 3]) {
    const edge = vs.map(v => [i, i + 1].map(j => [...fold(us[j], v * tip(us[j]), 0.014), j, v]))
    b.sheet(edge, 0xffdb7f, 'enamel')
  }
  const badge = (a, r) => fold(sin(a) * r, 0.412 + (cos(a) * r * w) / h, 0.019)
  for (let k = 0; k < 8; k++) {
    const a = (tau * k) / 8
    const point = badge(a, k % 2 ? 0.24 : 0.374)
    b.face([badge(0, 0), badge(a - 0.39, 0.12), point], 0xffc452, 'enamel')
    b.face([badge(0, 0), point, badge(a + 0.39, 0.12)], cream, 'enamel')
  }
}

function keep(b, p, yaw, r, h, foundation, paint, flag) {
  const { sheet, face, beam } = b
  const f = frame(p, yaw)
  const segments = 32
  const pt = (a, y, radius) => f(radius * sin(a), y, radius * cos(a))
  const shell = (rows, colour, material = 'trim') => {
    const count = Math.round((tau * r) / 4.8)
    sheet(
      rows.map(([y, rad, q = 1]) =>
        Array.from({ length: segments + 1 }, (_, j) => [
          ...pt((tau * j) / segments, y, rad),
          (j * count) / segments,
          y / 4.8,
          q
        ])
      ),
      colour,
      material
    )
  }
  const lip = h - 3.98
  shell(
    [
      [-foundation, r + 1.78, 0.32],
      [-2.94, r + 1.47, 0.55],
      [2.75, r + 0.11, 0.83],
      [3.04, r, 0.67],
      [lip, r, 0.92]
    ],
    paint,
    'ashlar'
  )
  shell(
    [
      [2.64, r + 0.13, 0.41],
      [2.78, r + 0.57, 0.71],
      [3.15, r + 0.51],
      [3.29, r]
    ],
    travertine
  )
  // Battered, stepped skirt catches the sun below road height.
  shell(
    [
      [-8.42, r + 1.46, 0.44],
      [-7.81, r + 1.93, 0.61],
      [-6.94, r + 1.95, 0.85],
      [-6.67, r + 1.46, 0.79]
    ],
    travertine
  )
  shell(
    [
      [-2.87, r + 1.43, 0.47],
      [-2.25, r + 1.63, 0.71],
      [-1.69, r + 1.47, 0.95],
      [-1.37, r + 1.13, 0.75]
    ],
    limestone
  )
  // Deep eaves sit on radial corbels, with a narrow shadow line beneath.
  shell(
    [
      [lip - 0.59, r - 0.04, 0.53],
      [lip - 0.23, r + 0.48, 0.77],
      [lip + 0.05, r + 0.48, 0.43],
      [lip + 0.05, r + 0.94, 0.48],
      [lip + 0.45, r + 1.18, 0.31],
      [lip + 1.32, r + 1.18, 0.79],
      [lip + 1.47, r + 1.42, 0.89]
    ],
    umber
  )
  shell(
    [
      [lip + 1.46, r + 1.38, 0.73],
      [lip + 1.69, r + 1.48],
      [lip + 1.87, r + 1.45],
      [lip + 1.92, r + 1.32]
    ],
    limestone
  )
  shell(
    [
      [lip + 1.87, r + 1.34, 0.6],
      [h - 1.15, r + 1.34, 0.88]
    ],
    paint,
    'ashlar'
  )
  shell(
    [
      [h - 1.22, r + 1.4, 0.72],
      [h - 1.1, r + 1.41],
      [h - 1.1, 0]
    ],
    travertine
  )
  const edge = (a, span, depth, bottom, top, paint, kind = 'trim', detail = 0) => {
    const panel = frame(pt(a, 0, r + depth), yaw - a)
    const sample = (x, y, d = 0) => panel(x, y, d)
    const points = [sample(-span, bottom), sample(span, bottom), sample(span, top), sample(-span, top)]
    face(points, paint, kind, null, 0.52, 1, detail)
  }
  for (let i = 0; i < segments; i++) {
    const a = (tau * (i + 0.5)) / segments
    const E = (rise, width, y) => pt(a + (width * tau) / segments, y, r + rise)
    for (const sign of [-1, 1]) {
      face(
        [
          E(0.22, sign * 0.2, lip - 0.74),
          E(0.39, sign * 0.2, lip - 0.74),
          E(1.45, sign * 0.2, lip + 1.52),
          E(0.22, sign * 0.2, lip + 1.52)
        ],
        travertine,
        'trim',
        null,
        0.39,
        0.87,
        MID
      )
    }
    face(
      [
        E(0.39, -0.2, lip - 0.74),
        E(0.39, 0.2, lip - 0.74),
        E(1.45, 0.2, lip + 1.52),
        E(1.45, -0.2, lip + 1.52)
      ],
      limestone,
      'trim',
      null,
      0.59,
      1,
      MID
    )
    if (i % 2 === 0) {
      const wall = t => pt(a + (t * tau) / segments, h - 1.1, r + 1.41)
      const merlon = t => pt(a + (t * tau) / segments, h + 0.21, r + 1.38)
      const inner = t => pt(a + (t * tau) / segments, h + 0.21, r + 0.45)
      face(
        [wall(-0.59), wall(0.59), merlon(0.59), merlon(-0.59)],
        paint,
        'ashlar',
        [0, 0, 0.58, 0.26],
        0.79,
        1
      )
      face([merlon(-0.59), merlon(0.59), inner(0.59), inner(-0.59)], limestone)
      for (const t of [-0.59, 0.59])
        face([wall(t), pt(a + (t * tau) / segments, h - 1.1, r + 0.45), inner(t), merlon(t)], travertine)
      face(
        [
          pt(a - (0.59 * tau) / segments, h - 1.1, r + 0.45),
          pt(a + (0.59 * tau) / segments, h - 1.1, r + 0.45),
          inner(0.59),
          inner(-0.59)
        ],
        umber
      )
    }
    // Recessed slits and lipped sills face the approaches.
    if (i % 4 !== 1) continue
    for (let y = 7.4; y < lip - 3; y += 5.7) {
      if (y < 13 && i % 8 !== 1) continue
      const pointed = y > lip - 8
      const width = pointed ? 0.63 : 0.33
      edge(a, width + 0.19, 0.04, y - 0.25, y + 2.21, travertine)
      edge(a, width, 0.063, y - 0.09, y + 2.11, 0x161918)
      edge(
        a,
        width - 0.11,
        0.072,
        y + 0.09,
        y + 1.98,
        i % 8 === 1 ? 0xbb7b41 : slate,
        i % 8 === 1 ? 'enamel' : 'trim'
      )
      edge(a, 0.043, 0.082, y, y + 2.12, iron, 'trim', MID)
      b.box(pt(a, y - 0.21, r + 0.08), width * 2 + 0.54, 0.21, 0.4, limestone, yaw - a, 'trim', MID)
      b.box(pt(a, y + 2.23, r + 0.061), width * 2 + 0.45, 0.16, 0.32, limestone, yaw - a, 'trim', MID)
    }
  }
  gonfalon(b, f(0, lip - 0.67, r + 0.51), yaw, 3.91, 10.61, flag)
  const mast = f(r * 0.52, h - 1.17, -r * 0.074)
  const tip = frame(mast, yaw + 0.6)
  beam(mast, tip(0, 6.6), 0.11, 0.055, iron, 6)
  const fly = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8,
      z = 0.47 * sin(8 * t) + 0.49 * t
    const y = 5.54 - 0.68 * t
    return [
      [...tip(4.6 * t, y - 0.96 * (1 - t), z), t, 0, 0.7],
      [...tip(4.6 * t, y + 0.96 * (1 - t), z), t, 1]
    ]
  })
  sheet(fly, flag)
}

function wallTop(b, f, yaw, x0, x1, y, d, high) {
  const count = Math.round((x1 - x0) / 3.28)
  const w = (x1 - x0) / count
  b.box(f((x1 + x0) * 0.5, y - 0.41), x1 - x0, 0.66, d * 2 + 0.39, limestone, yaw)
  b.box(f((x1 + x0) * 0.5, y - 0.59), x1 - x0, 0.11, d * 2 + 0.43, 0xe2af68, yaw, 'enamel')
  for (const sign of [-1, 1]) {
    const z = d * sign
    for (let i = 0; i < count; i++) {
      const x = x0 + w * (i + 0.5)
      b.box(f(x, y + 0.68, z - sign * 0.38), w * 0.59, 1.65, 0.85, travertine, yaw)
      b.box(f(x, y + 1.5, z - sign * 0.38), w * 0.66, 0.19, 0.98, limestone, yaw, 'trim', MID)
      if (!high) continue
      b.box(f(x, y - 0.96, z + sign * 0.24), w * 0.21, 1, 0.55, umber, yaw, 'trim', MID)
      b.box(f(x, y - 0.74, z + sign * 0.31), w * 0.29, 0.57, 0.68, travertine, yaw, 'trim', MID)
    }
  }
}

// A tiled clock turret marks the summit. Slender coupled columns keep
// the dial free of the rectangular blocks along the top of the curtain.
function clockGate(b, p, yaw, d, n) {
  const { f, shaft, band } = masonry(b, p, yaw)
  shaft(
    0,
    [
      [22.11, 8.14, 7.54, 0.46],
      [22.47, 8.14, 7.54, 0.87],
      [29.6, 7.89, 7.3, 0.89]
    ],
    0xf9ca98
  )
  band(0, 22.15, 8.88, 0.48, 8.41, limestone)
  band(0, 28.9, 8.41, 0.51, 7.93, travertine)
  band(0, 29.41, 8.97, 0.24, 8.29, cream)
  band(0, 29.65, 9.21, 0.15, 8.76, umber)
  for (const sign of [-1, 1]) {
    const panel = (x, y, z = 0) => f(x, y, z * sign)
    const circle = (r, z) =>
      Array.from({ length: 24 }, (_, i) => panel(r * sin((tau * i) / 24), 25.68 + r * cos((tau * i) / 24), z))
    b.face(circle(2.98, 3.99), cream)
    b.face(circle(2.71, 4.06), 0xb98639)
    const side = frame(f(0, 25.68, 4.17 * sign), yaw + (sign < 0 ? PI : 0))
    b.face(
      [side(-2.54, -2.54), side(2.54, -2.54), side(2.54, 2.54), side(-2.54, 2.54)],
      cream,
      'walls',
      villaTiles[59]
    )
    for (const k of [-1, 1]) {
      const x = k * 3.58
      b.beam(panel(x, 22.31, 3.89), panel(x, 28.99, 3.77), 0.35, 0.27, cream, 9)
      for (const y of [22.73, 28.84]) {
        b.box(panel(x, y, 3.87), 0.86, 0.46, 0.82, travertine, yaw)
        b.box(panel(x, y + 0.24, 3.87), 0.89, 0.14, 0.86, cream, yaw)
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const angle = yaw + i * PI * 0.5
    const side = frame(p, angle)
    const lower = i % 2 ? 4.51 : 4.81,
      z = i % 2 ? 4.81 : 4.51
    const a = side(-lower, 29.73, z),
      c = side(lower, 29.73, z),
      top = side(0, 33.38)
    b.face([a, c, top], 0xffad71, 'roof', [0, 0, 3, 0, 1.5, 2], 0.91, 1)
    b.beam(a, top, 0.17, 0.11, 0xd49955, 7)
    b.beam(a, c, 0.146, 0.15, 0x964934, 5)
  }
  b.beam(f(0, 33.24), f(0, 34.29), 0.59, 0.18, 0xb79857, 9)
  b.beam(f(0, 34.28), f(0, 35.11), 0.23, 0.047, gold, 7)
  // Wind rose in a carved cartouche. Match the motif on the cloth.
  const medallion = (a, r, z) => f(r * sin(a), 21.79 + r * cos(a), d + z)
  const disk = (r, z) => Array.from({ length: 18 }, (_, i) => medallion((tau * i) / 18, r, z))
  b.face(disk(2.06, 0.86), limestone)
  b.face(disk(1.77, 0.94), 0x217e8e, 'enamel')
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8
    const tip = medallion(a, i % 2 ? 1.11 : 1.59, 1.01)
    b.face([medallion(0, 0, 0.99), medallion(a - 0.39, 0.57, 1), tip], gold, 'enamel')
    b.face([medallion(0, 0, 0.99), tip, medallion(a + 0.39, 0.57, 1)], cream, 'enamel')
  }
  for (const sign of [-1, 1]) {
    const p = f(sign * 7.5, 21.04, d + 0.49)
    b.box(p, 10.93, 1.23, 0.82, travertine, yaw)
    b.box(f(sign * 7.5, 21.74, d + 0.52), 11.48, 0.31, 0.99, cream, yaw)
    for (let j = 0; j < 5; j++) {
      const x = sign * (3.52 + j * 1.99)
      const points = (u, v) => f(x + u, 21.06 + v, d + 0.939)
      b.face(
        [points(-0.91, -0.41), points(0.91, -0.41), points(0.91, 0.41), points(-0.91, 0.41)],
        0xffceb1,
        'walls',
        villaTiles[58]
      )
      if (j > 2) n.foliage(f(x, 17.92 - j * 0.13, d + 0.71), 1.93, 3.95, 12, 3, 0.92)
    }
  }
}

function gate(b, track, stone, n, s, lower) {
  const p = at(track, s),
    yaw = track.sample(s).heading
  const { f, arch, shaft, band } = masonry(b, p, yaw)
  const span = lower ? 11.54 : 11.85
  const spring = lower ? 6.8 : 6.56
  const top = lower ? 21.5 : 22.46
  const depth = lower ? 5.83 : 6.76
  const face = lower ? 0xffe3bc : 0xf9d4ad
  arch(0, spring, top, span, depth, 1.61, 23, face, true)
  function side(lo, hi) {
    shaft(
      (lo + hi) * 0.5,
      [
        [-p[1] - 1, hi - lo, 2 * depth, 0.45],
        [0.23, hi - lo, 2 * depth, 0.57],
        [spring, hi - lo, 2 * depth, 0.81],
        [top, hi - lo, 2 * depth, 0.97]
      ],
      face
    )
    for (const [h, d, l, paint] of [
      [0.08, 0.46, 1.25, umber],
      [spring - 0.53, 0.83, 0.77, limestone],
      [spring + 0.21, 0.54, 0.27, travertine]
    ]) {
      band((lo + hi) * 0.5, h, hi - lo + d, l, depth * 2 + d, paint)
    }
  }
  const flag = lower ? 0x21b3bf : 0xe74a20
  const left = -21.55,
    right = lower ? 36.83 : 21.72
  side(left, -span)
  side(span, lower ? 16.12 : right)
  if (lower) {
    side(27.42, right)
    arch(21.77, 10.93, top, 5.65, depth, 0.87, 17, face, true)
    // Tie the smaller arch into the common central pier.
    band(21.77, 18.62, 10.74, 0.41, depth * 2 + 0.7, travertine)
    gonfalon(b, f(13.83, 18.29, depth + 0.41), yaw, 2.72, 8.49, flag)
  }
  function jamb(x, side, spring, rise) {
    const k = side
    for (const sign of [-1, 1]) {
      const stone = (y, w, h, d, col, move = 0.36) =>
        b.box(f(x + k * move, y, sign * (depth + d * 0.05)), w, h, d, col, yaw, 'trim', MID)
      const count = 10
      const ht = (spring - rise - 0.5) / count
      for (let i = 0; i < count; i++)
        stone(
          rise + (i + 0.5) * ht,
          1.11 + (i % 2) * 0.42,
          ht - 0.034,
          0.46,
          i % 3 === 0 ? 0xf2d6b0 : 0xe4c29a,
          0.04 + 0.54 + (i % 2) * 0.21
        )
      stone(spring - 0.88, 1.76, 0.22, 0.79, umber, 0.75)
      stone(spring - 0.67, 1.89, 0.26, 0.92, travertine, 0.75)
      stone(spring - 0.31, 2.31, 0.49, 1.21, limestone, 0.75)
      stone(spring + 0.13, 1.97, 0.44, 1.08, cream, 0.75)
      stone(spring + 0.44, 1.74, 0.19, 0.79, travertine, 0.75)
      stone(spring + 0.56, 1.58, 0.1, 0.68, umber, 0.75)
    }
    for (const z of [-0.57, 0.57]) {
      const arm = (x2, y) => f(x - k * x2, y, depth * z)
      b.beam(arm(0, spring - 1.55), arm(0.36, spring - 1.02), 0.064, 0.052, iron, 6)
      b.beam(arm(0, spring - 1.03), arm(0.55, spring - 1.03), 0.088, 0.059, iron, 6)
      const pole = (a, b, r, t, col, m = 'trim') =>
        bld(arm(0.39, spring - a), arm(0.39, spring - b), r, t, col, m)
      const bld = (p, q, r, t, col, mat) => b.beam(p, q, r, t, col, 8, mat)
      pole(1.09, 1.23, 0.08, 0.28, iron)
      pole(1.23, 1.72, 0.22, 0.14, 0xff9833, 'enamel')
      pole(1.72, 1.86, 0.18, 0.07, iron)
    }
  }
  jamb(-span, -1, spring, -1)
  jamb(span, 1, spring, -1)
  if (lower) {
    jamb(16.12, -1, 10.93, 2.15)
    jamb(27.42, 1, 10.93, 2.15)
  }
  wallTop(b, f, yaw, left, right, top, depth, true)
  if (!lower) clockGate(b, p, yaw, depth, n)
  for (const [x, scale, flagColour] of [
    [left, 1, flag],
    [right, 0.96, 0x1099b8]
  ]) {
    const base = f(x, 0)
    keep(
      b,
      base,
      yaw,
      8.84 * scale,
      lower ? (x < 0 ? 27.27 : 33.09) : x < 0 ? 33.8 : 39.04,
      p[1] + 1.61,
      face,
      flagColour
    )
  }
  for (const z of [-1, 1]) {
    const x = left - 6.5
    const shelf = f(x - 3.2, -p[1] - 0.83, z * 6.74)
    const crown = stone.stack(shelf, yaw, 11.6, 13.93, (p[1] + 1.4) * 0.71, 'fault')
    n.foliage(crown, 2.88, 3.55, 0, 3, 0.67)
    if (z === 1 && !lower) {
      const ledge = stone.stack(f(left - 5.57, -p[1] - 0.67, 10.77), yaw, 8.29, 8.5, p[1] + 0.54, 'fault')
      n.foliage(ledge, 3.87, 4.03, 0, 3, 0.74)
      n.foliage(f(left - 2, 0.2, 13.6), 3.39, 2.83, 4, 3, 0.8)
    }
    for (let k = 0; k < 3; k++) {
      const point = f(x - 9.2 - k * 5.71, -p[1] - 1, z * (10.6 + k * 4.71))
      stone.stack(point, yaw, 11.33, 11.51, p[1] * (0.78 - k * 0.22), 'fault')
    }
  }
}

// The two gatehouses share a curtain running along the ridge, high
// above the descent. Stagger towers to preserve the turn at each end.
function ramparts(b, track) {
  const top = at(track, 1834),
    portal = at(track, 2059)
  const a = frame(top, track.sample(1834).heading)
  const c = frame(portal, track.sample(2059).heading)
  const turn = a(26, 0, -40),
    spur = a(58, 0, -68),
    outer = c(37, 0)
  function run(p, q, h, yaw, step) {
    const angle = Math.atan2(q[2] - p[2], q[0] - p[0]),
      w = hypot(q[2] - p[2], q[0] - p[0])
    const { f, band, shaft } = masonry(b, [p[0], 0, p[2]], angle)
    const paint = 0xebc09b
    const d = 2.69
    shaft(
      w * 0.5,
      [
        [11, w, d * 2 + 1.74, 0.48],
        [h - 12, w, d * 2, 0.91],
        [h - 0.5, w, d * 2, 0.92]
      ],
      paint
    )
    band(w * 0.5, h - 12, w, 0.56, d * 2 + 0.38, travertine)
    wallTop(b, f, angle, 0, w, h, d, false)
    if (step) {
      const p = step === 1 ? 0xb03129 : 0x127795
      keep(b, f(w, 42), yaw, step === 1 ? 7.62 : 8.3, h - 42 + 8, 29, 0xf8dfb9, p)
    }
    for (let i = 8; i < w - 6; i += 4.45) {
      for (const sign of [-1, 1]) {
        const panel = frame(f(i, h - 6, sign * d), angle)
        b.face(
          [
            panel(-0.41, 0, sign * 0.022),
            panel(0.41, 0, sign * 0.022),
            panel(0.41, 2, sign * 0.022),
            panel(-0.41, 2, sign * 0.022)
          ],
          slate
        )
        b.box(panel(0, 2.11), 1.27, 0.25, 0.65, cream, angle, 'trim', MID)
        b.box(panel(0, -0.11), 1.3, 0.21, 0.71, limestone, angle, 'trim', MID)
      }
    }
  }
  const yaw = track.sample(1834).heading - 1.3
  run(a(21, 0), turn, 76, yaw, 1)
  run(turn, spur, 68, yaw, 2)
  run(spur, outer, 56, yaw, 0)
}

export function castello(b, track, stone, n) {
  return finishBuild(castelloSteps(b, track, stone, n))
}

export function* castelloSteps(b, track, stone, n) {
  aqueduct(b, track, stone, n)
  yield
  gate(b, track, stone, n, 1834, false)
  yield
  gate(b, track, stone, n, 2059, true)
  yield
  ramparts(b, track)
}
