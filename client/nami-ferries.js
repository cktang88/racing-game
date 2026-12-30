import { frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { PI, sin, cos } = Math
const red = 0xff5642
const chalk = 0xf6ede1,
  slate = 0x546a88,
  iron = 0x253454,
  dark = 0x132234,
  steel = 0xbfd4e4
const foam = 0xd2ffff,
  led = 0x51f8ec,
  jade = 0x0e686f,
  cobalt = 0x244890,
  pool = 0x168ba3
const coral = 0xe6512e,
  orange = 0xff7e2f,
  hatch = 0x942f29,
  amber = 0xffbf69,
  candle = 0xffe4a7

// Dimensional lines at the waterline, rubbing strake and forecastle.
// Each row gives half-beam and the flare and rake of the bow.
const stations = [
  [-54, 6.1, 0.28, -1.9],
  [-52, 8.9, 0.22, -1.27],
  [-48, 10.1, 0.18, -0.36],
  [-38, 10.6, 0.1, 0],
  [22, 10.6, 0.1, 0],
  [29, 10.24, 0.18, 0.23],
  [36, 9.44, 0.3, 0.86],
  [42, 8.23, 0.51, 1.61],
  [48, 6.28, 0.84, 2.55],
  [52, 4.41, 1.19, 3.25],
  [55, 2.27, 1.55, 4.27],
  [57, 0.11, 1.84, 5.12]
]
function hull(b, f) {
  const { box, cable, face } = b
  for (const side of [-1, 1]) {
    const p = (i, h, width = 1, up = 0, flare = 0) => {
      const [x, w, shear, rake] = stations[i]
      return f(x + rake * up, h + shear * up, side * (w * width + flare))
    }
    for (let i = 0; i < stations.length - 1; i++) {
      const a = (...v) => p(i, ...v),
        c = (...v) => p(i + 1, ...v)
      const shell = (u, v, colour, mode = 'steel', shade = 0.71, gain = 1) =>
        face([a(...u), c(...u), c(...v), a(...v)], colour, mode, undefined, shade, gain)
      shell([-2, 0.81], [1.71, 0.93, 0.07], hatch)
      shell([1.71, 0.93, 0.07], [5.43, 1, 0.64], chalk)
      shell([5.43, 1, 0.64], [6.74, 1, 0.74], cobalt)
      shell([6.74, 1, 0.74], [7.42, 1, 0.79], jade)
      shell([7.42, 1, 0.79], [10.91, 1, 1], chalk)
      shell([10.91, 1, 1], [11.34, 1.02, 1], slate)
      shell([11.34, 1.02, 1], [11.47, 1, 1], led, 'flat', 0.82, 1.61)
      face([a(11.47, 1, 1), c(11.47, 1, 1), c(11.47, 0, 1), a(11.47, 0, 1)], slate)
      cable(a(12.49, 1, 1), c(12.49, 1, 1), 0.1, chalk)
      cable(a(12.01, 1, 1), c(12.01, 1, 1), 0.074, slate)
      const n = Math.max(2, Math.ceil((stations[i + 1][0] - stations[i][0]) / 3.16))
      const mix = (x, y, t) => x.map((u, j) => u + t * (y[j] - u))
      for (let j = 0; j < n; j++) {
        const u = j / n
        cable(mix(a(11.36, 1, 1), c(11.36, 1, 1), u), mix(a(12.54, 1, 1), c(12.54, 1, 1), u), 0.091, steel)
      }
      if (i >= 2 && i < 10) {
        for (let j = 0; j < n; j++) {
          const low = [8.52, 1, 0.87, 0.05],
            high = [9.68, 1, 0.93, 0.05]
          const q = (j + 0.21) / n,
            r = (j + 0.79) / n
          face(
            [
              mix(a(...low), c(...low), q),
              mix(a(...low), c(...low), r),
              mix(a(...high), c(...high), r),
              mix(a(...high), c(...high), q)
            ],
            i === 8 || (j + i) % 9 < 5 ? dark : (j + i) % 3 ? 0xffbb73 : 0x84bac9,
            'flat',
            undefined,
            0.48,
            0.87
          )
        }
      }
    }
    // The port/starboard navigation strips continue over the undercut.
    const a = p(10, 10.31, 1, 0.98, 0.12),
      c = p(11, 10.31, 1, 0.98, 0.12)
    cable(a, c, 0.31, side > 0 ? led : 0xff5140, 'flat', 2.53)
    for (const k of [0, 1]) {
      const i = k === 0 ? 0 : stations.length - 1
      face([p(i, -2, 0.81), p(i, 11.34, 1, 1), p(i, 11.34, 0, 1), p(i, -2, 0)], steel)
    }
  }
  // Paired capstans feed chain through bow rollers. A recessed hatch and
  // single stay give scale to the otherwise broad forecastle.
  box(f(41.1, 12.04, 0), 8.11, 0.64, 4.51, steel)
  box(f(41.1, 12.41, 0), 7.61, 0.16, 4.05, pool)
  for (const side of [-1, 1]) {
    b.drum(f(49, 12.23, 3.4 * side), 0.83, 1.09, 0.92, iron, 12)
    b.drum(f(49, 13.29, 3.4 * side), 1.13, 0.18, 1.13, steel, 12)
    b.drum(f(49, 13.47, 3.4 * side), 0.64, 0.16, 0.64, coral, 12)
    cable(f(49, 12.93, 3.4 * side), f(56.8, 13.02, 1.83 * side), 0.24, iron)
    box(f(53.2, 12.99, 4.41 * side), 1.61, 0.31, 0.61, chalk)
    cable(f(53.2, 13.15, 4.41 * side), f(53.2, 13.49, 4.41 * side), 0.39, iron)
  }
  b.drum(f(59.17, 12.91, 0), 0.15, 4.41, 0.092, chalk, 6)
  box(f(59.17, 17.46, 0), 0.37, 0.31, 0.37, foam, 0, 'flat', 2.4)
  cable(f(59.17, 16.89, 0), f(53.2, 13.31, 0), 0.079, iron)
  // Stern vehicle door with paired fenders and ventilated upper grille.
  const end = frame(f(-55.34, 0, 0), PI * 0.5)
  box(end(0, 5.73, 0), 1.66, 9.74, 10.59, dark)
  box(end(0, 5.56, 0.91), 0.34, 9.13, 9.83, slate)
  for (let j = 0; j < 9; j++) {
    box(end(0, 1.73 + 1.01 * j, 1.12), 0.21, 0.27, 9.47, j % 2 ? steel : chalk)
  }
  for (const s of [-1, 1]) {
    box(end(5.21 * s, 6.07, 0.89), 0.84, 8.87, 0.58, iron)
    box(end(5.21 * s, 10.51, 1.34), 0.14, 0.38, 0.62, orange, 0, 'flat', 1.76)
    cable(end(5.23 * s, 9.81, 1.28), end(5.23 * s, 2.17, 1.28), 0.17, led, 'flat', 1.33)
    box(end(5.97 * s, 8.41, 1.14), 1.14, 3.11, 0.73, iron)
    for (let i = 0; i < 5; i++) {
      const y = 7.18 + i * 0.61
      box(end(5.97 * s, y, 1.78), 0.18, 0.39, 0.83, i % 2 ? dark : orange, 0, 'flat', 1.21)
    }
  }
}

// Saloon, boat deck and sleeping cabins, stern to bow. Bulkheads separate
// pools of light. A dot is unlit glass, a dash is plating, D a deck door.
const windows = ['ww..-D-aaaw-..-D-cc..--wwa', '--D-..-c..--D--...-c--D--', '.a..ww-.a...--c..a...-ww.']
const glass = { w: candle, c: 0xa6edff, a: 0xffad67, '.': 0x224257 }

function gallery(b, wall, level, width, side) {
  const row = windows[level]
  const pitch = width / row.length
  const panel = (u, v, depth, w, h, tint, gain = 1, shade = 0.37) => {
    const left = u - w / 2,
      right = u + w / 2
    b.face(
      [wall(left, v, depth), wall(right, v, depth), wall(right, v + h, depth), wall(left, v + h, depth)],
      tint,
      'flat',
      undefined,
      shade,
      gain
    )
  }
  // A protected walk behind the stanchions below, a deep shadow behind
  // the davits, then small, separated windows above the lifeboats.
  if (level < 2) panel(0, 0.1, 0.025, width - 0.32, 3.02, dark, 0.88, 0.58)
  for (let k = 0; k < row.length; k++) {
    const u = (k + 0.5) * pitch - width / 2
    const key = row[side > 0 ? k : row.length - 1 - k]
    if (key === '-') continue
    if (key === 'D') {
      panel(u, 0.09, 0.062, 1.34, 2.47, steel, 0.65)
      panel(u, 0.11, 0.09, 1.11, 2.32, jade, 0.91)
      panel(u, 1.28, 0.121, 0.61, 0.81, foam, 1.28)
      panel(u, 2.75, 0.063, 1.52, 0.14, foam, 1.79)
      continue
    }
    const cabin = level === 2
    const bottom = cabin ? 1.21 : level ? 1.05 : 0.74
    const height = cabin ? 1.11 : level ? 1.32 : 1.81
    const w = cabin ? 1.27 : level ? 1.54 : 2.48
    if (cabin) panel(u, bottom - 0.09, 0.027, w + 0.2, height + 0.18, dark, 0.82)
    const gain = key === '.' ? 0.61 : 0.96 + 0.42 * sin(1.7 * k + side)
    panel(u, bottom, 0.062, w, height, glass[key], gain)
    // Drawn curtains in the cabins. The saloon has a high transom.
    if (cabin && key !== '.' && k % 3) {
      const curtain = w * (k % 2 ? 0.28 : 0.53)
      panel(u + side * (w - curtain) * 0.5, bottom, 0.096, curtain, height, amber, gain * 0.31)
    } else if (!level && key !== '.') {
      panel(u, 2.11, 0.096, w, 0.088, dark)
    }
  }
  // Fit the lamps under individual overhangs. Keep the space between
  // them dark instead of outlining every deck with a continuous tube.
  const bays = level === 0 ? 12 : 6
  for (let k = 0; k <= bays; k++) {
    const u = (k / bays - 0.5) * width
    if (!level) b.beam(wall(u, -0.08, 1.21), wall(u, 3.51, 1.28), 0.22, chalk, 'steel', 0.22, 1, false)
    if (k === bays || (level === 2 ? k % 3 !== 1 : (k + level) % 4 === 2)) continue
    const lamp = (k + 2 * level) % 3 ? foam : candle
    panel(u + width / (2 * bays), 3.35, 1.15, level ? 2.19 : 3.61, 0.135, lamp, 1.89, 0.91)
  }
}

function decks(b, f) {
  const { box, face, cable, beam } = b
  for (let j = 0; j < 3; j++) {
    const w = 8.74 - j * 0.56,
      x0 = -48.61 + j * 4.18,
      x1 = 32.34 - j * 1.97
    const width = x1 - x0,
      x = (x1 + x0) * 0.5
    const y = 11.58 + j * 3.84
    box(f(x, y + 1.91, 0), width, 3.84, 2 * w, chalk)
    box(f(x, y + 3.67, 0), width + 1.83, 0.38, w * 2 + 2.76, steel)
    box(f(x, y + 3.23, 0), width + 1.77, 0.28, w * 2 + 2.24, pool)
    for (const side of [-1, 1]) {
      const wall = (u, v, e) => f(x + u, y + v, side * (w + e))
      gallery(b, wall, j, width, side)
    }
    for (const side of [-1, 1]) {
      const front = side < 0 ? x0 : x1
      const end = (u, v, e) => f(front + side * e, y + v, u)
      box(end(0, 1.83, 0.12), 0.31, 2.31, w * 2 - 0.23, dark)
      for (let k = 0; k < 7; k++) {
        const z = ((k - 3) * (2 * w - 0.69)) / 7
        const width = j === 2 ? 1.04 : (2 * w - 0.69) / 7 - 0.45
        const hue = (k + j * 2 + side + 7) % 7 < 4 ? 0x24445e : j === 1 ? 0x91dcea : candle
        face(
          [
            end(z - width * 0.5, j === 2 ? 1.43 : 0.95, 0.31),
            end(z + width * 0.5, j === 2 ? 1.43 : 0.95, 0.31),
            end(z + width * 0.5, 2.67, 0.31),
            end(z - width * 0.5, 2.67, 0.31)
          ],
          hue,
          'flat',
          undefined,
          0.32,
          1.31
        )
        if (!j) cable(end(z, 1.87, 0.34), end(z, 2.71, 0.34), 0.087, iron)
        if (side < 0) beam(end(z, -0.12, 1.27), end(z, 1.02, 1.27), 0.11, steel)
      }
      cable(end(-w, 0.23, 0.34), end(w, 0.23, 0.34), 0.17, led, 'flat', 1.74)
      cable(end(-w, 3.31, 0.94), end(w, 3.31, 0.94), 0.17, j === 1 ? amber : led, 'flat', 1.64)
      if (side < 0) {
        box(end(0, -0.08, 0.97), 2.82, 0.38, w * 2 + 1.98, steel)
        for (const v of [0.51, 0.99]) cable(end(-w, v, 1.27), end(w, v, 1.27), 0.11, chalk)
        for (const z of [-w, w]) beam(end(z, -0.18, 0.99), end(z, 3.09, 0.59), 0.26, steel)
      }
    }
  }
  // Lifeboat cradles. Orange hulls sit in front of the glass galleries.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const centre = -34.18 + k * 13.94
      const boat = (u, y, v) => f(centre + u, 16.22 + y, side * (9.44 + v))
      const rail = (width, depth, y) => [
        boat(-width + 0.84, y, -depth),
        boat(width - 0.84, y, -depth),
        boat(width, y, 0),
        boat(width - 0.84, y, depth),
        boat(-width + 0.84, y, depth),
        boat(-width, y, 0)
      ]
      b.join(rail(3.91, 0.64, -0.54), rail(5.31, 1.31, 0.39), coral, 'steel', 0.43)
      b.join(rail(5.31, 1.31, 0.39), rail(5.29, 1.28, 0.82), orange, 'flat', 0.76, false, 0.96)
      b.join(rail(5.29, 1.28, 0.82), rail(3.44, 0.81, 1.68), chalk, 'steel', 0.71, true)
      // Glazing follows the sloping canopy. Narrow it with the roof so
      // the end panes stay on the shell, even on a view along the ship.
      const pane = (u, v) => boat(u * (1.53 - 0.42 * v), 0.82 + 0.86 * v, 1.31 - 0.47 * v)
      for (let i = -2; i <= 2; i++)
        face([pane(i - 0.42, 0.15), pane(i + 0.42, 0.15), pane(i + 0.42, 0.74), pane(i - 0.42, 0.74)], dark)
      for (const x of [-1, 1]) {
        cable(boat(x * 4, -0.51, 1.52), boat(x * 4.86, 3.12, 0.96), 0.27, steel)
        cable(boat(x * 4.86, 3.12, 0.96), boat(x * 4.86, 3.12, -1.96), 0.28, steel)
      }
    }
  }
}

function bridge(b, f) {
  const { box, beam, cable, drum } = b
  // Wrap the wheelhouse windows around the bow-facing facets.
  const plan = [
    [-8, -8],
    [5.83, -8],
    [9.44, -5.83],
    [11.14, 0],
    [9.44, 5.83],
    [5.83, 8],
    [-8, 8]
  ]
  const rim = (y, reach) => plan.map(([x, z]) => f(23.72 + x * reach, y, z * reach))
  b.join(rim(22.81, 1.06), rim(24.31, 1.03), chalk, 'steel', 0.71, true)
  b.join(rim(24.31, 1.03), rim(26.81, 1.14), 0x255576, 'flat', 0.37, false, 0.78)
  b.join(rim(26.81, 1.14), rim(27.18, 1.17), led, 'flat', 0.94, false, 1.52)
  b.join(rim(27.18, 1.17), rim(27.67, 1.19), chalk, 'steel', 0.71, true)
  const bottom = rim(24.2, 1.04),
    top = rim(26.9, 1.16)
  for (let j = 0; j < plan.length; j++) {
    const n = (j + 1) % plan.length
    for (let i = 0; i < 4; i++) {
      const point = r => r[j].map((u, k) => u + (r[n][k] - u) * i * 0.25)
      cable(point(bottom), point(top), 0.14, steel)
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [15.2, 30.77]) {
      beam(f(x, 22.95, s * 6.01), f(x, 24.39, s * 9.22), 0.64, slate)
    }
    box(f(24.61, 24.16, s * 8.54), 14.62, 0.65, 2.34, steel)
    box(f(30.64, 24.41, s * 9.81), 1.91, 0.59, 0.55, s < 0 ? 0xff3b2c : led, 0, 'flat', 1.86)
  }
  const mast = (x, y, z) => f(x + 19.22, y + 27.61, z)
  beam(mast(0, 0, 0), mast(-0.77, 6.41, 0), 0.46, iron)
  for (const [k, y, w] of [
    [0, 1.86, 8.37],
    [1, 3.68, 5.28],
    [2, 5.64, 3.19]
  ]) {
    box(mast(-y * 0.11, y, 0), 0.28, 0.29, w, steel)
    for (const z of [-w * 0.41, w * 0.41]) {
      drum(mast(-y * 0.11, y + 0.1, z), 0.146, 0.62, 0.08, chalk, 6)
      box(mast(-y * 0.11, y + 0.83, z), 0.22, 0.22, 0.22, k === 2 ? red : amber, 0, 'flat', 2.4)
    }
  }
  cable(mast(-0.74, 6.2, 0), mast(9.21, 0.03, 0), 0.091, iron)
  cable(mast(-0.74, 6.2, 0), mast(-34.91, 2.13, 0), 0.089, iron)
  // Raked twin-exhaust funnel with a Teal wave insignia.
  const duct = (x, y, z) => f(x - 16.51 - y * 0.41, y + 22.87, z)
  const rimF = (y, w, d) => [
    duct(-w, y, -d),
    duct(w, y, -d),
    duct(w + 0.93, y, 0),
    duct(w, y, d),
    duct(-w, y, d),
    duct(-w - 0.73, y, 0)
  ]
  const rows = [
    [0, 4.52, 3.74],
    [2.32, 4.24, 3.51],
    [5.41, 4.03, 3.34],
    [6.11, 3.99, 3.31],
    [7.74, 3.82, 3.26]
  ]
  for (let j = 1; j < rows.length; j++)
    b.join(rimF(...rows[j - 1]), rimF(...rows[j]), [0, slate, pool, chalk, dark][j], 'steel', 0.67, j === 4)
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++)
      cable(
        duct(-2.66, 2.67 + k * 0.58, 3.63 * side),
        duct(2.31, 3.47 + k * 0.58, 3.59 * side),
        0.27,
        led,
        'flat',
        1.69
      )
    drum(duct(0, 7.73, 1.41 * side), 1.26, 1.31, 1.1, dark, 12)
  }
}

const bearing = PI + 1.15
const mooring = [-25, 0, 308]
const berth = frame(mooring, bearing)

function ship(b, sources) {
  const f = frame([0, 0, 0])
  // Small tidal heave and mooring surge. Keep the two material batches
  // rigidly attached and leave the waterline reflections in world space.
  b.motion('Aonagi', mooring, bearing, (tide, t) => {
    tide.roll = 0.012 * sin(t * 0.93) + 0.007 * sin(t * 0.69)
    tide.surge = 0.71 * sin(t * 0.34)
    tide.heave = 0.22 * sin(t * 1.3)
  })
  hull(b, f)
  decks(b, f)
  bridge(b, f)
  sources.push({
    at: berth(-19.7, 30.84, 0),
    colour: 0x7dbbea,
    rise: 17,
    width: 9.7,
    wind: -10,
    period: 4.13,
    reach: 207,
    gain: 0.11
  })
  for (const side of [-1, 1]) {
    const end = bearing + (side > 0 ? 0 : PI)
    for (const x of [-42, -19, 6, 24, 37]) {
      const c = x === 24 ? led : amber
      b.halo(berth(x, 18.58, side * 11.12), 18, 14, c, end, 0.59)
      b.reflect(berth(x, 0.062, side * 11.4), 16, 29, c, end, 0.68)
    }
    b.halo(berth(32, 26.22, side * 9.32), 19, 16, led, end, 0.57)
  }
}

function terminal(b) {
  const { panel, box, face, beam, halo, cable, reflect } = b
  const f = frame([-143, 0, 211])
  box(f(0, 7.25, 0), 72.94, 15.09, 23.52, slate)
  box(f(0, 14.83, 0), 73.76, 0.52, 23.87, steel)
  box(f(0, 15.19, 0.76), 73.98, 0.21, 23.84, jade)
  for (const x of [-31, -23, -15, -7, 1, 9, 17, 25, 33]) {
    box(f(x, 7.84, 11.93), 1.01, 15.87, 0.86, iron)
    box(f(x, 14.39, 12.24), 1.42, 1.31, 0.81, steel)
    box(f(x, 14.86, 12.73), 1.94, 0.21, 0.71, led, 0, 'flat', 1.8)
    box(f(x, 6.11, 12.34), 1.19, 0.43, 0.51, led, 0, 'flat', 1.37)
    reflect(f(x, 0.064, 12.87), 6.1, 21, led, 0, 0.58)
  }
  box(f(0, 19.62, -2.52), 66.71, 8.81, 11.73, iron)
  for (let k = 0; k < 8; k++) {
    const x = (k - 3.5) * 8.33
    panel(
      f(x, 19.74, 3.37),
      8.24,
      7.43,
      0,
      'city',
      [k * 0.125, 0.61, k * 0.125 + 0.124, 0.731],
      k % 3 === 0 ? 0x70eee5 : 0xffdfa3,
      1.24
    )
    box(f(x, 24.21, 3.41), 8.14, 0.43, 0.38, led, 0, 'flat', 1.44)
    for (const j of [-1, 1]) {
      box(f(x + 2.24 * j, 17.07, 4.31), 3.71, 1.06, 1.92, steel)
      box(f(x + 2.24 * j, 16.84, 5.33), 3.51, 0.59, 0.11, pool)
    }
  }
  // Parallel vaults and a sawtooth of inclined columns. Skylight strips
  // interrupt the white zinc panels between the curved front arches.
  const ribs = 4,
    w = 17.77
  for (let i = 0; i < ribs; i++) {
    const x = (i - 1.5) * w
    const point = (j, r, d = 0) => {
      const a = (j / 12 - 0.5) * PI
      return f(x + sin(a) * w * 0.5, 23.16 + 6.39 * cos(a) - r + 0.16 * d, 11.74 + d)
    }
    for (let j = 0; j < 12; j++) {
      const p = (y, d) => point(j, y, d),
        q = (y, d) => point(j + 1, y, d)
      face([p(0, 0), q(0, 0), q(0, -18.61), p(0, -18.61)], j % 4 === 2 ? 0x44989f : steel)
      face([p(0.89, 0.19), q(0.89, 0.19), q(0, 0.19), p(0, 0.19)], jade)
      cable(p(0.92, 0.26), q(0.92, 0.26), 0.16, led, 'flat', 2.22)
      cable(p(-0.04, 0.19), q(-0.04, 0.19), 0.14, chalk)
      if (j % 2 === 0) beam(p(0.79, 0.11), p(0.09, -9), 0.22, steel, 'steel', 0.26, 1, false)
    }
    for (const j of [-1, 1]) {
      const x0 = x + j * (w * 0.47)
      beam(f(x0, 15.2, 10.52), f(x0, 23.14, 11.7), 0.57, steel)
      cable(f(x0, 19.47, 11.1), f(x0 - j * 3.44, 27.47, 11.67), 0.39, steel)
      box(f(x0, 21.52, 11.87), 0.66, 0.34, 0.53, amber, 0, 'flat', 1.93)
      if (j < 0) halo(f(x0, 23.17, 12.34), 18, 15, led, 0, 0.54)
    }
  }
  for (const end of [-1, 1]) {
    const side = -PI * 0.5 * end
    panel(f(33.39 * end, 19.55, -1.62), 9.92, 6.51, side, 'city', [0.29, 0.43, 0.48, 0.58], 0xffdcac, 1.12)
    box(f(33.61 * end, 20.72, 0), 0.73, 7.29, 14.84, iron)
    panel(f(34.06 * end, 20.72, 0), 14.62, 7.01, side, 'signs', signUV('ferry'), foam, 1.14)
    halo(f(34.4 * end, 21.6, 0), 19, 15, led, side, 0.62)
  }
  box(f(-1, 21.58, 12.77), 20.02, 7.84, 0.89, iron)
  panel(f(-1, 21.58, 13.27), 19.72, 7.44, 0, 'signs', signUV('ferry'), foam, 1.14)
  halo(f(-1, 21.58, 13.88), 27, 13, led, 0, 0.55)
}

function landing(b) {
  const { box, drum, cable, beam, halo, reflect } = b
  // Bollards grab the stern. Keep the bow in open water so its leading
  // lights rake across the outside of the first harbour hairpin.
  for (const [x, w] of [
    [-43, 11],
    [-26, 14],
    [-10, 13]
  ]) {
    const f = frame(berth(x, 0, 16), bearing)
    box(f(0, 3.18, 0), w, 7.84, 7.2, slate, bearing)
    box(f(0, 7.27, 0), w + 0.33, 0.41, 7.61, steel, bearing)
    for (const side of [-1, 1]) {
      const u = w * 0.38 * side
      box(f(u, 4.01, -3.95), 1.82, 7.24, 0.73, dark, bearing)
      drum(f(u, 7.45, -1.41), 0.36, 1.22, 0.29, coral, 8)
      drum(f(u, 8.62, -1.41), 0.49, 0.19, 0.5, orange, 8)
      const end = side * 2.41 + 1.76
      cable(f(u, 8.29, -1.41), f(u + end * 0.5, 8.33, -3.3), 0.094, steel)
      cable(f(u + end * 0.5, 8.33, -3.3), f(u + end, 11.01, -7.91), 0.094, steel)
    }
    drum(f(0, 7.45, 2.59), 0.31, 10.37, 0.16, iron, 7)
    beam(f(0, 17.66, 2.55), f(0, 18.34, -0.71), 0.27, slate)
    box(f(0, 18.23, -0.37), 1.63, 0.34, 2.02, led, bearing, 'flat', 1.76)
    halo(f(0, 18.13, -0.31), 11, 12, led, bearing, 0.65)
    reflect(f(0, 0.062, 3.91), 8, 19, pool, bearing, 0.47)
  }
}

export function packetTerminal(b, sources) {
  b.zone('Aonagi terminal')
  terminal(b)
  landing(b)
  ship(b, sources)
}
