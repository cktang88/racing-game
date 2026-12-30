import { signUV, tile } from './nami-graphics.js'

const iron = 0x293247,
  cedar = 0x703b32,
  brass = 0xd59a65,
  sill = 0x171d2e

// Facing the canal from the apartment steps. Offset the closing hours,
// entrances and light temperatures of neighbouring businesses. The two
// bays share the same concrete columns and the same overhead canopy.
const tenancy = [
  [2, 1],
  [3, 0],
  [4, 5],
  [0, 4],
  [2, 5],
  [0, 1],
  [2, 4],
  [3, 5],
  [3, 4],
  [1, 2],
  [0, 5],
  [4, 2],
  [5, 3],
  [0, 1],
  [3, 0],
  [5, 1]
]

// The doorway is a full bay deep behind the outer sliding panel. A narrow
// view of the kitchen appears around the jamb as the camera passes it.
// Local z=0 is the front of the screens. Leave 0.91 m clear behind them.
export function entrance(b, f, heading, width, side) {
  const edge = width / 2
  const box = (x, y, z, w, h, d, color) => b.box(f(x, y, z), w, h, d, color, heading)
  box(0, 0.081, -0.23, width, 0.16, 1.27, sill)
  box(0, 0.154, 0.3, width, 0.041, 0.14, brass)
  for (const dir of [-1, 1]) {
    box(dir * (edge - 0.034), 1.34, -0.39, 0.075, 2.67, 0.93, cedar)
  }
  b.panel(f(0, 1.39, -0.85), width, 2.52, heading, 'shop', tile([592, 620, 286, 349], 1024), 0xb68870, 0.11)
  b.panel(
    f(-side * 0.23 * width, 1.49, -0.82),
    0.34 * width,
    2.06,
    heading,
    'shop',
    tile([153, 132, 95, 154], 1024),
    0xffbe91,
    0.7,
    0.34
  )
  const leaf = side * width * 0.33
  b.panel(
    f(leaf, 1.38, 0.08),
    width * 0.33,
    2.45,
    heading,
    'shop',
    tile([650, 625, 80, 338], 1024),
    0xffc98d,
    0.54
  )
  box(side * 0.17 * width, 1.39, 0.12, 0.088, 2.49, 0.09, cedar)
  box(side * 0.17 * width, 1.16, 0.188, 0.044, 0.36, 0.063, brass)
  box(0, 2.62, -0.4, width, 0.14, 1.12, cedar)
}

export function storefront(b, f, heading, w, id, bay) {
  const type = tenancy[id % tenancy.length][bay]
  const mid = w * (bay - 0.5) * 0.44
  const width = w * 0.421
  const at = (x, y, z) => f(x + mid, y, z)
  function box(x, y, z, a, h, d, paint) {
    b.box(at(x, y, z), a, h, d, paint, heading)
  }
  // Use the original painted windows as individual pieces. The gaps
  // between curtains, the doors and the counter are actual depth.
  function print(x, y, z, a, h, sheet, left, top, du, dv, light = 1) {
    const uv = tile([(sheet % 2) * 512 + left, (sheet >> 1) * 512 + top, du, dv], 1024)
    b.panel(at(x, y, z), a, h, heading, 'shop', uv, 0xffffff, light)
  }
  function lamp(x, y, z, a, paint) {
    b.box(at(x, y, z), a, 0.055, 0.09, paint, heading, 'flat', 1.8)
    b.halo(at(x, y, z + 0.16), a * 1.45, 1.52, paint, heading, 0.36)
  }
  const edge = width / 2
  const shade = type === 3 || type === 0 ? cedar : iron
  // Rain picks up the colour of the window in the joints between the
  // concrete flags. The street continues below the individual paving.
  const tone = [0xffb374, 0xc7e6fd, 0xf7a1bc, 0xffce81, 0x7e8593, 0xeaad7b][type]
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const a = (i / 5 - 0.5) * width,
        c = a + width / 5 - 0.019
      const z = 5.12 + j * 0.854,
        d = z + 0.834
      const uv = [id + a / 24, d / 24, id + c / 24, z / 24]
      b.face(
        [at(a, 0, d), at(c, 0, d), at(c, 0, z), at(a, 0, z)],
        tone,
        'quay',
        uv,
        0.68,
        1.03 - 0.216 * j - 0.085 * Math.abs(i - 2)
      )
    }
  }
  box(0, 0.041, 4.56, width, 0.12, 1.39, sill)
  box(0, 3.65, 4.46, width, 1.59, 1.22, shade)
  for (const side of [-1, 1]) box(side * (edge + 0.024), 1.56, 4.53, 0.14, 3.3, 1.39, shade)
  if ((type === 2 || type === 5) && id % 3) {
    const x = edge - 0.71
    for (const side of [-1, 1])
      for (const leg of [-1, 1])
        b.cable(at(x + side * 0.304, 0, 6.02 + leg * 0.3), at(x + side * 0.304, 1.1, 6.02), 0.044, brass)
    const graphic = type === 2 ? 'album' : 'playbill'
    b.face(
      [
        at(x - 0.325, 0.26, 6.28),
        at(x + 0.325, 0.26, 6.28),
        at(x + 0.325, 1.09, 6.048),
        at(x - 0.325, 1.09, 6.048)
      ],
      0xffdbc9,
      'paper',
      signUV(graphic),
      0.63,
      1.12
    )
  }
  if (type === 0) {
    // Noren hanging clear of the projecting counter. Each stool has a
    // short shadow, a chrome stem and a lacquered cap, open to the street.
    const length = width - 1
    const center = -0.42
    print(0, 1.51, 4.037, width, 2.76, 0, 83, 125, 348, 171, 0.86)
    box(center, 0.51, 5.06, length, 1.03, 0.62, cedar)
    box(center, 1.06, 5.14, length + 0.11, 0.11, 0.83, brass)
    print(center, 1.069, 5.562, length, 0.076, 0, 38, 305, 390, 19, 1.47)
    box(center, 0.22, 5.43, length - 0.18, 0.043, 0.089, brass)
    for (let j = 0; j < 4; j++) {
      const x = ((j - 1.5) * width) / 4
      print(
        x,
        2.72 + (j % 2) * 0.025,
        5.345 + 0.053 * (j % 2),
        width * 0.241,
        0.79 + (j % 2) * 0.06,
        0,
        20 + j * 119,
        0,
        115,
        124,
        1.23
      )
    }
    for (let i = 0; i < 3; i++) {
      const x = center + (i - 1) * 0.29 * length
      box(x, 0.009, 5.9, 0.38, 0.051, 0.38, sill)
      b.cable(at(x, 0, 5.9), at(x, 0.58, 5.9), 0.115, 0x9aa5ac)
      b.drum(at(x, 0.56, 5.9), 0.22, 0.11, 0.227, 0xc64c39, 7)
      b.drum(at(x + 0.11, 1.11, 5.26), 0.068, 0.096, 0.124, 0xffedc9, 6)
    }
    lamp(0, 2.68, 4.55, width - 0.23, 0xffbb75)
  } else if (type === 1 || type === 4) {
    // Closed metal shutter. The vending machines stand proud of it and
    // of one another. Keep the drinks and coin slots at arm height.
    print(0, 1.32, 4.37, width, 2.52, 1, 269, 112, 233, 349, type === 1 ? 0.83 : 0.53)
    box(0, 0.17, 4.424, width, 0.135, 0.089, iron)
    box(0, 2.925, 4.86, width, 0.82, 0.94, iron)
    if (type === 1) {
      print(0, 2.91, 5.34, width - 0.12, 0.71, 1, 8, 5, 496, 106, 1.32)
      for (let i = 0; i < 2; i++) {
        const x = (edge - 0.73 - i * 1.14) * (id % 2 ? -1 : 1),
          z = 5.54 - i * 0.11
        box(x, 0.136, z - 0.43, 1.02, 0.275, 0.72, sill)
        box(x, 1.05, z - 0.426, 1.08, 1.86, 0.842, i === 0 ? 0xc33738 : 0x3c62b0)
        print(x, 1.05, z, 1.075, 1.86, 1, 29 + i * 121, 205, 117, 261, 1.32)
        box(x - 0.03, 0.391, z + 0.029, 0.83, 0.076, 0.105, sill)
        b.halo(at(x, 1.59, z + 0.11), 2.1, 1.78, 0xc0f0ff, heading, 0.62)
      }
    } else {
      lamp(0.27, 2.5, 5.19, width * 0.58, 0x97c7eb)
      b.panel(at(0.24 * width, 1.46, 4.39), 0.58, 0.79, heading, 'paper', signUV('playbill'), 0xffffff, 0.76)
    }
  } else if (type === 2) {
    // Record sleeves on individual racks behind a thick metal sill. The
    // glazed door sits in its own reveal, clear of the end of the display.
    const a = width - 1.22
    box(-0.61, 0.36, 4.61, a, 0.72, 1.04, iron)
    print(-0.61, 1.89, 4.76, a, 2.32, 2, 17, 20, 320, 343)
    print(-0.61, 0.403, 5.15, a, 0.56, 2, 17, 364, 320, 87)
    for (const y of [0.76, 1.51, 2.25]) box(-0.61, y, 4.9, a, 0.058, 0.36, iron)
    box(edge - 1.216, 1.5, 4.6, 0.111, 2.96, 1.22, iron)
    print(edge - 0.607, 1.37, 4.306, 1.15, 2.58, 2, 352, 80, 134, 382)
    box(edge - 0.283, 1.173, 4.39, 0.048, 0.57, 0.115, 0xb7cdd8)
    lamp(-0.61, 2.91, 5.15, a - 0.1, 0xff6fad)
  } else {
    // The inns and eating houses slide different panels open for the
    // evening. Vary the light through the paper on either side of the door.
    const a = width * 0.25
    const door = type === 3 ? 2 : 1
    const lights = type === 3 ? [0.24, 0.78, 0, 1.08] : [0.92, 0, 0.57, 0.19]
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * a
      if (j === door) {
        entrance(b, (u, y, z) => at(x + u, y, z + 4.96), heading, a, type === 3 ? 1 : -1)
        continue
      }
      const z = 4.95 - 0.135 * (j % 2)
      print(x, 1.41, z, a, 2.62, 3, 133, 101, 116, 355, lights[j])
      box(x - a * 0.473, 1.39, z + 0.04, 0.086, 2.66, 0.143, cedar)
      box(x, 0.53, z + 0.046, a, 0.121, 0.13, cedar)
    }
    box(0, 2.936, 5, width, 0.78, 0.36, cedar)
    if (type === 3) print(0, 2.94, 5.2, width - 0.2, 0.7, 3, 22, 14, 466, 82, 1.28)
    else b.panel(at(0, 2.66, 5.24), width - 0.14, 1.16, heading, 'paper', signUV('noren'))
    const lampX = type === 3 ? -edge + 0.48 : edge - 0.48
    b.cable(at(lampX, 3.51, 5.65), at(lampX, 2.47, 5.65), 0.045, iron)
    b.drum(at(lampX, 1.97, 5.65), 0.23, 0.58, 0.21, 0xffcd80, 8, 'flat', 1.36)
    b.drum(at(lampX, 1.925, 5.65), 0.174, 0.065, 0.18, iron, 6)
    b.halo(at(lampX, 2.26, 5.95), 2.13, 2.69, 0xffa559, heading, 0.93)
  }
}
