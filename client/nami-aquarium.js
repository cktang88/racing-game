import { at, frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { PI, sin, cos } = Math
const night = 0x101c37,
  ink = 0x243451,
  slate = 0x49627f,
  pearl = 0xc4d2e0
const azure = 0x199dff,
  aqua = 0x3cfcf4,
  ice = 0xc7ffff,
  tang = 0xffbc6a

// The building follows the outside of each turn. Its front glazing faces
// the racing line, even where the road doubles its heading in 30 metres.
// Measure distance on the outer arc to avoid stretching the shoal at the apex.
function gallery(b, track, side, start, end, waves) {
  const { face, beam, cable, box, halo, reflect } = b
  const arc = []
  let length = 0,
    previous
  for (let s = start; s <= end; s += 0.5) {
    const p = track.sample(s, side * 13)
    if (previous) length += Math.hypot(p.x - previous.x, p.z - previous.z)
    previous = p
    arc.push(length)
  }
  const subdivisions = waves * 16
  const frameAt = i => {
    const t = i / subdivisions,
      d = t * length
    let j = 1
    while (j < arc.length - 1 && d > arc[j]) j++
    const ratio = (d - arc[j - 1]) / (arc[j] - arc[j - 1])
    const s = start + 0.5 * (j - 1 + ratio)
    const p = track.sample(s)
    // The white roof is a row of overlapping, doubly curved shells.
    // A smaller reverse camber at the eaves catches the strip lights.
    const lobe = sin(PI * t * waves) ** 2
    const rim = 10.27 + (side === 1 ? 8.91 : 5.19) * lobe
    const width = side === 1 ? 6.31 + 2.1 * Math.min(1, t * 8) : 7.7
    const front = 12.54 + 0.74 * (1 - lobe)
    const local = frame([p.x, p.y, p.z], p.heading)
    const point = (x, y) => local(side * (front + x), y, 0)
    const crown = (r, lift = 0) =>
      point(-1.24 + (width + 1.42) * r, rim + 1.9 * sin(PI * r) + 2.42 * r * (1 - 1.1 * lobe) + lift)
    return { t, s, lobe, rim, width, point, crown, p }
  }
  const panes = signUV(side > 0 ? 'aquarium' : 'lightwell')
  const glowing = side > 0 ? azure : aqua
  const line = Array.from({ length: subdivisions + 1 }, (_, i) => frameAt(i))
  for (let i = 0; i <= subdivisions; i++) {
    const a = line[i]
    const { width, point: p, crown: m, rim } = a
    const light = i % 16 === 8
    const post = light || i % 8 === 0
    const base = 5.2 - a.p.y
    if (post) {
      beam(p(0.27, base), p(0.12, 5.81), 0.66, ink)
      beam(p(-0.52, 1.08), p(-0.86, rim - 0.08), 0.29, pearl)
      beam(p(-0.74, 0.61), p(-0.79, 5.33), 0.105, glowing, 'flat', 0.15, 1.74)
    }
    if (light) {
      halo(p(-1.14, 6.74), 14, 8, glowing, a.p.heading + (side * PI) / 2, 0.76)
      halo(p(-1.85, rim), 8, 8, ice, a.p.heading + (side * PI) / 2, 0.55)
      reflect(p(0, 0.07 - a.p.y), 12, 22, glowing, a.p.heading + (side * PI) / 2, 0.64)
    }
    if (i === 0 || i === subdivisions) {
      const q = (u, y) => p(width * u, y)
      face([q(0, -a.p.y), q(1, -a.p.y), q(1, 1.81), q(0, 1.81)], ink)
      face(
        [q(0, 1.8), q(1, 1.8), q(1, rim - 0.54), q(0, rim - 0.54)],
        0xffe3bb,
        'city',
        [0, 0.72, 0.28, 0.87],
        0.71,
        1.4
      )
      for (let k = 0; k < 4; k++) {
        face([q(k / 4, rim - 0.54), q((k + 1) / 4, rim - 0.54), m((k + 1) / 4), m(k / 4)], slate)
        beam(m(k / 4), m((k + 1) / 4), 0.33, pearl)
        beam(m(k / 4, -0.13), m((k + 1) / 4, -0.13), 0.11, ice, 'flat', 0.11, 1.8)
      }
      for (let k = 0; k <= 4; k++) beam(q(k / 4, 1.28), q(k / 4, rim), 0.17, slate)
    }
    if (i === subdivisions) break
    const c = line[i + 1]
    const wall = (low, high, colour, material, uv, shade = 0.8, gain = 1) => {
      const l = side > 0 ? c : a,
        r = side > 0 ? a : c
      face([low(l), low(r), high(r), high(l)], colour, material, uv, shade, gain)
    }
    const band =
      (x, y) =>
      ({ point }) =>
        point(x, y)
    const ledge =
      (y, deep) =>
      ({ point, rim }) =>
        point(deep, rim + y)
    const floor = a => a.point(0, -a.p.y - 0.4)
    wall(floor, band(0, 1.41), slate, 'steel', undefined, 0.35)
    wall(
      a => a.point(width, -a.p.y - 0.4),
      a => a.crown(1),
      ink
    )
    const lobe = Math.floor(i / 16)
    const j = i % 16
    const turn = side < 0 ? i >= 16 : lobe === 1
    // Seat the aquarium panes on a level lower sill. Let the wave
    // continue in the bronze gallery above so the fish keep their shape.
    const low = band(-0.04, 1.41)
    const high = band(-0.14, 8.73)
    if (turn) {
      const u0 = j / 16,
        u1 = u0 + 1 / 16
      const span = panes[2] - panes[0]
      const u = q => panes[0] + span * q
      const uv = side > 0 ? [u(u1), panes[1], u(u0), panes[3]] : [u(u0), panes[1], u(u1), panes[3]]
      wall(low, high, side > 0 ? 0xddffff : 0xffeee2, 'signs', uv, 0.87, side > 0 ? 1.13 : 1.6)
    } else {
      const office = (height, rows, y) => [height / 16, y / 16, (height + 1) / 16, (y + rows) / 16]
      wall(
        low,
        band(-0.04, 4.72),
        side < 0 ? 0xffd2a6 : 0x93dbff,
        'city',
        office(j, 1, 10 + lobe),
        0.46,
        1.22
      )
      wall(band(-0.04, 4.72), high, 0xcbeefc, 'city', office(j, 1, lobe % 2 ? 15 : 11), 0.61, 1.19)
      wall(band(-0.12, 4.24), band(-0.12, 4.93), ink)
      wall(band(-0.23, 4.3), band(-0.23, 4.44), tang, 'flat', undefined, 0.81, 1.83)
      // The shell steps forward above the two storeys of entrance glazing.
      wall(band(-0.08, 4.84), band(-1.16, 4.42), slate)
      wall(band(-1.16, 4.13), band(-1.16, 4.42), pearl)
      wall(band(-1.17, 4.35), band(-1.17, 4.46), tang, 'flat', undefined, 0.8, 2)
      if (j % 2 === 1) beam(p(-0.24, 2.53), p(-1.08, 4.17), 0.16, pearl)
    }
    wall(
      band(-0.18, 8.73),
      ledge(-0.31, -0.69),
      side < 0 ? 0x107ba9 : 0x153367,
      'flat',
      undefined,
      0.27,
      1.17
    )
    wall(band(-0.36, 8.29), band(-0.48, 8.91), night)
    wall(band(-0.41, 8.39), band(-0.53, 8.51), glowing, 'flat', undefined, 0.8, 1.47)
    wall(band(-0.55, 8.79), band(-1.21, 8.97), pearl)
    wall(band(-1.21, 8.97), band(-1.27, 9.11), ice, 'flat', undefined, 0.8, 1.77)
    if (j > 1 && j < 14) {
      // Curved clerestory. The copper fins break the glazing into bays.
      wall(
        band(-0.36, 9.39),
        ledge(-1.61, -0.83),
        0x9ad2fc,
        'city',
        [j / 16, 0.5, (j + 1) / 16, 0.61],
        0.56,
        1.11
      )
      cable(p(-0.55, 9.19), p(-1.07, rim - 0.73), 0.12, tang, 'flat', 0.62)
    }
    // The return bay is deeper. Keep its nearest V off the pickup row
    // as seen from the chicane.
    if ((j === 0 && !(i === 16 && side < 0)) || (j === 8 && !(side < 0 && turn)) || (side < 0 && i === 14)) {
      box(p(-1.08, 1.35), 1.1, 2.22, 0.88, ink, a.p.heading + (side * PI) / 2)
      for (const direction of [-1, 1]) {
        const end = line[i + 3 * direction]
        if (!end) continue
        const top = end.crown(0.02, -0.59)
        beam(p(-1.24, 2.27), top, 0.36, pearl, 'steel', 0.44)
        cable(p(-1.52, 2.29), end.crown(-0.025, -0.44), 0.12, ice, 'flat', 1.21)
        beam(p(-0.16, 3.65), p(-1.24, 2.14), 0.42, slate)
      }
    }
    wall(band(-0.23, 0.71), band(-0.25, 1.34), night)
    wall(band(-0.28, 1.19), band(-0.28, 1.34), side > 0 ? azure : tang, 'flat', undefined, 0.57, 0.71)
    wall(band(-0.28, 1.34), band(0.03, 1.36), ink)
    wall(ledge(-1.07, -0.97), ledge(-0.32, -1.29), slate)
    wall(ledge(-1.02, -1), ledge(-0.92, -1.04), aqua, 'flat', undefined, 0.85, 2.44)
    wall(ledge(-0.42, -1.34), ledge(0.17, -1.29), pearl)
    wall(ledge(-0.21, -1.38), ledge(0.03, -1.33), ice, 'flat', undefined, 0.81, 1.76)
    for (let k = 0; k < 4; k++) {
      const q = k / 4,
        l = (k + 1) / 4
      face([m(q, 0.12), c.crown(q, 0.12), c.crown(l, 0.12), m(l, 0.12)], k % 2 ? pearl : 0xb2c6d9)
    }
    if (i % 2 === 0) {
      beam(p(-0.27, 1.29), p(-0.31, 8.47), 0.167, ink)
      cable(p(-0.4, 1.4), p(-0.43, 8.48), 0.05, ice, 'flat', 0.67)
    }
    if (!post && i % 2 === 0) {
      const h = a.p.heading + (side * PI) / 2
      box(p(-0.33, 0.56), 0.63, 0.55, 0.26, night, h)
      box(p(-0.48, 0.54), 0.26, 0.15, 0.12, tang, h, 'flat', 1.49)
    }
  }
}

// The lift core sits on the inside of the ramp, with ticket gates behind
// the ribbed glass, maintenance lights and a circular observation gallery.
function rotunda(b) {
  const { face, beam, cable, drum, halo, box, reflect, panel } = b
  const f = frame([139, 10, -46])
  const point = (r, y, a) => f(r * cos(a), y, r * sin(a))
  const n = 40
  const step = (2 * PI) / n
  drum(f(0, -10.41, 0), 14.19, 11.52, 14.21, slate, n)
  drum(f(0, 1.11, 0), 14.18, 0.29, 13.82, pearl, n)
  drum(f(0, 4.51, 0), 14.67, 0.48, 14.35, ink, n)
  drum(f(0, 4.54, 0), 14.78, 0.11, 14.82, tang, n, 'flat', 2.03)
  drum(f(0, 11.2, 0), 13.87, 0.37, 14.13, slate, n)
  drum(f(0, 11.59, 0), 14.44, 1.41, 13.86, ink, n)
  drum(f(0, 11.88, 0), 14.46, 0.14, 14.53, aqua, n, 'flat', 1.85)
  drum(f(0, 13.04, 0), 13.77, 0.27, 13.78, pearl, n)
  drum(f(0, 14.61, 0), 12.44, 0.75, 11.17, pearl, n)
  drum(f(0, 15.42, 0), 12.55, 0.16, 12.62, ice, n, 'flat', 1.99)
  for (let i = 0; i < n; i++) {
    const a = i * step,
      c = a + step,
      j = i % 16
    const wall = (r, h, u, v, y, rows, colour, gain) => {
      face(
        [point(r, h, c), point(r, h, a), point(u, v, a), point(u, v, c)],
        colour,
        'city',
        [j / 16, y / 16, (j + 1) / 16, (y + rows) / 16],
        0.63,
        gain
      )
    }
    wall(12.61, 1, 12.61, 4.67, 8, 1, 0xffd597, 1.42)
    wall(12.66, 4.88, 13.44, 11.26, 11, 2, 0xaaefff, 1.38)
    wall(12.31, 13.21, 11.76, 14.72, 14, 1, 0xeed0b4, 0.9)
    if (i < 16 && i % 2) continue
    cable(point(13.34, 1.34, a), point(13.58, 4.56, a), 0.26, pearl)
    beam(point(13.7, 4.8, a), point(14.41, 11.55, a + 0.25), 0.36, pearl)
    cable(
      point(13.97, 5.31, a + 0.02),
      point(14.69, 11.41, a + 0.26),
      0.125,
      i % 4 ? ice : aqua,
      'flat',
      1.33
    )
    if (i % 3 === 0) {
      const slot = point(13.96, 3.92, a)
      box(slot, 0.49, 0.24, 0.56, tang, a, 'flat', 2.45)
      halo(slot, 4, 3, tang, a + PI / 2, 0.77)
      reflect(point(14.11, -9.93, a), 5, 12, i % 2 ? azure : tang, a - PI / 2, 0.68)
    }
  }
  // Back-lit entrance drum and black stamped lettering behind a glass bezel.
  const angle = -2.36
  const sign = frame(point(14.86, 7.17, angle), angle - PI / 2)
  const gain = 1.51
  box(sign(0, 0, 0), 13.4, 3.15, 0.68, ink, angle - PI / 2)
  panel(sign(0, 0, 0.37), 12.88, 2.79, angle - PI / 2, 'signs', signUV('tide'), 0xffffff, gain)
  for (const side of [-1, 1]) {
    beam(sign(side * 5.87, 0, -0.29), sign(side * 5.87, 0, -3.41), 0.44, slate)
    halo(sign(side * 4, -1.42, 0.4), 7, 6, aqua, angle - PI / 2, 0.62)
  }
}

// A suspended walkway ties the two curved galleries together at the bend.
// Curved upper chords converge on each glass fin, leaving a shallow,
// cantilevered leading edge against the sky.
function walk(b, track, s) {
  const { beam, cable, box, face, halo, panel } = b
  const angle = track.sample(s).heading + 0.04
  const f = frame(at(track, s), angle)
  function pos(t, r, dy, dz = 0) {
    const w = 2.52 + 1.36 * Math.sin(PI * t) ** 2
    return f((t - 0.5) * 32, 10.43 + 0.61 * Math.cos((t - 0.5) * PI) + dy, w * r + 0.58 * sin(PI * t) + dz)
  }
  const steps = 24
  for (let i = 0; i < steps; i++) {
    const a = i / steps,
      c = (i + 1) / steps
    const band = (r, h, r1, h1, colour, paint = 'steel', uv, light = 1, dz = 0) => {
      face(
        [pos(a, r, h, dz), pos(c, r, h, dz), pos(c, r1, h1, dz), pos(a, r1, h1, dz)],
        colour,
        paint,
        uv,
        0.68,
        light
      )
    }
    band(-1, 0, 1, 0, ink)
    band(1, 0.02, 1.03, 0.57, pearl)
    band(-1, 0, -1.03, 0.57, slate)
    band(1, 0.58, 1.17, 4.1, 0xa6ecff, 'city', [a * 1.5, 0.75, c * 1.5, 0.8125], 1.54)
    band(-1, 0.58, -1.17, 4.1, 0x88ecff, 'city', [a * 1.5, 0.6875, c * 1.5, 0.75], 1.07)
    band(-1.24, 4.21, 1.24, 4.21, pearl)
    band(1.21, 3.96, 1.24, 4.4, pearl)
    band(1.12, 0.3, 1.12, 0.52, ice, 'flat', undefined, 2.41)
    band(-1, 0.05, -0.92, 0.05, azure, 'flat', undefined, 2.18)
    band(1.24, 3.93, 1.27, 4.02, aqua, 'flat', undefined, 2.11)
    const r = 1.12
    cable(pos(a, r, 0.13), pos(a, 1.26, 4.26), 0.16, ink)
    if (i % 2 === 0) {
      const even = i % 4 === 2
      beam(pos(a, r, even ? 4.24 : 0.25), pos((i + 2) / steps, 1.26, even ? 0.25 : 4.24), 0.33, pearl)
      beam(pos(a, -1, 0.07), pos(a, 1.05, 0.07), 0.21, slate)
      if (i % 4 === 0) {
        beam(pos(a, -0.83, 0.04), pos(a, 0.85, 0.04), 0.077, aqua, 'flat', 0.17, 1.91)
        halo(pos(a, 0, -0.04), 3.65, 4.53, azure, angle, 0.41)
      }
    }
  }
  box(f(0, 12.98, 5.14), 15.66, 3.47, 0.52, night, angle)
  panel(f(0, 12.98, 5.426), 15.37, 3.29, angle, 'signs', signUV('tide'), 0xffffff, 1.27)
  for (const side of [-1, 1]) {
    beam(f(7.74 * side, 11.31, 5.46), f(7.74 * side, 14.65, 5.46), 0.15, aqua, 'flat', 0.15, 2.22)
    beam(f(13.46 * side, 1, -0.26), f(11.87 * side, 12, 0.58), 0.84, pearl)
    beam(f(13.61 * side, 1.11, -0.11), f(12.04 * side, 12, 0.72), 0.16, ice, 'flat', 0.12, 1.93)
    halo(f(side * 6, 11.06, 4.42), 10, 11, aqua, angle, 0.62)
  }
}

export function aquarium(b, track) {
  b.zone('Aquarium')
  gallery(b, track, 1, 558, 619, 3)
  gallery(b, track, -1, 618, 660, 2)
  walk(b, track, 568)
  rotunda(b)
}
