import { at, frame, randomSource, mix, tau, NEAR } from './lido-batch.js'

const { sin, cos, PI, hypot } = Math
const lime = 0xf1e2c5,
  blue = 0x263e50,
  white = 0xfff9e9
const red = 0xd03b21

// The retaining wall is taller than the cottages where the coast is steep.
// Cut a row of deep, shadowed arches below the street. A pier at the split
// supports the actual offset deck, including its varying rise.
function arcades(b, track) {
  const { box, face, beam } = b
  function arch(s, width) {
    const rim = new Map()
    function atWall(x, h, z = 0) {
      if (!rim.has(x)) rim.set(x, track.sample(s + x, -width))
      const p = rim.get(x)
      return [p.x - z * cos(p.heading), p.y + h, p.z - z * sin(p.heading)]
    }
    const w = 3.8,
      base = track.sample(s).y
    // Recess, curved soffit and individual voussoirs.
    for (let k = 0; k < 14; k++) {
      const arc = (a, r, d) => atWall(r * cos(a), -5.79 + r * sin(a), d)
      const a = (PI * k) / 14,
        t = (PI * (k + 1)) / 14
      face(
        [atWall(w * cos(a), -base, 0.13), atWall(w * cos(t), -base, 0.13), arc(t, w, 0.13), arc(a, w, 0.13)],
        0x183346,
        'trim',
        null,
        0.67,
        0.23
      )
      face([arc(a, w, 0.13), arc(t, w, 0.13), arc(t, w, 0.52), arc(a, w, 0.52)], 0x524437)
      face(
        [arc(a, w, 0.53), arc(t, w, 0.53), arc(t, w + 0.54, 0.53), arc(a, w + 0.54, 0.53)],
        k % 3 ? lime : 0xcabd9e
      )
    }
    for (const sign of [-1, 1]) {
      const c = w * sign
      face(
        [atWall(c, -base, 0.13), atWall(c, -base, 0.52), atWall(c, -5.79, 0.52), atWall(c, -5.79, 0.13)],
        0x524437
      )
      face(
        [
          atWall(c, -base, 0.53),
          atWall(c + sign * 0.54, -base, 0.53),
          atWall(c + sign * 0.54, -5.79, 0.53),
          atWall(c, -5.79, 0.53)
        ],
        lime,
        'trim',
        null,
        0.37
      )
    }
    box(atWall(0, -1.73, 0.53), 0.97, 0.98, 0.34, lime, track.sample(s).heading + PI * 0.5)
    const end = atWall(4.75, -base * 0.55, 0.48)
    box(end, 1.24, base * 0.88, 1.11, 0xd1bfa3, track.sample(s + 4.75).heading + PI * 0.5)
  }
  for (const [start, end] of [
    [-179, 84],
    [139, 242],
    [547, 755],
    [1216, 1343]
  ]) {
    for (let s = start; s < end; s += 9.5) arch(s, 16.3)
  }
  // A rounded end pier ties the sea arcade back into the lower ramp.
  const pier = track.sample(track.cuts[1].end + 0.5, -14.15)
  const f = frame([pier.x, 0, pier.z], pier.heading)
  const height = pier.y
  box(f(0, height - 0.78), 5.48, 0.72, 4.2, lime, pier.heading)
  for (const x of [-1.95, 0.12, 2.15]) {
    beam(f(x, -0.15, 1.8), f(x, height - 0.78, 1.8), 0.81, 0.56, 0xc7b392, 12)
    beam(f(x, height - 2.1, 1.8), f(x, height - 1.52, 1.8), 0.63, 0.86, lime, 12)
    beam(f(x, height - 1.52, 1.8), f(x, height - 1.24, 1.8), 0.86, 0.86, white, 12)
  }
  for (const cut of track.cuts) {
    for (let s = cut.start + 13; s < cut.end - 6; s += 14) {
      const p = track.sample(s, 0, cut.route)
      const f = frame([p.x, 0, p.z], p.heading)
      beam(f(0, -0.22), f(0, p.y - 2), 1.32, 0.94, 0xc2b7a0, 12)
      for (const side of [-1, 1])
        beam(f(side * 0.43, p.y - 4.1), f(side * 2.64, p.y - 1.97), 0.59, 0.61, 0xc9bca5, 6)
      box(f(0, p.y - 1.86), 6.55, 0.84, 2.17, lime, p.heading)
      box(f(0, 0.37), 4.31, 0.85, 4.35, 0x8e8b7b, p.heading)
    }
  }
}

function sailboat(b, p, yaw, scale, accent, full) {
  const { sheet, beam, box } = b
  const f = frame(p, yaw)
  const q = (x, y, z = 0) => f(x * scale, y * scale, z * scale)
  const hull = [
    [-9, 1.76, 0.16],
    [-8, 2.29, 0.055],
    [-6, 2.53, 0.01],
    [-3, 2.64, 0],
    [0, 2.52, 0.05],
    [3, 2.23, 0.16],
    [6, 1.5, 0.36],
    [8, 0.78, 0.51],
    [10, 0.021, 0.76]
  ]
  for (const sign of [-1, 1]) {
    const lines = []
    for (const [y, w, level] of [
      [0, 0.75, 0.34],
      [0.96, 1, 0.9],
      [1.19, 1.02, 0.93],
      [1.52, 1, 1],
      [1.56, 0.94, 0.97],
      [1.56, 0, 0.88]
    ]) {
      const row = []
      for (const [x, r, k] of hull)
        row.push([
          ...q(x, y + k * y * 0.57, r * w * sign),
          x * 0.31,
          y,
          level,
          y === 0.96 || y === 1.19 ? blue : y === 1.56 ? 0xd7b490 : white
        ])
      lines.push(row)
    }
    sheet(lines, white)
  }
  const deck = (x, y, w, h, d, col) => box(q(x, y), w * scale, h * scale, d * scale, col, yaw)
  const stay = (a, b, r, c) => beam(a, b, r * scale, r * scale * 0.87, c, 5)
  deck(-0.47, 2, 7.79, 1.2, 3.6, white)
  deck(-0.47, 2.51, 6.31, 0.64, 3.68, blue)
  deck(-0.61, 2.88, 7.33, 0.23, 3.88, white)
  stay(q(0, 2.6), q(0.2, 22.64), 0.13, white)
  stay(q(-8, 2.2), q(0.2, 22.48), 0.031, blue)
  stay(q(9, 2.31), q(0.2, 22.48), 0.031, blue)
  stay(q(-7.4, 3.84), q(0, 3.8), 0.076, white)
  if (!full) return
  for (const sign of [-1, 1]) {
    const rows = []
    const high = sign === 1 ? 17.7 : 21.9
    for (const t of [0, 0.08, 0.36, 0.41, 0.73, 0.86, 0.94, 1]) {
      const row = []
      for (let j = 0; j <= 6; j++) {
        const u = j / 6,
          x = sign * (0.19 + u * (1 - t) * (sign === 1 ? 8.31 : 7.91))
        row.push([
          ...q(x, mix(3.79, high, t) + u * 0.9 * (1 - t), sin(u * PI) * 2.12 * (1 - t) + sign * 0.13),
          u,
          t,
          0.69 + 0.31 * sin(u * PI),
          t === 0.36 || t === 0.41 || (sign < 0 && t > 0.82) ? accent : white
        ])
      }
      rows.push(row)
    }
    sheet(rows, white)
  }
}

function beacon(b, stone, n) {
  const { box, beam, face, sheet } = b
  const f = frame([-76, 0, 108], 0.77)
  stone.stack(f(0, -0.4), 0.77, 22.5, 17, 10, 'islet', true)
  const rand = randomSource(632)
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16
    const p = f(16 * cos(a), -0.62, 10.5 * sin(a))
    const top = stone.stack(p, a, 5 + 4 * rand(), 4.21 + 5 * rand(), 4.55 + 3.9 * rand(), 'islet', true)
    if (i % 3) n.bush(top, 3.15, 2.8 + 2 * rand(), 0)
  }
  function drum(y, h, r, t, c) {
    const lo = [],
      hi = []
    const m = 26
    for (let i = 0; i <= m; i++) {
      const a = (tau * i) / m
      lo.push([...f(r * sin(a), y, r * cos(a)), i / m, 0, 0.69])
      hi.push([...f(t * sin(a), y + h, t * cos(a)), i / m, 1, 1])
    }
    sheet([lo, hi], c)
    if (t) face(hi, c)
  }
  box(f(-5, 8.7, 1.2), 19, 5, 10, white, 0.77)
  box(f(-5, 11.11, 1.2), 20, 0.61, 10.5, red, 0.77)
  for (let i = 0; i < 6; i++) {
    box(f(-12.79 + i * 2.88, 9.1, 6.24), 1.32, 1.78, 0.16, blue, 0.77)
  }
  drum(8.3, 3.54, 5.1, 4.94, lime)
  drum(11.55, 0.66, 5.4, 5.39, white)
  for (let i = 0; i < 5; i++) {
    drum(12 + i * 3.62, 3.62, 4.12 - 0.34 * i, 4.12 - 0.34 * (i + 1), i % 2 ? white : red)
    for (let j = 0; j < 5; j++) {
      const a = (tau * j) / 5
      const u = sin(a) * (4.12 - 0.34 * i),
        v = cos(a) * (4.12 - 0.34 * i)
      box(f(u, 13.79 + i * 3.62, v), 0.67, 1.44, 0.15, blue, 0.77 - a)
    }
  }
  drum(30, 0.75, 2.37, 3.32, lime)
  drum(30.75, 0.62, 3.32, 3.32, blue)
  drum(31.31, 3.69, 1.87, 1.87, 0xffc454)
  for (let i = 0; i < 16; i++) {
    const p = (r, y, k = i) => f(r * cos((k * tau) / 16), y, r * sin((k * tau) / 16))
    beam(p(3.11, 31.3), p(3.11, 32.42), 0.064, 0.064, blue, 5)
    beam(p(3.11, 32.42), p(3.11, 32.42, i + 1), 0.037, 0.037, blue, 5)
    if (i % 2 === 0) beam(p(1.92, 31.31), p(1.92, 35.07), 0.095, 0.095, iron, 5)
  }
  drum(34.89, 0.42, 2.39, 2.39, blue)
  drum(35.28, 2.13, 2.53, 0.31, red)
  drum(37.4, 1.58, 0.12, 0.113, blue)
}
const iron = 0x282b34
export function marina(b, track, stone, n) {
  arcades(b, track)
  beacon(b, stone, n)
  promenade(b, track, n)
  const rand = randomSource(5893)
  const places = []
  for (const [s, d, k] of [
    [91, 46, 1.31],
    [106, 77, 0.96],
    [137, 51, 1.11],
    [258, 56, 1.22],
    [395, 81, 1.05],
    [534, 57, 1.23],
    [585, 41, 1.39],
    [704, 77, 1.01],
    [951, 73, 1.3],
    [1023, 62, 1.41],
    [1242, 53, 1.26],
    [1371, 63, 1.19],
    [1519, 49, 1.65]
  ]) {
    const p = track.sample(s, -d)
    if (places.some(([x, z]) => hypot(p.x - x, p.z - z) < 25)) continue
    places.push([p.x, p.z])
    sailboat(
      b,
      [p.x, 0.03, p.z],
      p.heading + 0.72 * rand(),
      k,
      [0x15798b, 0xe45c26, 0x1763aa, 0x028d8e][s % 4],
      true
    )
  }
}

// Short runs of canvas parasols leave long, unbroken views of the sea.
// The fabric has radial seams, a sagging edge and a scalloped skirt.
function promenade(b, track, n) {
  const { face, beam, box } = b
  function cafe(s, colour, h) {
    const yaw = track.sample(s).heading
    const origin = at(track, s, -13.63, -0.34)
    const f = frame(origin, yaw)
    const radial = (a, r, y) => f(cos(a) * r, y, sin(a) * r)
    const wood = 0x977653,
      panels = 10
    beam(f(0, -0.19), f(0, h + 0.34), 0.047, 0.034, wood, 6)
    for (let i = 0; i < panels; i++) {
      const a = (tau * i) / panels,
        d = (tau * (i + 1)) / panels,
        m = (a + d) * 0.5
      const tone = i % 2 ? white : colour
      const left = radial(a, 1.84, h - 0.51),
        right = radial(d, 1.84, h - 0.51)
      const edge = radial(m, 1.74, h - 0.58)
      const centre = radial(m, 1.12, h - 0.13)
      face([f(0, h + 0.21), radial(a, 1.16, h - 0.09), centre, radial(d, 1.16, h - 0.09)], tone)
      face([radial(a, 1.16, h - 0.09), left, edge, centre], tone)
      face([centre, edge, right, radial(d, 1.16, h - 0.09)], tone)
      face([left, edge, radial(m, 1.74, h - 0.77), radial(a, 1.84, h - 0.64)], tone)
      face([edge, right, radial(d, 1.84, h - 0.64), radial(m, 1.74, h - 0.77)], tone)
      beam(f(0, h - 0.78), radial(a, 1.15, h - 0.123), 0.018, 0.018, wood, 3, 'trim', NEAR)
    }
    beam(f(0, 0.72), f(0, 0.8), 0.59, 0.59, lime, 10, 'trim', NEAR)
    const table = []
    for (let j = 0; j < 10; j++) table.push(radial((tau * j) / 10, 0.59, 0.803))
    face(table, white, 'trim', null, 1, 1, NEAR)
    for (const sign of [-1, 1]) {
      box(f(0, 0.48, sign * 0.89), 0.56, 0.085, 0.56, wood, yaw, 'trim', NEAR)
      box(f(0, 0.75, sign * 1.15), 0.56, 0.42, 0.065, wood, yaw, 'trim', NEAR)
      for (const a of [-1, 1]) {
        beam(
          f(a * 0.24, -0.04, sign * 0.72),
          f(a * 0.23, 0.53, sign * 1.13),
          0.031,
          0.025,
          iron,
          4,
          'trim',
          NEAR
        )
        beam(
          f(a * 0.24, -0.04, sign * 1.09),
          f(a * 0.23, 0.49, sign * 0.73),
          0.031,
          0.025,
          iron,
          4,
          'trim',
          NEAR
        )
      }
    }
    n.contact(origin, yaw, 2.27, 2.37)
  }
  for (const [colour, ...places] of [
    [0x167f91, 45, 51, 66, 73],
    [0xe66d41, 218, 225],
    [0xe8a21b, 631, 638],
    [0x137d83, 664, 672, 681],
    [0xd95542, 1291, 1298, 1305],
    [0x24718f, 1437, 1445, 1453],
    [0xffb847, 1496, 1504]
  ]) {
    for (const s of places) cafe(s, colour, 2.94 + 0.17 * cos(s))
  }
}
