import { at, frame, tau } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { sin, cos, PI, abs } = Math
const velvet = 0x6b1732,
  brass = 0xd79442,
  gold = 0xff9741,
  pearl = 0xffe4a7,
  stone = 0xd2ae8e
const violet = 0x411a4c,
  ink = 0x1b192f,
  steel = 0x51608a,
  rose = 0xff367a,
  neon = 0x47f5f2

function foyer(b, f, h) {
  const { box, beam, face, halo, panel } = b
  // Recessed portals, brass glazing bars and a runner up the front steps.
  box(f(0, 0.82, 6.47), 31.22, 1.67, 5.15, stone, h)
  for (let j = 0; j < 9; j++) {
    const y = j * 0.182 + 0.09,
      z = 11.49 - j * 0.345
    box(f(0, y * 0.5 + 0.04, z), 23.24, y + 0.09, 0.36, j % 2 ? 0x90636a : 0xa66d5d, h)
    box(f(0, y + 0.06, z), 6.82, 0.21, 0.37, velvet, h)
    for (const side of [-1, 1]) {
      box(f(3.38 * side, y + 0.09, z), 0.11, 0.21, 0.42, brass, h)
      box(f(7.69 * side, y + 0.09, z + 0.17), 7.66, 0.06, 0.049, gold, h, 'flat', 0.94)
    }
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j <= 4; j++) {
      const y = 0.27 + j * 0.37,
        z = 11.42 - j * 0.7
      box(f(side * 3.93, y + 0.44, z), 0.11, 1.31, 0.11, brass, h)
      box(f(side * 3.93, y + 1.11, z), 0.18, 0.14, 0.18, pearl, h, 'flat', 1.36)
    }
    beam(f(side * 3.93, 1.36, 11.45), f(side * 3.93, 2.84, 8.61), 0.14, brass)
    // Backlit theatre cards bracket the stairs. The two broad gold
    // reveals read from the approach, before the doorway is legible.
    const x = side * 13.61
    box(f(x, 0.78, 9.23), 3.72, 1.61, 1.37, violet, h)
    box(f(x, 2.81, 9.01), 2.71, 4.03, 0.81, brass, h)
    box(f(x, 2.81, 9.39), 2.56, 3.83, 0.26, velvet, h)
    panel(f(x, 3.14, 9.57), 2.32, 2.74, h, 'signs', signUV('playbill'), 0xffedc7, 1.15)
    box(f(x, 1.49, 9.58), 2.16, 0.31, 0.09, pearl, h, 'flat', 1.4)
    for (const j of [-1, 1]) box(f(x + 1.27 * j, 2.88, 9.51), 0.081, 3.83, 0.16, gold, h, 'flat', 1.61)
    halo(f(x, 3.19, 9.88), 7, 9, rose, h, 0.54)
  }
  for (let k = -3; k <= 3; k++) {
    const x = k * 3.81
    box(f(x, 3.5, 5.22), 3.62, 3.86, 0.29, brass, h)
    box(f(x, 3.55, 5.45), 3.48, 3.81, 0.24, ink, h)
    for (const sign of [-1, 1]) {
      const g = x + sign * 0.82
      face(
        [f(g - 0.72, 2.11, 5.61), f(g + 0.72, 2.11, 5.61), f(g + 0.72, 5.33, 5.61), f(g - 0.72, 5.33, 5.61)],
        0xffb25f,
        'flat',
        undefined,
        0.19,
        1.14
      )
      box(f(g, 4.64, 5.66), 1.51, 0.089, 0.084, brass, h)
      box(f(g - sign * 0.49, 2.96, 5.68), 0.13, 0.62, 0.15, brass, h)
    }
    box(f(x, 5.45, 6.1), 2.31, 0.11, 1.14, pearl, h, 'flat', 1.87)
    if (!(k % 2)) halo(f(x, 4.18, 6.02), 7, 9, gold, h, 0.79)
  }
}

function marquee(b, f, h) {
  const { panel, beam, face, cable, box, halo } = b
  // Lead the eye around the corner with a sweep of opal bulbs. Continuous
  // bands on the valance keep their curvature even in a low-resolution view.
  const lip = (t, y, out = 0) => f((17.2 + out) * sin(t), y, 5.31 + (6.37 + out) * cos(t))
  const n = 44,
    across = i => (i / n - 0.5) * PI
  for (let i = 0; i < n; i++) {
    const a = across(i),
      c = across(i + 1)
    const strip = (y, g, r, k, colour, mat = 'steel', gain = 1) =>
      face([lip(a, y, r), lip(c, y, r), lip(c, g, k), lip(a, g, k)], colour, mat, undefined, 0.78, gain)
    strip(5.56, 6.91, 0, 0, velvet)
    strip(5.51, 5.66, 0.05, 0.06, pearl, 'flat', 2.31)
    strip(5.68, 6.06, 0.06, 0.11, brass)
    strip(6.09, 6.23, 0.08, 0.08, gold, 'flat', 1.46)
    strip(6.65, 6.91, 0.09, 0.09, brass)
    strip(6.93, 7.07, 0.11, 0.14, pearl, 'flat', 1.7)
    strip(7.05, 7.22, 0.14, -0.09, brass)
    const mid = (a + c) * 0.5
    face([lip(a, 5.53), lip(c, 5.53), f(0, 5.53, 5.34)], 0xbc6544)
    face([lip(c, 7.16), lip(a, 7.16), f(0, 7.16, 5.34)], velvet)
    cable(lip(a, 5.47, -0.78), lip(c, 5.47, -0.78), 0.13, pearl, 'flat', 2.07)
    for (const t of [mid, a]) {
      const p = lip(t, 6.44, 0.11)
      box(p, 0.169, 0.198, 0.164, pearl, h, 'pulse' + (i % 4), 2.66)
    }
  }
  box(f(0, 9.62, 10.07), 15.09, 5.69, 0.81, brass, h)
  box(f(0, 9.66, 10.48), 14.65, 5.35, 0.23, ink, h)
  panel(f(0, 9.66, 10.63), 14.58, 5.29, h, 'signs', signUV('curtain'), 0xffffff, 1.38)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = side * (7.71 + j * 0.28)
      box(
        f(x, 9.09 - j * 0.42, 10.34),
        0.21,
        4.18 - j * 0.85,
        0.46,
        j === 1 ? velvet : pearl,
        h,
        'flat',
        1.73
      )
    }
    beam(f(7.76 * side, 6.96, 10.13), f(9.43 * side, 11.32, 5.82), 0.32, brass)
    halo(f(8.11 * side, 6.11, 11.21), 17, 9, gold, h, 0.62)
  }
}

function crown(b, f, h) {
  const { cable, beam, face, box, halo } = b
  // A fan of glazed ribs fans out from the stage arch. The central star
  // and the rays are geometry, distinct from the marquee lettering.
  const count = 13
  const end = (u, y = 0, lift = 0) => f(14.8 * sin(u), 13.61 + 10.4 * cos(u) + y, 6.19 + lift)
  const hinge = (u, lift = 0) => f(2.6 * sin(u), 8.3 + 1.9 * cos(u), 6.87 + lift)
  for (let j = 0; j < count; j++) {
    const a = (j / count - 0.5) * PI,
      c = a + PI / count
    face([hinge(a), hinge(c), end(c), end(a)], j % 2 ? 0x98203d : 0xbe3f3d, 'flat', undefined, 0.19, 1.07)
    beam(hinge(a, 0.11), end(a, 0, 0.11), 0.24, brass)
    cable(hinge(a, 0.37), end(a, 0, 0.34), 0.128, pearl, 'flat', 1.36)
    beam(end(a), end(c), 0.59, brass)
    cable(end(a, 0, 0.37), end(c, 0, 0.37), 0.19, gold, 'flat', 2.17)
    for (let k = 1; k < 3; k++)
      cable(end(a, k * 0.39, 0.09), end(c, k * 0.39, 0.09), 0.13, pearl, 'flat', 1.6)
  }
  const y = 17.22
  const tip = (i, r = 1) => {
    const distance = i % 2 ? 0.86 : i % 4 === 0 ? 5.62 : 2.64
    const a = (tau * i) / 16
    return f(distance * r * sin(a), y + distance * r * cos(a), 7.31)
  }
  for (let i = 0; i < 16; i++) {
    face([tip(i), tip(i + 1), f(0, y, 8.21)], i % 2 ? gold : pearl, 'flat', undefined, 0.86, 2.48)
    cable(tip(i), tip(i + 1), 0.18, brass)
  }
  halo(f(0, y, 8.6), 24, 22, gold, h, 0.92)
  for (let side of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const height = 19.2 + j * 2.53
      const x = side * (18.66 - j * 1.36)
      box(f(x, height * 0.5, -1.89), 1.73, height, 13.01, stone, h)
      box(f(x, height * 0.5, 4.82), 1.21, height, 0.52, brass, h)
      box(f(x, height * 0.5 + 0.77, 5.12), 0.69, height - 1.54, 0.14, ink, h)
      box(f(x, height * 0.5 + 2.9, 5.21), 0.18, height - 6.71, 0.11, pearl, h, 'flat', 1.64)
      box(f(x, height + 0.11, -1.86), 1.87, 0.31, 13.43, brass, h)
    }
    for (let j = 0; j < 3; j++)
      box(f(side * (14.2 - j * 0.65), 27.75 - j * 1.04, 3.98), 0.32, 9.17, 0.58, brass, h)
    halo(f(side * 16.74, 13.2, 5.49), 9, 22, pearl, h, 0.57)
  }
}

function premiere(b, track) {
  const { box, panel, halo } = b
  const origin = at(track, 997, -24, -0.22)
  const h = -3.23,
    f = frame(origin, h)
  box(f(0, -origin[1] * 0.5 - 0.25, -0.31), 40.51, origin[1] + 0.43, 23.91, steel, h)
  box(f(0, -0.12, -0.19), 40.84, 0.27, 24.31, stone, h)
  // Continuous stone apron, lit waterline and stepped coping.
  box(f(0, -1.13, 11.73), 40.72, 2.07, 0.43, steel, h)
  for (const q of [-1, 1]) {
    box(f(20.29 * q, -1.13, 0), 0.64, 2.06, 24.03, steel, h)
    for (let j = 0; j < 6; j++) {
      const z = -10.06 + j * 4.11
      box(f(q * 20.34, -origin[1] * 0.5 - 0.22, z), 0.53, origin[1] + 0.36, 0.53, 0x867a86, h)
      box(f(q * 20.35, -1.19, z), 0.74, 0.32, 0.72, brass, h)
    }
    box(f(q * 20.59, -0.43, 0), 0.11, 0.1, 23.66, gold, h, 'flat', 1.34)
    box(f(q * 20.43, -origin[1] + 0.41, 0), 0.73, 0.84, 23.56, ink, h)
    b.reflect(f(q * 20.67, -origin[1] + 0.062, 2.64), 11.1, 13.21, gold, h - PI * q * 0.5, 0.63)
  }
  box(f(0, 12.46, -2.13), 37.68, 24.91, 14.43, violet, h)
  box(f(0, 24.82, -1.95), 29.19, 1.17, 13.71, brass, h)
  for (const side of [-1, 1]) {
    const end = h - side * PI * 0.5
    for (let k = 0; k < 3; k++) {
      const z = 1.95 - k * 4.12
      box(f(side * 19.44, 8.6, z), 0.52, 11.42, 3.8, brass, h)
      panel(
        f(side * 19.73, 8.64, z),
        3.61,
        11.16,
        end,
        'signs',
        signUV('blade' + [2, 0, 4][k]),
        0xffe8cc,
        1.13
      )
      halo(f(side * 19.79, 7.22, z), 7, 13, rose, end, 0.32)
    }
  }
  foyer(b, f, h)
  marquee(b, f, h)
  crown(b, f, h)
}

function antenna(b, f, h) {
  const { cable, beam, halo } = b
  const rim = (a, r = 1) => f(8.31 + 5 * r * cos(a), 24.61 + 3.81 * r * sin(a), -2.73 - 3.17 * r * sin(a))
  const focus = f(8.31, 27.79, 1.07)
  const centre = f(8.31, 23.71, -3.87)
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28,
      c = ((i + 1) * tau) / 28
    b.face([rim(a), rim(c), centre], i % 7 ? steel : 0x91a2bb)
    cable(rim(a), rim(c), 0.14, neon, 'flat', 1.74)
    if (i % 7 === 0) cable(rim(a), focus, 0.17, stone)
  }
  for (const j of [-1, 1]) beam(f(8.31 + j * 1.87, 18.25, -5), centre, 0.72, steel)
  b.box(focus, 0.89, 0.89, 0.81, rose, h, 'pulse1', 2.14)
  halo(focus, 9, 8, rose, h, 0.82)
}

// Opposite bend, a live radio studio. Put the album art between the level
// meters and step the curved lower gallery back from the item row.
function radio(b, track) {
  const { box, panel, beam, cable, halo, face } = b
  const h = -1.23,
    origin = at(track, 1057, 24, -0.31),
    f = frame(origin, h)
  box(f(0, -origin[1] * 0.5 - 0.34, -0.62), 39.13, origin[1] + 0.66, 22.51, ink, h)
  box(f(0, -0.16, -0.39), 39.54, 0.33, 22.76, steel, h)
  box(f(0, 9.47, -3.14), 30.51, 18.96, 13.91, ink, h)
  for (const side of [-1, 1]) {
    const x = side * 14.82
    box(f(x, 10.11, -2.71), 2.92, 20.19, 14.73, violet, h)
    box(f(x, 18.97, -2.16), 3.53, 0.69, 15.91, steel, h)
    box(f(x, 18.27, -2.01), 3.47, 0.12, 15.87, rose, h, 'flat', 1.94)
    for (let j = 0; j < 3; j++) {
      const z = 1.93 - j * 4.18
      panel(
        f(side * 16.34, 9.75, z),
        4.06,
        12.76,
        h - (side * PI) / 2,
        'city',
        [0, 0.5, 0.26, 0.72],
        0xfab2c1,
        0.81
      )
    }
    for (let j = 0; j < 5; j++) {
      const u = side * (8.81 + j * 1.24)
      const count = [5, 9, 7, 4, 8][(j + (side < 0 ? 1 : 0)) % 5]
      box(f(u, 11.97, 5.27), 1.24, 11.76, 2.06, ink, h)
      for (let k = 0; k < count; k++) {
        const y = 7.51 + k * 1.12
        panel(
          f(u, y, 6.37),
          0.83,
          0.89,
          h,
          'pulse' + (k % 4),
          undefined,
          k < 4 ? neon : k < 7 ? 0xffb460 : rose,
          1.27
        )
      }
    }
    halo(f(side * 12.91, 11.21, 6.53), 9, 13, neon, h, 0.61)
  }
  box(f(0, 12.84, 5.22), 15.83, 15.89, 2.91, violet, h)
  panel(f(0, 12.84, 6.72), 15.36, 15.36, h, 'signs', signUV('album'), 0xfffcff, 1.12)
  for (const side of [-1, 1]) {
    box(f(side * 7.81, 12.84, 6.81), 0.15, 15.83, 0.18, rose, h, 'flat', 1.64)
    box(f(0, 12.84 + side * 7.87, 6.81), 15.81, 0.15, 0.18, rose, h, 'flat', 1.69)
    halo(f(side * 6.42, 15.47, 7.33), 12, 16, rose, h, 0.62)
  }
  const front = (i, y, d = 0) => {
    const t = (i / 28 - 0.5) * PI
    return f((18.43 + d) * sin(t), y, 4.24 + (6.14 + d) * cos(t))
  }
  for (let i = 0; i < 28; i++) {
    const p = (y, d) => front(i, y, d),
      q = (y, d) => front(i + 1, y, d)
    const wall = (a, c, offset, colour, mode, uv, gain = 1) =>
      face([p(a, offset), q(a, offset), q(c, offset), p(c, offset)], colour, mode, uv, 0.6, gain)
    const entry = i >= 12 && i < 16
    if (entry) {
      wall(0.01, 4.41, -0.48, ink)
      wall(0.12, 4.18, -0.42, i % 2 ? 0x8d4385 : 0x685998, 'flat', undefined, 1.17)
      wall(3.79, 3.96, -0.35, 0xebb9f2, 'flat', undefined, 1.53)
      wall(0.14, 0.28, -0.34, steel)
      const t = y => front(i + (i % 2 ? 0.16 : 0.84), y, -0.17)
      beam(t(1.1), t(2.41), 0.12, neon, 'flat', 0.14, 1.59)
      wall(1.46, 1.54, -0.22, rose, 'flat', undefined, 1.19)
    } else {
      wall(0.02, 1.2, -0.48, ink)
      wall(
        1.2,
        4.41,
        -0.49,
        i % 2 === 0 ? 0xa4c7ff : 0xffbfe8,
        'city',
        [(i % 16) / 16, 0.39, ((i % 16) + 1) / 16, 0.47],
        1.01
      )
      wall(1.1, 1.21, -0.39, rose, 'flat', undefined, 0.87)
      if (i % 5 === 0) {
        wall(1.37, 4.21, -0.34, neon, 'flat', undefined, 1.36)
        wall(1.49, 4.12, -0.26, ink)
        wall(1.6, 4.02, -0.23, 0xffb0b2, 'paper', signUV('album'), 1.05)
      }
    }
    wall(4.41, 5.99, 0, steel)
    wall(5.37, 5.81, 0.07, ink)
    wall(4.46, 4.61, 0.09, neon, 'flat', undefined, 1.61)
    wall(5.52, 5.68, 0.13, rose, 'flat', undefined, 2.19)
    wall(5.89, 5.96, 0.02, 0xffced8, 'flat', undefined, 2.21)
    face([p(4.43), q(4.43), f(0, 4.43, 4.1)], ink)
    face([p(5.97), q(5.97), f(0, 5.97, 4.1)], steel)
    beam(p(0.19, -0.39), p(4.51, -0.39), 0.15, steel)
    if (i % 5 === 1) halo(p(4.4, 0.15), 10, 9, neon, h, 0.67)
  }
  antenna(b, f, h)
  for (let i = 0; i < 3; i++) {
    const x = -10.1 - 1.37 * i
    beam(f(x, 18.57, -2.11), f(x, 35.61 - 4 * i, -2.11), 0.23, steel)
    cable(f(x, 19, -2.11), f(-10.09, 31.34, -2.11), 0.11, neon, 'flat', 1.12)
    box(f(x, 35.81 - 4 * i, -2.11), 0.51, 0.63, 0.49, rose, h, 'pulse' + i, 3.4)
    halo(f(x, 35.81 - 4 * i, -1.81), 7, 7, rose, h, 0.91)
  }
}

export function stage(b, track) {
  b.zone('Theatre')
  premiere(b, track)
  radio(b, track)
}
