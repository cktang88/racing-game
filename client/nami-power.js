import { frame, tau } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { sin, cos, PI } = Math
const steel = 0x586c8a,
  carbon = 0x1d2b46,
  nickel = 0xb7b2ab,
  cement = 0x879fb6
const zinc = 0xa2b7c4,
  rust = 0x933e38,
  red = 0xea441c,
  copper = 0xce7847
const ice = 0x73cfff,
  cobalt = 0x467fff,
  lilac = 0xb58bff
const sodium = 0xff8a33,
  torch = 0xff4027,
  tungsten = 0xffdea5,
  white = 0xf4f6ff

// Water-cooled furnaces depend on a tidal basin. Catwalks, light cages and
// exposed service galleries on the sill are visible over the parapet.
function basin(b) {
  const { box, beam, cable, halo, reflect } = b
  box([258, 3, 553], 101, 8, 151, carbon)
  box([188, 3.14, 608], 46, 8, 53, steel)
  box([258, 7, 553], 102, 0.85, 152, steel)
  box([188, 7.13, 608], 47, 0.86, 54, cement)
  for (const [x, z, w, hue] of [
    [207.5, 529.5, 104, ice],
    [165, 608, 53, sodium]
  ]) {
    const f = frame([x, 0, z], PI * 0.5)
    const bays = Math.floor(w / 7)
    for (let i = 0; i < bays; i++) {
      const x0 = (i / bays - 0.5) * w,
        x1 = ((i + 1) / bays - 0.5) * w,
        mid = (x0 + x1) * 0.5
      box(f(x0, 3.68, 0.41), 1.29, 8.04, 1.31, cement, PI * 0.5)
      box(f(x0, 4.04, 1.44), 1.76, 6.83, 0.91, carbon, PI * 0.5)
      box(f(mid, 6.27, 0.38), 3.28, 0.31, 0.44, hue, PI * 0.5, 'flat', 1.36)
      beam(f(x0, 1.39, 0.17), f(x1, 6.88, 0.17), 0.38, steel)
      cable(f(mid, 7.22, 0.49), f(mid, 8.77, 0.49), 0.18, steel)
      reflect(f(mid, 0.062, 1.08), 6.94, 27, hue, PI * 0.5, 0.61)
      if (!(i % 3)) halo(f(mid, 6.34, 0.61), 17, 10, hue, PI * 0.5, 0.46)
    }
    for (const y of [8.08, 8.73]) cable(f(-w * 0.5, y, 0.49), f(w * 0.5, y, 0.49), 0.13, nickel)
  }
}

function stack(b, sources, x, z, h, r, hue) {
  const { drum, box, cable, beam, halo } = b
  const f = frame([x, 7, z])
  const levels = [0, 0.14, 0.68, 0.79, 0.89, 0.94, 1]
  const base = i => f(0, (h - 7) * levels[i], 0)
  const width = i => r * (1.27 - 0.48 * Math.sqrt(levels[i]))
  const sides = 16
  for (let i = 1; i < levels.length; i++) {
    const p = base(i - 1)
    drum(
      p,
      width(i - 1),
      base(i)[1] - p[1],
      width(i),
      [0, carbon, cement, rust, nickel, rust, steel][i],
      sides
    )
  }
  const angular = (t, k, y) => f(k * cos(t), y, k * sin(t))
  for (const i of [2, 4, 6]) {
    const y = base(i)[1] - 7 - 0.41,
      r = width(i) + 0.87
    drum(f(0, y - 0.37, 0), r * 0.93, 0.47, r, carbon, sides)
    drum(f(0, y + 0.07, 0), r, 0.24, r, i === 6 ? red : hue, sides, 'flat', 2.31)
    for (let j = 0; j < sides; j++) {
      const t = (j * tau) / sides,
        n = ((j + 1) * tau) / sides
      cable(angular(t, r, y + 1.41), angular(n, r, y + 1.41), 0.093, nickel)
      if (!(j % 2)) cable(angular(t, r, y + 0.22), angular(t, r, y + 1.46), 0.13, steel)
      if (i === 6 && !(j % 4)) {
        const p = angular(t, r, y + 1.71)
        box(p, 0.59, 0.61, 0.57, torch, 0, 'flat', 3.14)
        halo(p, 11, 14, torch, t + PI * 0.5, 0.83)
      }
    }
  }
  for (const t of [-0.83, 2.47, 3.44]) {
    const a = (i, d = 0) => angular(t + d, width(i) + 0.32, base(i)[1] - 7)
    beam(a(1), a(6), 0.47, steel)
    for (const d of [-0.14, 0.14]) cable(a(1, d), a(6, d), 0.17, copper)
  }
  sources.push({
    at: f(0, h - 7, 0),
    colour: hue,
    rise: 42,
    width: r * 7.52,
    wind: 30,
    period: 7.9 + r,
    reach: 365,
    gain: 0.097
  })
}

// Hyperboloid shells grow inwards to the throat, then turn outwards at
// the lip. Separate tinted relief bands face a row of blue uplighters.
function condenser(b, sources, x, z, h, r, hue) {
  const { join, beam, cable, box, halo } = b
  const f = frame([x, 7, z])
  const columns = 32
  const radius = t => (0.63 + 0.37 * ((t - 0.75) / 0.75) ** 2) * r
  const edge = (j, t, d = 0) => {
    const a = (j * tau) / columns,
      k = radius(t) + d
    return f(k * cos(a), 5 + (h - 12) * t, k * sin(a))
  }
  const loop = (t, d) => Array.from({ length: columns }, (_, j) => edge(j, t, d))
  const rows = [0, 0.06, 0.17, 0.27, 0.38, 0.5, 0.65, 0.82, 0.91, 0.965, 0.992, 1]
  for (let i = 1; i < rows.length; i++) {
    const colour =
      i === 11 || i === 1 ? hue : i === 10 ? carbon : i === 9 ? rust : i % 4 === 3 ? steel : cement
    join(
      loop(rows[i - 1]),
      loop(rows[i]),
      colour,
      i === 11 || i === 1 ? 'flat' : 'steel',
      i > 1 ? 0.83 : 0.31,
      false,
      i === 1 ? 0.82 : 1.72
    )
  }
  const lip = loop(1, 0.49)
  join(loop(0.964, 0.29), lip, steel, 'steel', 0.51)
  join(lip, loop(1, -0.53), zinc, 'steel', 0.72)
  join(loop(1, -0.53), loop(0.81, -0.64), carbon, 'steel', 0.52)
  for (let j = 0; j < columns; j++) {
    const point = edge(j, 0, 0.11)
    const foot = edge(j + 0.5, 0, 0.89)
    foot[1] = 7
    for (const p of [point, edge(j + 1, 0, 0.11)]) beam(foot, p, 0.52, cement, 'steel', 0.57, 1, false)
    cable(edge(j, 1, 0.41), edge(j + 1, 1, 0.41), 0.21, ice, 'flat', 1.88)
    if (j % 2) continue
    for (const t of [0.97, 0.06]) cable(edge(j, t, 0.18), edge(j + 2, t, 0.18), 0.22, carbon)
    // Warm aviation beacons alternate around the cold skyline.
    if (!(j % 8)) {
      const light = edge(j, 1.017, 0.51)
      box(light, 0.61, 0.78, 0.57, red, 0, 'flat', 2.66)
      halo(light, 13, 15, torch, (j * tau) / columns + PI * 0.5, 0.86)
    }
    const fixture = edge(j, 0.03, 0.48)
    const side = (j * tau) / columns + PI * 0.5
    box(fixture, 0.43, 0.28, 0.39, ice, side, 'flat', 2.14)
    halo(fixture, 8, 17, hue, side, 0.36)
  }
  sources.push({
    at: f(0, h - 9, 0),
    colour: 0xa4c5e6,
    rise: 52,
    width: r * 2.08,
    wind: 30,
    period: 9.74,
    reach: 343,
    gain: 0.144
  })
}

// Open steel frame rather than a painted elevation. A bent gas main
// changes diameter at the scrubber, then splits to the burner galleries.
function scrubber(b, sources, p, hue, levels, yaw = PI * 0.5) {
  const { box, drum, cable, beam, halo } = b
  const f = frame(p, yaw)
  const h = levels * 6.38
  const level = i => i * 6.38
  drum(f(0, 0, 0), 4.53, h * 0.42, 3.73, steel, 16)
  drum(f(0, h * 0.42, 0), 3.73, h * 0.46, 2.33, copper, 16)
  drum(f(0, h * 0.88, 0), 2.33, h * 0.12, 1.83, steel, 12)
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) beam(f(s * 5.92, 0, z * 5.24), f(s * 4.91, h + 0.34, z * 4.51), 0.47, cement)
    drum(f(s * 2.41, h * 0.78, 0), 0.92, h * 0.25 + 5.88, 0.83, cement, 8)
    drum(f(s * 2.41, h * 1.03 + 5.41, 0), 1.01, 0.59, 1.08, torch, 8, 'flat', 2.32)
    cable(f(s * 2.41, h * 1.03 + 4.42, 0), f(s * 2.41, h + 3.44, 0), 0.82, steel)
  }
  // A rounded elbow between each delivery pipe and the tank collar.
  for (let j = 0; j < 3; j++) {
    const u = (j - 1) * 2.57,
      y = h - 3.36 + j * 0.23
    const r = j === 1 ? 1.07 : 0.68,
      z = 6.66 + 2.76 * (j % 2)
    const bend = a => f(u, y + sin(a) * 2.29, z - 2.29 + cos(a) * 2.29)
    const paint = j === 1 ? copper : nickel
    drum(f(u, 0.12, z), r, y, r, paint, 10)
    for (let i = 0; i < 5; i++) cable(bend((i * PI) / 10), bend(((i + 1) * PI) / 10), r * 2.25, paint)
    cable(bend(PI * 0.5), f(u, y + 2.29, 0), r * 2.25, paint)
    for (let i = 1; i < levels; i++) drum(f(u, level(i) + 0.78, z), r + 0.25, 0.49, r + 0.25, steel, 8)
  }
  for (let i = 1; i <= levels; i++) {
    const y = level(i)
    const t = i / levels,
      w = 5.92 - 1.01 * t,
      d = 5.24 - 0.73 * t
    const corner = (x, z, dy = 0) => f(x * w, y + dy, z * d)
    for (const s of [-1, 1]) {
      beam(corner(-1, s), corner(1, s), 0.51, carbon, 'steel', 0.65, 1, false)
      beam(corner(s, -1), corner(s, 1), 0.51, carbon, 'steel', 0.65, 1, false)
      beam(f((w + 0.13) * s, y - 6.38, -d - 0.11), corner(s, 1), 0.3, steel, 'steel', 0.27, 1, false)
      beam(f((w + 0.13) * s, y - 6.38, d + 0.11), corner(s, -1), 0.3, steel, 'steel', 0.27, 1, false)
      cable(corner(s, -1, 1.18), corner(s, 1, 1.18), 0.18, nickel)
      box(corner(s * 0.94, 0), 1.91, 0.23, d * 2 + 0.77, steel, yaw)
      for (const z of [-1, -0.35, 0.35, 1]) cable(corner(s, z), corner(s, z, 1.21), 0.14, nickel)
    }
    const side = i % 2 ? 1 : -1
    box(corner(side * 0.88, 0.95, 0.56), 2.01, 0.52, 1.74, hue, yaw, 'flat', 1.88)
    cable(corner(-1, 0.95, 0.56), corner(1, 0.95, 0.56), 0.18, sodium, 'flat', 1.27)
    drum(f(0, y - 0.54, 0), 4.81 - 2.63 * t, 0.34, 4.83 - 2.63 * t, hue, 12, 'flat', 1.12)
    halo(corner(side, 1.18, 0.56), 16, 14, hue, yaw, 0.76)
    if (i === levels) continue
    const ladder = (u, v) => f(side * (w + 0.91), y + 6.38 * u, v - 3.97 + u * 7.94)
    for (const r of [-1, 1]) {
      const ramp = t => {
        const a = ladder(t, 0)
        return [a[0] + cos(yaw) * r * 0.71, a[1], a[2] + sin(yaw) * r * 0.71]
      }
      cable(ramp(0), ramp(1), 0.19, steel)
      const offset = p => [p[0], p[1] + 1, p[2]]
      cable(offset(ramp(0)), offset(ramp(1)), 0.13, nickel)
      for (let j = 0; j <= 14; j++) {
        const t = j / 14
        if (r === 1) box(ladder(t, 0), 1.48, 0.16, 0.69, cement, yaw)
        if (!(j % 7)) cable(ramp(t), offset(ramp(t)), 0.13, copper)
      }
    }
  }
  sources.push({
    at: f(-2.41, h * 1.03 + 4.31, 0),
    colour: 0xfda554,
    rise: 16,
    width: 9,
    wind: 10,
    period: 4.57,
    reach: 266,
    gain: 0.28
  })
}

// Saw-tooth windows, blast screens and the elevated sign above the
// west-facing gallery. This low silhouette leaves the skyline visible.
function mill(b) {
  const { box, beam, cable, halo, panel } = b
  const h = PI * 0.5
  const f = frame([219.54, 7, 518], h)
  box(f(0, 7.32, 0), 64.31, 15.6, 19.11, steel, h)
  box(f(0, 14.84, 0), 65.41, 0.79, 19.98, carbon, h)
  const points = (i, z) => f((i - 4.5) * 6.92, 15.12, z)
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 6.92
    const out = i % 3 === 0
    const tone = out ? tungsten : ice
    for (let j = 0; j < 4; j++) {
      const wire = j % 2 ? nickel : cement
      const pane = f(x, 3.41 + j * 3.05, 9.59)
      panel(
        pane,
        6.44,
        2.9,
        h,
        'city',
        [0.079 * i, 0.26 + 0.08 * j, 0.079 * i + 0.078, 0.339 + 0.08 * j],
        tone,
        out ? 1.63 : 1.42,
        0.37
      )
      box(f(x, 4.99 + j * 3.05, 10.11), 6.93, 0.36, 1.2, wire, h)
    }
    const ridge = (t, z) => f(x + t, 17.89, z)
    const a = points(i, 9.66),
      c = points(i + 1, 9.66)
    const apex = ridge(2.86, 9.66)
    b.face([a, c, apex], cement)
    b.face([a, apex, ridge(2.86, -9.66), points(i, -9.66)], steel)
    b.face([c, apex, ridge(2.86, -9.66), points(i + 1, -9.66)], tone, 'flat', undefined, 0.46, 1.27)
    cable(a, apex, 0.25, ice, 'flat', 1.67)
    if (i % 2 === 0) halo(apex, 12, 12, tone, h, 0.63)
    beam(f(x - 3.36, 0.23, 10.15), f(x - 3.36, 15.21, 10.15), 0.48, cement)
    if (i % 2 === 1) {
      box(f(x, 8.21, 10.43), 5.97, 11.82, 0.68, carbon, h)
      for (let j = 0; j < 8; j++) box(f(x, 3.11 + j * 1.42, 10.86), 5.47, 0.69, 0.71, steel, h)
    }
  }
  // When the player descends off Hibana treat the label as a single,
  // robust sign in silhouette rather than several stacked billboards.
  const g = frame([211.11, 31.91, 499.4], h)
  for (let i = -2; i <= 2; i++) {
    const x = i * 6.42
    beam(g(x, -9.86, -1.12), g(x, 3.23, -1.12), 0.53, steel)
    beam(g(x, -8.08, -7.13), g(x, 3.23, -1.12), 0.32, steel)
  }
  box(g(0, 0, 0), 28.72, 7.91, 1.27, carbon, h)
  panel(g(0, 0, 0.67), 28.12, 7.43, h, 'signs', signUV('furnace'), white, 1.51)
  cable(g(-14.25, 3.96, 0.45), g(14.25, 3.96, 0.45), 0.28, torch, 'flat', 2.26)
  halo(g(0, 0, 0.76), 48, 23, torch, h, 0.48)
}

export function* engineWorks(b, sources) {
  b.zone('East Port steelworks')
  yield
  basin(b)
  yield
  stack(b, sources, 247, 512, 92, 3.42, ice)
  yield
  stack(b, sources, 249, 531, 83, 2.79, lilac)
  yield
  stack(b, sources, 241, 551, 69, 3.16, tungsten)
  yield
  condenser(b, sources, 276, 506, 64, 17.61, ice)
  yield
  condenser(b, sources, 280, 554, 81, 20.72, cobalt)
  yield
  condenser(b, sources, 251, 594, 59, 17.74, lilac)
  yield
  mill(b)
  yield
  scrubber(b, sources, [222, 7.21, 566], tungsten, 6)
  yield
  scrubber(b, sources, [219, 7.21, 596], sodium, 9)
  yield
  scrubber(b, sources, [190, 7.21, 615], ice, 5, 2.25)
}
