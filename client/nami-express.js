import { frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { PI, cos } = Math
const night = 0x142441,
  black = 0x0a1326,
  steel = 0x56718e,
  silver = 0x9db7bf,
  porcelain = 0xe9f2f3
const copper = 0x953d32,
  royal = 0x195d92,
  vermilion = 0xff3531,
  red = 0xff2357,
  sky = 0x55edff
const melon = 0xf6b173,
  pearl = 0xe7feff,
  saffron = 0xff9842,
  amber = 0xffbd49
const bearing = PI * 0.5
const rise = 2.56
const origin = [68, rise, 321]
const site = frame(origin, bearing)

// Pier One, past the casting shop. The train straddles a concrete spine.
// Both ends of the guideway terminate inside the depot buildings.
function guideway(b) {
  const { box, beam, halo, reflect } = b
  const f = site
  box(f(-4.9, 12.93, 0), 168.91, 2.52, 3.21, steel, bearing)
  box(f(-4.9, 14.24, 0), 168.91, 0.74, 1.42, silver, bearing)
  for (const side of [-1, 1]) {
    box(f(-4.9, 13.61, side * 1.63), 169.01, 0.61, 0.31, night, bearing)
    box(f(-4.9, 13.72, side * 1.81), 169.01, 0.23, 0.14, sky, bearing, 'flat', 1.63)
    box(f(-4.9, 11.76, side * 1.86), 169.04, 0.47, 0.81, porcelain, bearing)
  }
  for (let i = 0; i < 10; i++) {
    const x = (i - 5) * 16.31
    const col = frame(f(x, 0, 0), bearing)
    box(col(0, 0.93 - rise * 0.5, 0), 6.11, 3.34 + rise, 7.91, night, bearing)
    box(col(0, 2.43, 0), 5.74, 0.82, 7.61, steel, bearing)
    box(col(0, 7.11, 0), 2.73, 9.12, 2.81, silver, bearing)
    for (const s of [-1, 1]) {
      beam(col(0, 6.37, 0.59 * s), col(0, 11.7, 3.22 * s), 1.39, steel)
      box(col(0, 2.36, 3.91 * s), 3.94, 0.27, 0.49, sky, bearing, 'flat', 1.56)
      reflect(col(0, 0.063 - rise, 4.31 * s), 7.1, 14, sky, s > 0 ? bearing : -bearing, 0.42)
    }
    box(col(0, 11.32, 0), 4.27, 0.94, 7.16, steel, bearing)
    box(col(0, 11.32, 3.71), 2.34, 0.23, 0.36, melon, bearing, 'flat', 1.38)
    if (i % 2 === 0) halo(col(0, 11.29, 3.84), 11, 12, melon, bearing, 0.55)
  }
  // The southern service bay backs onto the steelworks, so keep its
  // height below the stacks at the end of the long view from the bridge.
  for (const [x, levels, hue] of [
    [-77, 5, 0x84b1e3],
    [66.41, 4, saffron]
  ]) {
    const g = frame(f(x, 0, -4.11), bearing)
    const sign = x > 0 ? -1 : 1
    const top = 20.43 + levels * 1.92
    box(g(0, 1.48 - rise * 0.5, 0), 23.91, 4.02 + rise, 23.19, night, bearing)
    box(g(0, 7.32, 0), 22.88, 8.81, 21.24, silver, bearing)
    // The cab sweeps 2 m into this bay at the end of the southern run.
    box(g(0, 15.93, -5.11), 22.11, 9.34, 10.82, black, bearing)
    box(g(0, 16.07, 9.11), 22.41, 8.86, 2.01, royal, bearing)
    const sideHeading = sign > 0 ? 0 : PI
    for (const [y, h] of [
      [7.41, 6.21],
      [24.74, 6.11]
    ]) {
      for (let i = -2; i <= 2; i++) {
        const z = i * 3.84
        b.panel(
          g(sign * 11.5, y, z),
          3.71,
          h,
          sideHeading,
          'city',
          [0.33 + 0.08 * i, 0.14, 0.41 + 0.08 * i, 0.32],
          i % 2 ? pearl : hue,
          0.81
        )
        box(g(sign * 11.61, y, z + 1.86), 0.21, h + 0.24, 0.28, steel, bearing)
      }
    }
    for (const side of [-1, 1]) {
      box(g(sign * 11.43, 16.07, 4.11 + side * 3.91), 0.71, 8.93, 0.59, silver, bearing)
      box(g(sign * 11.46, 16.34, 4.11 + side * 3.76), 0.84, 5.94, 0.21, hue, bearing, 'flat', 1.33)
      box(g(sign * 11.39, 19.94, 4.11 + side * 3.31), 0.71, 0.37, 1.43, red, bearing, 'flat', 1.37)
    }
    // The dark portal gives the lit cab room to leave the workshop.
    box(g(sign * 11.29, 19.81, 4.11), 0.79, 0.41, 7.57, night, bearing)
    for (let j = 0; j < 8; j++)
      box(
        g(sign * 11.76, 19.87, 0.71 + j * 0.89),
        0.21,
        0.29,
        0.47,
        j % 2 ? amber : night,
        bearing,
        'flat',
        1.12
      )
    b.panel(g(sign * 11.62, 16.23, -4.54), 7.44, 1.63, sideHeading, 'signs', signUV('metro'), pearl, 1.2)
    box(g(0, 20.58, 0), 23.24, 0.84, 21.56, steel, bearing)
    box(g(0, (top + 21) * 0.5, -0.18), 22.71, top - 21, 20.74, night, bearing)
    box(g(0, top, 0), 23.38, 0.62, 21.48, steel, bearing)
    box(g(0, top + 1.11, -2.42), 12.83, 2.16, 9.24, steel, bearing)
    for (const y of [11.36, 20.33, top]) {
      box(g(0, y, 11), 23.47, 0.27, 0.58, hue, bearing, 'flat', 1.42)
      beam(g(sign * 11.71, y, 11), g(sign * 11.71, y, -10.76), 0.31, hue, 'flat', 0.24, 1.39)
    }
    for (let j = -2; j <= 2; j++) {
      const u = j * 4.43
      box(g(u, 14.59, 10.52), 0.51, 23.07, 0.64, steel, bearing)
      b.panel(
        g(u, 24.36, 10.24),
        4.11,
        6.31,
        bearing,
        'city',
        [0.47 + 0.08 * j, 0.11, 0.55 + 0.08 * j, 0.26],
        j % 3 ? hue : pearl,
        1.21
      )
      b.panel(
        g(u, 7.39, 10.73),
        4.14,
        6.73,
        bearing,
        'city',
        [0.21 + 0.09 * j, 0.54, 0.3 + 0.09 * j, 0.74],
        j % 2 ? pearl : hue,
        1.4
      )
      box(g(u, 16.27, 10.41), 3.76, 4.87, 0.69, night, bearing)
      for (let i = 0; i < 5; i++) box(g(u, 14.29 + i * 0.88, 10.87), 3.72, 0.29, 0.33, steel, bearing)
    }
    halo(g(0, 20.36, 11.51), 22, 15, hue, bearing, 0.63)
  }
}

// Slender inverted trusses, two ranks of T-columns and insulated roof
// glazing. The public side of the screen doors opens onto a raised deck.
function station(b) {
  const { box, face, beam, cable, halo, panel } = b
  const f = frame(site(13.71, 0, -7.44), bearing)
  const width = 49.71,
    step = width / 7
  const g = (u, v, w) => f(u, v + 15.17, w)
  box(g(0, -1.72, -1.74), width + 0.44, 3.27, 13.92, steel, bearing)
  box(g(0, -0.26, -1.74), width + 0.67, 0.43, 14.03, silver, bearing)
  box(g(0, -0.04, 4.78), width + 0.61, 0.14, 0.81, amber, bearing, 'flat', 0.94)
  box(g(0, 2.46, -7.53), width, 5.04, 2.38, night, bearing)
  box(g(0, 4.47, -2.43), width + 0.22, 0.72, 11.72, steel, bearing)
  box(g(0, -4.1, -1.81), width + 0.81, 2.04, 14.28, night, bearing)
  box(g(0, -5.16, -1.81), width + 0.99, 0.32, 14.52, porcelain, bearing)
  box(g(0, -3.16, 5.43), width + 0.87, 0.27, 0.47, silver, bearing)
  box(g(0, -4.97, 5.4), width + 0.87, 0.11, 0.59, sky, bearing, 'flat', 1.64)
  const roof = (x, t, y = 0) => g(x, 6.89 - 2.71 * t * t + y, 1.61 + t * 10.68)
  for (let j = -5; j < 5; j++) {
    const a = j / 5,
      c = (j + 1) / 5
    const point = (sign, t, y = 0) => roof(sign * (width * 0.5 + 2.39), t, y)
    face([point(-1, a), point(1, a), point(1, c), point(-1, c)], j % 3 ? steel : royal)
    if (j === -4 || j === 1 || j === 3)
      beam(point(-1, a, -0.11), point(1, a, -0.11), 0.36, pearl, 'flat', 0.21, 1.68)
    for (const sign of [-1, 1]) beam(point(sign, a), point(sign, c), 0.71, silver)
  }
  for (let j = 0; j <= 7; j++) {
    const x = j * step - width * 0.5,
      mid = x + step * 0.5
    const a = (y, z) => g(x, y, z)
    for (const z of [-5.81, 1.13]) {
      box(a(-13.89 - rise * 0.5, z), 3.42, 4.67 + rise, 4.91, night, bearing)
      box(a(-8.91, z), 1.57, 8.9, 1.51, silver, bearing)
      for (const s of [-1, 1]) beam(a(-8.44, z), a(-5.06, z + s * 2.74), 0.57, steel)
      box(a(2.43, z), 0.72, 4.78, 0.77, silver, bearing)
    }
    beam(a(4.31, -7.71), a(4.31, 11.81), 0.63, steel)
    beam(a(1.41, 1.17), a(4.19, 6.11), 0.48, porcelain)
    beam(a(1.41, 1.17), a(4.19, -3.34), 0.48, porcelain)
    for (let k = -4; k <= 4; k++) {
      const t = k / 5
      beam(roof(x, t), a(4.29, 1.61 + (t + (k % 2 ? 0.16 : -0.16)) * 10.68), 0.31, steel)
    }
    if (j === 7) continue
    const section = (dx, y, z) => g(mid + dx, y, z)
    panel(
      section(0, 2.15, -6.31),
      step - 0.33,
      3.87,
      bearing,
      'city',
      [0.41, 0.16, 0.59, 0.341],
      j % 3 ? melon : pearl,
      1.32
    )
    box(section(0, 3.87, 2.47), step - 0.62, 0.13, 0.41, pearl, bearing, 'flat', 2.41)
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 2.31
      box(section(dx, 1.07, 4.97), 2.26, 2.17, 0.17, royal, bearing)
      box(section(dx, 1.44, 5.08), 2.21, 0.91, 0.11, 0x407087, bearing, 'flat', 0.67)
      box(section(dx, 2.14, 5.12), 2.27, 0.15, 0.19, pearl, bearing)
      box(section(dx, 0.68, 5.11), 2.21, 0.16, 0.17, red, bearing, 'flat', 1.28)
      for (const leg of [-0.77, 0.77])
        beam(section(dx + leg, 0.31, 4.84), section(dx + leg, 1.72, 4.84), 0.19, night)
    }
    if (j % 3 === 2) {
      box(section(0, 3.31, 0.76), 5.53, 1.31, 0.39, black, bearing)
      panel(section(0, 3.31, 1.02), 5.32, 1.18, bearing, 'signs', signUV('service'), pearl, 1.71)
    } else if (j === 1 || j === 4) {
      // Circular departure clock and platform index.
      const clock = (n, r) => section(-1.14 + cos(n) * r, 3.16 + Math.sin(n) * r, 4.71)
      box(section(0, 3.24, 4.42), 4.73, 1.47, 0.46, black, bearing)
      panel(section(1.26, 3.24, 4.71), 1.18, 1.18, bearing, 'signs', signUV('pier'), pearl, 1.22)
      const ring = Array.from({ length: 16 }, (_, i) => clock((i * PI) / 8, 0.58))
      face(ring, pearl, 'flat', undefined, 0.84, 1.28)
      for (const n of [0.84, 2.69]) cable(clock(n, 0), clock(n, 0.41), 0.073, night)
    } else {
      for (const s of [-1, 1])
        cable(section(2.13 * s, 3.48, 4.41), section(2.13 * s, 4.14, 4.41), 0.12, night)
      box(section(0, 3.21, 4.51), 5.21, 1.07, 0.31, silver, bearing)
      panel(section(0, 3.23, 4.72), 5.07, 0.98, bearing, 'signs', signUV('station'), pearl, 1.37)
    }
    if (j % 2 === 1) {
      const boxset = section(0, 1.19, -3.81)
      box(boxset, 4.26, 2.51, 1.01, copper, bearing)
      for (let i = -2; i <= 2; i++) {
        const k = i * 1.67
        box(section(k, 0.42, -1.44), 1.19, 0.29, 0.98, royal, bearing)
        box(section(k, 0.91, -1.89), 1.19, 0.88, 0.21, royal, bearing)
        box(section(k, 0.21, -1.44), 0.33, 0.41, 0.55, steel, bearing)
      }
    }
  }
  for (const y of [4.24, 4.69]) {
    const start = g(-width * 0.5 - 2.24, y, 12.29),
      end = g(width * 0.5 + 2.24, y, 12.29)
    beam(start, end, 0.47, y > 4.5 ? silver : red, 'flat', 0.31, y > 4.5 ? 0.93 : 1.33)
  }
  // Front-facing marquee, then a long station board on the outside edge.
  for (const s of [-1, 1]) {
    const x = s * (width * 0.5 + 0.37)
    box(g(x, 2.03, -1.27), 0.82, 4.57, 11.16, night, bearing)
    panel(g(x + 0.49 * s, 2.18, -1.27), 10.52, 2.09, s === 1 ? 0 : PI, 'signs', signUV('metro'), pearl, 1.64)
    box(g(x, 4.03, -1.27), 0.88, 0.21, 10.74, sky, bearing, 'flat', 1.77)
    halo(g(x + 0.53 * s, 4.03, -1.27), 21, 8, sky, s === 1 ? 0 : PI, 0.59)
  }
  for (const [x, w, key] of [
    [-16.61, 13.11, 'metro'],
    [0, 18.11, 'station'],
    [16.61, 13.11, 'metro']
  ]) {
    box(g(x, -4.02, 11.29), w + 0.42, 3.03, 0.57, night, bearing)
    panel(g(x, -4.02, 11.61), w, 2.68, bearing, 'signs', signUV(key), pearl, 1.47)
    for (const s of [-1, 1])
      beam(g(x + w * s * 0.41, -4.44, 11.12), g(x + w * s * 0.41, -4.44, 5.51), 0.54, steel)
    halo(g(x, -3.61, 11.72), 18, 16, key === 'metro' ? sky : melon, bearing, 0.45)
  }
}

const itinerary = [
  [-36, 1.8, 6.1],
  [13.71, 7.4, 5.2],
  [41.5, 1.8, 5.2],
  [13.71, 7.4, 6.1]
]
const cycle = itinerary.reduce((n, [, dwell, travel]) => n + dwell + travel, 0)
function shuttle(car, t) {
  let sec = (t + 7.47) % cycle
  for (let i = 0; i < itinerary.length; i++) {
    const [at, dwell, travel] = itinerary[i]
    if (sec < dwell) {
      car.surge = at
      return
    }
    sec -= dwell
    if (sec < travel) {
      const next = itinerary[(i + 1) % itinerary.length][0]
      const u = sec / travel
      car.surge = at + (next - at) * (0.5 - 0.5 * cos(u * PI))
      return
    }
    sec -= travel
  }
}

// Form the swept roof and black windscreen of the two driverless units
// around a succession of tapered rings.
function train(b) {
  b.motion('Nami Express', origin, bearing, shuttle)
  const { box, cable, face, beam, join } = b
  for (const direction of [-1, 1]) {
    const h = direction < 0 ? PI : 0
    const f = frame([direction * 7.64, 14.7, 0], h)
    const outline = (x, w = 1, dy = 0) => {
      const p = (z, y) => f(x, y + dy, z * w)
      return [
        p(-1.41, 0.15),
        p(-1.77, 0.39),
        p(-1.81, 1.38),
        p(-1.77, 3.34),
        p(-1.57, 3.89),
        p(-1.27, 4.02),
        p(1.27, 4.02),
        p(1.57, 3.89),
        p(1.77, 3.34),
        p(1.81, 1.38),
        p(1.77, 0.39),
        p(1.41, 0.15)
      ]
    }
    const rear = outline(-7.22),
      body = outline(5.82),
      shoulder = outline(6.71, 0.98),
      glass = outline(6.99, 0.92, -0.03)
    join(rear, body, porcelain, 'steel', 0.81, true)
    join(body, shoulder, porcelain, 'steel', 0.84)
    join(shoulder, glass, royal, 'flat', 0.67)
    const screen = (z, y, d = 0) => f(7.47 - y * 0.112 + d, y, z)
    const rim = (s, y, d = 0) => screen(s * 1.45, y, d)
    const pane = [
      screen(-1.28, 0.23),
      screen(-1.57, 0.61),
      screen(-1.58, 1.38),
      rim(-1, 3.14),
      screen(-1.26, 3.63),
      screen(-0.94, 3.76),
      screen(0.94, 3.76),
      screen(1.26, 3.63),
      rim(1, 3.14),
      screen(1.58, 1.38),
      screen(1.57, 0.61),
      screen(1.28, 0.23)
    ]
    join(glass, pane, porcelain, 'steel', 0.82)
    face(pane, black, 'flat', undefined, 0.62, 0.81)
    face(
      [
        screen(-1.58, 0.67, 0.012),
        screen(1.58, 0.67, 0.012),
        screen(1.58, 1.26, 0.012),
        screen(-1.58, 1.26, 0.012)
      ],
      royal,
      'flat'
    )
    cable(screen(0, 1.33, 0.02), screen(0, 3.62, 0.02), 0.071, steel)
    box(f(0, 4.07, 0), 7.66, 0.24, 2.33, silver, h)
    for (let i = 0; i < 6; i++) {
      const x = (i - 2.5) * 1.17
      box(f(x, 4.23, 0), 0.27, 0.16, 2.11, steel, h)
    }
    for (const s of [-1, 1]) {
      const side = (x, y, z = 0) => f(x, y, s * (1.82 + z))
      face(
        [
          screen(s * 0.11, 1.79, 0.021),
          screen(s * 1.36, 1.82, 0.021),
          screen(s * 1.34, 3.19, 0.021),
          screen(s * 0.11, 3.22, 0.021)
        ],
        0x223c58,
        'flat',
        undefined,
        0.36,
        0.91
      )
      cable(screen(s * 0.27, 1.59, 0.044), screen(s * 1.11, 1.87, 0.044), 0.061, silver)
      beam(screen(s * 0.76, 1.27, 0.09), screen(s * 1.42, 1.34, 0.09), 0.11, sky, 'flat', 0.19, 2.1)
      beam(screen(s * 0.89, 1.21, 0.11), screen(s * 1.42, 1.29, 0.11), 0.12, pearl, 'flat', 0.11, 3.2)
      beam(
        screen(s * 0.21, 3.41, 0.08),
        screen(s * 0.86, 3.41, 0.08),
        0.15,
        direction < 0 ? sky : amber,
        'flat',
        0.08,
        1.53
      )
      // Service skirt and recessed bogie wells either side of the spine.
      box(f(0.13, -0.39, 1.21 * s), 14.46, 1.29, 0.78, silver, h)
      box(f(0.11, -0.83, 1.64 * s), 14.64, 0.17, 0.11, royal, h)
      for (const x of [-4.77, 4.76]) {
        box(f(x, -0.33, 1.66 * s), 3.63, 1.07, 0.17, night, h)
        for (const d of [-1, 1]) {
          box(f(x + d, -0.31, 1.79 * s), 0.67, 0.76, 0.19, steel, h)
          cable(side(x + d, -0.47), side(x + 0.44 * d, 0.06), 0.19, silver)
        }
      }
      // Luminous saloon windows and two sliding doors per side.
      const band = (x0, x1, y0, y1, c, z = 0.01, mode = 'flat', gain = 1, shade = 0.72) =>
        face(
          [side(x0, y0, z), side(x1, y0, z), side(x1, y1, z), side(x0, y1, z)],
          c,
          mode,
          undefined,
          shade,
          gain
        )
      band(-7.18, 6.64, 0.42, 0.71, royal)
      band(-7.18, 6.64, 0.76, 1.01, sky, 0.009, 'flat', 1.42)
      band(-7.18, 6.64, 1.41, 3.41, night, 0.01)
      band(-7.18, 6.64, 3.47, 3.66, vermilion, 0.011, 'flat', 1.19)
      for (let i = 0; i < 6; i++) {
        const x = [-6.25, -2.89, -0.91, 1.07, 3.05, 6.12][i],
          half = i === 5 ? 0.4 : 0.86
        const col = i === 0 || i === 5 ? 0xb1f7ff : i % 3 === 0 ? melon : pearl
        band(x - half, x + half, 1.59, 3.12, col, 0.063, 'flat', 1.23, 0.33)
        band(x - half, x + half, 2.96, 3.12, royal, 0.072, 'flat', 0.83)
        if (i === 5) continue
        cable(side(x - 0.68, 1.67, 0.096), side(x - 0.68, 2.99, 0.096), 0.049, steel)
        for (const d of [-0.38, 0.44]) {
          const p = (y, z = 0) => side(x + d + z, y, 0.094)
          cable(p(2.97), p(2.81), 0.041, black)
          cable(p(2.81, -0.06), p(2.81, 0.06), 0.062, black)
        }
        cable(side(x, 1.54, 0.12), side(x, 3.2, 0.12), 0.077, night)
        if (i % 2 === 0) band(x - 0.82, x + 0.82, 1.61, 1.88, royal, 0.09, 'flat', 0.79)
      }
      for (const x of [-4.6, 4.79]) {
        band(x - 0.69, x + 0.69, 0.26, 3.28, royal, 0.12)
        for (const k of [-1, 1]) {
          const dx = k * 0.31 + x
          band(dx - 0.28, dx + 0.28, 0.46, 3.21, porcelain, 0.16, 'steel')
          band(dx - 0.22, dx + 0.22, 1.71, 2.97, 0x336779, 0.17)
          if (k > 0) band(dx - 0.13, dx + 0.13, 1.37, 1.49, red, 0.19, 'flat', 1.61)
          if (x < 0) {
            band(dx - 0.21, dx + 0.21, 2.11, 2.34, red, 0.19, 'flat', 1.31)
            band(dx - 0.16, dx + 0.16, 2.19, 2.26, pearl, 0.21, 'flat', 1.24)
          }
        }
      }
      beam(side(5.61, 3.34, 0.08), side(6.61, 0.7, -0.056), 0.21, sky, 'flat', 0.24, 1.57)
    }
    box(f(7.4, 0.37, 0), 0.49, 0.42, 2.92, porcelain, h)
    box(f(7.62, 0.57, 0), 0.24, 0.16, 0.88, red, h, 'flat', 1.31)
  }
  box([0, 16.73, 0], 1.41, 3.54, 3.18, night)
  for (let j = -2; j <= 2; j++) box([j * 0.19, 16.83, 0], 0.081, 3.66, 3.42, steel)
}

export function pierExpress(b) {
  b.zone('Pier One')
  guideway(b)
  station(b)
  train(b)
}
