import { streetGuests } from './nami-pedestrians.js'
import { at, frame, tau } from './nami-batch.js'
import { signUV, tile } from './nami-graphics.js'
import { lantern } from './nami-lantern.js'
import { entrance } from './nami-storefront.js'

const { sin, cos, PI } = Math
const amber = 0xff9b39,
  pearl = 0xffebba,
  coral = 0xff6036
const timber = 0x652f25,
  bamboo = 0xd89a53,
  bark = 0x402838,
  slate = 0x24324a
const bronze = 0xb87b52,
  red = 0xd53027,
  golden = 0xf49936,
  spruce = 0x134553

// Each wharf has its own orientation. The curved row follows the broad
// radius on the right, with small breaks that reveal water at the back.
function wharf(b, track, station, width, depth = 12) {
  const origin = at(track, station, 10.82 + depth * 0.5, -0.21)
  const h = track.sample(station).heading + PI * 0.5
  const g = frame(origin, h)
  const f = (x, y, z) => g(x, y, z + depth * 0.5)
  const { box } = b
  b.block(g(0, -origin[1] * 0.5 - 0.37, 0), width, origin[1] + 0.13, depth, slate, h)
  b.block(g(0, -0.17, 0), width + 0.13, 0.37, depth + 0.09, bronze, h)
  box(f(0, -0.34, 0.15), width + 0.17, 0.51, 0.42, bark, h)
  for (const side of [-1, 1]) {
    box(f(side * width * 0.44, -0.34, 0.17), 0.36, 1.18, 0.49, bamboo, h)
    box(f(side * width * 0.44, 0.21, 0.17), 0.39, 0.16, 0.51, pearl, h, 'flat', 1.36)
  }
  return { f, h }
}

function awning(b, f, h, w, rise, cloth, tube = true) {
  const { face, cable, box } = b
  const stripe = cloth === red ? 0xb24231 : cloth === spruce ? 0x15737b : 0xf59047
  const step = w / 9,
    half = w * 0.5
  const corner = (i, t) => f(-half + i * step, rise + 1.12 * (1 - t) ** 2, -5.83 + 5.47 * t)
  for (let j = 0; j < 9; j++) {
    for (let k = 0; k < 3; k++) {
      const t = k / 3,
        u = t + 1 / 3
      face(
        [corner(j, u), corner(j + 1, u), corner(j + 1, t), corner(j, t)],
        j % 3 ? cloth : stripe,
        'flat',
        undefined,
        0.41,
        0.74
      )
    }
    cable(corner(j, 1), corner(j, 0.66), 0.081, timber)
  }
  for (const side of [-1, 1]) {
    const x = side * (half - 0.51)
    box(f(x, rise * 0.5, -0.81), 0.22, rise, 0.22, timber, h)
    cable(f(x, rise * 0.71, -0.81), f(x, rise + 0.1, -2.42), 0.21, bamboo)
    cable(f(x, rise + 0.12, -1.04), f(x, rise + 1.19, -5.9), 0.16, bark)
  }
  box(f(0, rise, -0.41), w + 0.23, 0.32, 0.25, timber, h)
  if (tube) box(f(0, rise - 0.14, -0.28), w, 0.097, 0.071, pearl, h, 'flat', 1.97)
}

function stall(b, track, s, w, colour, recipe, sources) {
  const { box, cable, drum, panel, halo, face } = b
  const { f, h } = wharf(b, track, s, w, 9)
  const half = w * 0.5
  const height = recipe % 2 ? 3.61 : 3.94
  b.block(f(0, 2.51, -6.21), w - 0.67, 5.02, 3.63, bark, h)
  // The stall keepers, doors and bottles all share a human scale. Keep
  // the work aisle open between the counter and the back wall.
  const bay = (w - 0.87) / 3
  for (const i of [-1, 0, 1]) {
    const screen = recipe % 3 === 2 ? i !== 0 : i === (recipe % 2 ? -1 : 1)
    const dim = i === (recipe % 3) - 1
    panel(
      f(i * bay, 1.77, -4.34),
      bay,
      2.82,
      h,
      'shop',
      tile(screen ? [643, 619, 237, 342] : [83, 123, 346, 140], 1024),
      0xffcca1,
      dim ? 0.21 : screen ? 0.79 : 0.94,
      dim ? 0.37 : 0.78
    )
    box(f((i - 0.49) * bay, 2.03, -4.31), 0.121, 4, 0.15, timber, h)
    if (!dim) box(f(i * bay, 3.29, -4.11), bay * 0.61, 0.14, 0.077, pearl, h, 'flat', 1.46)
  }
  box(f(0, 4.81, -5.69), w + 0.21, 0.38, 4.67, timber, h)
  box(f(0, 0.49, -2.25), w - 1.51, 0.98, 1.27, timber, h)
  box(f(0, 1.01, -2.23), w - 1.37, 0.14, 1.61, bamboo, h)
  box(f(0, 0.945, -1.39), w - 1.42, 0.051, 0.081, amber, h, 'flat', 0.97)
  box(f(0, 0.15, -1.56), w - 1.45, 0.17, 0.31, bark, h)
  box(f(0, 0.21, -1.36), w - 1.36, 0.083, 0.19, bronze, h)
  for (let j = 0; j < 15; j++) {
    const x = (j / 14 - 0.5) * (w - 1.74)
    panel(f(x, 0.55, -1.58), 0.112, 0.8, h, 'steel', undefined, bronze, 1, 0.72)
  }
  awning(b, f, h, w + 0.19, height, colour)
  const cooking = recipe % 2 ? 1 : -1
  const x = cooking * (half - 2.71)
  const visitors = ['host', 'supper', 'vendor', 'drinks', 'host'][recipe - 1]
  const offset = recipe === 4 ? -2.22 : -cooking * 0.83
  streetGuests(b, visitors, s - offset, 1, f(offset, 0.015, recipe === 4 ? -0.7 : 0), h)
  for (const side of [-1, 1]) {
    const j = side * (half - 1.15)
    const size = recipe % 2 ? 1.18 : 1.49
    cable(f(j, height - 0.16 * size, -0.36), f(j, height, -0.41), 0.067, bark)
    lantern(b, f(j, height - 0.56 * size, -0.36), h, size, side < 0, false)
  }
  if (recipe === 1 || recipe === 4) {
    for (let i = 0; i < 4; i++) {
      const uv = signUV('noren'),
        u = (uv[2] - uv[0]) / 4
      const x = (i - 1.5) * 1.38,
        fall = 0.62 + 0.05 * sin(i)
      face(
        [
          f(x - 0.64, height - 2 * fall, -0.1),
          f(x + 0.64, height - 2 * fall, -0.1),
          f(x + 0.68, height, -0.46),
          f(x - 0.68, height, -0.46)
        ],
        pearl,
        'paper',
        [uv[0] + i * u, uv[1], uv[0] + (i + 1) * u, uv[3]],
        0.62,
        1.61
      )
    }
  } else {
    const plaque = recipe === 3 ? 'shop0' : 'shop1'
    box(f(0, height + 0.13, -0.68), 5.97, 1.73, 0.98, timber, h)
    panel(f(0, height + 0.13, -0.16), 5.89, 1.61, h, 'signs', signUV(plaque), 0xffeedc, 1.15)
  }
  b.interior(() => {
    // Bamboo steamers, dark cast kettle, bowls and the wicker basket lip.
    drum(f(x, 1.08, -2.04), 0.35, 0.32, 0.44, slate, 10)
    drum(f(x, 1.39, -2.04), 0.44, 0.061, 0.44, bamboo, 10)
    // The contents only have an exposed top, inset under the lip.
    const fill = (x, y, z, radius, sides, color, surface) => {
      const rim = Array.from({ length: sides }, (_, k) => {
        const a = (k * tau) / sides
        return f(x + radius * cos(a), y, z - radius * sin(a))
      })
      face(rim, color, surface)
    }
    fill(x, 1.457, -2.04, 0.41, 10, recipe % 2 ? 0xf3953b : 0xffd397, 'flat')
    for (const side of [-1, 1]) {
      cable(f(x + side * 0.38, 1.33, -2.04), f(x + side * 0.58, 1.35, -2.04), 0.067, bark)
      cable(f(x + side * 0.58, 1.35, -2.04), f(x + side * 0.56, 1.44, -2.04), 0.067, bark)
    }
    for (let j = 0; j < 4; j++) {
      const u = -cooking * (j * 0.53 - 0.21)
      drum(f(u, 1.08, -1.68), 0.081, 0.129, 0.15, pearl, 7)
      fill(u, 1.226, -1.68, 0.134, 7, j % 2 ? red : amber)
      if (j % 2 === 0)
        for (const t of [0, 1])
          cable(f(u, 1.215, -1.68), f(u - 0.071 - 0.033 * t, 1.479, -1.72), 0.018, bamboo)
    }
  })
  halo(f(0, 3.17, -0.22), w + 0.19, 5.47, amber, h, 0.81)
  sources.push({
    at: f(x, 1.46, -2.04),
    colour: recipe % 2 ? 0xffc373 : 0xffe2c2,
    rise: 3.37,
    width: 1.42,
    wind: -1.74,
    period: 1.84 + recipe * 0.18,
    reach: 136,
    gain: 0.39
  })
}

// The shoji are separate leaves, so the open doors and the counter
// recess survive an oblique view from the Skyway split.
function tearoom(b, f, h, pitch) {
  const bay = pitch / 3
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * bay
    // Water darkens the edge facing the road and picks up the light
    // spilling out behind the sliding doors.
    const a = x - bay / 2
    const c = x + bay / 2 - 0.014
    b.face(
      [f(a, 0.019, -0.04), f(c, 0.019, -0.04), f(c, 0.019, -2.59), f(a, 0.019, -2.59)],
      0xc9a58c,
      'quay',
      [a / 24, 0, c / 24, 2.55 / 24],
      0.54,
      i === 1 || i === 7 ? 0.54 : 0.86
    )
    const at = (u, y, z) => f(x + u, y, z - 1.98)
    if (i === 1 || i === 7) {
      entrance(b, at, h, bay - 0.17, i === 1 ? -1 : 1)
    } else if (i >= 3 && i <= 5) {
      // Keep the shelves behind the post line. Cups sit on a sill
      // projecting into the street, at the same height as the stalls.
      b.panel(
        at(0, 1.84, -0.86),
        bay,
        1.92,
        h,
        'shop',
        tile([86 + (i - 3) * 108, 125, 110, 153], 1024),
        0xffcf9f,
        i === 3 ? 0.48 : 0.96
      )
      b.box(at(0, 0.5, -0.14), bay, 1.01, 0.69, timber, h)
      b.box(at(0, 1.03, -0.08), bay, 0.087, 0.83, bamboo, h)
      b.drum(at(0.23, 1.074, 0.14), 0.087, 0.109, 0.14, pearl, 6)
    } else {
      const gain = [0.31, 0, 0.78, 0, 0, 0, 1.18, 0, 0.29, 0.15, 0.42, 0.71][i]
      b.panel(
        at(0, 1.4, i % 2 ? -0.16 : -0.088),
        bay,
        2.72,
        h,
        'shop',
        tile([645, 614, 113, 358], 1024),
        0xffd8a8,
        gain,
        0.56
      )
    }
  }
  // Separate the four panels so the under-eave light reaches the lintel.
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * pitch
    b.box(f(x, 3.15, -2.27), pitch, 0.96, 1.51, i === 1 ? timber : bark, h)
    if (i === 3) continue
    if (i === 0) {
      b.cable(f(x + 0.98, 3.78, -1.13), f(x + 0.98, 2.64, -1.13), 0.054, bark)
      lantern(b, f(x + 0.98, 2.19, -1.13), h, 1.08, true, false)
      continue
    }
    b.box(f(x, 3.53, -1.29), pitch * 0.59, 0.081, 0.18, pearl, h, 'flat', 1.57)
    b.panel(
      f(x, 2.82, -1.45),
      pitch * 0.91,
      0.92,
      h,
      'shop',
      tile(i === 1 ? [24, 0, 470, 124] : [536, 525, 464, 83], 1024),
      0xffefcf,
      0.92
    )
  }
}

function supper(b, track, s, w) {
  const { box, beam, panel, halo } = b
  const { f, h } = wharf(b, track, s, w, 10.9)
  streetGuests(b, 'terrace', s - 4.27, 1, f(4.27, 0.019, -0.96), h)
  const half = w * 0.5
  b.block(f(0, 4.87, -6.51), w - 0.56, 9.74, 6.88, bark, h)
  b.interior(() => tearoom(b, f, h, (w - 0.62) / 4))
  box(f(0, 9.44, -5.66), w + 0.22, 0.37, 9.24, timber, h)
  // The approaching driver sees the end of this house across the water.
  const end = frame(f(half - 0.21, 0, -6.28), h - PI * 0.5)
  for (const y of [4.18, 9.37]) {
    box(end(0, y, 0.22), 1.39, 0.43, 8.14, bamboo, h)
    box(end(0, y - 0.19, 0.97), 0.1, 0.11, 8.08, pearl, h, 'flat', 1.63)
  }
  for (const x of [-3.76, -1.29, 1.29, 3.76]) box(end(x, 4.56, 0.09), 0.41, 9.15, 0.41, bronze, h)
  for (const x of [-2.49, 2.49]) {
    panel(end(x, 6.81, 0.16), 2.21, 3.78, h - PI * 0.5, 'signs', signUV('shoji'), 0xffb774, 1.15)
    panel(end(x, 2.14, 0.14), 2.2, 3.38, h - PI * 0.5, 'signs', signUV('shoji'), 0xffc092, 0.71)
  }
  box(end(0, 4.79, 0.65), 0.64, 7.54, 2.72, bark, h)
  panel(end(0, 4.79, 1.01), 2.5, 7.37, h - PI * 0.5, 'signs', signUV('blade3'), 0xffc3a8, 1.19)
  halo(end(0, 5.21, 1.31), 12, 14, amber, h - PI * 0.5, 0.53)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (w - 0.61) * 0.25
    panel(
      f(x, 6.38, -2.46),
      (w - 0.73) * 0.25,
      4.58,
      h,
      'signs',
      signUV('shoji'),
      i === 2 ? 0xff944e : pearl,
      [0.97, 0.47, 0.34, 0.81][i],
      0.57
    )
  }
  for (let j = 0; j <= 12; j++) {
    const x = (j / 6 - 1) * (half - 0.31)
    box(f(x, 4.49, -2.12), 0.24, 8.94, 0.37, timber, h)
    beam(f(x, 8.38, -2.12), f(x, 9.49, -0.53), 0.27, bronze)
    if (j % 2 && j !== 5) {
      const y = j === 1 || j === 11 ? 7.54 : 7.91
      b.cable(f(x, y + 0.96, -0.87), f(x, 9.4, -0.91), 0.077, bark)
      lantern(b, f(x, y, -0.87), h, 2.32, j !== 7, false)
    }
  }
  awning(b, f, h, w + 0.12, 3.83, red, false)
  for (const y of [4.08, 4.42, 8.98, 9.78]) {
    box(f(0, y, -0.99), w + 0.17, 0.26, 1.31, bronze, h)
    if (y === 9.78) box(f(0, y - 0.09, -0.31), w, 0.083, 0.058, pearl, h, 'flat', 1.36)
  }
  panel(f(0, 5.7, -0.35), 10.71, 2.77, h, 'signs', signUV('noren'), 0xffdb9c, 1.18)
  halo(f(0, 6.19, -0.21), 18, 10, coral, h, 0.61)
}

function festival(b, track, s, w) {
  const { panel, box, cable, halo } = b
  const { f, h } = wharf(b, track, s, w)
  const half = w * 0.5
  // A towering float of lights, like the procession rafts on the river.
  for (const side of [-1, 1]) {
    const x = side * (half - 1.24)
    box(f(x, 6.91, -3.46), 0.58, 13.88, 0.58, timber, h)
    cable(f(x, 11.15, -3.53), f(0, 0.08, -8.6), 0.39, bamboo)
    cable(f(x, 3.46, -3.51), f(0, 10.83, -3.49), 0.39, bronze)
    box(f(x, 12.64, -3.46), 0.79, 0.27, 0.78, amber, h, 'flat', 1.7)
    halo(f(x, 8.63, -2.84), w, 13.82, amber, h, 0.75)
  }
  // Tiered lamp banks flank the taller central truss. The outer
  // lanterns are suspended from outriggers and framed with rope.
  box(f(0, 1.17, -3.38), w - 0.41, 2.34, 1.81, red, h)
  box(f(0, 1.91, -2.43), w, 0.46, 0.51, bamboo, h)
  for (let k = -5; k <= 5; k++) {
    const x = k * (w - 1.47) * 0.1
    const n = Math.abs(k),
      count = n <= 2 ? 5 : n <= 4 ? 4 : 3
    const y = 2.39 + count * 2.16
    const z = -2.89 + 0.29 * Math.max(0, n - 1)
    box(f(x, y * 0.5, z - 0.56), 0.24, y, 0.26, bark, h)
    box(f(x, y, z), 1.74, 0.24, 1.42, timber, h)
    box(f(x, y + 0.21, z + 0.64), 1.73, 0.16, 0.21, amber, h, 'flat', 1.17)
    if (n >= 3) cable(f(x, y, z), f(x * 0.38, 14.21, -3.18), 0.19, bamboo)
    for (let j = 0; j < count; j++) {
      const level = 3.47 + j * 2.16,
        central = n + Math.abs(j - 2) <= 2
      cable(f(x, level + 0.79, z), f(x, level + 1.37, z), 0.091, bark)
      lantern(b, f(x, level, z), h, 2.13, central, false)
    }
  }
  for (let j = 0; j < 4; j++) {
    const y = 2.34 + 2.16 * j
    box(f(0, y, -3.42), w, 0.16, 0.28, bronze, h)
  }
  box(f(0, 13.91, -2.97), 10.2, 2.19, 0.82, bark, h)
  panel(f(0, 13.91, -2.51), 9.83, 1.97, h, 'signs', signUV('noren'))
  box(f(0, 15.21, -2.91), 11.42, 0.41, 1.87, bronze, h)
  box(f(0, 15.17, -1.97), 11.36, 0.1, 0.17, pearl, h, 'flat', 1.77)
  for (const side of [-1, 1]) {
    b.beam(f(0, 16.59, -2.91), f(5.61 * side, 15.21, -2.91), 1.68, red, 'steel', 0.31)
    cable(f(0, 16.56, -1.97), f(5.61 * side, 15.31, -1.97), 0.14, amber, 'flat', 1.36)
    cable(f(6.82 * side, 13.29, -3.47), f(8.54 * side, 1.78, -0.91), 0.19, bamboo)
  }
  for (let j = 0; j <= 10; j++) {
    const x = (j / 10 - 0.5) * (w - 1.36)
    box(f(x, 0.88, -2.36), 0.12, 1.73, 0.16, bronze, h)
  }
  box(f(0, 0.81, -2.22), w - 0.64, 0.13, 0.18, bronze, h)
}

function terrace(b, track, s, w, cloth) {
  const { box, face, cable, drum, halo } = b
  const { f, h } = wharf(b, track, s, w, 10.9)
  streetGuests(b, cloth === spruce ? 'conversation' : 'friends', s + 2.84, 1, f(-2.84, 0.015, -1.02), h)
  for (const side of [-1, 1]) {
    const x = side * w * 0.243
    const rise = side < 0 ? 3.18 : 3.81
    const z = side < 0 ? -3.38 : -4.87
    const paint = side < 0 ? cloth : golden
    const r = side < 0 ? 3.16 : 3.83
    const point = (a, d, y) => f(x + r * cos(a) * d, rise + y, z + r * sin(a) * d)
    const top = f(x, rise + 1.14, z)
    box(f(x, rise * 0.5, z), 0.16, rise + 1.3, 0.16, timber, h)
    for (let j = 0; j < 20; j++) {
      const a = (j * tau) / 20,
        u = a + tau / 20
      const p = point(a, 1, 0),
        q = point(u, 1, 0)
      const colour = j % 5 ? paint : pearl
      face([p, q, point(u, 0.43, 0.76), point(a, 0.43, 0.76)], colour, 'flat', undefined, 0.61, 1.18)
      face([point(a, 0.43, 0.76), point(u, 0.43, 0.76), top], colour, 'flat', undefined, 1, 1.11)
      face([point(a, 1, -0.29), point(u, 1, -0.29), q, p], colour, 'flat', undefined, 0.64, 0.89)
      cable(p, top, 0.078, timber)
    }
    for (let i = 0; i < 3; i++) {
      const u = x + 1.57 * cos((i * tau) / 3 + 0.41),
        v = z + 1.57 * sin((i * tau) / 3 + 0.41)
      drum(f(u, 0, v), 0.16, 1.03, 0.13, bark, 7)
      drum(f(u, 1.01, v), 0.64, 0.095, 0.64, bamboo, 9)
      drum(f(u + 0.28, 1.1, v), 0.042, 0.17, 0.052, pearl, 6)
      cable(f(u, rise - 0.37, v), f(u, rise + 1.03, v), 0.066, bark)
      lantern(b, f(u, rise - 0.72, v), h, 1.12, side > 0, false)
    }
    halo(f(x, rise - 1, z + 0.31), 12, 9, amber, h, 0.72)
  }
}

export function market(b, track, sources) {
  b.zone('Pier town', true)
  supper(b, track, 1088, 22.6)
  stall(b, track, 1104, 12.41, spruce, 1, sources)
  stall(b, track, 1114, 12.16, red, 2, sources)
  festival(b, track, 1127, 17.71)
  stall(b, track, 1141, 12.18, golden, 3, sources)
  stall(b, track, 1153, 12.84, red, 4, sources)
  terrace(b, track, 1167, 16.19, spruce)
  terrace(b, track, 1183, 17.69, red)
  stall(b, track, 1198, 13.66, spruce, 5, sources)
}
