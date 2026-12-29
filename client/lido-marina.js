import { finishBuild } from './build-steps.js'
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
  for (const cut of track.cuts) viaduct(b, track, cut)
}

// A segmental arch springs from each pair of piers. The curve is
// measured down from the curved deck at every station.
function viaduct({ sheet, box }, track, cut) {
  const width = 2.64
  const gap = 14
  const crown = 1.63
  for (let s = cut.start + 13; s < cut.end - 6; s += gap) {
    const p = track.sample(s, 0, cut.route)
    const f = frame([p.x, 0, p.z], p.heading)
    const spring = p.y - crown - 4.44
    box(f(0, spring * 0.5), width * 2, spring + 0.42, 2.04, 0xeddbc5, p.heading, 'masonry')
    box(f(-width + 0.08, spring * 0.5), 0.49, spring, 1.34, 0xae9e82, p.heading)
    box(f(0, spring), width * 2 + 0.42, 0.46, 2.14, 0xc3b39b, p.heading)
    box(f(0, 0.64), width * 2 + 0.51, 1.51, 2.56, 0x817d73, p.heading)
    box(f(0, spring + 2.48), width * 2 - 0.09, 5.2, 1.92, 0xd3cfb7, p.heading, 'masonry')
    if (s + gap >= cut.end - 6) continue
    const outer = [],
      inner = [],
      wall = [],
      rim = [],
      shade = []
    for (let i = 0; i <= 10; i++) {
      const angle = (PI * i) / 10
      const k = s + 0.76 + (gap - 1.52) * (0.5 - 0.5 * cos(angle))
      const point = track.sample(k, 0, cut.route)
      const local = frame([point.x, point.y, point.z], point.heading)
      const v = -crown - 4.44 * (1 - sin(angle))
      const put = (x, y, light) => [...local(x, y), k * 0.21, y * 0.21, light]
      outer.push(put(-width, v, 0.73))
      inner.push(put(width, v, 0.24))
      rim.push(put(-width - 0.08, v + 0.57, 1))
      wall.push(put(-width, -1.04, 0.68))
      shade.push(put(width, -1.04, 0.43))
    }
    sheet([outer, inner], 0x776957)
    sheet([outer, wall], 0xede2d2, 'masonry')
    sheet([inner, shade], 0xb9af9b, 'masonry')
    sheet([outer, rim], 0xe5d7bd)
  }
}

function sailboat(b, p, yaw, scale, accent) {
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
  const stream = sin(yaw * 3.4)
  stay(q(-7.64, 3.96, 1.01 + stream), q(0, 3.8), 0.076, white)
  // Canted battens and a taut leading edge. The head sail sheets
  // against the forestay, the mainsail is held to the boom.
  const loom = stream > 0 ? 0x425b72 : 0x657285
  const port = (x, y, z) => q(x, y, z + 0.2 * x)
  b.face([port(0.2, 22.58, 0), port(-1.93, 21.93, 0.34), port(0.2, 21.62, 0)], accent)
  for (const sign of [-1, 1]) {
    const rows = []
    const jib = sign > 0
    const high = jib ? 17.7 : 21.9
    const panels = jib ? 6 : 8
    for (let k = 0; k <= panels; k++) {
      const tone = !jib && k >= panels - 2 ? accent : k === 2 ? loom : white
      const shade = k === 0 ? 0.61 : 0.96 + 0.04 * sin(yaw + k)
      const band = k > 0 && k < panels ? 0.054 : 0
      for (const seam of band ? [band, 0] : [0]) {
        const row = []
        const t = (k - seam) / panels,
          foot = 1 - t
        for (let j = 0; j <= 3; j++) {
          const u = j / 3
          const camber = sin(u ** 0.79 * PI)
          const x = sign * (0.18 + u * (0.21 + foot * (jib ? 8.24 : 7.25))) + (jib ? t * 1.86 : 0)
          const y = mix(3.81, high, t) + u * foot * (jib ? -1.18 : 0.14 + 2.8 * t)
          const z = foot * (camber * (jib ? 1.85 : 1.26) + u * (jib ? 0 : 1.13 + stream)) + sign * 0.12
          row.push([
            ...q(x, y, z),
            u,
            t,
            (0.77 + 0.23 * camber) * shade * (seam ? 0.72 : 1),
            k === 0 || (!jib && j === 0) ? accent : seam && k === 2 ? white : tone
          ])
        }
        rows.push(row)
      }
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
  // The driver sees the tower in silhouette into low sun. Keep the warm
  // daymark, but pick out the cornice, iron gallery and lantern separately.
  const brass = 0xc39350
  const slate = 0x3b484d
  const facets = 20
  function radial(i, y, r, count = facets) {
    const a = ((i - 0.5) * tau) / count
    return f(sin(a) * r, y, cos(a) * r)
  }
  function lathe(color, profile, count = facets) {
    const rings = profile.map(([y, r, shade = 1]) =>
      Array.from({ length: count + 1 }, (_, i) => [...radial(i, y, r, count), i / count, y, shade])
    )
    sheet(rings, color)
  }
  // The keeper's house wraps the foundation at the rock shelf.
  box(f(-4.3, 8.54, 0.47), 19.8, 5.9, 12.9, 0xc35835, 0.77)
  box(f(-4.3, 11.3, 0.47), 20.1, 0.62, 13.24, lime, 0.77)
  box(f(-4.3, 11.58, 0.47), 20.35, 0.2, 13.49, white, 0.77)
  for (const d of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = -12.65 + i * 2.78
      box(f(x, 9.33, 0.47 + d * 6.45), 1.12, 1.86, 0.08, blue, 0.77)
      box(f(x, 10.33, 0.47 + d * 6.54), 1.54, 0.21, 0.31, white, 0.77)
    }
  }
  for (const z of [-4.12, -1.14, 1.98, 5.08]) {
    box(f(5.6, 9.01, z), 0.09, 2.45, 1.32, blue, 0.77)
    box(f(5.67, 10.33, z), 0.24, 0.24, 1.68, white, 0.77)
  }
  lathe(lime, [
    [10.9, 5.09, 0.29],
    [12.1, 5, 0.87],
    [12.12, 5.19],
    [12.56, 5.2],
    [12.56, 4.3, 0.52]
  ])

  // Cut the openings into the sloping courses. Return the jambs to the
  // dark glass so the windows never float clear of the taper at its edge.
  const base = 12.56,
    rise = 17.12
  const radius = y => 4.3 - (1.86 * (y - base)) / rise
  for (let level = 0; level < 4; level++) {
    const lo = base + (rise * level) / 4,
      hi = lo + rise / 4
    const floor = lo + 1.09,
      ceiling = lo + 3.1
    const paint = level % 2 ? white : red
    const point = (i, y, recess = 0) => radial(i, y, radius(y) - recess)
    for (let i = 0; i < facets; i++) {
      function span(bottom, top, c, depth = 0, tilt = 0) {
        // Salt and runoff continue across the change of paint colour.
        // Darken the lower courses and the underside of the stone balcony.
        function end(y, inset, shade) {
          function vertex(k) {
            const a = ((k - 0.5) * tau) / facets
            const streak = 0.8 + 0.12 * cos(2 * a + 0.063 * y) + 0.14 * sin(a * 7 + y * 0.14)
            return [...point(k, y, inset), k / facets, y, shade * streak]
          }
          return [vertex(i), vertex(i + 1)]
        }
        sheet(
          [
            end(bottom, depth, level === 0 && bottom === lo ? 0.58 : 1),
            end(top, depth + tilt, level === 3 && top === hi ? 0.39 : 1)
          ],
          c
        )
      }
      if (i % 5 !== level % 2) {
        span(lo, hi, paint)
        continue
      }
      span(lo, floor, paint)
      span(ceiling, hi, paint)
      span(floor, ceiling, 0x112334, 0.32)
      for (const k of [i, i + 1]) {
        face(
          [point(k, floor), point(k, floor, 0.32), point(k, ceiling, 0.32), point(k, ceiling)],
          lime,
          'trim',
          null,
          0.88,
          0.43
        )
      }
      for (const y of [floor, ceiling]) {
        face([point(i, y, 0.32), point(i + 1, y, 0.32), point(i + 1, y, -0.13), point(i, y, -0.13)], lime)
      }
      span(floor - 0.17, floor, white, 0, -0.13)
      span(ceiling, ceiling + 0.24, lime, -0.13, 0.13)
    }
  }
  lathe(white, [
    [29.68, 2.44, 0.4],
    [29.84, 2.69, 0.52],
    [30.66, 3.08, 0.44],
    [30.78, 3.52, 0.69],
    [31.19, 3.52],
    [31.19, 1.88, 0.45]
  ])
  lathe(slate, [
    [31, 3.55],
    [31.24, 3.54],
    [31.25, 3.18]
  ])
  for (let i = 0; i < facets; i++) {
    if (i % 2) beam(radial(i, 29.58, 2.4), radial(i, 30.8, 3.42), 0.19, 0.27, lime, 5)
    beam(radial(i, 31.15, 3.32), radial(i, 32.46, 3.32), 0.058, 0.046, iron, 4)
  }
  for (const y of [31.8, 32.42])
    lathe(iron, [
      [y - 0.04, 3.33],
      [y + 0.04, 3.33]
    ])

  // Faceted glazing reflects the horizon around the amber lens. Give the
  // horizon a hard step below the light and a deep shadow beneath the eaves.
  lathe(white, [
    [31.09, 1.98, 0.68],
    [32.4, 1.98],
    [32.4, 2.11],
    [32.67, 2.11, 0.82]
  ])
  lathe(slate, [
    [32.64, 2.19],
    [32.98, 2.19, 0.71],
    [32.98, 1.95]
  ])
  const glass = [0x8cc2cc, 0xd0e1dc, 0x629aae, 0xffcd66, 0x8aaeb4, 0x99c3c3]
  for (let i = 0; i < 12; i++) {
    const post = (j, y) => radial(j, y, 1.96, 12)
    face(
      [post(i, 32.96), post(i + 1, 32.96), post(i + 1, 35.63), post(i, 35.63)],
      glass[i % 6],
      'trim',
      null,
      1,
      0.22
    )
    beam(post(i, 32.91), post(i, 35.72), 0.071, 0.074, iron, 4)
  }
  lathe(
    brass,
    [
      [34, 1.99],
      [34.12, 1.99]
    ],
    12
  )
  lathe(slate, [
    [35.55, 1.87, 0.37],
    [35.58, 2.43, 0.46],
    [35.91, 2.43],
    [36.08, 2.19],
    [36.81, 1.71],
    [37.43, 0.81],
    [37.56, 0.38]
  ])
  lathe(
    brass,
    [
      [37.45, 0.47, 0.64],
      [37.65, 0.53],
      [37.99, 0.4],
      [38.29, 0.15]
    ],
    10
  )
  beam(f(0, 38.2), f(0, 39.74), 0.12, 0.055, slate, 6)
}
const iron = 0x282b34
export const stormBays = [
  [667, 696],
  [2519, 2544],
  [2551, 2574]
]
export const copingHeight = 1.13

// A rolled coping turns incoming water back out to sea. The blocks
// enclose the old rail only on the three exposed stretches.
function stormWalls(b, track) {
  for (const [first, last] of stormBays) {
    const profile = [
      [-15.71, -0.42, 0.43],
      [-15.83, 0.92, 0.83],
      [-15.74, 0.95, 0.56],
      [-15.76, copingHeight, 0.96],
      [-16.66, copingHeight, 1],
      [-16.77, 1.01, 0.78],
      [-16.74, 0.88, 0.59],
      [-16.47, 0.56, 0.51],
      [-16.36, 0.21, 0.42],
      [-16.32, -0.45, 0.33]
    ]
    const count = Math.ceil((last - first) / 2.4)
    const rows = []
    for (let i = 0; i <= count; i++) {
      const s = mix(first, last, i / count)
      let v = 0
      const row = profile.map(([x, h, l], k) => {
        if (k) v += hypot(x - profile[k - 1][0], h - profile[k - 1][1])
        return [...at(track, s, x, h), s / 3, v / 3, l]
      })
      rows.push(row)
      if (!i || i === count) {
        b.box(at(track, s, -16.19, 0.34), 1.17, 1.67, 0.49, 0xdfcbb4, track.sample(s).heading, 'ashlar')
      }
    }
    b.sheet(rows, lime, 'ashlar')
  }
  // Cork rings, white bindings and a slack grab line on iron stands.
  for (const s of [670, 690, 2525, 2564]) {
    const yaw = track.sample(s).heading - 0.98
    const f = frame(at(track, s, -14.72, -0.36), yaw)
    b.box(f(0, 1.13), 0.12, 2.31, 0.13, iron, yaw)
    b.box(f(0, 1.89, 0.1), 0.77, 0.09, 0.28, iron, yaw)
    b.box(f(0, 2.29), 0.18, 0.08, 0.18, white, yaw)
    const loop = (a, r, z) => f(r * cos(a), 1.58 + r * sin(a), z)
    const tube = a =>
      Array.from({ length: 7 }, (_, k) => {
        const t = (tau * k) / 6
        return [...loop(a, 0.47 + 0.136 * cos(t), 0.24 + 0.136 * sin(t)), 0, 0, 0.81 + 0.17 * sin(t)]
      })
    const cord = a => loop(a, 0.62 + 0.073 * cos(4 * a), 0.27)
    for (let i = 0; i < 20; i++) {
      const a = (tau * i) / 20,
        d = (tau * (i + 1)) / 20
      const tone = i % 5 === 2 ? white : 0xf04c22
      b.sheet([tube(a), tube(d)], tone, 'trim', NEAR)
      b.beam(cord(a), cord(d), 0.022, 0.022, lime, 3, 'trim', NEAR)
    }
  }
}

export function marina(b, track, stone, n) {
  return finishBuild(marinaSteps(b, track, stone, n))
}

export function* marinaSteps(b, track, stone, n) {
  arcades(b, track)
  yield
  stormWalls(b, track)
  beacon(b, stone, n)
  yield
  promenade(b, track, n)
  const rand = randomSource(5893)
  // Keep the sail silhouettes clear of the quay palms and daymark on approach.
  const places = []
  for (const [s, d, k] of [
    [91, 46, 1.31],
    [106, 77, 0.96],
    [125, 53, 1.11],
    [250, 51, 1.22],
    [395, 81, 1.05],
    [534, 57, 1.23],
    [569, 57, 1.39],
    [716, 94, 1.01],
    [951, 73, 1.3],
    [1023, 62, 1.41],
    [1242, 53, 1.26],
    [1371, 63, 1.19],
    [1553, 86, 1.65],
    [1694, 92, 1.41],
    [1782, 105, 1.55],
    [2163, 112, 1.48]
  ]) {
    yield
    const p = track.sample(s, -d)
    if (places.some(([x, z]) => hypot(p.x - x, p.z - z) < 25)) continue
    places.push([p.x, p.z])
    sailboat(
      b,
      [p.x, 0.03, p.z],
      p.heading + 0.72 * rand(),
      k,
      [0x15798b, 0xe45c26, 0x1763aa, 0x028d8e][s % 4]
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
    const radius = 0.99 + 0.14 * sin(s * 1.73)
    const phase = 0.42 * sin(s * 0.77)
    const tilt = 0.13 * sin(s * 1.47)
    const radial = (a, r, y) =>
      f(cos(a + phase) * r * radius, y + tilt * r * sin(a + phase), sin(a + phase) * r * radius)
    const wood = 0x977653,
      panels = 10
    beam(f(0, -0.19), f(0, h + 0.34), 0.047, 0.034, wood, 6)
    beam(f(0, h + 0.12), f(0, h + 0.32), 0.16, 0.09, 0xc99953, 5)
    for (let i = 0; i < panels; i++) {
      const a = (tau * i) / panels,
        d = (tau * (i + 1)) / panels,
        m = (a + d) * 0.5
      const tone = i % 2 ? white : colour
      const left = radial(a, 1.84, h - 0.51),
        right = radial(d, 1.84, h - 0.51)
      const edge = radial(m, 1.79, h - 0.58)
      const centre = radial(m, 1.12, h - 0.13)
      face([f(0, h + 0.21), radial(a, 1.16, h - 0.09), centre, radial(d, 1.16, h - 0.09)], tone)
      face([radial(a, 1.16, h - 0.09), left, edge, centre], tone)
      face([centre, edge, right, radial(d, 1.16, h - 0.09)], tone)
      face([left, edge, radial(m, 1.78, h - 0.88), radial(a, 1.83, h - 0.72)], tone, 'trim', null, 0.48, 0.98)
      face(
        [edge, right, radial(d, 1.83, h - 0.72), radial(m, 1.78, h - 0.88)],
        tone,
        'trim',
        null,
        0.48,
        0.98
      )
      beam(f(0, h - 0.78), radial(a, 1.15, h - 0.123), 0.018, 0.018, wood, 3, 'trim', NEAR)
    }
    beam(f(0, 0.72), f(0, 0.8), 0.59, 0.59, lime, 10, 'trim', NEAR)
    const table = []
    for (let j = 0; j < 10; j++) table.push(f(cos((tau * j) / 10) * 0.59, 0.803, sin((tau * j) / 10) * 0.59))
    face(table, white, 'trim', null, 1, 1, NEAR)
    // Glazed cup and folded napkin under the canopy.
    const lip = 0xf9d6ab
    beam(f(0.3, 0.81, 0.11), f(0.3, 0.99, 0.11), 0.072, 0.109, colour, 5, 'trim', NEAR)
    beam(f(0.3, 0.97, 0.11), f(0.3, 1, 0.11), 0.11, 0.11, lip, 5, 'trim', NEAR)
    box(f(0.12, 0.83, -0.26), 0.33, 0.042, 0.16, 0xc75139, yaw + phase, 'trim', NEAR)
    for (const sign of [-1, 1]) {
      box(f(0, 0.48, sign * 0.89), 0.56, 0.085, 0.56, wood, yaw, 'trim', NEAR)
      box(f(0, 0.78, sign * 1.15), 0.56, 0.31, 0.065, wood, yaw, 'trim', NEAR)
      for (const end of [-1, 1]) {
        const corner = end * 0.24
        beam(f(corner, 0.5, sign * 1.11), f(corner, 0.99, sign * 1.16), 0.026, 0.027, iron, 3, 'trim', NEAR)
      }
      for (const a of [-1, 1]) {
        beam(
          f(a * 0.24, -0.1, sign * 0.72),
          f(a * 0.23, 0.53, sign * 1.13),
          0.031,
          0.025,
          iron,
          4,
          'trim',
          NEAR
        )
        beam(
          f(a * 0.24, -0.1, sign * 1.09),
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
    [0xd95542, 1291, 1298, 1305],
    [0x24718f, 1437, 1445, 1451],
    [0xffb847, 2326, 2320]
  ]) {
    for (const s of places) cafe(s, colour, 2.94 + 0.17 * cos(s))
  }
}
