import { lantern } from './nami-lantern.js'
import { at, frame } from './nami-batch.js'
import { signUV, tile } from './nami-graphics.js'

const { PI, sin } = Math
const amber = 0xff9a36,
  gold = 0xffdb91,
  lacquer = 0x8e3422,
  copper = 0xcb804a
const wood = 0x542d28,
  ash = 0x25324a,
  black = 0x1c1626,
  green = 0x124452

function pennant(b, f, x, y, width, height, i) {
  const { face } = b
  // Narrow strips of fabric lean with the same crosswind.
  const point = (side, t) =>
    f(
      x + width * (side - 0.45) + height * t * 0.14,
      y - height * t,
      0.49 * sin(t * 4 + i * 0.49) + t * t * 0.59 + 0.12 * side
    )
  const fill = (u, v, t0, t1, colour, gain = 1) => {
    face([point(u, t1), point(v, t1), point(v, t0), point(u, t0)], colour, 'flat', undefined, 0.71, gain)
  }
  fill(0, 1, 0, 0.43, i % 4 ? 0x13768c : 0xcb3331)
  fill(0, 1, 0.43, 0.48, gold, 1.43)
  fill(0, 1, 0.48, 0.83, i % 4 ? 0x2195a1 : 0xef4928)
  fill(0, 1, 0.83, 0.89, 0xc8eddb, 1.23)
  fill(0, 1, 0.89, 1, i % 4 ? green : lacquer)
}

function procession(b, track, s, index) {
  const { cable, box } = b
  const h = track.sample(s).heading
  const f = frame(at(track, s), h)
  // Stanchions are independent of the inn roofs. Both the car and chase
  // camera can pass under the lowest point of the cable at full jump.
  for (const side of [-1, 1]) {
    box(f(side * 11.57, 6.27, 0), 0.25, 17.31, 0.25, wood, h)
    box(f(side * 11.57, 14.78, 0), 0.31, 0.21, 0.31, gold, h, 'flat', 1.77)
    cable(f(side * 11.57, 12.34, 0), f(side * 13.48, 9.91, -0.44), 0.13, copper)
  }
  const knot = i => {
    const u = i / 6
    return [11.57 * u, 12.62 + 2.09 * u * u]
  }
  for (let j = -6; j <= 6; j++) {
    const [x, y] = knot(j)
    if (j < 6) cable(f(x, y, 0), f(...knot(j + 1), 0), 0.086, ash)
    if (j === -6 || j === 6) continue
    const i = j + index + 6
    if (index === 1 || index === 3) {
      pennant(b, f, x, y, 1.27, i % 3 ? 1.91 : 1.48, i)
    } else {
      const height = !j ? 2.16 : j % 3 === 0 ? 1.84 : 1.33
      lantern(b, f(x, y - height * 0.49, 0), h, height, i % 2 === 0, false)
    }
  }
}

function roof(b, f, h, w, y) {
  const { face, beam, cable } = b
  const half = w * 0.5 + 0.27
  // A shallow ridge and kicked-up corners, with the roof tiles following
  // a deeper, slightly concave profile at the front of the eaves.
  function tile(u, r) {
    return f(half * u * (0.95 + 0.05 * r), y + 2.37 * (1 - r) ** 2 + 0.67 * u ** 6 * r, -2.38 + 9.45 * r)
  }
  for (let j = 0; j < 10; j++) {
    const a = j / 5 - 1,
      g = a + 0.2
    for (let i = 0; i < 3; i++) {
      const p = i / 3,
        q = p + 1 / 3
      face([tile(a, q), tile(g, q), tile(g, p), tile(a, p)], j % 2 ? 0x3e535f : 0x35425c)
      cable(tile(g, q), tile(g, p), 0.13, 0x7495aa)
    }
    const e = tile(a, 1),
      l = tile(g, 1)
    beam(e, l, 0.51, wood, 'steel', 0.46, 1, false)
    const lip = v => f(v * half, y + 0.12 + 0.67 * v ** 6, 7.36)
    cable(lip(a), lip(g), 0.14, copper)
    const strip = v => f(v * half, y - 0.25 + 0.67 * v ** 6, 7.24)
    cable(strip(a), strip(g), 0.074, gold, 'flat', 1.36)
  }
  for (const side of [-1, 1]) {
    const p = tile(side, 0),
      q = tile(side, 1),
      r = f(side * half, y, -6)
    face([p, q, r], wood)
    for (const x of [half * 0.31, half * 0.73]) {
      beam(f(x * side, y - 1, 4.11), f(x * side, y, 6.81), 0.34, lacquer)
    }
  }
  face([f(-half, y, -6), f(half, y, -6), tile(1, 0), tile(-1, 0)], ash)
  beam(f(-half, y + 2.38, -2.38), f(half, y + 2.38, -2.38), 0.42, ash)
}

function inn(b, track, s, side, w, stories, pattern) {
  const p = at(track, s, side * 18.67, -0.33)
  const h = track.sample(s).heading + side * PI * 0.5
  const f = frame(p, h)
  const { box, panel, halo, cable, face } = b
  const half = w * 0.5,
    height = stories * 3.2 + 4.47
  const plaster = pattern % 2 ? 0x95806c : 0xaf8b71
  const beams = pattern % 2 ? wood : lacquer
  b.block(f(0, -p[1] * 0.5 - 0.37, 0.72), w + 0.31, p[1] + 0.68, 13.91, ash, h)
  b.block(f(0, -0.19, 1), w + 0.42, 0.35, 13.82, 0x69657a, h)
  b.block(f(0, height * 0.5, 0), w, height, 10.2, plaster, h)
  for (const side of [-1, 1]) {
    const end = h - side * PI * 0.5
    box(f(half * side, height * 0.5, 0), 0.22, height, 10.39, beams, h)
    if (side === 1 && pattern === 5) {
      const sidewall = frame(f(half + 0.22, 0, 0), end)
      panel(sidewall(0, 1.84, 0), 8.88, 3.51, end, 'shop', tile([0, 512, 512, 512], 1024), 0xffcaa4)
      box(sidewall(0, 3.65, 0.57), 10.43, 0.34, 1.78, green, end)
      box(sidewall(0, 3.49, 1.42), 10.43, 0.12, 0.21, gold, end, 'flat', 1.38)
      for (let j = -2; j <= 2; j++) box(sidewall(j * 2.48, 1.67, 0.44), 0.27, 3.46, 0.61, beams, end)
      for (let j = 0; j < 3; j++)
        box(sidewall(0, 0.12 + j * 0.18, 0.53), 8.47, 0.19, 2.13 - j * 0.54, copper, end)
      panel(sidewall(0, 3.97, 1.47), 4.12, 1.29, end, 'signs', signUV('shop1'))
      halo(sidewall(0, 3.87, 1.67), 7.13, 4.73, gold, end, 0.5)
    }
    for (let i = 0; i < stories; i++) {
      const y = 5.97 + i * 3.2
      panel(
        f(side * (half + 0.15), y, 0),
        6.58,
        2.52,
        h - side * PI * 0.5,
        'signs',
        signUV('shoji'),
        0xe2aa95,
        i % 2 ? 0.71 : 0.48
      )
      box(f(side * (half + 0.23), y - 1.32, 0), 0.29, 0.33, 10.29, wood, h)
    }
  }
  for (let i = 0; i < stories; i++) {
    const y = 4.32 + i * 3.2
    box(f(0, y, 5.63), w + 0.24, 0.34, 2.48, beams, h)
    box(f(0, y + 0.86, 6.65), w, 0.16, 0.23, copper, h)
    box(f(0, y + 0.49, 6.4), w, 0.44, 0.19, wood, h)
    const panes = w > 14 ? 3 : 2
    for (let j = 0; j < panes; j++) {
      const x = -half + ((j + 0.5) * w) / panes
      const key = (j * 3 + i * 7 + pattern) % 9
      const glow = key <= 1 ? 0.09 : key === 4 ? 0.29 : key === 6 ? 1.49 : i === stories - 1 ? 0.62 : 1.04
      const tint = pattern % 3 ? 0xffcf9d : 0xffeee6
      panel(f(x, y + 1.64, 5.14), w / panes - 0.29, 2.79, h, 'signs', signUV('shoji'), tint, glow, 0.47)
      if (glow > 1) halo(f(x, y + 1.32, 6.81), 7, 5.29, amber, h, 0.28)
    }
    for (let j = 0; j <= 2 * panes; j++) {
      const x = (j / panes - 1) * half
      box(f(x, y + 1.65, 5.36), 0.22, 3.32, 0.3, beams, h)
      cable(f(x, y - 0.09, 6.65), f(x, y + 1, 6.65), 0.098, beams)
    }
  }
  roof(b, f, h, w, height + 0.27)
  // Shops sit back under a second awning. Their latticework leaves the
  // larger, warm upstairs light visible from the far side of the corner.
  const uv = tile([(pattern % 2) * 512, ((pattern >> 1) % 2) * 512, 512, 512], 1024)
  for (const sign of [-1, 1]) {
    const x = sign * half * 0.49
    panel(
      f(x, 1.9, 5.16),
      half * 0.93,
      3.53,
      h,
      'shop',
      sign > 0 ? uv : tile([512, 0, 512, 512], 1024),
      0xffeddd,
      1.03
    )
    box(f(x, 0.51, 5.64), half - 0.19, 0.91, 1.17, beams, h)
    box(f(x, 1.02, 5.8), half - 0.15, 0.16, 1.39, copper, h)
    for (let i = -2; i <= 2; i++) {
      const u = x + i * (half * 0.19)
      box(f(u, 1.88, 5.61), i % 2 ? 0.086 : 0.21, 3.81, 0.23, wood, h)
    }
    if (pattern === 1 || pattern === 5) {
      const cx = x + sign * half * 0.28
      const rise = pattern === 5 && sign > 0 ? 0.62 : 0
      const size = pattern === 5 && sign < 0 ? 1.63 : 2.24
      if (rise) cable(f(cx, 3.27, 7.01), f(cx, 3.27 - rise, 7.01), 0.069, black)
      lantern(b, f(cx, 3.32 - rise - size * 0.5, 7.01), h, size, pattern === 5, false)
    } else if (pattern === 3) {
      for (let i = -1; i <= 1; i++) lantern(b, f(x + i * 1.39, 2.8, 6.9), h, 1.06, i === 0, false)
    } else {
      box(f(x, 2.69, 6.82), half * 0.84, 1.63, 0.24, beams, h)
      panel(f(x, 2.69, 6.95), half * 0.81, 1.59, h, 'signs', signUV('shop' + ((pattern + sign + 1) % 4)))
    }
  }
  face([f(-half, 3.26, 7.53), f(half, 3.26, 7.53), f(half, 4.12, 5.02), f(-half, 4.12, 5.02)], green)
  box(f(0, 3.25, 7.46), w + 0.17, 0.24, 0.25, wood, h)
  box(f(0, 3.1, 7.37), w, 0.11, 0.18, gold, h, 'flat', 1.25)
  if (pattern === 1 || pattern === 5)
    panel(f(0, 2.57, 7.17), 5.67, 1.15, h, 'signs', signUV('noren'), 0xffeabc, 1.01)
  // An indigo shop flag on the projecting edge.
  const x = side * (half - 0.51)
  const a = h - side * 1.17
  const rod = frame(f(x, 7.69, 6.69), a)
  box(rod(0, 0.09, 0), 2.11, 0.15, 0.17, copper, a)
  panel(rod(0, -2.11, 0), 1.66, 4.36, a, 'signs', signUV('blade' + pattern), 0xfff5e4, 0.96)
}

export function moonLane(b, track) {
  b.zone('Moon Lane', true)
  for (const row of [
    [843, -1, 14.3, 2, 7],
    [863, -1, 14.2, 3, 1],
    [884, -1, 16.1, 2, 3],
    [902, -1, 14.6, 2, 4],
    [879, 1, 18.2, 2, 5],
    [898, 1, 17.8, 3, 2]
  ])
    inn(b, track, ...row)
  for (const [i, s] of [874, 889, 908, 925].entries()) procession(b, track, s, i)
}
