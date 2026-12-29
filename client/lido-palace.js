import { at, frame, mix, randomSource, tau, MID } from './lido-batch.js'
import { villaTiles } from './lido-town.js'

const { sin, cos, PI } = Math
const chalk = 0xfff9e7,
  stone = 0xffdfac,
  stucco = 0xffe8c7
const patina = 0x377775,
  gold = 0xdb9f4c,
  slate = 0x394956,
  shadow = 0x624539
const tile = 0xc35b38

// A copper cupola crowns the curved bay. Radial seams and dormers
// follow the real drum, including the shaded return below each eave.
function lantern(b, origin, yaw, radius, small) {
  const f = frame(origin, yaw)
  const q = (angle, rise, r) => f(radius * r * sin(angle), rise * radius, radius * r * cos(angle))
  const segments = small ? 16 : 32
  const shell = (pairs, color, mat = 'trim') => {
    const rows = pairs.map(([rise, r, light = 1]) =>
      Array.from({ length: segments + 1 }, (_, i) => {
        const t = i / segments
        return [...q(t * tau, rise, r), t * 6, rise * 1.5, light]
      })
    )
    b.sheet(rows, color, mat)
  }
  shell(
    [
      [-0.4, 0.99, 0.48],
      [0, 0.99, 0.76],
      [0.04, 1.04, 0.59],
      [0.071, 1.04, 0.96]
    ],
    chalk
  )
  const profile = [
    [0.07, 1, 0.65],
    [0.13, 0.98],
    [0.28, 0.96],
    [0.47, 0.89],
    [0.69, 0.77],
    [0.85, 0.58],
    [0.93, 0.39],
    [0.98, 0.18]
  ]
  shell(profile, small ? patina : tile)
  for (let i = 0; i < segments; i += small ? 2 : 1) {
    const a = (tau * i) / segments
    const seam = profile.map(([rise, r]) => [
      [...q(a - 0.011, rise, r + 0.009), 0, rise, 0.6],
      [...q(a + 0.011, rise, r + 0.009), 1, rise, 1]
    ])
    b.sheet(seam, small ? 0x94af95 : 0xf3a568, 'trim', MID)
    if (small || i % 4 !== 0) continue
    const panel = frame(q(a, 0.196, 0.99), yaw - a)
    b.box(panel(0, -0.37, -0.16), 1.39, 1.63, 0.71, chalk, yaw - a)
    const circle = (r, d) =>
      Array.from({ length: 12 }, (_, j) => panel(r * sin((tau * j) / 12), r * cos((tau * j) / 12), d))
    b.face(circle(0.74, 0.24), chalk)
    b.face(circle(0.51, 0.28), gold)
    b.face(circle(0.43, 0.31), slate)
    b.box(panel(0, 0, 0.36), 0.07, 0.94, 0.09, stone, yaw - a, 'trim', MID)
    b.box(panel(0, 0, 0.36), 0.86, 0.09, 0.09, stone, yaw - a, 'trim', MID)
  }
  shell(
    [
      [0.97, 0.17],
      [0.996, 0.218],
      [1.03, 0.212],
      [1.06, 0.11],
      [1.12, 0.11],
      [1.14, 0.173],
      [1.18, 0.172],
      [1.227, 0.1],
      [1.27, 0.069],
      [1.31, 0.012]
    ],
    small ? gold : patina
  )
  const h = radius * 1.24
  b.beam(f(0, h), f(0, h + 3.57), 0.115, 0.056, gold, 7)
  const fly = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10
    const y = h + 2.7 - 0.64 * t + 0.28 * sin(t * PI)
    const z = sin(t * 7.7) * 0.48
    return [
      [...f(t * 3.57, y - 0.73, z), t, 0, 0.64],
      [...f(t * 3.57, y + 0.81, z), t, 1]
    ]
  })
  b.sheet(fly, small ? 0xe15036 : 0x1a949c)
}

function facade(b, anchor, yaw, width, depth, levels, wing) {
  const f = frame(anchor, yaw)
  const height = 4.16 * levels
  for (let side = 0; side < 4; side++) {
    const angle = yaw + side * PI * 0.5,
      q = frame(anchor, angle)
    const w = side % 2 ? depth : width,
      d = side % 2 ? width : depth
    const bays = Math.round(w * 0.53)
    const point = (x, y, z = 0) => q(x, y, d + z)
    const rail = (x, y, z, a, c, h, tint, detail = 0) =>
      b.box(point(x, y, z), a, c, h, tint, angle, 'trim', detail)
    const rect = (x0, x1, y0, y1, z, tint, mat, uv, shade = 0.71, top = 1, detail = 0) => {
      b.face(
        [point(x0, y0, z), point(x1, y0, z), point(x1, y1, z), point(x0, y1, z)],
        tint,
        mat,
        uv,
        shade,
        top,
        detail
      )
    }
    rect(-w, w, -9, 0, 0, stone, 'ashlar', [0, 0, w * 0.49, 2.16], 0.34, 0.86)
    for (let j = 0; j < bays; j++) {
      const a = mix(-w, w, j / bays)
      const c = mix(-w, w, (j + 1) / bays)
      const x = (a + c) * 0.5
      const enriched = side !== 2
      for (let k = 0; k < levels; k++) {
        const y = k * 4.16
        const image = !k ? 49 : j % 5 === 0 ? 33 : 37
        rect(
          a,
          c,
          y,
          y + 4.16,
          0,
          stucco,
          'walls',
          villaTiles[image],
          k ? 0.91 : 0.73,
          k === levels - 1 ? 0.63 : 1
        )
        if (!enriched) continue
        if (k && k < levels - 1) rail(x, y + 3.75, 0.13, 2.5, 0.17, 0.39, chalk, MID)
        if (!k) {
          // Recessed glazing under an individual fanlight.
          rect(x - 1.28, x + 1.28, 0.11, 2.83, 0.048, 0x365262, 'glass')
          rect(x - 1.18, x + 1.18, 0.18, 0.42, 0.081, slate)
          rail(x, 1.42, 0.081, 0.115, 2.71, 0.147, stone, MID)
          rail(x, 2.84, 0.085, 2.88, 0.17, 0.172, gold, MID)
          if (side === 0) {
            const r = 1.31
            for (let i = 0; i < 9; i++) {
              const A = (j, t) =>
                point(x + (r + t) * cos((PI * j) / 9), 2.83 + (r + t) * sin((PI * j) / 9), 0.19)
              b.face(
                [A(i, 0), A(i + 1, 0), A(i + 1, 0.22), A(i, 0.22)],
                i % 2 ? stone : chalk,
                'trim',
                null,
                0.76,
                1,
                MID
              )
            }
          }
        }
      }
      if (!enriched) continue
      const capital = height - 3.77
      if (j !== 0) {
        rail(a, 2.1, 0.24, 0.71, 4.1, 0.69, stone)
        rail(a, 4.14, 0.28, 0.86, 0.34, 0.75, chalk)
        b.beam(point(a, 4.33, 0.23), point(a, capital, 0.21), 0.327, 0.267, chalk, 8)
        rail(a, capital - 0.3, 0.31, 0.83, 0.49, 0.84, chalk, MID)
        rail(a, capital - 0.58, 0.28, 0.73, 0.16, 0.75, gold, MID)
      }
      if (side === 0 || side === 3) {
        rail(x, height - 0.73, 0.32, 0.43, 0.86, 0.66, stone, MID)
        rail(x, height - 0.29, 0.4, 0.76, 0.35, 0.73, chalk, MID)
      }
      if (!wing && side === 0 && j % 2) {
        const port = point(x, height + 1.94, -0.47)
        b.box(port, 2.31, 3.96, 1.36, stone, angle)
        rect(x - 0.75, x + 0.75, height + 0.64, height + 3.05, 0.26, slate, 'glass')
        rail(x, height + 3.74, 0.18, 2.7, 0.43, 1.01, chalk)
        b.face(
          [
            point(x - 1.48, height + 3.94, 0.51),
            point(x + 1.48, height + 3.94, 0.51),
            point(x, height + 4.78, 0.51)
          ],
          stone
        )
      }
    }
    for (const s of [-1, 1]) rail(s * (w - 0.29), height * 0.5, 0.11, 0.6, height, 0.47, stone)
    if (side !== 2) {
      rect(-w, w, 4.36, 5.62, 0.9, slate, 'walls', [0.003, 0.003, 0.244, 0.119])
      rail(0, 4.3, 0.33, 2 * w, 0.28, 1.25, chalk)
      rail(0, 5.56, 0.86, 2 * w, 0.14, 0.16, slate)
    }
    const top = height + 4.28
    const roof = [
      point(-w, height),
      point(w, height),
      point(w - 1.71, top, -1.71),
      point(-w + 1.71, top, -1.71)
    ]
    b.face(roof, wing ? 0x436870 : 0x556471, 'roof', [0, 0, w * 0.59, 1.67], 0.61, 0.91)
  }
  for (const [y, pad, h, color] of [
    [-0.37, 0.49, 0.7, chalk],
    [0.14, 0.36, 0.27, stone],
    [height - 3.89, 0.65, 0.41, chalk],
    [height - 0.36, 0.66, 0.27, shadow],
    [height, 0.85, 0.46, chalk],
    [height + 0.31, 0.71, 0.22, gold],
    [height + 4.21, -1.31, 0.25, patina]
  ]) {
    b.box(f(0, y), 2 * (width + pad), h, 2 * (depth + pad), color, yaw)
  }
  if (wing) lantern(b, f(0, height + 3.91), yaw, 4.71, true)
}

function portico(b, point, yaw) {
  const f = frame(point, yaw)
  const curve = (t, y, r) => f(r * sin(t), y, r * cos(t))
  const n = 17
  const skin = (rows, color, mat = 'trim') => {
    b.sheet(
      rows.map(([y, r, shade]) =>
        Array.from({ length: n + 1 }, (_, j) => {
          const t = (j / n - 0.5) * PI
          return [...curve(t, y, r), j * 0.43, y * 0.21, shade]
        })
      ),
      color,
      mat
    )
  }
  skin(
    [
      [-7, 8.91, 0.53],
      [0.14, 8.91, 0.88],
      [0.22, 8.98, 1]
    ],
    stone,
    'ashlar'
  )
  skin(
    [
      [0, 8.48, 0.76],
      [5.94, 8.48, 0.94]
    ],
    0x193744,
    'glass'
  )
  skin(
    [
      [5.79, 8.7, 0.43],
      [6.21, 9.44, 0.61],
      [6.72, 9.52, 0.91],
      [6.89, 8.97, 1]
    ],
    chalk
  )
  skin(
    [
      [6.78, 8.82, 0.89],
      [19.56, 8.82, 0.99],
      [23.94, 8.82, 0.79]
    ],
    stucco,
    'ashlar'
  )
  for (const [h, r, color] of [
    [0.14, 9.15, chalk],
    [4.52, 9.91, gold],
    [5.91, 9.38, stone],
    [12.23, 9.33, chalk],
    [19.42, 9.28, chalk],
    [23.8, 9.59, gold]
  ]) {
    skin(
      [
        [h - 0.31, 8.84, 0.48],
        [h - 0.08, r, 0.77],
        [h + 0.08, r, 0.93],
        [h + 0.22, r + 0.07, 1],
        [h + 0.22, 8.41, 0.93]
      ],
      color
    )
  }
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * PI,
      p = frame(curve(a, 0, 8.86), yaw - a)
    const box = (x, y, z, w, h, d, c, detail = 0) => b.box(p(x, y, z), w, h, d, c, yaw - a, 'trim', detail)
    if (i % 2 === 0 || i === n) {
      b.beam(p(0, 0), p(0, 5.72), 0.27, 0.21, chalk, 8)
      box(0, 0.45, 0.11, 0.82, 0.89, 0.72, stone)
      box(0, 5.5, 0.11, 0.74, 0.38, 0.68, stone)
      box(0, 12.93, 0.02, 0.26, 12.28, 0.37, chalk)
    }
    if (i === n) continue
    const wall = (x, y, z = 0) => curve(a + (PI * x) / n, y, 8.89 + z)
    for (const y of [7.16, 13.47, 16.57, 20.11]) {
      const h = y < 10 ? 4.16 : 2.47
      b.face(
        [wall(0.147, y), wall(0.853, y), wall(0.853, y + h), wall(0.147, y + h)],
        0x34576b,
        'glass',
        null,
        0.47,
        0.92
      )
      b.beam(wall(0.5, y, 0.05), wall(0.5, y + h, 0.05), 0.048, 0.044, stone, 4, 'trim', MID)
      b.beam(wall(0.12, y - 0.09, 0.06), wall(0.88, y - 0.09, 0.06), 0.074, 0.07, chalk, 4, 'trim', MID)
    }
  }
  // Brass strip lettering follows the drum. Narrow stems preserve
  // the counterspaces against the dark metal fascia, including at night.
  const letters = {
    B: [
      [
        [0, 0],
        [0, 1],
        [0.5, 1],
        [0.74, 0.83],
        [0.69, 0.65],
        [0.45, 0.53],
        [0, 0.53]
      ],
      [
        [0.45, 0.53],
        [0.79, 0.39],
        [0.81, 0.21],
        [0.61, 0],
        [0, 0]
      ]
    ],
    E: [
      [
        [0.73, 0],
        [0, 0],
        [0, 1],
        [0.73, 1]
      ],
      [
        [0, 0.53],
        [0.57, 0.53]
      ]
    ],
    L: [
      [
        [0, 1],
        [0, 0],
        [0.73, 0]
      ]
    ],
    A: [
      [
        [0, 0],
        [0.38, 1],
        [0.46, 1],
        [0.84, 0]
      ],
      [
        [0.16, 0.37],
        [0.67, 0.37]
      ]
    ],
    R: [
      [
        [0, 0],
        [0, 1],
        [0.58, 1],
        [0.76, 0.85],
        [0.72, 0.64],
        [0.58, 0.52],
        [0, 0.52]
      ],
      [
        [0.32, 0.51],
        [0.78, 0]
      ]
    ],
    I: [
      [
        [0.36, 0],
        [0.36, 1]
      ],
      [
        [0.1, 0],
        [0.62, 0]
      ],
      [
        [0.1, 1],
        [0.62, 1]
      ]
    ],
    V: [
      [
        [0, 1],
        [0.38, 0],
        [0.46, 0],
        [0.82, 1]
      ]
    ]
  }
  skin(
    [
      [5.06, 9.45, 0.75],
      [5.32, 9.61, 0.86],
      [6.56, 9.61, 0.86],
      [6.72, 9.38, 1]
    ],
    0x18363f
  )
  skin(
    [
      [5.31, 9.64, 0.63],
      [5.41, 9.64, 0.89]
    ],
    gold
  )
  for (const [i, letter] of Array.from('BELLA RIVA').entries()) {
    if (!letters[letter]) continue
    const glyph = ([x, y]) => curve((i - 4.5) * 0.103 + (x - 0.41) * 0.079, 5.66 + y * 0.72, 9.689)
    for (const stroke of letters[letter]) {
      for (let j = 1; j < stroke.length; j++) {
        b.beam(glyph(stroke[j - 1]), glyph(stroke[j]), 0.059, 0.06, 0xffdd92, 4, 'enamel', MID)
      }
    }
  }
  // The glass vestibule and inner doors stay shaded below the canopy.
  const door = frame(f(0, 0, 8.52), yaw)
  const rect = (x, z, w, h, base, paint, mat = 'trim') =>
    b.face(
      [
        door(x - w * 0.5, base, z),
        door(x + w * 0.5, base, z),
        door(x + w * 0.5, base + h, z),
        door(x - w * 0.5, base + h, z)
      ],
      paint,
      mat,
      null,
      0.61,
      0.94
    )
  rect(0, 0, 4.67, 4.27, 0, patina)
  rect(0, 0.08, 4.31, 3.96, 0.11, slate, 'glass')
  rect(0, 0.13, 4.11, 0.63, 3.18, 0xcd9452, 'enamel')
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.02
    b.box(door(x, 2.05, 0.19), 0.12, 4.16, 0.18, gold, yaw, 'trim', MID)
    if (i === 2) continue
    rect(x + 0.51, 0.24, 0.88, 0.56, 0.06, 0x7b6245)
    rect(x + 0.51, 0.24, 0.88, 1.63, 0.62, 0xad6e3b, 'enamel')
    rect(x + 0.51, 0.26, 0.77, 1.44, 0.71, 0x65452b, 'enamel')
    b.box(door(x + 0.51, 1.31, 0.36), 0.59, 0.08, 0.17, gold, yaw, 'trim', MID)
  }
  b.box(door(0, 3.19, 0.36), 4.49, 0.21, 0.54, chalk, yaw)
  b.box(door(0, 4.11, 0.36), 4.86, 0.29, 0.59, chalk, yaw)
  rect(0, 0.18, 3.01, 0.068, 3.56, chalk, 'enamel')
  for (const side of [-1, 1]) {
    for (const a of [0.27, 0.59, 0.83, 1.09]) {
      const t = side * a
      const point = (u, y) => curve(t + u, y, 8.53)
      b.face(
        [point(-0.081, 0.27), point(0.081, 0.27), point(0.081, 3.17), point(-0.081, 3.17)],
        0x315b67,
        'glass',
        null,
        0.39,
        0.89
      )
      b.beam(point(-0.1, 2.9), point(0.11, 2.9), 0.076, 0.081, gold, 5, 'trim', MID)
      b.beam(point(0, 0), point(0, 3.42), 0.052, 0.055, stone, 5, 'trim', MID)
    }
  }
  // A fluted fabric canopy projects from the centre of the entrance.
  for (let k = 0; k < 23; k++) {
    const edge = (z, t, y) => curve((k + t - 11.5) * 0.043, y, z)
    const c = k % 2 ? 0x1b7775 : chalk
    b.face(
      [edge(9, 0, 4.66), edge(9, 1, 4.66), edge(12.7, 1, 3.72), edge(12.7, 0, 3.72)],
      c,
      'trim',
      null,
      0.67,
      1
    )
    b.face(
      [edge(12.7, 0, 3.31), edge(12.7, 1, 3.31), edge(12.7, 1, 3.72), edge(12.7, 0, 3.72)],
      c,
      'trim',
      null,
      0.66,
      0.95
    )
  }
  for (const sign of [-1, 1]) {
    const x = sign * 5.46
    b.beam(f(x, 0, 10.67), f(x, 3.75, 10.67), 0.087, 0.076, patina, 8)
    b.beam(f(x, 3.34, 10.67), f(x, 4.23, 8.23), 0.05, 0.048, gold, 6, 'trim', MID)
    b.box(f(x, 0.36, 10.67), 0.51, 0.83, 0.54, stone, yaw)
  }
  lantern(b, f(0, 23.99), yaw, 8.98, false)
}

function garden(b, track, land, n) {
  const rand = randomSource(571822)
  for (const [from, to, x, h] of [
    [2417, 2428, 17, 5.51],
    [2468, 2528, 18.95, 4.17],
    [2470, 2531, 26.59, 8.12],
    [2478, 2539, 34.29, 12.72],
    [2571, 2622, 21.62, 5.31],
    [2573, 2616, 29.13, 9.39]
  ]) {
    const rows = [[], [], [], [], []]
    const count = Math.ceil((to - from) * 0.42)
    for (let i = 0; i <= count; i++) {
      const s = mix(from, to, i / count)
      const p = track.sample(s, x),
        f = frame([p.x, p.y + h, p.z], p.heading)
      const line = (q, y, t) => [...f(q, y), s * 0.29, (y + q) * 0.21, t]
      rows[0].push(line(-0.23, -9, 0.33))
      rows[1].push(line(0, -0.34, 0.73))
      rows[2].push(line(-0.19, -0.17, 0.9))
      rows[3].push(line(0.23, 0, 1))
      rows[4].push(line(7.83, -0.72, 0.49))
      if (i % 5 === 0 && i) n.cypress(f(1.86, -0.57), 6.1 + rand() * 5.21)
      else
        n.foliage(f(1.4, -0.53), 2.69, 2.29 + rand() * 1.07, rand() > 0.49 ? 4 : 2, 3, 0.74 + rand() * 0.24)
      if (rand() < 0.78) n.foliage(f(-0.17, -1.03 - rand()), 1.49, 2.62, rand() > 0.32 ? 5 : 12, 3, 0.86)
    }
    b.sheet(rows.slice(0, 3), 0xf8d9a4, 'masonry')
    b.sheet(rows.slice(2, 4), chalk)
    b.sheet(rows.slice(3), 0x91b563, 'grass')
  }
  for (const s of [2418, 2423, 2428, 2453, 2461, 2478, 2487, 2502, 2523, 2588, 2611]) {
    const x = 15.15 + 1.43 * rand()
    n.palm(land.point(s, x, -0.58), 8.3 + rand() * 5.63, track.sample(s).heading + rand() * 0.42, s)
    n.contact(land.point(s, x), track.sample(s).heading, 2.62, 3.31)
  }
}

export function* palace(b, track, land, n) {
  const s = 2445,
    centre = at(track, s, 36.63, 6.54)
  const yaw = track.sample(s).heading + PI * 0.5
  const f = frame(centre, yaw)
  facade(b, centre, yaw, 29.23, 8.95, 4, false)
  yield
  for (const sign of [-1, 1]) facade(b, f(sign * 30.7, 0, 1.4), yaw, 6.02, 9.26, 5, true)
  yield
  portico(b, f(0, 0, 8.22), yaw)
  yield
  // The landing is flush with the half rotunda. A fan of stone steps
  // descends between clipped hedges, away from the guard rail.
  b.box(f(0, -3.83, 12.49), 48.53, 7.42, 10.4, stone, yaw, 'ashlar')
  b.box(f(0, -0.14, 14.74), 47.84, 0.31, 6.73, chalk, yaw)
  const carpet = 0xb3272a
  b.box(f(0, 0.078, 13.4), 3.37, 0.11, 9.47, carpet, yaw)
  for (let i = 0; i < 21; i++) {
    const y = -i * 0.234,
      z = 18.27 + i * 0.243
    b.box(f(0, y - 0.14, z), 15.31, 0.28, 0.38, i % 2 ? stone : chalk, yaw)
    const weave = (x, w, c) => {
      const left = x - w * 0.5,
        right = x + w * 0.5
      b.face(
        [
          f(left, y + 0.024, z - 0.19),
          f(right, y + 0.024, z - 0.19),
          f(right, y + 0.024, z + 0.21),
          f(left, y + 0.024, z + 0.21)
        ],
        c
      )
      b.face(
        [
          f(left, y + 0.024, z + 0.21),
          f(right, y + 0.024, z + 0.21),
          f(right, y - 0.22, z + 0.21),
          f(left, y - 0.22, z + 0.21)
        ],
        c,
        'trim',
        null,
        0.81,
        0.46
      )
    }
    weave(0, 3.39, i % 2 ? carpet : 0xda3525)
    b.face(
      [
        f(-1.77, y + 0.013, z + 0.22),
        f(1.77, y + 0.013, z + 0.22),
        f(1.77, y - 0.012, z + 0.22),
        f(-1.77, y - 0.012, z + 0.22)
      ],
      gold,
      'trim',
      null,
      0.94,
      0.91,
      MID
    )
    for (const sign of [-1, 1]) {
      b.box(f(sign * 7.77, y + 0.12, z), 0.42, 1.1, 0.41, chalk, yaw, 'trim', MID)
      weave(sign * 1.78, 0.11, 0xe6b56b)
      if (i % 5 === 0) {
        b.beam(f(sign * 2.47, y - 0.16, z), f(sign * 2.47, y + 1.05, z), 0.077, 0.064, patina, 7, 'trim', MID)
        b.beam(f(sign * 2.47, y + 0.91, z), f(sign * 2.47, y + 1.14, z), 0.12, 0.113, gold, 7, 'trim', MID)
      }
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 7.78
    b.beam(f(sign * 2.47, 1.07, 18.27), f(sign * 2.47, -3.61, 23.13), 0.07, 0.071, gold, 6)
    b.beam(f(x, 0.64, 18.11), f(x, -4.05, 23.11), 0.16, 0.14, stone, 8)
    for (const [y, z] of [
      [0.3, 17.64],
      [-4.25, 22.96]
    ]) {
      const q = (dx, h) => f(x + dx, y + h, z)
      b.box(q(0, 0), 1.01, 1.54, 1.04, stone, yaw)
      b.box(q(0, 0.74), 1.29, 0.23, 1.22, chalk, yaw)
      b.beam(q(0, 0.84), q(0, 3.61), 0.14, 0.083, patina, 8)
      b.beam(q(-0.63, 3.02), q(0.63, 3.02), 0.08, 0.086, patina, 6)
      for (const dx of [-0.59, 0, 0.59]) {
        const u = dx ? 3 : 3.49
        b.beam(q(dx, u), q(dx, u + 0.21), 0.084, 0.23, patina, 8)
        b.beam(q(dx, u + 0.21), q(dx, u + 0.81), 0.21, 0.32, 0xffca6a, 8, 'enamel')
        b.beam(q(dx, u + 0.81), q(dx, u + 1.1), 0.35, 0.071, patina, 8)
      }
    }
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const x = sign * (9.37 + j * 2.47)
      n.bush(f(x, -0.47, 15.79), 1.64, 1.97, j % 2 ? 5 : 4)
      n.foliage(f(x, -1.73, 17.87), 1.34, 2.51, j % 2 ? 12 : 5, 3, 0.83)
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 16.26
    b.box(f(x, -0.27, 17.73), 14.73, 0.69, 0.67, stone, yaw)
    b.box(f(x, 0.16, 17.73), 14.89, 0.19, 0.79, chalk, yaw)
    for (let j = 0; j < 5; j++) {
      const base = sign * (9.39 + j * 3.42)
      b.box(f(base, -4.12, 17.81), 0.54, 8.41, 0.68, stone, yaw)
      b.box(f(base, 0.21, 17.81), 0.71, 0.32, 0.84, chalk, yaw)
      n.foliage(f(base + 0.66, -3.21, 18.27), 1.69, 3.74, j % 2 ? 12 : 4, 3, 0.84)
      n.foliage(f(base, -6.71, 18.69), 2.39, 4.06, 4, 3, 0.71)
    }
  }
  yield
  garden(b, track, land, n)
}
