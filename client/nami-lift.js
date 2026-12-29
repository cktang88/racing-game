import { frame } from './nami-batch.js'

const { PI, cos, sin } = Math
const navy = 0x15283f,
  rust = 0x824334,
  pool = 0x0c6883,
  oxide = 0xad432e
const mint = 0x67f8eb,
  white = 0xeeece0,
  zinc = 0x9bafbe,
  steel = 0x506888
const yellow = 0xff993f,
  hazard = 0xffcb53,
  hot = 0xff3921,
  ice = 0x84d7ff,
  warm = 0xffcf91

// Nanko floating derrick. The block goes over the slipway on five falls
// of wire. Looking up around the inside line, the cross section of an
// unfinished ship breaks the skyline where the road turns away from it.
const yaw = -0.342
const origin = [-406, 0, 361]
const deck = frame(origin, yaw)
const panel = (x, y, z) => deck(x, y, z + 71)

function pontoon(b) {
  const { join, beam, box, halo, cable, reflect } = b
  const f = deck
  const outline = (y, w, l) => [
    f(-w + 1.78, y, -l),
    f(w - 1.78, y, -l),
    f(w, y, -l + 2.56),
    f(w, y, l - 5.63),
    f(w - 4.77, y, l - 1.91),
    f(0, y, l),
    f(-w + 4.77, y, l - 1.91),
    f(-w, y, l - 5.63),
    f(-w, y, -l + 2.56)
  ]
  const rings = [
    [-1.21, 14.11, 28.4],
    [1.7, 15.34, 29.4],
    [5.71, 15.87, 31.2],
    [6.27, 16.12, 32.1],
    [6.84, 16.09, 32.2]
  ]
  for (let i = 1; i < rings.length; i++) {
    join(
      outline(...rings[i - 1]),
      outline(...rings[i]),
      [0, rust, navy, hazard, zinc][i],
      'steel',
      0.62,
      i === 4
    )
  }
  const deckhouse = f(0, 11.61, -17.71)
  box(deckhouse, 25.27, 9.91, 15.33, white, yaw)
  box(f(0, 16.71, -17.71), 26.45, 0.51, 16.84, zinc, yaw)
  box(f(0, 18.76, -17.71), 24.32, 3.86, 14.69, pool, yaw)
  box(f(0, 21.03, -17.71), 24.98, 0.73, 15.44, navy, yaw)
  for (const s of [-1, 1]) {
    const side = yaw - s * PI * 0.5
    for (let i = 0; i < 7; i++) {
      const z = -24.12 + i * 2.04
      for (const y of [10.28, 14.1, 18.77]) {
        const x = y > 17 ? 12.19 : 12.68
        box(
          f(s * x, y, z),
          0.17,
          1.72,
          1.72,
          (i + Math.floor(y)) % 4 === 0 ? navy : y > 17 ? mint : warm,
          yaw,
          'flat',
          1.39
        )
      }
    }
    for (const y of [13.1, 15.92, 20.23]) {
      const a = f(s * 12.76, y, -9.84),
        c = f(s * 12.76, y, -25.44)
      cable(a, c, 0.17, y === 15.92 ? warm : ice, 'flat', 1.4)
    }
    halo(f(s * 13.12, 18.23, -16.47), 16, 14, ice, side, 0.5)
    for (let i = 0; i < 11; i++) {
      const z = -25.12 + 4.97 * i
      beam(f(s * 16.1, 1.11, z), f(s * 16.37, 6.71, z), 0.67, navy, 'steel', 0.91)
      cable(f(s * 16.01, 6.71, z), f(s * 16.01, 7.91, z), 0.19, steel)
      if (i % 2 === 0) {
        box(f(s * 16.31, 6.74, z), 0.32, 0.41, 0.69, mint, yaw, 'flat', 1.61)
        reflect(f(s * 16.41, 0.063, z), 9.2, 23, mint, side, 0.49)
      }
    }
    for (const y of [7.28, 7.91]) cable(f(s * 16.01, y, -25.12), f(s * 16.01, y, 24.58), 0.14, zinc)
  }
}

function tower(b) {
  const { box, beam, cable, halo, drum } = b
  const f = deck
  for (const s of [-1, 1]) {
    const x = s * 11.71
    box(f(x, 7.89, 7.87), 6.69, 2.18, 29.24, pool, yaw)
    box(f(x, 9.11, 7.87), 6.93, 0.51, 29.45, steel, yaw)
    for (const z of [-3.71, 18.56]) {
      beam(f(x, 9.13, z), f(x * 0.75, 41.61, 4.11), 2.72, pool, 'steel', 2.91)
      beam(f(x + s * 1.46, 9.19, z), f(x * 0.75 + s * 1.43, 41.61, 4.11), 0.28, mint, 'flat', 0.31, 1.66)
      beam(f(x, 9.26, z), f(0, 22.47, (4.11 + z) * 0.5), 0.83, zinc)
      beam(f(x, 25.02, (4.11 + z) * 0.5), f(0, 9.21, z), 0.88, steel)
      for (let j = 0; j < 5; j++) {
        const t = j * 0.165
        const point = f(x * (1 - t * 0.25), 9.19 + 32.48 * t, z + (4.11 - z) * t)
        box(point, 3.34, 0.63, 3.76, j % 2 ? steel : hazard, yaw)
      }
    }
    beam(f(x * 0.75, 40.1, 4.11), f(x * 0.53, 63.6, -4.33), 1.87, yellow, 'steel', 2.11)
    beam(f(x * 0.53, 63.6, -4.33), f(x * 0.81, 21.74, -13.95), 1.28, steel)
    cable(f(x * 0.53, 63.6, -4.33), f(x, 9.11, -5.44), 0.32, navy)
    box(f(x * 0.53, 64.17, -4.33), 2.78, 2.03, 3.41, yellow, yaw)
    box(f(x * 0.53, 65.56, -4.33), 0.66, 0.71, 0.64, hot, yaw, 'pulse1', 2.39)
    halo(f(x * 0.53, 65.61, -4.33), 10, 11, hot, yaw - PI * 0.5, 0.81)
    // Machinery enclosure and glazed cab outside the heel of the boom.
    const c = (u, v, w) => f(x * 0.81 + u * s, 32.82 + v, 6.44 + w)
    beam(c(-1, -1, 0), c(4, 2, 0), 0.98, steel)
    box(c(3, 3, 0), 6.63, 1.23, 8.87, navy, yaw)
    box(c(3, 4.11, 0), 5.89, 1.37, 7.62, yellow, yaw)
    box(c(3, 5.81, 0), 5.34, 2.19, 7.04, 0x256288, yaw, 'flat', 1.34)
    box(c(3, 7.11, 0), 5.87, 0.62, 7.56, zinc, yaw)
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 1.74
      box(c(5.76, 5.78, z), 0.21, 1.94, 1.54, s > 0 && j !== 2 ? warm : ice, yaw, 'flat', 1.18)
      box(c(3 + z * 0.73, 5.78, 3.52), 1.13, 1.94, 0.17, j === 1 ? navy : warm, yaw, 'flat', 1.34)
    }
    halo(c(5.91, 5.84, 0.13), 16, 16, warm, yaw - PI * 0.5, 0.64)
    cable(c(0.38, 7.31, 0), c(0.38, 10.41, 0), 0.21, zinc)
  }
  for (const [y, w, z] of [
    [22.47, 20.98, 11.33],
    [41.11, 18.23, 4.11],
    [63.63, 13.63, -4.33]
  ]) {
    box(f(0, y, z), w, 1.43, 2.12, y > 45 ? yellow : pool, yaw)
    box(f(0, y + 0.41, z + 1.14), w - 0.31, 0.31, 0.13, mint, yaw, 'flat', 1.78)
  }
  // Twin powered winches in the open centre of the frame.
  for (const x of [-3.19, 3.19]) {
    drum(f(x, 6.81, 9.49), 2.51, 4.13, 2.51, steel, 10)
    for (const y of [7.16, 10.63]) drum(f(x, y, 9.49), 2.79, 0.47, 2.79, oxide, 10)
    cable(f(x, 9.63, 9.49), f(x, 42.11, 5.56), 0.18, navy)
  }
}

function truss(b) {
  const { beam, box, cable, halo } = b
  const foot = deck
  const point = (x, y, t) => foot(x, 39.66 + 16.82 * t + y, 5.1 + 65.9 * t)
  for (const side of [-1, 1]) {
    const girder = (t, j) => point(side * (8.69 - 4.37 * t), j, t)
    for (const y of [-1.62, 1.62]) {
      beam(girder(0, y), girder(1, y), 0.76, pool, 'steel', 0.83)
      cable(girder(0, y + 0.44), girder(1, y + 0.44), 0.22, mint, 'flat', 1.66)
    }
    for (let j = 0; j < 21; j++) {
      const t = j / 21,
        r = (j + 1) / 21
      beam(girder(t, -1.62), girder(r, 1.62), 0.36, j % 3 ? zinc : yellow)
      beam(girder(t, 1.62), girder(r, -1.62), 0.31, steel)
      if (j % 3 === 0) {
        const p = girder(t, 1.71),
          q = point(0, 1.71, r)
        cable(p, q, 0.34, pool)
        cable(girder(r, 1.71), point(0, 1.71, t), 0.32, zinc)
        box(girder(t, -2.28), 0.87, 0.62, 0.87, warm, yaw, 'flat', 1.94)
      }
    }
    for (const t of [0.41, 0.72, 0.978]) {
      const a = foot(side * 6.36, 64.66, -4.32)
      const z = girder(t, 1.63)
      cable(a, z, 0.23, navy)
    }
    const tip = girder(1, 0)
    box(tip, 2.78, 4.47, 3.21, hazard, yaw)
    box(girder(1, -1.43), 2.93, 0.49, 3.34, hot, yaw, 'flat', 1.73)
    halo(girder(1, -1.57), 13, 13, yellow, yaw, 0.64)
    for (const z of [-1.19, 1.19])
      cable(panel(4.26 * side, 56.31, z), panel(4.26 * side, 45.48, z), 0.195, zinc, 'flat', 0.86)
    box(panel(4.26 * side, 45.18, 0), 1.51, 1.98, 3.1, yellow, yaw)
  }
  cable(panel(0, 56.51, 0), panel(0, 45.12, 0), 0.27, steel)
  box(panel(0, 45.13, 0), 11.92, 1.24, 2.19, navy, yaw)
  box(panel(0, 45.68, 0), 11.97, 0.34, 2.31, yellow, yaw)
  box(panel(0, 56.09, 0), 10.47, 1.89, 2.31, steel, yaw)
}

function sling(b) {
  const { box, cable, beam, halo } = b
  const f = panel
  // Lead the lifting slings to eyelets welded just inboard of the freeboard.
  const ribs = (v, w) => [
    f(-9.87 + v, 39.76, w),
    f(-9.21 + v, 32.19, w),
    f(-7.64 + v * 0.81, 28.77 + v * 0.35, w),
    f(-4.31 + v * 0.51, 26.92 + v, w),
    f(0, 26.61 + v, w),
    f(4.31 - v * 0.51, 26.92 + v, w),
    f(7.64 - v * 0.81, 28.77 + v * 0.35, w),
    f(9.21 - v, 32.19, w),
    f(9.87 - v, 39.76, w)
  ]
  const follow = (a, c, colour, mode = 'steel', gain = 1) => {
    for (let i = 1; i < a.length; i++)
      b.face([a[i - 1], a[i], c[i], c[i - 1]], colour, mode, undefined, 0.8, gain)
  }
  follow(ribs(0, -9.38), ribs(0, 9.38), oxide)
  follow(ribs(0.21, -9.38), ribs(0.21, 9.38), steel)
  for (let i = 0; i < 9; i++) {
    const z = 9.32 - i * 2.33
    follow(ribs(-0.14, z), ribs(1.03, z), i % 2 ? rust : yellow)
    follow(ribs(1.03, z - 0.11), ribs(1.03, z + 0.11), zinc)
    if (i % 2 === 0) {
      follow(ribs(-0.17, z - 0.48), ribs(-0.17, z + 0.24), navy)
      follow(ribs(-0.19, z - 0.26), ribs(-0.19, z + 0.02), i === 8 ? ice : warm, 'flat', 1.12)
    } else {
      follow(ribs(-0.09, z - 0.13), ribs(-0.09, z + 0.13), rust)
    }
  }
  for (const s of [-1, 1]) {
    beam(f(9.79 * s, 39.57, -9.52), f(9.79 * s, 39.57, 9.52), 0.74, steel, 'steel', 0.62)
    beam(f(9.79 * s, 39.92, -9.52), f(9.79 * s, 39.92, 9.52), 0.19, mint, 'flat', 0.21, 1.57)
    for (const z of [-1, 1]) {
      const p = f(9.62 * s, 39.76, 7.8 * z)
      cable(f(4.16 * s, 45.36, z * 0.67), p, 0.24, yellow, 'flat', 0.94)
      box(p, 1.39, 1.71, 1.17, hazard, yaw)
      beam(f(8.69 * s, 36.85, 7.8 * z), f(0, 32.28, 7.8 * z), 0.53, steel)
      beam(f(8.83 * s, 32.09, 7.8 * z), f(0, 32.28, 7.8 * z), 0.42, yellow)
      halo(f(9.61 * s, 39.73, 8.39 * z), 11, 11, warm, yaw, 0.64)
    }
    beam(f(9.61 * s, 36.18, -9.45), f(9.61 * s, 36.18, 9.45), 0.19, navy, 'steel', 0.66)
    cable(f(9.77 * s, 36.18, -9.45), f(9.77 * s, 36.18, 9.45), 0.24, hazard, 'flat', 1.09)
    // Shoulder welds, access ladder and stencilled lifting points.
    const shell = (z, y) => f((9.28 + (y - 32.19) * 0.087) * s, y, z)
    for (let i = 0; i < 13; i++) {
      const z = -8.6 + i * 1.43
      beam(shell(z, 32.21), shell(z, 39.74), 0.13, i % 3 ? 0x713d2b : rust, 'steel', 0.19)
    }
    for (const z of [6.42, 7.59]) beam(shell(z, 32.36), shell(z, 39.71), 0.16, yellow, 'flat', 0.12, 0.83)
    for (let i = 0; i < 10; i++) {
      const y = 32.61 + i * 0.73
      cable(shell(6.42, y), shell(7.59, y), 0.12, zinc, 'flat')
    }
    for (const z of [-6.19, -7.95, 2.52]) {
      const a = (u, y) => f(s * (9.83 + 0.087 * (y - 37.66)), y, z + u)
      const mark = (u, y, v, h) => cable(a(u, y), a(v, h), 0.21, hazard, 'flat', 1.32)
      mark(0, 37.01, 0, 39.04)
      for (const k of [-1, 1]) mark(0, 39.04, 0.58 * k, 38.26)
    }
    for (let i = 0; i < 5; i++) {
      const z = -8.93 + i * 4.42
      box(f(9.92 * s, 36.72, z), 0.44, 0.41, 0.94, ice, yaw, 'flat', 1.76)
    }
  }
}

// Tapered broadcast mast over a two-storey harbour observatory. The
// triangular braces stay legible against the open sea as the road climbs.
function lookout(b) {
  const { beam, box, cable, drum, halo, reflect } = b
  const f = frame([-299, 0, 585])
  const rose = 0xff487b,
    shell = 0xffbcc7,
    gold = 0xffb954
  const at = (k, r, y) => f(r * cos(k), y, r * sin(k))
  const ring = (y, r, hue, light = 1.8) => {
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8
      cable(at(a, r, y), at(a + PI / 8, r, y), 0.42, hue, 'flat', light)
    }
  }
  drum(f(0, -1, 0), 24.37, 4.8, 24.37, navy, 16)
  drum(f(0, 3.8, 0), 20.58, 6.38, 16.81, zinc, 16)
  drum(f(0, 10.18, 0), 16.81, 3.24, 16.81, pool, 16)
  drum(f(0, 13.42, 0), 16.86, 2.13, 15.63, steel, 16)
  drum(f(0, 15.48, 0), 3.57, 57.1, 3.57, zinc)
  for (let i = 0; i < 8; i++) {
    const k = (i * PI) / 4
    const section = (j, t) => at(k + (t * PI) / 4, 15 - 1.77 * j, 15.21 + 9.61 * j)
    beam(section(0, 0), section(6, 0), 1.37, rose, 'flat', 0.92, 1.63, false)
    for (let j = 0; j < 6; j++) {
      const paint = j % 3 === 2 ? shell : rose
      beam(section(j, j % 2), section(j + 1, 1 - (j % 2)), 0.79, paint, 'flat', 0.71, 1.31, false)
      cable(section(j, 0), section(j, 1), 0.61, paint, 'flat', 1.7)
      if (i % 2 === 0 && j === 4) {
        const p = section(j, 0)
        box(p, 1.37, 1.41, 1.66, hot, 0, 'flat', 2.51)
        halo(p, 14.72, 18.11, rose, k - PI * 0.5, 0.44)
      }
    }
    beam(section(5, 0), at(k, 12.21, 73.03), 1.13, shell, 'flat', 0.82, 2.11)
    box(at(k, 22.42, 4.46), 1.24, 0.84, 1.31, gold, 0, 'flat', 2.1)
    reflect(at(k, 24.4, 0.05), 13, 32, rose, k - PI * 0.5, 0.7)
  }
  ring(15.93, 15.61, rose)
  ring(34.12, 11.31, shell)
  for (const [y, r, h, top, hue] of [
    [72.56, 11.11, 1.74, 13.2, rose],
    [74.3, 13.2, 3.14, 13.2, pool],
    [77.44, 13.2, 1.07, 13.86, steel],
    [78.51, 13.86, 2.36, 13.86, 0x731e49],
    [80.87, 13.9, 0.83, 14.31, navy],
    [81.7, 11.26, 2.11, 8.33, zinc],
    [83.81, 3.6, 3.64, 2.33, steel]
  ]) {
    drum(f(0, y, 0), r, h, top, hue, 16)
  }
  ring(72.92, 12.21, rose, 2.91)
  ring(77.82, 13.78, rose)
  ring(81.61, 14.36, shell)
  for (let i = 0; i < 24; i++) {
    const k = (i * PI) / 12
    const a = (t, r, y) => at(k + (t * PI) / 12, r, y)
    b.face(
      [a(0.04, 13.26, 74.57), a(0.96, 13.26, 74.57), a(0.96, 13.26, 77.27), a(0.04, 13.26, 77.27)],
      i % 6 ? warm : mint,
      'flat',
      undefined,
      0.65,
      1.87
    )
    if (!(i % 3)) halo(a(0.5, 14.27, 77.38), 21, 29, rose, k - PI * 0.5, 0.34)
  }
  const light = f(0, 99.31, 0)
  drum(f(0, 87.41, 0), 2.43, 9.11, 0.43, rose, 8, 'flat', 1.91)
  cable(f(0, 96.51, 0), light, 0.89, zinc)
  ring(87.47, 2.89, shell)
  box(light, 1.43, 1.55, 1.37, hot, 0, 'pulse2', 4.7)
  halo(light, 16, 19, hot, PI, 0.91)
}

export function* heavyLift(b) {
  b.zone('Nanko block lift')
  yield
  pontoon(b)
  yield
  tower(b)
  yield
  truss(b)
  yield
  sling(b)
  yield
  lookout(b)
}
