import * as T from 'three'
import { frame, seeded, tau } from './nami-batch.js'
import { taps } from './nami-steel.js'

const { sin, cos, PI } = Math
const iron = 0x182238,
  carbon = 0x0e1b28,
  zinc = 0xb5bfc5,
  pewter = 0x748094
const copper = 0xaf5637,
  brass = 0xf5b651,
  oxide = 0x93302a,
  ochre = 0xfe872f
const arc = 0x86dfff,
  flint = 0xfefae1,
  fire = 0xff811c,
  red = 0xff3522,
  steel = 0x455777
const daylight = 0xffcd9a

// A tapered refractory spout, flanged heat shield and twin hangers. Keep
// the near edge of the dark shield in front of the orange throat.
function spout({ box, beam, drum }, { x, y, z }) {
  const f = frame([x, y, z])
  drum(f(0, 0.07, 0), 0.42, 0.94, 1.19, copper, 10)
  drum(f(0, 0.03, 0), 0.58, 0.18, 0.58, carbon, 10)
  drum(f(0, -0.01, 0), 0.38, 0.08, 0.39, fire, 10, 'flat', 2.1)
  box(f(0, 1.47, 0), 2.54, 1.14, 1.98, iron)
  box(f(0, 0.84, 0), 2.89, 0.17, 2.16, brass)
  box(f(0, 0.72, 1.13), 3.18, 0.24, 0.22, carbon)
  for (const side of [-1, 1]) {
    beam(f(side * 0.65, 0.35, 0.33), f(side * 2.09, 1.07, 1.39), 0.2, pewter)
    beam(f(side * 1.02, 0.65, 1.26), f(side * 1.02, 2.89, 1.26), 0.19, steel)
    box(f(side * 1.48, 0.86, 1.24), 0.18, 0.47, 0.26, copper)
  }
}

// After Hibana the approach points into a pair of elevated blast mains.
// Deep enough to give the bend a ceiling, high enough for the outer camera.
function pipes(b, bounce) {
  const { box, beam, join, cable, halo, reflect } = b
  const f = frame([186, 0, 521.5])
  box(f(-26, 1.83, 0), 12, 5.71, 14.21, iron)
  box(f(-26, 4.94, 0), 12.39, 0.75, 14.61, pewter)
  for (const [x, y] of [
    [-26, 5.17],
    [27.73, 22.38]
  ]) {
    for (const z of [-1, 1]) {
      box(f(x, y + 0.54, z * 4.04), 7.77, 1.49, 3.38, steel)
      for (const s of [-1, 1])
        beam(f(x + s * 2.91, y, z * 4.04), f(x + s * 2.91, 38.94, z * 4.04), 0.89, pewter)
      const n = y < 7 ? 5 : 2
      for (let j = 0; j < n; j++) {
        const a = y + ((38.89 - y) * j) / n,
          c = y + ((38.89 - y) * (j + 1)) / n
        const k = j % 2 ? 1 : -1
        beam(f(x - k * 2.91, a, z * 4.04), f(x + k * 2.91, c, z * 4.04), 0.54, copper)
        beam(f(x + k * 2.91, a, z * 4.04), f(x - k * 2.91, c, z * 4.04), 0.48, pewter)
        box(f(x, c, z * 4.04), 6.87, 0.52, 0.77, steel)
      }
      box(f(x, 37.51, z * 4.44), 6.84, 0.29, 0.51, red, 0, 'flat', 1.74)
    }
    box(f(x, 38.5, 0), 8.12, 1.39, 10.74, iron)
    halo(f(x, 37.51, 4.67), 19, 11, fire, 0, 0.77)
  }
  for (const s of [-1, 1]) {
    const z = s * 3.18
    const conduit = (x, r) =>
      Array.from({ length: 14 }, (_, i) => f(x, 41.86 + cos((tau * i) / 14) * r, z + sin((tau * i) / 14) * r))
    join(conduit(-25.71, 1.91), conduit(33.23, 1.91), s < 0 ? zinc : copper, 'steel', 0.71, true)
    for (let i = 0; i <= 18; i++) {
      const x = i * 3.21 - 25.81
      join(conduit(x - 0.19, 2.04), conduit(x + 0.19, 2.04), i % 3 ? steel : brass, 'steel', 0.72, true)
      if (i % 3 === 0) box(f(x, 39.68, z), 1.6, 1.26, 4.33, steel)
    }
    const side = 5.61 * s
    beam(f(-29.91, 39.11, side), f(31.5, 39.11, side), 0.59, pewter, 'steel', 0.8)
    beam(f(-29.91, 42.06, side), f(31.5, 42.06, side), 0.38, zinc)
    cable(f(-29.91, 39.29, side + s * 0.4), f(31.5, 39.29, side + s * 0.4), 0.17, arc, 'flat', 2.18)
    for (let i = 0; i < 16; i++) {
      const x = i * 3.83 - 29.81
      beam(f(x, 39.07, side), f(x + 3.84, 42.09, side), 0.22, steel)
      beam(f(x + 3.84, 39.07, side), f(x + 3.84, 42.09, side), 0.21, steel)
    }
    if (s === -1) continue
    for (let j = 0; j < 8; j++) {
      const x = (j - 3.5) * 7.71
      beam(f(x, 39.16, -5.61), f(x, 39.16, 5.61), 0.57, steel)
      const tap = taps[j - 3]
      if (tap) {
        spout(b, tap)
        bounce([tap.x, tap.y, tap.z], fire, 1.21, 0.67)
        continue
      }
      box(f(x, 38.79, 4.21), 3.21, 0.27, 2.16, iron)
      box(f(x, 38.57, 4.21), 3.04, 0.19, 1.92, j % 2 ? arc : flint, 0, 'flat', 2.46)
      halo(f(x, 38.59, 6.12), 12, 12, arc, 0, 0.77)
      bounce(f(x, 37.56, 5.13), arc, 2.21, 1.71)
      if (j === 0) reflect(f(x, 0.067, 7.51), 15, 41, arc, 0, 0.67)
    }
  }
  // Jacketed pipe elbows return to the platform.
  for (const x of [-25.71, 32.97]) {
    const k = x < 0 ? -1 : 1
    for (const z of [-3.18, 3.18]) {
      const bend = a => f(x + k * 3.18 * sin(a), 38.68 + 3.18 * cos(a), z)
      for (let i = 0; i < 6; i++) beam(bend((i * PI) / 12), bend(((i + 1) * PI) / 12), 3.39, pewter)
      const p = bend(PI * 0.5)
      beam([p[0], x < 0 ? 5.41 : 24, p[2]], p, 3.51, steel)
      for (let y = x < 0 ? 6 : 24; y < 38; y += 5.7) box([p[0], y, p[2]], 3.91, 0.61, 3.91, brass)
    }
  }
}

// The pour is staged several metres behind a louvred iron safety cage.
// A stream pours from the tipped trunnion at the back into a refractory
// trough, hot white core inside two orange faces, then cools to deep red.
function works(b, sources) {
  const { box, beam, cable, panel, face, halo, reflect } = b
  box([142, 2.23, 423.2], 165, 6.24, 45.83, iron)
  box([142, 5.28, 423.2], 166, 0.67, 46.3, pewter)
  box([193, 16.34, 414.87], 53.54, 23.16, 26.31, steel)
  box([193, 28.19, 415.7], 54.11, 0.91, 28.17, iron)
  const h = 0
  const f = frame([192.21, 5.56, 437.09], h)
  for (let i = -3; i <= 3; i++) {
    const x = i * 7.16
    const top = 27.28 + (i % 2 ? 3 : 0)
    box(f(x, 23.12, -18.16), 6.43, 5.87, 16.43, iron)
    panel(
      f(x, 22.74, -9.89),
      6.1,
      4.52,
      0,
      'city',
      [0.51 + 0.03 * i, 0.41, 0.539 + 0.03 * i, 0.53],
      i % 3 ? daylight : arc,
      1.37
    )
    box(f(x, 26.32, -18.11), 6.71, 0.58, 17.02, steel)
    for (const side of [-1, 1]) {
      const a = f(x + 3.58 * side, 0, 6.28),
        c = f(x + 3.58 * side, top - 7, 6.28)
      if (side === 1 || i === -3) beam(a, c, 0.89, pewter)
      beam(c, f(x + 3.58 * side, 21.88, -10.88), 0.69, steel)
      box(f(x + 3.58 * side, top - 7, 6.18), 1.17, 1.21, 1.17, iron)
    }
    if (i % 3 === 0 && i !== 0) {
      box(f(x, 9.34, 1.11), 6.71, 18.77, 9.64, iron)
      for (let j = 0; j < 10; j++) {
        const y = 1.17 + j * 1.77
        box(f(x, y, 6.12), 6.48, 0.51, 1.77, steel)
        box(f(x, y, 6.89), 5.31, 0.13, 0.29, j % 3 ? fire : arc, h, 'flat', 1.16)
      }
    }
    box(f(x, 20.51, 6.33), 7.36, 0.61, 1.33, copper)
    beam(f(x - 3.47, 20.82, 6.94), f(x + 3.47, 24.41, 6.94), 0.35, pewter)
    beam(f(x + 3.47, 20.82, 6.94), f(x - 3.47, 24.41, 6.94), 0.29, steel)
    box(f(x, 24.28, 6.43), 7.39, 0.52, 1.16, copper)
    cable(f(x - 3.63, 24.61, 6.7), f(x + 3.63, 24.61, 6.7), 0.19, arc, 'flat', 1.64)
    if (i % 2 === 0) {
      box(f(x, 19.97, 7.13), 4.21, 0.51, 1.13, arc, h, 'flat', 1.54)
      halo(f(x, 19.81, 7.41), 16, 14, arc, h, 0.66)
    }
    // Low firelight disappears under the channel as it rounds the bend.
    reflect(f(x, -5.5, 9.34), 7.94, 22, i % 2 ? fire : arc, 0, 0.46)
  }
  const r = frame(f(0, 13.5, 1.33), 0.32)
  const angle = 0.74
  // Ladle tilted about the trunnions, lip forward.
  const bucket = (x, y, z) => r(x, y * cos(angle) - z * sin(angle), y * sin(angle) + z * cos(angle))
  const ring = (height, width) =>
    Array.from({ length: 20 }, (_, i) =>
      bucket(width * cos((i * tau) / 20), height, width * sin((i * tau) / 20))
    )
  b.join(ring(-5.32, 4.23), ring(4.1, 5.71), oxide, 'steel', 0.42)
  face(ring(-5.32, 4.23), iron)
  b.join(ring(3.77, 4.12), ring(3.77, 0.31), 0x6c301f, 'flat', 0.81)
  face(ring(3.77, 0.34), red, 'flat')
  for (const y of [-4.12, -0.37, 2.36, 4]) {
    const r = 5.36 + y * 0.16
    b.join(ring(y, r), ring(y + 0.37, r), y < 3 ? pewter : iron, 'steel', 0.52)
  }
  b.join(ring(4.26, 5.77), ring(4.26, 4.66), iron, 'steel', 0.56)
  b.join(ring(4.27, 4.66), ring(3.81, 4.13), 0xb94119, 'flat', 0.52, false, 1.6)
  b.join(ring(3.81, 4.13), ring(3.76, 3.21), fire, 'flat', 0.61, false, 1.85)
  // A crescent of hot refractory stays visible above the molten bath.
  const liquid = (i, r) => bucket(3.83 * sin(i), 3.77 + r, 3.72 * cos(i))
  for (let i = -8; i < 8; i++) {
    const a = (i * PI) / 11,
      c = ((i + 1) * PI) / 11
    face([bucket(0, 3.79, -2.53), liquid(a, 0.08), liquid(c, 0.08)], 0xffb63c, 'flat', undefined, 0.41, 1.31)
  }
  for (const s of [-1, 1]) {
    const tip = u => bucket(s * (u ? 0.82 : 1.47), u ? 4.61 : 3.83, u ? 5.77 : 3.72)
    b.face([tip(0), tip(1), bucket(1.61 * s, 4.94, 5.83), bucket(1.87 * s, 4.32, 3.87)], copper)
    b.cable(tip(0), tip(1), 0.32, red, 'flat', 1.92)
  }
  for (let j = 0; j < 16; j++) {
    const t = (j * PI) / 8
    const p = (r, y) => bucket(cos(t) * r, y, sin(t) * r)
    beam(p(4.68, -3.84), p(5.69, 3.97), 0.22, pewter)
  }
  for (const s of [-1, 1]) {
    beam(r(s * 4.81, 0, 0), r(s * 8.68, 0, 0), 1.64, steel)
    beam(r(s * 8.11, -12.91, 0), r(s * 8.11, 0.66, 0), 1.44, zinc)
    beam(r(s * 8.11, -12.91, 6.13), r(s * 8.11, -1.41, 0), 0.88, copper)
    box(r(s * 8.11, 0.17, 0), 2.41, 3.72, 4.74, iron)
    box(r(s * 8.11, 0.71, 2.42), 1.86, 0.37, 0.23, brass, h, 'flat', 1.54)
  }
  const [x, y, z] = bucket(0, 4.18, 4.07)
  const pour = (t, s, d = 0) => [
    x + s * (1.11 - 0.72 * Math.sqrt(t) + 0.76 * t ** 11) - 0.93 * Math.sqrt(t),
    y - t * (y - 10.84),
    z + 1.91 * Math.sqrt(t) + d
  ]
  for (let i = 0; i < 9; i++) {
    const shade = 0.71 + (i % 3) * 0.09
    for (const [w, d, c] of [
      [1.17, 0, red],
      [0.88, 0.04, fire],
      [0.51, 0.13, 0xffdc71]
    ]) {
      const a = s => pour(i / 9, w * s, d),
        q = s => pour((i + 1) / 9, w * s, d)
      face([a(-1), a(1), q(1), q(-1)], c, 'flat', undefined, shade, 2.61)
    }
    if (i % 3 === 1) halo(pour(i / 9, 0, 0.23), 11, 14, fire, h, 0.72)
  }
  // A hood and radial louvres contain the splash. Open tank and submerged lip.
  const pool = frame(pour(1, 0))
  box(pool(0, -2.39, 0), 29.37, 4.69, 5.66, iron)
  box(pool(0, -0.1, 0), 28.51, 0.44, 4.61, red, h, 'flat', 1.87)
  for (const s of [-1, 1]) {
    box(pool(0, 0.13, 2.63 * s), 29.77, 0.39, 0.61, oxide)
    box(pool(0, 0.47, 2.63 * s), 29.86, 0.29, 0.73, pewter)
  }
  for (const dx of [-7, 0, 7]) halo(pool(dx, 1.77, 0.33), 23, 21, fire, 0, 0.64)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const x = s * (3.57 + j * 1.44),
        h = (7 - j) * 0.31
      box(pool(x, 1.33 + h, 2.63), 1.4, 1.81 + h, 0.68, iron)
      cable(
        pool(x - 0.71, 2.22 + 1.5 * h, 2.97),
        pool(x + 0.71, 2.22 + 1.5 * h, 2.97),
        0.21,
        brass,
        'flat',
        1.16
      )
    }
  }
  for (const dx of [-11.81, 11.81]) {
    const p = pool(dx, 0.21, 0)
    sources.push({
      at: p,
      colour: 0xff9c49,
      rise: 13,
      width: 7.43,
      wind: 6,
      period: 3.24,
      reach: 209,
      gain: 0.36
    })
  }
  return pour(1, 0)
}

// Parallel rollers carry an incandescent billet from the reheater to the
// cooling hood. Each side is enclosed behind a fire screen and wet rails.
function rolling(b, sources) {
  const { box, beam, cable, panel, halo, reflect } = b
  const f = frame([112, 5.66, 439])
  box(f(0, 8.92, -18.09), 101.91, 18.51, 31.64, steel)
  box(f(0, 18.29, -17.71), 102.41, 0.89, 32.84, iron)
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 9.15
    const lit = i % 4 === 0
    const tint = lit ? arc : i % 3 ? daylight : ochre
    box(f(x, 14.34, -2.18), 9.34, 8.24, 1.21, lit ? copper : carbon)
    panel(
      f(x, 15.37, -1.43),
      8.68,
      4.51,
      0,
      'city',
      [(i % 4) * 0.21, 0.33, (i % 4) * 0.21 + 0.18, 0.448],
      tint,
      lit ? 1.73 : 1.31,
      0.41
    )
    box(f(x, 12.78, -1.12), 9.13, 0.51, 1.71, pewter)
    box(f(x, 12.61, -0.24), 8.71, 0.21, 0.11, tint, 0, 'flat', 1.72)
    beam(f(x - 4.44, 1.38, -0.87), f(x - 4.44, 19.17, -0.87), 0.61, pewter)
    box(f(x, 18.91, -1.47), 9.16, 1.06, 2.74, steel)
    if (lit) {
      box(f(x, 20.53, -9.14), 8.04, 3.61, 11.23, iron)
      box(f(x, 22.46, -9.14), 8.37, 0.59, 11.44, copper)
      for (let j = 0; j < 7; j++) box(f(x + (j - 3) * 1.01, 20.56, -3.61), 0.41, 2.63, 0.27, pewter)
    }
  }
  // The reheater mouth faces the descent at just under eye level.
  box(f(25.41, 6.14, 1.22), 20.54, 12.42, 8.55, iron)
  box(f(25.41, 11.99, 1.22), 21.07, 1.28, 8.88, copper)
  box(f(25.41, 7.41, 5.61), 16.41, 7.83, 0.41, oxide)
  box(f(25.41, 7.41, 5.93), 15.26, 6.92, 0.32, fire, 0, 'flat', 1.54)
  box(f(25.41, 5.12, 6.08), 14.66, 2.1, 0.34, 0xffdf77, 0, 'flat', 1.94)
  for (let i = 0; i < 9; i++) {
    const x = 18.68 + 1.69 * i
    const h = 4.3 + 0.07 * i
    box(f(x, 12 - h * 0.5, 6.21), 1.52, h, 0.47, i % 2 ? steel : iron)
    box(f(x, 11.84 - h, 6.38), 1.58, 0.37, 0.39, copper)
    box(f(x, 12.36 - h, 6.55), 1.51, 0.22, 0.14, ochre, 0, 'flat', 0.91)
    if (!(i % 2)) box(f(x, 11.22 - h * 0.5, 6.58), 0.26, h - 0.81, 0.21, pewter)
  }
  for (const x of [14.91, 35.73]) {
    for (const d of [-0.49, 0.49]) beam(f(x + d, 4.6, 6.4), f(x + d, 14.2, 6.4), 0.33, zinc)
    box(f(x, 7.41, 6.71), 0.81, 8.14, 0.71, pewter)
    for (let j = 0; j < 6; j++) box(f(x, 4.16 + j * 1.36, 7.07), 0.84, 0.58, 0.14, j % 2 ? brass : carbon)
  }
  // Counterweighted door, with a narrow slit over the hot ingot.
  halo(f(25.41, 6.24, 7.21), 27, 21, fire, 0, 1.34)
  const sill = frame(f(25.33, 5.24, 6.42))
  box(sill(0, 1.27, 0.11), 15.64, 0.91, 0.21, 0xffc15d, 0, 'flat', 1.21)
  box(sill(0, 0.71, 0.36), 16.42, 0.31, 0.24, copper)
  box(sill(0, -0.16, 0.71), 18.59, 0.84, 0.67, iron)
  cable(sill(-9.52, 0.23, 1.06), sill(9.52, 0.23, 1.06), 0.24, brass, 'flat', 1.33)
  for (let k = 0; k < 9; k++) {
    const p = sill((k - 4) * 2.11, -0.26, 1.17)
    box(p, 0.94, 0.78, 0.39, pewter)
  }
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 6
    box(sill(x, 4.94, 0.44), 5.91, 1.13, 0.51, iron)
    for (let i = -2; i <= 2; i++) {
      box(sill(x + i * 1.01, 4.96, 0.68), 0.69, 0.89, 0.23, steel)
    }
    const lamp = sill(x, 4.24, 0.72)
    box(lamp, 5.11, 0.19, 0.31, fire, 0, 'flat', 1.44)
    halo(lamp, 11, 12, fire, 0, 0.49)
  }
  const q = frame(f(14.31, 6.11, 3.11))
  for (let i = 0; i < 28; i++) {
    const x = -i * 1.74
    beam(q(x, -0.66, -2.17), q(x, -0.66, 2.17), 0.81, i % 3 ? steel : copper)
    box(q(x, -0.66, 2.21), 1.09, 1.12, 0.44, carbon)
    box(q(x, -0.61, 2.51), 0.6, 0.58, 0.28, pewter)
    if (i % 4 === 0) {
      box(q(x, -3.81, 0.21), 1.43, 5.13, 4.23, iron)
      box(q(x, -5.87, 0.21), 1.96, 0.96, 4.74, steel)
      box(q(x, -1.48, 2.58), 0.69, 0.22, 0.31, arc, 0, 'flat', 1.63)
    }
  }
  const colours = [0xffe686, 0xffbf5e, 0xff8d2d, 0xfb5822, 0xef401d, 0xe2371c, 0xbd341e]
  for (let i = 0; i < 7; i++) {
    const x = -i * 7.14
    box(q(x - 2.87, 0.6, 0), 7.16, 1.6, 2.86, colours[i], 0, 'flat', 1.68)
    for (const s of [-1, 1])
      cable(q(x + 0.71, 0.71 + s * 0.64, 1.46), q(x - 6.41, 0.71 + s * 0.64, 1.46), 0.17, fire, 'flat', 1.64)
  }
  for (let i = 0; i < 7; i++) {
    const x = 0.41 - i * 7.47
    box(q(x, -1.83, 3.06), 0.46, 8.57, 0.44, steel)
    box(q(x, 2.31, 3.06), 1.21, 0.61, 0.54, arc, 0, 'flat', 1.31)
    if (i % 2 === 0) halo(q(x, 0.43, 2.31), 19, 11, fire, 0, 0.66)
    if (i >= 6) continue
    for (let j = 0; j < 4; j++) box(q(x - 3.72, -3.79 + j * 0.63, 3.18), 7.13, 0.31, 0.17, pewter)
    if (i % 3 === 1) {
      for (const k of [-1, 1])
        beam(q(x - 0.18, -0.27 + k * 2.13, 3.21), q(x - 7.29, -0.27 - k * 2.13, 3.21), 0.34, iron)
    } else for (let j = 0; j < 7; j++) box(q(x - 0.61 - j * 1.01, -0.27, 3.21), 0.12, 4.78, 0.15, iron)
    reflect(q(x, -11.71, 4.84), 8.91, 26, i % 2 ? fire : ochre, 0, 0.77)
  }
  for (const y of [-1.82, 1.62]) cable(q(0.46, y, 3.23), q(-49.19, y, 3.23), 0.26, brass)
  for (const x of [-34.81, -42.41, -49.88]) {
    box(q(x, -2.46, -2.93), 2.11, 7.01, 1.71, iron)
    box(q(x, 2.41, -2.31), 2.11, 4.57, 1.71, copper)
    beam(q(x, 4.37, -2.41), q(x, 4.37, 2.87), 1.59, steel)
    box(q(x, 3.28, 0.36), 1.13, 0.61, 3.57, zinc)
    for (const d of [-1.29, -0.43, 0.43, 1.29])
      beam(q(x, 3.1, d), q(x - 0.5, 0.94, d - 0.11), 0.13, arc, 'flat', 0.12, 1.44)
    sources.push({
      at: q(x, 1.17, 0),
      colour: 0xffc28c,
      rise: 12,
      width: 6.43,
      wind: 4.51,
      period: 2.83,
      reach: 168,
      gain: 0.31
    })
  }
  return q(-34.91, 1.44, 1.31)
}

// One draw for both showers. Parabolas inherit wind and gravity with
// flicker as the drops cool. Skip the CPU update outside the district.
function filings(group, origins) {
  const material = new T.MeshBasicMaterial({
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    toneMapped: false
  })
  const count = 97
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, count * origins.length)
  mesh.name = 'Nami · Mill sparks'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0, new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  const rand = seeded(312536)
  const emitters = origins.map((p, i) => ({
    p: new T.Vector3(...p),
    particles: Array.from({ length: count }, () => {
      const a = rand() * tau,
        r = 2.36 + rand() * 6.4
      return {
        x: cos(a) * r,
        y: 4.01 + rand() * (i === 0 ? 8.11 : 3.91),
        z: sin(a) * r,
        phase: rand(),
        w: 0.062 + rand() * 0.097
      }
    })
  }))
  const m = new T.Matrix4(),
    c = new T.Color()
  return (t, camera) => {
    mesh.visible = false
    if (!camera?.matrixWorld) return
    const { position } = camera
    const u = camera.matrixWorld.elements
    let n = 0
    for (const { p, particles } of emitters) {
      const d = position.distanceToSquared(p)
      if (d >= 141 * 141) continue
      const gain = Math.min(1, 2.3 * (1 - d / (141 * 141)))
      for (const q of particles) {
        const life = q.y * 0.126
        const step = ((t / life + q.phase) % 1) * life
        const progress = step / life
        const x = p.x + q.x * step,
          y = p.y + q.y * step - 7.94 * step * step,
          z = p.z + q.z * step
        const width = q.w,
          length = 0.032 + 0.034 * progress
        m.set(
          u[0] * width,
          q.x * length,
          u[8],
          x,
          u[1] * width,
          (q.y - 15.88 * step) * length,
          u[9],
          y,
          u[2] * width,
          q.z * length,
          u[10],
          z,
          0,
          0,
          0,
          1
        )
        mesh.setMatrixAt(n, m)
        const brightness = gain * (1 - progress)
        mesh.setColorAt(n++, c.setRGB(brightness * 5.11, brightness * brightness * 2.33, 0.31 * brightness))
      }
    }
    if (!n) return
    mesh.count = n
    mesh.visible = true
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
}

export function foundry(group, b, sources, bounce) {
  b.zone('East Port furnace')
  pipes(b, bounce)
  const pour = works(b, sources)
  const billet = rolling(b, sources)
  return filings(group, [pour, billet])
}
