import { at, frame, randomSource, mix, tau, MID } from './lido-batch.js'
import { villaTiles } from './lido-town.js'

const { sin, cos, PI, round, min } = Math
const chalk = 0xffefcd,
  cream = 0xf2ddac,
  grout = 0xa97d59,
  red = 0xb65334
const bronze = 0x6e5843,
  wood = 0x975c36,
  iron = 0x333e48

// Pergola-grown table grapes sit on stepped cut stone beds. Each row
// keeps the slope of the road, supported by braces above the lower wall.
function* vineyards(b, track, land, n) {
  const rand = randomSource(34242)
  const field = (from, to, x, rise, plant, support) => {
    const count = Math.ceil((to - from) / 2.72)
    const strip = [[], [], [], [], [], [], []]
    let length = 0,
      last
    for (let i = 0; i <= count; i++) {
      const s = mix(from, to, i / count)
      const right = track.sample(s, x)
      const y = track.sample(s).y + rise
      const f = frame([right.x, y, right.z], right.heading)
      if (last) length += Math.hypot(right.x - last.x, right.z - last.z)
      const push = (j, a, h, tint) => strip[j].push([...f(a, h), length * 0.27, (h + a) * 0.27, tint])
      push(0, -0.21, -9, 0.32)
      push(1, 0, -0.28, 0.73)
      push(2, -0.14, -0.21, 1)
      push(3, -0.14, 0, 1)
      push(4, 0.33, 0, 0.97)
      push(5, 0.55, -0.17, 0.8)
      push(6, 7.45, -0.48, 0.48)
      if (support) {
        const a = f(0.88, 2.66),
          c = f(5.79, 2.78)
        if (i % 2 === 0 || i === count) {
          for (const z of [0.88, 5.79]) {
            b.beam(f(z, -0.37), f(z, 2.82), 0.092, 0.082, wood, 5)
            b.beam(f(z, 1.82), f(z === 0.88 ? z + 0.8 : z - 0.8, 2.59), 0.059, 0.067, grout, 4, 'trim', MID)
          }
          b.beam(a, c, 0.099, 0.093, wood, 6)
        }
        if (last) {
          b.beam(last.a, a, 0.068, 0.071, grout, 5)
          b.beam(last.c, c, 0.071, 0.064, grout, 5)
        }
        for (const x of [1.32, 3.74, 5.64]) {
          n.foliage(
            f(x, 2.15),
            1.73 + 0.41 * rand(),
            1.19 + 0.41 * rand(),
            rand() > 0.2 ? 4 : 2,
            2,
            0.81 + rand() * 0.16
          )
          if (x < 2 && i % 2 === 0) n.foliage(f(x, 0.12), 0.8, 2.46, 4, 3, 0.68)
        }
        last = { ...right, a, c }
      } else {
        if (i % 6 === 0) n.cypress(f(1.17, -0.3), 6.34 + 4 * rand())
        else n.foliage(f(1.56, -0.61), 1.89 + rand(), 2.1 + rand(), plant, 3, 0.74 + 0.21 * rand())
        last = right
      }
      if (rand() < 0.43) n.foliage(f(-0.16, -2), 1.42 + rand() * 0.58, 2.69, rand() < 0.7 ? 12 : 5, 3, 0.91)
      if (i === 0 || i === count) {
        const end = strip.map(row => row.at(-1))
        b.face(
          [end[0], end[3], end[6], f(7.45, -9)],
          cream,
          'masonry',
          [0, -1, 0, 1, 1.6, 1, 1.6, -1],
          0.66,
          0.98
        )
      }
    }
    b.sheet(strip.slice(0, 3), 0xf8e0b2, 'masonry')
    b.sheet(strip.slice(2, 6), cream)
    b.sheet(strip.slice(5), 0x96b245, 'grass')
  }
  yield
  field(1549, 1649, 16.9, 3.57, 4, true)
  yield
  field(1553, 1652, 23.8, 6.71, 2, false)
  yield
  field(1560, 1610, 30.68, 9.31, 4, true)
  yield
  field(1568, 1611, 37.36, 11.88, 2, false)
  yield
  field(1621, 1642, 38.41, 10.99, 2, false)
  for (const [s, x, h] of [
    [1561, 14.4, 8],
    [1577, 14.8, 9],
    [1593, 15, 11],
    [1599, 14.7, 11.7],
    [1625, 14.7, 9.2],
    [1646, 14, 9.8],
    [1654, 16.9, 12.7],
    [1661, 18, 10.4],
    [1667, 18, 6.27]
  ]) {
    n.cypress(land.point(s, x, -0.49), h)
  }
}

// Long gabled cellar with a smaller press house, an open bull's-eye
// under the ridge, tile ridge caps and deep chamfered eaves.
function cantina(b, track, n) {
  const yaw = track.sample(1626).heading + PI * 0.5
  const p = at(track, 1626, 37, 11.37)
  const front = frame(p, yaw)
  function hall(anchor, angle, w, d, h, tile, color) {
    const f = frame(anchor, angle)
    for (let i = 0; i < 4; i++) {
      const side = frame(anchor, angle + i * PI * 0.5)
      const l = i % 2 ? d : w
      const panel = (x, y, z = 0) => side(x, y, (i % 2 ? w : d) + z)
      const face = (points, c, material = 'trim', tex, shade = 0.68, top = 1) =>
        b.face(points, c, material, tex, shade, top)
      face(
        [panel(-l, -17), panel(l, -17), panel(l, 0), panel(-l, 0)],
        cream,
        'masonry',
        [0, -4, l * 0.61, 0],
        0.49,
        0.97
      )
      const count = round(l * 0.69)
      for (let j = 0; j < count; j++) {
        const start = mix(-l, l, j / count),
          end = mix(-l, l, (j + 1) / count)
        for (let k = 0; k < h; k++) {
          const y = 3.64 * k,
            top = y + 3.64
          const window = !k && j === count >> 1 ? 51 : tile + 8 * ((i + j + k) % 4)
          face(
            [panel(start, y), panel(end, y), panel(end, top), panel(start, top)],
            color,
            'walls',
            villaTiles[window],
            k ? 0.91 : 0.69,
            k === h - 1 ? 0.73 : 1
          )
        }
      }
      for (const s of [-1, 1])
        b.box(panel((l - 0.15) * s, h * 1.82, 0.06), 0.35, h * 3.64, 0.24, chalk, angle + i * PI * 0.5)
    }
    const eaves = h * 3.64,
      ridge = eaves + w * 0.44
    for (const sign of [-1, 1]) {
      const g = (x, y, z = 0) => f(x, y, sign * (d + z))
      b.face(
        [g(-w, eaves), g(w, eaves), g(0, ridge)],
        color,
        'ashlar',
        [0, 0, w * 0.44, 0, w * 0.22, w * 0.098],
        0.91,
        0.69
      )
      b.face(
        [
          f(sign * (w + 0.84), eaves - 0.37, d + 0.62),
          f(sign * (w + 0.84), eaves - 0.37, -d - 0.62),
          f(0, ridge, -d - 0.62),
          f(0, ridge, d + 0.62)
        ],
        0xffe0b8,
        'roof',
        [0, 0, d * 0.51, w * 0.31],
        0.74,
        1
      )
      b.box(f(sign * (w + 0.67), eaves - 0.46), 0.39, 0.33, d * 2 + 1.35, red, angle)
      for (const dir of [-1, 1]) {
        b.beam(g(dir * (w + 0.76), eaves - 0.37, 0.61), g(0, ridge, 0.61), 0.16, 0.15, 0xd7894f, 7)
        b.beam(g(dir * w, eaves - 0.08, 0.39), g(0, ridge - 0.26, 0.39), 0.139, 0.139, chalk, 5)
      }
      const y = eaves + w * 0.168
      const roundel = (r, z) =>
        Array.from({ length: 14 }, (_, j) => g(r * cos((tau * j) / 14), y + r * sin((tau * j) / 14), z))
      b.face(roundel(w * 0.127, 0.07), cream)
      b.face(roundel(w * 0.091, 0.096), iron)
      b.box(g(0, y, 0.12), 0.079, w * 0.201, 0.06, cream, angle, 'trim', MID)
      b.box(g(0, y, 0.12), w * 0.2, 0.079, 0.061, cream, angle, 'trim', MID)
    }
    b.beam(f(0, ridge, -d - 0.77), f(0, ridge, d + 0.77), 0.22, 0.22, red, 8)
    b.box(f(0, -0.18), w * 2 + 0.61, 0.39, d * 2 + 0.61, chalk, angle)
    b.box(f(w * 0.49, ridge - 0.63, -d * 0.36), 0.87, 3.06, 0.94, cream, angle)
    b.box(f(w * 0.49, ridge + 0.93, -d * 0.36), 1.19, 0.24, 1.29, red, angle)
    b.box(f(w * 0.49, ridge + 1.14, -d * 0.36), 0.88, 0.19, 1.04, bronze, angle)
  }
  hall(p, yaw, 9.13, 6.37, 2, 5, 0xe3a16d)
  hall(front(-12.63, -2.13, -3.83), yaw + PI * 0.5, 4.98, 6.48, 2, 1, 0xffe4a2)
  hall(front(13.29, -0.94, -1.7), yaw + PI * 0.5, 5.46, 5.49, 3, 6, 0xf5cc89)
  for (const x of [-8, -4, 4, 8]) {
    n.foliage(front(x, -2.43, 6.92), 2.67, 3.78, 5, 3, 0.86)
    n.foliage(front(x, -0.62, 7.51), 1.97, 2.67, 4, 3, 0.68)
  }
}

// The climbing lanes are cut into steep strata. The seaward rock bed
// has an irregular tide line, and a few pines frame the castle approach.
function bluff(track, stone, n) {
  const rand = randomSource(18039)
  for (const [a, c] of [
    [1467, 1494],
    [1521, 1792],
    [1843, 1859],
    [1923, 2022],
    [2088, 2164]
  ]) {
    for (let s = a; s < c; s += 8 + rand() * 8) {
      const p = track.sample(s, -21.67 - 4 * rand())
      const h = p.y * (0.73 + rand() * 0.31)
      const top = stone.stack(
        [p.x, -1, p.z],
        p.heading,
        9.02 + rand() * 2.4,
        10 + rand() * 3,
        h,
        'fault',
        true
      )
      if (h > p.y * 0.84) n.foliage(top, 3.32, 4.45, rand() > 0.8 ? 2 : 4, 3, 0.82)
      if (rand() < 0.56) {
        const q = track.sample(s + 3.91, -33.38)
        stone.stack([q.x, -1, q.z], q.heading, 9.68, 12, h * 0.55, 'crag', true)
      }
    }
  }
  for (const s of [1542, 1592, 1643, 1658, 1726, 1764]) {
    const p = track.sample(s, -23.77)
    const top = stone.stack([p.x, -1, p.z], p.heading, 10.93, 13, p.y + 3.61, 'crag', true)
    n.foliage(top, 4.75, 4.86, 4, 3, 0.78)
    n.pine(top, 9 + rand() * 5, s)
  }
  // An isolated chalk needle and lower stacks beyond the summit lip.
  for (const [x, z, w, d, h] of [
    [-525, 243, 20, 16, 67],
    [-543, 251, 13, 16, 51],
    [-519, 219, 16, 15, 49],
    [-533, 204, 15, 12, 32],
    [-557, 208, 18, 14, 23],
    [-518, 264, 12, 15, 34],
    [-507, 214, 12, 11, 12],
    [-553, 268, 11, 12, 11]
  ]) {
    const top = stone.stack([x, -1, z], rand() * tau, w, d, h)
    n.foliage(top, w * 0.45, min(7, h * 0.3), rand() > 0.6 ? 0 : 4, 4, 0.73, 0, 'isletLeaf')
  }
}

function verges(track, land, n) {
  const rand = randomSource(16020)
  for (const [from, to] of [
    [1445, 1490],
    [1519, 1814],
    [1851, 2037],
    [2080, 2239],
    [2414, 2543],
    [2573, 2654]
  ]) {
    for (let s = from; s < to; s += 2.6 + 4.82 * rand()) {
      const x = land.setback(s)
      const p = land.point(s, 13.95 + x, -0.21)
      const h = track.sample(s).heading
      const garden = s > 2182 || s < 1614
      const tile = garden && rand() < 0.42 ? (rand() < 0.4 ? 5 : 7) : rand() < 0.71 ? 4 : 2
      const shrub = 0.9 + rand() * 0.73
      n.bush(p, 1.16 * shrub, 1.47 * shrub, tile)
      n.contact(land.point(s, 13.63 + x), h, 1.96, 2.16)
      if (rand() > 0.41)
        n.foliage(
          at(track, s + 0.58, 11.79 + x, land.shoulder(s) - 0.78),
          1.09 + 0.41 * rand(),
          1.79,
          rand() > 0.57 ? 12 : tile,
          2,
          0.92,
          MID
        )
    }
  }
  for (const s of [
    1450, 1461, 1679, 1692, 1707, 1804, 1858, 1867, 1897, 1912, 2013, 2101, 2188, 2212, 2230, 2532, 2622
  ]) {
    const x = land.setback(s) + 17.48
    if (s > 2182)
      n.palm(land.point(s, x, -0.47), 8.64 + rand() * 6, track.sample(s).heading + rand() * 0.44, s)
    else n.pine(land.point(s, x, -0.42), 9.51 + rand() * 5, s)
    n.contact(land.point(s, x), track.sample(s).heading, 3.15, 3.17)
  }
  for (const [from, to] of [
    [1662, 1726],
    [1848, 1912],
    [2187, 2236],
    [2627, 2654]
  ]) {
    for (let s = from; s < to; s += 5.51 + rand() * 6.86) {
      const x = 21.62 + rand() * 9
      n.cypress(land.point(s, x, -0.72), 6.43 + rand() * 8)
      n.foliage(land.point(s - 0.64, x - 1, -0.69), 2.74, 2.94, 2, 3, 0.9)
    }
  }
}

export function* riviera(b, track, land, stone, n) {
  yield* vineyards(b, track, land, n)
  yield
  cantina(b, track, n)
  yield
  bluff(track, stone, n)
  yield
  verges(track, land, n)
}
