import { finishBuild } from './build-steps.js'
import { tau, frame, randomSource, NEAR, MID } from './lido-batch.js'
import { isTown, exposed, reserve } from './lido-land.js'

const { sin, cos, max, min, floor, round, hypot, PI } = Math
const white = 0xfff9e4,
  cream = 0xeee0c5,
  iron = 0x32383a
const palette = [
  0xf0c895, 0xf8ceb5, 0xeb926d, 0xfff4d1, 0xf6d4a3, 0xe8ab68, 0xe89882, 0xfff9ea, 0xe9b7a8, 0xffeabc
]
// Lemon ochre and coral along the market, cooler blue stucco at the marina.
// Use one paint roll per house so the spacing and stairs stay deterministic.
const mercato = [
  0xefb355, 0xe27950, 0x87c4af, 0xffebbb, 0xdb6261, 0xeb855c, 0xe5a63f, 0xd3847a, 0xf49a65, 0x7cbdc3
]
const marina = [
  0xbdd8de, 0xf8e7d4, 0x9abec9, 0xf4f9f5, 0xefc8ac, 0xffede1, 0x8fb8ca, 0xfffce2, 0xa8dddc, 0xf3c992
]
const uv = Array.from({ length: 64 }, (_, k) => {
  const x = (k % 8) / 8,
    y = (7 - (k >> 3)) / 8
  return [x + 0.0019, y + 0.0019, x + 0.1231, y + 0.1231]
})

export { uv as villaTiles }

function street(b, plants, random, land, doors) {
  const { face, box, beam } = b
  const pick = a => a[floor(random() * a.length)]
  const stem = (f, x, y, z, w, h, d, c) => box(f(x, y, z), w, h, d, c, f.rotation, 'trim', MID)
  const facades = []
  const terracotta = c => c === 0xeb926d || c === 0xe89882
  function townhouse(origin, yaw, w, d, floors, near, style, s) {
    const h = 3.39 * floors
    let paint = pick(s > 539 && s < 782 ? mercato : s > 1050 && s < 1293 ? marina : palette)
    let shutterShift = 0
    // Houses across a terrace inherit the same grade. Alternate the roof
    // line and stucco when a neighbouring frontage would repeat the motif.
    if (!near)
      for (const prev of facades) {
        if (hypot(origin[0] - prev.x, origin[2] - prev.z) > 27) continue
        if (paint !== prev.paint && !(terracotta(paint) && terracotta(prev.paint))) continue
        paint = terracotta(paint) ? 0xe2f0d4 : 0xf1b780
        shutterShift = 3
        if (Math.abs(origin[1] + h - prev.eaves) < 5) origin[1] -= 2.25
        break
      }
    facades.push({ x: origin[0], z: origin[2], paint, eaves: origin[1] + h })
    const f = frame(origin, yaw)
    const roof = pick([0xffcfb2, 0xffead5, 0xfff9df, 0xcdb69c, 0xf5b59c])
    const shutter = (floor(random() * 8) + shutterShift) % 8
    const levels = floors > 2 && random() < 0.67
    const shop = near && random() < 0.58
    const theme = pick([60, 61, 62, 63])
    for (let i = 0; i < 4; i++) {
      const a = yaw + i * PI * 0.5
      const side = frame(origin, a)
      const l = i % 2 ? d : w,
        depth = i % 2 ? w : d
      const p = (x, y, z = 0) => side(x, y, depth + z)
      p.rotation = a
      const n = max(2, round(l * 0.691)),
        width = (2 * l) / n
      const front = near && i !== 2
      const sunlight = i === 0 ? 1 : i === 2 ? 0.69 : 0.91
      const base = [p(-l, -16), p(l, -16), p(l, 0), p(-l, 0)]
      face(base, 0xf2debb, 'masonry', [0, -4, l * 0.44, 0], 0.27, 0.86)
      for (let j = 0; j < floors; j++) {
        const y = j * 3.39
        const balcony = levels && j && j % 2 === floors % 2 && i === 0
        for (let k = 0; k < n; k++) {
          const x = -l + k * width
          let type = shutter + 8 * floor(random() * 4)
          if (balcony) type = 32 + shutter
          if (near && i === 0 && !j) type = shop ? 40 + shutter : k === 1 ? 49 + (shutter % 4) : type
          face(
            [p(x, y), p(x + width, y), p(x + width, y + 3.39), p(x, y + 3.39)],
            paint,
            'walls',
            uv[type],
            sunlight * (j ? 0.92 : 0.6),
            sunlight * (j === floors - 1 ? 0.76 : 1)
          )
          if (front && j && random() < 0.5)
            stem(p, x + width * 0.5, y + 0.58, 0.083, width * 0.61, 0.12, 0.27, white)
        }
        if (balcony) {
          const length = l * 0.92
          box(p(0, y, 0.42), length * 2, 0.19, 0.96, cream, a)
          for (let k = 0; k < n; k++) {
            const x = length * ((2 * k) / n - 1),
              u = x + (length * 2) / n
            face(
              [p(x, y + 0.07, 0.86), p(u, y + 0.07, 0.86), p(u, y + 1, 0.86), p(x, y + 1, 0.86)],
              0x55524c,
              'walls',
              uv[56],
              0.71,
              1,
              MID
            )
          }
          stem(p, 0, y + 1, 0.862, 2 * length, 0.065, 0.071, iron)
          for (const sign of [-1, 1]) {
            stem(p, length * sign, y + 0.56, 0.861, 0.073, 1, 0.073, iron)
            stem(p, length * sign, y + 1, 0.47, 0.075, 0.065, 0.75, iron)
            if (random() > 0.5) {
              stem(p, sign * (length - 0.75), y + 0.82, 0.9, 1.22, 0.31, 0.29, 0x9d5f44)
              plants.foliage(
                p(sign * (length - 0.75), y + 0.88, 1),
                0.83,
                0.69,
                random() < 0.53 ? 7 : 5,
                2,
                1,
                MID
              )
            }
          }
        }
        if (shop && i === 0 && j === 0) {
          for (let k = 0; k < n; k++) {
            const x = -l + k * width + 0.1,
              u = x + width - 0.2
            face(
              [p(x, 2.62, 1.68), p(u, 2.62, 1.68), p(u, 3.13, 0.02), p(x, 3.13, 0.02)],
              white,
              'walls',
              uv[theme],
              0.88,
              1
            )
            face(
              [p(x, 2.36, 1.68), p(u, 2.36, 1.68), p(u, 2.62, 1.68), p(x, 2.62, 1.68)],
              cream,
              'walls',
              uv[theme],
              0.64,
              1
            )
            beam(p(x, 2.63, 1.6), p(x, 2.14), 0.033, 0.032, iron, 4, 'trim', NEAR)
          }
        }
      }
      if (front) {
        for (const sign of [-1, 1]) stem(p, sign * (l - 0.17), h * 0.5, 0.06, 0.24, h, 0.15, cream)
        const drainX = l - 0.43
        beam(p(drainX, -0.28, 0.13), p(drainX, h, 0.13), 0.08, 0.08, 0x6c584b, 6, 'trim', NEAR)
        if (random() > 0.63) {
          for (let j = 0; j < h * 0.5; j++)
            plants.foliage(
              p(-l + 0.55 + sin(j) * 0.33, j * 1.62, 0.16),
              0.86,
              1.91,
              j % 2 ? 5 : 4,
              2,
              0.79,
              MID
            )
        }
      }
    }
    const trim = (x, y, z, w, h, d, c) => box(f(x, y, z), w, h, d, c, yaw)
    if (near) {
      // The street runs below the shop thresholds on the steepest plots.
      // Each flight meets its own patch of sloping ground.
      const landing = (x, y, z, l, h, r, c) => box(f(x, y, d + z), l, h, r, c, yaw, 'trim', MID)
      const t = shop ? w * 0.74 : 1.19
      const x = shop ? 0 : -w + (3 * w) / max(2, round(w * 0.691))
      landing(x, -0.26, 0.69, t * 2, 0.43, 1.51, cream)
      const front = (u, z) => {
        const p = f(x + u, 0, d + z)
        return land.ground(p[0], p[2])
      }
      const verge = min(front(-t, 3.82).d, front(t, 3.82).d)
      const end = 3.82 + min(1.03, max(0, verge - 13.1))
      const drop = max(1.45, origin[1] - front(0, end).y - 0.11)
      const count = max(7, round(drop / 0.22))
      const run = (end - 1.44) / count
      const rise = (drop - 0.04) / count
      doors.push({ p: f(x, 0, d), w: t, end, c: cos(yaw), s: sin(yaw) })
      const step = (v, y, z, top, paint, shadow) =>
        face(
          [f(x - t, y, d + v), f(x + t, y, d + v), f(x + t, top, d + z), f(x - t, top, d + z)],
          paint,
          'trim',
          null,
          shadow,
          1,
          MID
        )
      for (let i = 0; i < count; i++) {
        const v = 1.44 + i * run,
          y = -0.04 - (i + 1) * rise
        step(v, y, v, y + rise, 0xbbae97, 0.63)
        step(v, y, v + run, y, i % 3 ? 0xd9cab5 : 0xede0c7, 0.66)
      }
      step(end, -drop - 1.1, end, -drop, cream, 0.38)
      for (const sign of [-1, 1]) {
        const q = x + sign * (t + 0.015)
        box(f(q, -0.92, d + 0.76), 0.29, 2.42, 1.69, 0xe1ceae, yaw, 'masonry', MID)
        landing(q, 0.36, 0.76, 0.37, 0.15, 1.81, white)
        face(
          [
            f(q, -drop - 1.1, d + 0.94),
            f(q, -drop - 1.1, d + end),
            f(q, 0.12 - drop, d + end),
            f(q, 0.12, d + 1.41)
          ],
          cream,
          'masonry',
          [0, 0, 1.22, 0, 1.22, 0.62, 0, 1],
          0.52,
          0.94,
          MID
        )
        beam(f(q, 0.46, d + 1.44), f(q, 0.46 - drop, d + end), 0.108, 0.092, 0xf7e6c7, 6, 'trim', MID)
        for (let j = 1; j <= 4; j++) {
          const z = d + 1.44 + (j * (end - 1.44)) / 4,
            y = 0.46 - (j * drop) / 4
          beam(f(q, y - 0.62, z), f(q, y, z), 0.057, 0.057, 0x8a705a, 4, 'trim', MID)
        }
      }
    }
    trim(0, h - 0.24, 0, w * 2 + 0.24, 0.31, d * 2 + 0.24, cream)
    if (style === 0) {
      trim(0, h, 0, w * 2 + 0.41, 0.22, d * 2 + 0.41, white)
      for (const sign of [-1, 1]) {
        trim(0, h + 0.36, d * sign, w * 2, 0.69, 0.2, cream)
        trim(w * sign, h + 0.36, 0, 0.2, 0.69, d * 2, cream)
      }
      if (shutterShift) {
        // Open rooftop pergola with a warm canvas sunshade.
        for (const x of [-1, 1])
          for (const z of [-1, 1]) trim(x * w * 0.71, h + 1.27, z * d * 0.59, 0.15, 2.58, 0.15, iron)
        trim(0, h + 2.57, 0, w * 1.59, 0.11, d * 1.33, 0xffe1aa)
      } else {
        trim(0.26, h + 0.83, -0.23, w, 1.48, d * 0.85, paint)
        trim(0.26, h + 1.63, -0.23, w + 0.23, 0.16, d * 0.85 + 0.23, white)
      }
    } else {
      const W = w + 0.38,
        D = d + 0.38,
        H = h + 0.93 + w * 0.16
      const ridge = w * 0.67
      trim(0, h, 0, W * 2, 0.17, D * 2, 0x93503a)
      for (const sign of [-1, 1]) {
        face(
          [f(-W, h, D * sign), f(W, h, D * sign), f(ridge, H), f(-ridge, H)],
          roof,
          'roof',
          [0, 0, W * 0.71, 0, (W + ridge) * 0.355, D * 0.39, (W - ridge) * 0.355, D * 0.39],
          0.88
        )
        face([f(W * sign, h, -D), f(W * sign, h, D), f(ridge * sign, H)], roof, 'roof', [
          0,
          0,
          D * 0.68,
          0,
          D * 0.34,
          W * 0.27
        ])
      }
      if (random() < 0.73) {
        trim(w * 0.45, H, -0.69, 0.61, 2.46, 0.68, cream)
        trim(w * 0.45, H + 1, -0.69, 0.87, 0.18, 0.88, 0x873e28)
        trim(w * 0.45, H + 1.25, -0.69, 0.94, 0.22, 0.93, 0xad6440)
      }
    }
  }
  return townhouse
}

// Hand-cut bell openings, dark recessed piers and a polychrome tiled dome
// are visible together from the long approach to the harbour.
function campanile(b, p, yaw, large) {
  const { beam, box, face } = b
  const ink = 0x251b1d,
    plaster = large ? 0xffebbf : 0xe5b289
  const f = frame(p, yaw)
  function square(w, y, h, c) {
    box(f(0, y, 0), w, h, w, c, yaw)
  }
  function arch(side, x, y, w, h, wall) {
    const crown = y + h - w
    const radius = w * 0.7
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 12,
        d = ((i + 1) * PI) / 12
      const q = (a, r) => side(x + r * cos(a), crown + r * sin(a), wall)
      face([q(a, radius), q(a, w), q(d, w), q(d, radius)], white)
      face([q(a, w), side(x + w * cos(a), y + h, wall), side(x + w * cos(d), y + h, wall), q(d, w)], plaster)
    }
    for (const s of [-1, 1]) {
      const a = x + s * (radius + w) * 0.5
      beam(side(a, y, wall), side(a, crown, wall), 0.16 * w, 0.157 * w, white, 8)
      beam(side(a, crown - 0.29, wall), side(a, crown - 0.075, wall), 0.19 * w, 0.22 * w, cream, 8)
    }
  }
  // Fieldstone plinths sink through the terraced grade. Keep their
  // masonry scale continuous as the street opens up under the nave.
  function foundation(centre, w, d, h) {
    for (let i = 0; i < 4; i++) {
      const side = frame(centre, yaw + i * PI * 0.5)
      const l = (i % 2 ? d : w) + 0.18,
        z = (i % 2 ? w : d) + 0.18
      face(
        [side(-l, -17, z), side(l, -17, z), side(l, h, z), side(-l, h, z)],
        0xebdfc6,
        'masonry',
        [0, -5.1, l * 0.6, h * 0.3],
        0.25,
        0.88
      )
    }
    box([centre[0], centre[1] + h - 0.06, centre[2]], w * 2 + 0.79, 0.39, d * 2 + 0.79, white, yaw)
  }
  square(7, -0.5, 35, plaster)
  foundation(p, 3.5, 3.5, 0.18)
  for (const h of [5, 9, 16, 17, 22, 26]) {
    square(h === 17 ? 7.83 : 7.56, h, 0.37, white)
    square(7.32, h - 0.26, 0.17, 0xb7966a)
  }
  for (let i = 0; i < 4; i++) {
    const side = frame(p, yaw + i * 0.5 * PI)
    for (const sign of [-1, 1]) {
      const a = sign * 3.11
      box(side(a, 9.4, 3.54), 0.62, 16, 0.38, cream, yaw + i * PI * 0.5)
      for (const h of [17.1, 22.1]) arch(side, sign * 1.74, h, 1.74, h === 17.1 ? 4.9 : 4, 3.49)
    }
    face(
      [side(-2.53, 10.37, 3.55), side(2.53, 10.37, 3.55), side(2.53, 15.43, 3.55), side(-2.53, 15.43, 3.55)],
      white,
      'walls',
      uv[59]
    )
    for (const h of [5.39, 9.29, 16.08])
      for (let j = 0; j < 8; j++) {
        const x = 0.895 * (j - 3.5)
        box(side(x, h, 3.74), 0.27, 0.21, 0.31, white, yaw + i * PI * 0.5)
      }
  }
  square(4.55, 21.48, 8.8, ink)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) box(f(i * 3.1, 21.44, j * 3.1), 0.85, 8.95, 0.85, cream, yaw)
  function dome(q, r, h) {
    const m = frame(q, yaw),
      n = 24
    const pt = (angle, t, offset = 0) =>
      m((r * cos(t) + offset) * cos(angle), h * sin(t), (r * cos(t) + offset) * sin(angle))
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n,
        d = (tau * (j + 1)) / n
      for (let i = 0; i < 8; i++) {
        const t = (i * PI) / 16,
          u = ((i + 1) * PI) / 16
        face([pt(a, t), pt(d, t), pt(d, u), pt(a, u)], 0xffffed, 'walls', uv[58])
        if (j % 3 === 0) beam(pt(a, t, 0.07), pt(a, u, 0.07), 0.082, 0.078, 0xf0bb61, 5)
      }
    }
    beam(m(0, h - 0.31, 0), m(0, h + 1.1, 0), 0.56, 0.54, cream, 16)
    beam(m(0, h + 1.1, 0), m(0, h + 2.2, 0), 0.79, 0.07, 0x359693, 16)
    beam(m(0, h + 1.9, 0), m(0, h + 3.9, 0), 0.105, 0.08, 0xcd9241, 6)
    beam(m(-0.59, h + 3.37, 0), m(0.59, h + 3.37, 0), 0.08, 0.08, 0xcd9241, 6)
  }
  square(8, 26.3, 0.46, cream)
  dome(f(0, 26.53, 0), 3.39, 5.6)
  if (!large) return
  box(f(-11, 0, -3), 15, 29, 18, 0xe6b871, yaw)
  box(f(-11, 14.21, -3), 15.84, 0.91, 18.59, white, yaw)
  const centre = f(-11, 14.5, -3)
  beam(centre, f(-11, 18.83, -3), 6.41, 6.43, cream, 32)
  beam(f(-11, 18.64, -3), f(-11, 19.53, -3), 7.1, 7.1, 0xffdf9d, 32)
  dome(f(-11, 19.5, -3), 6.81, 8.3)
  const nave = f(-11, 0, -3)
  foundation(nave, 7.5, 9, 0.22)
  for (const h of [2.22, 9.65, 12.97]) box(f(-11, h, -3), 15.53, 0.28, 18.53, white, yaw)
  for (let i = 0; i < 4; i++) {
    const side = frame(nave, yaw + i * PI * 0.5)
    const bays = i % 2 ? 6 : 5,
      z = i % 2 ? 7.53 : 9.03
    for (let j = 0; j < bays; j++) {
      const x = 3 * (j - bays * 0.5) + 1.5
      const panel = (u, y, h, tex, col) =>
        face(
          [side(x - u, y, z), side(x + u, y, z), side(x + u, y + h, z), side(x - u, y + h, z)],
          col,
          'walls',
          uv[tex],
          0.7,
          1
        )
      panel(1.46, 0.26, 8.94, j % 2 === 0 ? 49 : 50, cream)
      panel(1.43, 10, 2.83, 53, white)
      beam(side(x - 1.49, 0.35, z), side(x - 1.49, 12.52, z), 0.23, 0.21, cream, 9)
      beam(side(x - 1.49, 12.47, z), side(x - 1.49, 12.91, z), 0.33, 0.42, white, 9)
    }
  }
}

export function terraces(b, track, land, plants) {
  return finishBuild(terraceSteps(b, track, land, plants))
}

export function* terraceSteps(b, track, land, plants) {
  const rand = randomSource(76743)
  const plots = [],
    doors = []
  const villa = street(b, plants, rand, land, doors)
  const occupied = (q, radius) =>
    plots.some(([x, z, r]) => (x - q.x) ** 2 + (z - q.z) ** 2 < (radius + r) ** 2)
  for (const [s, x, large] of [
    [158, 33, true],
    [649, 47, false],
    [1372, 26, false]
  ]) {
    const q = track.sample(s, x),
      p = land.point(s, x, 1.54)
    campanile(b, p, q.heading + PI * 0.39, large)
    plots.push([q.x, q.z, large ? 17 : 6])
  }
  for (const layer of [0, 1, 2, 3, 4]) {
    const offset = [23.44, 37, 52, 69, 84][layer]
    for (let s = 18; s < track.length; s += 10.59 + 4.76 * rand()) {
      if (reserve(s) || exposed(s) || rand() > (isTown(s) ? [0.86, 0.86, 0.84, 0.73, 0.51][layer] : 0.092))
        continue
      const d = offset + (rand() - 0.5) * 2.5
      const q = track.sample(s, d)
      const g = land.ground(q.x, q.z)
      if (g.d < offset * 0.88) continue
      const w = 3.91 + rand() * 2.1,
        depth = 3.65 + rand() * 1.73
      const r = hypot(w, depth) * 0.84
      if (occupied(q, r)) continue
      plots.push([q.x, q.z, r])
      if (plots.length % 4 === 0) yield
      const y = g.y + layer * 0.95 + rand() * 0.91
      const yaw = q.heading + PI * 0.5 + (rand() - 0.5) * (layer ? 0.45 : 0.24)
      villa(
        [q.x, y, q.z],
        yaw,
        w,
        depth,
        2 + floor(rand() * (layer < 2 ? 2.94 : 3.25)),
        layer === 0,
        rand() > 0.42 ? 1 : 0,
        s
      )
      if (layer && rand() > 0.24) {
        const p = frame([q.x, y, q.z], yaw)
        plants.cypress(p(w + 0.79, -0.15, depth * 0.8), 5 + rand() * 6)
        plants.foliage(p(-w, y * 0.005, depth), 2.2, 3.7, 1, 3, 0.82)
      }
    }
  }
  // Protect the exact footprint of each flight and its landing.
  const blocksDoor = (q, margin) =>
    doors.some(({ p, w, end, c, s }) => {
      const x = q[0] - p[0],
        z = q[2] - p[2]
      const across = x * c + z * s,
        depth = z * c - x * s
      return Math.abs(across) < w + margin && depth > -margin && depth < end + margin
    })
  return { occupied, blocksDoor }
}
