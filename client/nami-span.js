import { at, frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'
import { saluteBrackets } from './nami-salute.js'

const { PI, sin, cos, abs } = Math
const verdigris = 0x446380,
  ocean = 0x17243c,
  rust = 0x974327,
  vermilion = 0xd74927,
  brass = 0xed8c41
const cream = 0xffe5ad,
  peach = 0xff9b4f,
  red = 0xff491f,
  silk = 0xe2f7ff,
  violet = 0xad76ff,
  periwinkle = 0x7a9dff
const bearing = 14.3
const lamps = [0x788aff, 0x987bff, 0xbb75fa, 0xf376ce, 0xff8576, 0xffb24e, 0xffed99]
const from = 1834,
  towerA = 1932,
  towerB = 2192,
  to = 2292

// Unlike the rhombus-shaped stays near the grid, the south crossing
// suspends its deck from vertical hangers beneath two sweeping cables.
function tower(b, track, station, bounce) {
  const { box, face, beam, cable, halo, reflect, panel, drum } = b
  const origin = track.sample(station)
  const h = origin.heading
  const f = frame([origin.x, origin.y, origin.z], h)
  const floor = -origin.y
  const towerLight = station === towerA ? peach : 0xff9963
  for (const side of [-1, 1]) {
    const p = (u, y, z = 0) => f((bearing + u) * side, y, z)
    box(p(0, floor + 1.31), 12.37, 4.11, 20.43, ocean, h)
    box(p(0, floor + 3.42), 11.21, 0.34, 19.29, verdigris, h)
    box(p(0, floor + 4.14), 9.16, 1.19, 17.25, 0x56718c, h)
    box(p(0, floor + 4.8), 8.51, 0.19, 17, periwinkle, h, 'flat', 1.28)
    // Tapered columns splay into a pair of wide caissons at sea level.
    const section = (y, w, d) => [p(-w, y, -d), p(w, y, -d), p(w, y, d), p(-w, y, d)]
    const rows = [
      [floor + 4.83, 3.66, 6.17],
      [-6.4, 2.47, 3.95],
      [7.1, 2.34, 3.85],
      [18.4, 1.94, 3.12],
      [50, 1.64, 2.94],
      [56.8, 1.61, 2.82]
    ]
    for (let j = 1; j < rows.length; j++) {
      const [a, w, d] = rows[j - 1],
        [e, q, t] = rows[j]
      b.join(
        section(a, w, d),
        section(e, q, t),
        j === 1 ? verdigris : j < 4 ? vermilion : brass,
        'steel',
        0.64
      )
      for (const s of [-1, 1]) {
        const shade = j === 1 ? periwinkle : j === 2 ? red : j === 3 ? towerLight : cream
        const moulding = (x, y, z) => [
          p(w * x, a, d * z),
          p(w * y, a, d * z),
          p(q * y, e, t * z),
          p(q * x, e, t * z)
        ]
        face(moulding(-0.84, 0.84, s * 1.005), shade, 'flat', undefined, 0.39, j === 1 ? 0.73 : 1.23)
        for (const k of [-1, 1]) {
          const a0 = p(w * k * 0.89, a, d * s * 1.03),
            a1 = p(q * k * 0.89, e, t * s * 1.03)
          beam(a0, a1, 0.33, rust, 'steel', 0.34, 1, false)
          if (s === 1)
            cable(
              p(w * k * 0.89, a, d + 0.33),
              p(q * k * 0.89, e, t + 0.33),
              0.18,
              j === 1 ? silk : cream,
              'flat',
              1.63
            )
        }
        // Recessed strips on the side faces remain readable after passing.
        face(
          [
            p(s * w * 1.007, a, -d * 0.68),
            p(s * w * 1.007, a, d * 0.68),
            p(s * q * 1.007, e, t * 0.68),
            p(s * q * 1.007, e, -t * 0.68)
          ],
          shade,
          'flat',
          undefined,
          0.51,
          0.89
        )
      }
    }
    for (let j = 1; j < rows.length; j++) {
      const [y, w, d] = rows[j]
      box(p(0, y), w * 2 + 0.71, 0.79, d * 2 + 0.72, rust, h)
      box(p(0, y + 0.39), w * 2 + 0.49, 0.21, d * 2 + 0.53, j === 1 ? violet : cream, h, 'flat', 1.39)
      if (j >= 2) for (const z of [-d, d]) box(p(0, y + 0.94, z), 2.69, 0.47, 0.71, brass, h)
    }
    for (const y of [1.41, 3.62, 5.51]) {
      box(p(0, y), 5.26, 0.49, 8.02, rust, h)
      box(p(0, y + 0.23), 5.21, 0.15, 8.11, peach, h, 'flat', 2.27)
    }
    for (const z of [-1.73, 0, 1.73]) {
      beam(p(-1.23, -3.02, z), f(side * 4.61, -13.42, z), 1.72, rust, 'steel', 1.48)
      beam(p(-0.13, -10.31, z), f(side * 0.1, -6.8, z), 1.38, verdigris, 'steel', 0.98)
    }
    box(p(0, 57.69), 3.31, 1.12, 6.14, brass, h)
    box(p(0, 58.46), 3.14, 0.47, 5.63, cream, h, 'flat', 2.14)
    drum(p(0, 58.64), 0.21, 2.19, 0.21, verdigris, 8)
    drum(p(0, 60.76), 0.47, 0.68, 0.41, red, 8, 'pulse1', 3.12)
    halo(p(0, 61.1, 0.41), 13, 13, red, h, 1.23)
    for (const [y, w, gain] of [
      [5.51, 18, 0.88],
      [19.6, 29, 0.53],
      [45.9, 22, 0.44]
    ])
      halo(p(0, y, 4.42), w, w, towerLight, h, gain)
    halo(p(0, floor + 5.51, 8.6), 22, 19, periwinkle, h, 1.23)
    reflect(p(0, floor + 0.061, 9.8), 18, 36, red, h, 0.78)
    reflect(p(0, floor + 0.064, -10.5), 21, 36, periwinkle, h + PI, 0.71)
    for (const s of [-1, 1]) {
      const end = h - side * s * PI * 0.5
      reflect(p(6.3 * s, floor + 0.07), 24, 39, peach, end, 0.93)
      halo(p(6.47 * s, floor + 4.42), 15, 24, violet, end, 0.74)
    }
    // Relief stitching on the tower, service hatches and a cool rim
    // tracing the second arch on the climbing side of the crest.
    const far = station === towerB
    for (const [y, u, depth, width] of [
      [1.3, 6.06, 4.06, 2.25],
      [7.69, 17.94, 3.93, 2.16],
      [19.31, 49.62, 3.16, 1.84]
    ]) {
      const n = y > 18 ? 11 : y > 6 ? 5 : 3
      for (let i = 1; i < n; i++) {
        const t = i / n,
          v = y + (u - y) * t,
          z = depth - (y > 18 ? 0.19 : y > 6 ? 0.63 : 0.08) * t
        box(p(0, v, z), width * 1.43, 0.089, 0.09, y > 18 ? brass : rust, h)
      }
      if (far) {
        const end = depth - (y > 18 ? 0.2 : y > 6 ? 0.66 : 0.12)
        cable(p(0, y, depth + 0.01), p(0, u, end + 0.01), 0.41, 0xffb237, 'flat', 3.4)
        halo(p(0, u - 0.91, end + 0.31), 11, 24, 0xff821f, h, 0.92)
      }
    }
    box(p(-2.34, 2.69, 1.23), 0.21, 2.44, 1.87, ocean, h)
    for (const z of [0.54, 1.94]) box(p(-2.48, 2.69, z), 0.13, 2.11, 0.24, brass, h)
    for (const y of [2.06, 2.41, 2.76, 3.11]) box(p(-2.49, y, 1.19), 0.11, 0.14, 1.16, verdigris, h)
    bounce(p(-2.42, 5.56, 2.46), peach, 2.71, 1.74)
    bounce(p(-2.42, 15.58, 2.44), towerLight, 3.51, 1.86)
  }
  box(f(0, -8.6, 0), 29, 7.12, 5.26, verdigris, h)
  box(f(0, -12.1, 0), 29.19, 0.48, 5.41, periwinkle, h, 'flat', 1.17)
  // A broad curved header, open nearly to the saddle. Brushed panels,
  // inset edging and pin lights follow the same curve in depth.
  const curve = (i, drop = 0, z = 0) => {
    const a = (i / 28 - 0.5) * PI
    return f(12.81 * sin(a), 27.67 + 19.39 * cos(a) + drop, z)
  }
  for (let j = 0; j < 28; j++) {
    const a = (y, z) => curve(j, y, z),
      e = (y, z) => curve(j + 1, y, z)
    for (const z of [-2.51, 2.51]) {
      face([a(0, z), e(0, z), e(4.27, z), a(4.27, z)], j % 2 ? rust : vermilion)
      const l = z * 1.01
      face([a(0.27, l), e(0.27, l), e(1.94, l), a(1.94, l)], peach, 'flat', undefined, 0.68, 1.49)
      cable(a(2.51, l), e(2.51, l), 0.26, cream, 'flat', 1.94)
      if (station === towerB && z > 0) {
        cable(a(3.72, l), e(3.72, l), 0.56, 0xffa54e, 'flat', 3.3)
        if (j % 4 === 2) halo(a(3.54, l + 0.17), 15, 14, peach, h, 0.68)
      }
      cable(a(0.16, l), e(0.16, l), 0.21, cream, 'flat', 2.42)
      if (z > 0) {
        const x = 12.81 * sin((j / 28 - 0.5) * PI)
        beam(a(2.61, l), f(x, 55, z), 0.44, brass, 'steel', 0.39, 1, false)
      }
    }
    for (const y of [0, 4.27])
      face([a(y, -2.53), e(y, -2.53), e(y, 2.53), a(y, 2.53)], y === 0 ? brass : rust)
    cable(a(0.09, -2.51), a(0.09, 2.51), 0.27, towerLight, 'flat', 1.57)
  }
  box(f(0, 54.08, 0), 28.33, 4.28, 5.04, vermilion, h)
  for (const sign of [-1, 1]) {
    box(f(0, 54.41, 2.59 * sign), 28.49, 2.84, 0.17, peach, h, 'flat', 1.48)
    box(f(0, 55.6, 2.71 * sign), 28.54, 0.24, 0.27, cream, h, 'flat', 2.31)
  }
  for (let i = -6; i <= 6; i++) box(f(i * 1.76, 54.11, 2.75), 0.12, 3.51, 0.24, rust, h)
  if (station === towerA) {
    for (const z of [-0.56, 0.56]) {
      box(f(0, 16.64, z), 26.93, 0.62, 0.68, rust, h)
      box(f(0, 20.56, z), 26.43, 0.47, 0.66, brass, h)
    }
    for (let j = 0; j < 16; j++) {
      const x = (j - 8) * 1.61
      beam(
        f(x, j % 2 ? 16.72 : 20.43, 0.61),
        f(x + 1.61, j % 2 ? 20.43 : 16.72, 0.61),
        0.28,
        brass,
        'steel',
        0.23
      )
    }
    box(f(0, 18.62, 0.89), 16.2, 4.47, 0.56, ocean, h)
    panel(f(0, 18.62, 1.21), 15.96, 4.29, h, 'signs', signUV('hibana'), 0xfff4e8, 1.28)
    halo(f(0, 18.93, 1.63), 27, 14, red, h, 0.34)
    bounce(f(0, 18.26, 2.07), peach, 3.54, 1.21)
  }
}

function anchorage(b, track, s, side) {
  const { box, beam, halo, reflect } = b
  const { x, y, z, heading: h } = track.sample(s)
  const f = frame([x, y, z], h)
  const p = (u, v, w = 0) => f(side * (12.62 + u), v, w)
  box(p(0, -y + 1.45), 10.12, 4.1, 16.61, ocean, h)
  box(p(0, -y + 3.68), 9.41, 0.55, 15.81, verdigris, h)
  box(p(0, 2 - y * 0.5), 5.21, y - 3.59, 9.02, verdigris, h)
  box(p(0, -0.33), 5.82, 2.16, 12.41, ocean, h)
  box(p(0, 0.81), 5.72, 0.27, 12.27, periwinkle, h, 'flat', 1.39)
  box(p(0, 1.77), 4.69, 1.71, 10.13, verdigris, h)
  const sign = s === from ? 1 : -1
  beam(p(0, 1, 4.76 * sign), p(0, 4, -3.01 * sign), 3.61, ocean, 'steel', 1.93)
  // Steel shoe, clamp plates and the cheeks of the cable anchorage.
  const shoe = p(0, 4.13, -2.92 * sign)
  box(shoe, 1.94, 0.94, 2.76, brass, h)
  for (const u of [-1, 1]) {
    const a = p(u * 1.89, 1.36, 4.62 * sign),
      e = p(u * 1.89, 4.36, -3.06 * sign)
    beam(a, e, 0.26, brass, 'steel', 0.51)
    beam(p(u * 1.83, 1.17, 4.79 * sign), p(u * 1.83, 3.92, -3.01 * sign), 0.17, peach, 'flat', 0.19, 1.69)
    beam(p(u * 0.49, 2.37, 4.18 * sign), p(u * 0.49, 5.12, -3.29 * sign), 0.34, verdigris, 'steel', 0.51)
    box(p(0, u * 0.38 + 1.73, 5.2), 4.51, 0.22, 0.23, brass, h)
    box(p(0, u * 0.38 + 1.72, 5.32), 4.24, 0.089, 0.081, peach, h, 'flat', 1.58)
    box(p(u * 1.99, 1.81, 5.21), 0.21, 1.51, 0.31, brass, h)
    for (const v of [-1, 1]) {
      box(p(u * 1.3, 1.87, 5.29 * v), 0.49, 0.47, 0.13, ocean, h)
      box(p(u * 1.31, 1.87, 5.41 * v), 0.27, 0.26, 0.11, cream, h, 'flat', 1.69)
    }
  }
  for (let i = 0; i < 5; i++) box(p(0, 1.19 + 0.21 * i, -5.09 * sign), 3.89, 0.12, 0.19, brass, h)
  box(p(0, 2.69, -0.09), 4.86, 0.22, 10.31, brass, h)
  box(p(0, 2.81, -0.09), 4.91, 0.14, 10.34, peach, h, 'flat', 1.88)

  box(p(0, 4.65, -2.92 * sign), 1.89, 0.13, 2.36, peach, h, 'flat', 2.36)
  halo(p(0, 4.79, -2.35 * sign), 13, 8, peach, h, 0.79)
  reflect(p(0, -y + 0.07, 8.62), 12, 36, periwinkle, h, 0.56)
  return shoe
}

function suspension(b, track, side, bounce) {
  const { box, cable, halo } = b
  const first = anchorage(b, track, from, side)
  const last = anchorage(b, track, to, side)
  const aTop = at(track, towerA, side * bearing, 57.04)
  const bTop = at(track, towerB, side * bearing, 57.04)
  // Only hanger feet follow the curved deck. Each suspension cable lies
  // in one vertical plane between its fixed shoes, including the approaches.
  const sag = (aTop[1] + bTop[1]) * 0.5 - track.sample((towerA + towerB) * 0.5).y - 9.84
  for (const [start, end, count, left, right] of [
    [from + 3, towerA, 12, first, aTop],
    [towerA, towerB, 32, aTop, bTop],
    [towerB, to - 3, 12, bTop, last]
  ]) {
    const main = start === towerA
    const position = t => start + (end - start) * t
    const u = t => (start === towerB ? 1 - t : t)
    const dx = right[0] - left[0],
      dz = right[2] - left[2],
      scale = side / Math.hypot(dx, dz)
    function point(t, x = 0, y = 0) {
      const drop = main
        ? (sag * (Math.cosh(1.21) - Math.cosh((t - 0.5) * 2.42))) / (Math.cosh(1.21) - 1)
        : 4 * 10.8 * t * (1 - t)
      return [
        left[0] + t * dx - x * dz * scale,
        left[1] + t * (right[1] - left[1]) - drop + y,
        left[2] + t * dz + x * dx * scale
      ]
    }
    for (let j = 0; j < count * 2; j++) {
      const t = j / (count * 2),
        next = (j + 1) / (count * 2)
      const palette = main ? abs(2 * t - 1) : u(t)
      const colour = lamps[Math.round(palette * (lamps.length - 1))]
      cable(point(t), point(next), 0.62, 0x92829f)
      cable(point(t, -0.33, 0.06), point(next, -0.33, 0.06), 0.19, colour, 'flat', 1.64)
      cable(point(t, 0.36, -0.43), point(next, 0.36, -0.43), 0.13, 0x292d48)
      const s = position(t),
        h = track.sample(s).heading
      box(point(t, -0.41, 0.03), 0.39, 0.44, 0.54, colour, h, 'flat', 2.42)
      if (j % 4 === 0) halo(point(t, -0.68, 0.09), 9, 9, colour, h, 0.47)
      if (j < 2 || j % 2 || j >= count * 2 - 1) continue
      const seam = (y, x = 0) => at(track, s, side * (12.36 + x), y)
      cable(point(t, -0.05, -0.18), seam(0.36), 0.18, 0x909fbe)
      cable(point(t, 0.29, -0.32), seam(0.36, 0.53), 0.16, ocean)
      cable(point(t, 0, -0.38), seam(0.73), 0.093, colour, 'flat', 0.99)
      box(seam(0.19, 0.16), 1.42, 1.07, 1.2, verdigris, h)
      box(seam(0.82, 0.16), 1.27, 0.22, 1.13, colour, h, 'flat', 1.92)
      if (j % 4 === 0) {
        const light = seam(1.18, -0.36)
        box(seam(0.73, -0.36), 0.98, 0.83, 1.07, ocean, h)
        box(light, 0.72, 0.33, 0.85, colour, h, 'pulse' + ((j >> 2) % 4), 1.92)
        box(seam(1.38, -0.36), 0.77, 0.1, 0.91, brass, h)
        halo(seam(1.21, -0.81), 6.43, 7, colour, h, 0.51)
        bounce(seam(1.83, -0.69), colour, 1.68, 1.22)
      }
    }
  }
}

// Cross sections share the road tangent at the joint. Independent square-cut
// beams leave wedge-shaped holes on the outside of every bend.
export function deckGirder({ join, face }, point, side, count, inner, outer, bottom, top, paint) {
  const [x, u] = side > 0 ? [outer, inner] : [inner, outer]
  const section = i => [point(i, x, bottom), point(i, u, bottom), point(i, u, top), point(i, x, top)]
  let a = section(0)
  face(a, paint)
  for (let i = 1; i <= count; i++) {
    const b = section(i)
    join(a, b, paint, 'steel')
    a = b
  }
  face(a.slice().reverse(), paint)
}

function frameDeck(b, track, side) {
  const { beam, cable, face } = b
  const n = 66
  const point = (i, x, y) => at(track, from + ((to - from) * i) / n, side * x, y)
  deckGirder(b, point, side, n, 9.42, 13.16, -1.23, -0.055, ocean)
  deckGirder(b, point, side, n, 10.975, 12.585, -5.44, -4.52, verdigris)
  for (let i = 0; i < n; i++) {
    const p = (x, y) => point(i, x, y),
      q = (x, y) => point(i + 1, x, y)
    // Outer fascia, horizontal stiffening flange and the lattice visible
    // against the water through the slipway hairpin.
    face([p(11.19, -4.64), q(11.19, -4.64), q(11.19, -1.14), p(11.19, -1.14)], 0x364464)
    beam(p(12.16, -4.57), q(12.16, -1.19), 0.47, brass, 'steel', 0.39, 1, false)
    beam(p(12.11, -1.19), p(12.11, -4.88), 0.41, verdigris, 'steel', 0.44, 1, false)
    cable(p(12.59, -5.29), q(12.59, -5.29), 0.28, violet, 'flat', 1.7)
    cable(p(13.16, -0.31), q(13.16, -0.31), 0.31, peach, 'flat', 1.81)
    cable(p(11.4, 0.31), q(11.4, 0.31), 0.16, periwinkle, 'flat', 1.68)
    if (i % 2 === 0) beam(p(12, -4.83), p(0.01, -1.38), 0.57, verdigris, 'steel', 0.64, 1, false)
  }
}

export function* southSpan(b, track, bounce) {
  b.zone('Hibana Bridge')
  saluteBrackets(b, track)
  for (const station of [towerA, towerB]) {
    tower(b, track, station, bounce)
    yield
  }
  for (const side of [-1, 1]) {
    frameDeck(b, track, side)
    yield
    suspension(b, track, side, bounce)
    yield
  }
}
