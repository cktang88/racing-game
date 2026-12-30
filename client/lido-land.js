import { finishBuild } from './build-steps.js'
import { at, frame, randomSource, clamp, mix, tau } from './lido-batch.js'
import { coveSteps } from './lido-cove.js'
import { roadSetting } from './road-setting.js'

const { sin, cos, min, max, abs, ceil, hypot } = Math
const bands = [
  [285, 454, 37],
  [465, 531, 20],
  [797, 1020, 36],
  [1050, 1131, 21],
  [1224, 1301, 15],
  [1476, 1561, 23],
  [1720, 1808, 34],
  [1917, 2030, 31],
  [2095, 2185, 27]
]
// This fork sits on the inland side. Follow the outside of the raised
// carriageway with the retaining wall and the same undisturbed hillside.
function inland(track, s) {
  const cut = track.branch(s)
  if (!cut || cut.side < 0) return 0
  return cut.offset * sin((Math.PI * (s - cut.start)) / (cut.end - cut.start)) ** 2
}
export const reserve = s => (s >= 1445 && s <= 2236) || (s >= 2418 && s <= 2640)
const wave = (s, k) => sin(s * k) + 0.47 * cos(s * k * 1.94) + 0.23 * cos(s * k * 4.84)
export function isTown(s) {
  return (
    (s > 19 && s < 267) ||
    (s > 539 && s < 782) ||
    (s > 1138 && s < 1210) ||
    (s > 1311 && s < 1412) ||
    (s > 2286 && s < 2372) ||
    (s > 2668 && s < 2760)
  )
}
export const exposed = s => bands.some(([a, b]) => s > a - 9 && s < b + 9)
const quay = s =>
  s < 91 ||
  s > 2186 ||
  (s > 1372 && s < 1461) ||
  (s > 133 && s < 248) ||
  (s > 541 && s < 764) ||
  (s >= 1210 && s < 1350)
const warm = 0xffedd3

// Slabs run across the quay. Keep the iron railing in town and carry
// the low stone parapet to the seaward edge of the market promenade.
function promenadeFloor({ sheet, beam, face }, inside, outside, stone) {
  const slab = (p, u, v, shade) => [p[0], p[1], p[2], u, v, shade]
  const curb = (p, y) => [p[0], p[1] + y, p[2]]
  const post = p => beam(curb(p, -0.03), curb(p, 1.09), 0.077, 0.055, 0x323f45, 4)
  const wide = j => {
    const p = inside[j],
      q = outside[j]
    return hypot(p[0] - q[0], p[2] - q[2]) > 5
  }
  for (let i = 0; i < inside.length - 1; i++) {
    const a = inside[i],
      d = inside[i + 1]
    const b = outside[i],
      c = outside[i + 1]
    if (!wide(i) || !wide(i + 1)) {
      face([a, b, c, d], 0xdfc6a4, 'trim', null, 0.84, 0.84)
      continue
    }
    // Reuse the travertine strip on the shop atlas, clear of its gutters.
    sheet(
      [
        [slab(a, 0.64, 0.136, 0.56), slab(b, 0.984, 0.136, 0.92)],
        [slab(d, 0.64, 0.24, 0.56), slab(c, 0.984, 0.24, 0.92)]
      ],
      0xf8ebe0,
      'walls'
    )
    if (stone(i)) {
      const course = (edge, land, u) => {
        const lip = (width, h, v, light) => {
          const t = width / hypot(land[0] - edge[0], land[2] - edge[2])
          const p = [mix(edge[0], land[0], t), edge[1] + h, mix(edge[2], land[2], t)]
          return slab(p, u, v, light)
        }
        return [
          lip(0.39, -0.04, 0.136, 0.58),
          lip(0.39, 0.77, 0.238, 0.82),
          lip(0.44, 0.79, 0.218, 0.93),
          lip(0.44, 0.89, 0.237, 1),
          lip(-0.06, 0.89, 0.143, 1),
          lip(-0.06, 0.77, 0.161, 0.8),
          lip(0, -0.03, 0.238, 0.62)
        ]
      }
      const left = course(b, a, 0.64)
      const right = course(c, d, 0.984)
      sheet([left, right], 0xe9d3af, 'walls')
      const cap = row => face([row[0], row[3], row[4], row[6]], 0xc6ab86, 'trim')
      if (!i || !wide(i - 1) || !stone(i - 1)) cap(left)
      if (i + 2 >= inside.length || !wide(i + 2) || !stone(i + 1)) cap(right)
      continue
    }
    const rail = (lo, hi, paint, shade) =>
      face([curb(b, lo), curb(c, lo), curb(c, hi), curb(b, hi)], paint, 'trim', null, shade, 1)
    rail(-0.025, 0.18, warm, 0.44)
    rail(0.54, 0.574, 0x3c4746, 0.48)
    rail(0.99, 1.075, 0x5c6365, 0.27)
    if (i % 2 === 0 || !wide(i - 1)) post(b)
    if (i + 2 < inside.length && !wide(i + 2)) post(c)
  }
}

// Road-aligned verges meet a common height field in the interior. All houses
// and trees ask the same field for their foundations, including at hairpins.
export function landscape(b, track) {
  return finishBuild(landscapeSteps(b, track))
}

export function* landscapeSteps(b, track, group) {
  const random = randomSource(8790)
  const { sheet } = b
  const road = []
  for (let s = 0; s < track.length; s += 3) {
    const p = track.sample(s)
    road.push({ x: p.x, y: p.y, z: p.z, s, u: cos(p.heading), v: sin(p.heading) })
  }
  // Every point in a cell must have a nearer road sample than the
  // centre’s nearest plus its diagonal. Cull once for the whole cell.
  const cells = new Map(),
    span = 50
  function candidates(x, z) {
    const i = Math.floor(x / span),
      j = Math.floor(z / span),
      key = i * 100 + j
    let list = cells.get(key)
    if (!list) {
      const cx = (i + 0.5) * span,
        cz = (j + 0.5) * span
      const distance = p => (p.x - cx) ** 2 + (p.z - cz) ** 2
      let nearest = Infinity
      for (const p of road) nearest = min(nearest, distance(p))
      const limit = (Math.sqrt(nearest) + Math.SQRT2 * span) ** 2
      list = road.filter(p => distance(p) <= limit)
      cells.set(key, list)
    }
    return list
  }
  const setback = s => inland(track, s)
  function shoulder(s) {
    const t = track.local(s)
    return (
      1.23 +
      setback(s) * 0.24 +
      0.54 * sin((t * tau * 9) / track.length) +
      0.39 * cos((t * tau * 18) / track.length)
    )
  }
  function height(x, z, d, y, s) {
    d -= setback(s)
    const near = y + shoulder(s) + 0.065 * max(0, d - 12) + 0.33 * max(0, d - 18)
    const rise = (d - 18) * (0.52 + 0.12 * wave(x + 0.43 * z, 0.058) + 0.085 * wave(z - 0.39 * x, 0.051))
    const high = 14 + rise + 4.7 * wave(z + x * 0.73, 0.143)
    return mix(near, high, clamp((d - 27) / 49))
  }
  function ground(x, z) {
    let nearest,
      best = Infinity
    for (const p of candidates(x, z)) {
      const q = (p.x - x) ** 2 + (p.z - z) ** 2
      if (q < best) {
        best = q
        nearest = p
      }
    }
    const p = nearest
    const d = (x - p.x) * p.u + (z - p.z) * p.v
    return { d: d - setback(p.s), s: p.s, y: height(x, z, d, p.y, p.s) }
  }
  function point(s, x, dy = 0) {
    const p = track.sample(s, x)
    return [p.x, height(p.x, p.z, x, p.y, s) + dy, p.z]
  }
  const groves = []
  let prev
  for (let z = -231; z <= 327; z += 4.75) {
    yield
    const row = []
    let span, stone
    function finishSpan() {
      if (span) sheet(span, stone ? 0xb3b3a2 : 0xd6e996, stone ? 'fault' : 'grass')
      span = null
    }
    for (let x = -469.25; x <= 457; x += 4.75) {
      const px = x + random() * 1.8,
        pz = z + random() * 1.8
      const { d, y } = ground(px, pz),
        p = [px, y - 0.83, pz, px / 14, pz / 14, 0.57 + 0.22 * random() + 0.08 * wave(px + pz, 0.16)]
      const i = row.length
      if (d > 14 && prev && i && row[i - 1] && prev[i] && prev[i - 1]) {
        const rock = d > 74 && y > 56
        if (span && (rock !== stone || span[0].length >= 15)) finishSpan()
        if (!span) {
          span = [[prev[i - 1]], [row[i - 1]]]
          stone = rock
        }
        span[0].push(prev[i])
        span[1].push(p)
        if (d > 62 && random() < (rock ? 0.09 : 0.61)) groves.push([px, y - 1.25, pz])
      } else finishSpan()
      row.push(d > 14 ? p : null)
    }
    finishSpan()
    prev = row
  }
  // Dressed limestone over darker fieldstone. The soil level changes slowly
  // beside the street, then rises sharply into the inland terraces.
  const chunks = ceil(track.length / 48)
  const n = 20
  // Cut along actual quay vertices so the last market stall still has a
  // floor and the coast rejoins the masonry just beyond the sandy bend.
  const step = track.length / (chunks * n)
  const market = Math.round(722 / step)
  const cliff = Math.ceil(858 / step)
  const villa = Math.round(757 / (n * step))
  const bend = Math.round(852 / (n * step))
  for (let i = 0; i < chunks; i++) {
    yield
    const from = (i * track.length) / chunks,
      to = ((i + 1) * track.length) / chunks
    const lines = [[], [], [], [], [], [], [], [], [], []]
    for (let j = 0; j <= n; j++) {
      const s = mix(from, to, j / n),
        h = shoulder(s)
      const e = track.edge(s, -1)
      const cut = track.branch(s)
      const coast = cut?.side < 0
      const d = coast ? e + 1.73 : quay(s) ? 16.3 : 11.53
      const p = track.sample(s),
        across = cos(p.heading),
        depth = sin(p.heading)
      function push(k, x, y, u, v, l) {
        lines[k].push([p.x + across * x, p.y + y, p.z + depth * x, u, v, l])
      }
      const shift = setback(s)
      push(0, 10.2, -0.29 - min(1, shift), s * 0.4, 0, 0.43)
      push(1, shift + 11.84, -0.22 - min(1, shift), s * 0.4, 0, 0.42)
      push(2, shift + 11.84, h, s * 0.4, (h + 0.22) * 0.4, 0.99)
      // One course on the face, then turn across the top. Carry the
      // limestone joints continuously around the bend and across cells.
      const stone = 0.94 + 0.06 * cos(1.93 * s)
      push(9, shift + 11.71, h - 0.11, s * 0.4, 0, stone * 0.6)
      push(3, shift + 11.71, h + 0.035, s * 0.4, 0.053, stone * 0.76)
      push(4, shift + 11.71, h + 0.23, s * 0.4, 0.125, stone * 0.93)
      push(5, shift + 12.24, h + 0.23, s * 0.4, 0.32, stone)
      const lower = cut ? min(0, track.sample(s, 0, cut.route).y - p.y - 0.15) : 0
      push(6, -e - 1.15, lower - 0.28, s * 0.26, 0.18, 0.77)
      push(7, -d, lower - 0.37, s * 0.26, 1, 0.88)
      push(8, -d, -p.y - 1, s * 0.26, 1 - p.y * 0.26, 0.46)
    }
    const sand = i >= villa && i < bend
    if (!sand) {
      sheet([lines[0], lines[1]], 0xbdb79c)
      sheet([lines[1], lines[2]], 0xfff0de, 'masonry')
      sheet([lines[9], lines[3], lines[4], lines[5]], 0xf6e2bc, 'ashlar')
      if (i === villa - 1 || i === bend) {
        const j = i === bend ? 0 : n
        b.face([lines[9][j], lines[4][j], lines[5][j]], 0xbd9f75, 'ashlar')
      }
    }
    const first = Math.max(0, cliff - i * n)
    const last = Math.min(n, market - i * n)
    if (last > 0 || first < n) {
      const start = last > 0 ? 0 : first
      const end = last > 0 ? last : n
      const [inside, outside, foot] = lines.slice(6, 9).map(row => row.slice(start, end + 1))
      promenadeFloor(b, inside, outside, j => roadSetting(track, (i * n + start + j + 0.5) * step))
      sheet([outside, foot], 0xd7c4b2, 'masonry')
    }
    const turf = []
    for (const x of [11.86, 14.5, 18.2, 23.6, 29.5]) {
      const row = []
      for (let j = 0; j <= n; j++) {
        const s = mix(from, to, j / n)
        row.push([
          ...point(s, x + setback(s), x === 29.5 ? -2.6 : sand && x === 11.86 ? -0.89 : 0),
          s / 8,
          x / 8,
          0.56 + 0.27 * random() + 0.094 * cos(s * 0.6 + x)
        ])
      }
      turf.push(row)
    }
    sheet(turf, 0xb3e882, 'grass')
  }
  yield* coveSteps(group, b, track, market * step, cliff * step, shoulder)
  return { ground, point, shoulder, groves, setback }
}

// A vertical projection folds back across flat shelves, then reverses
// on the inland slope. Trace the stone over the crest instead. The mean
// run across the entire profile keeps U aligned through every ledge.
// Smooth the climb over adjacent columns so a local chip in the rock
// cannot shear the entire cliff above it. All distances are in metres.
function unwrap(rows, end) {
  const stride = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const last = rows[0].length - 1
  const rise = new Float32Array(last + 1)
  const repeat = 13
  let along = end
  for (let j = 0; j <= last; j++) {
    if (j) {
      let distance = 0
      for (const row of rows) distance += stride(row[j - 1], row[j])
      along -= distance / rows.length
    }
    for (const row of rows) row[j][3] = along / repeat
    rows[0][j][4] = (rows[0][j][1] + along * 0.055) / repeat
  }
  for (let i = 1; i < rows.length; i++) {
    const previous = rows[i - 1],
      row = rows[i]
    for (let j = 0; j <= last; j++) rise[j] = stride(previous[j], row[j])
    for (let j = 0; j <= last; j++) {
      const length = rise[j] * 0.5 + (rise[max(0, j - 1)] + rise[min(last, j + 1)]) * 0.25
      row[j][4] = previous[j][4] + length / repeat
    }
  }
}

// An elevation projection streaks and doubles back at each overhang.
// Unroll the rock along the actual slope. Keep the last column exactly
// one circumference from the first, even over a deep fissure.
function unwrapStack(rows, repeats, metres) {
  const n = rows[0].length - 1
  for (let j = 0; j <= n; j++) {
    let v = 0.1 * sin((j * tau * 2) / n)
    for (let i = 0; i < rows.length; i++) {
      const p = rows[i][j]
      if (i) {
        const q = rows[i - 1][j]
        v += hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / metres
      }
      p[3] = (j * repeats) / n
      p[4] = v
    }
  }
}

// Continuous beds of exposed rock. Each terrace folds independently into
// the cliff, with longer vertical faults than the shallow limestone seams.
export function limestone(b, track) {
  return finishBuild(limestoneSteps(b, track))
}

export function* limestoneSteps(b, track) {
  const random = randomSource(741)
  const { sheet } = b
  const ledges = []
  for (const [start, end, h] of bands) {
    yield
    const n = ceil((end - start) / 1.65)
    const stacks = [
      [-0.23, 17, 0.26],
      [0.025, 15.8, 0.43],
      [0.13, 17, 0.67],
      [0.23, 17.6, 0.89],
      [0.26, 18.9, 0.61],
      [0.27, 20, 0.48],
      [0.36, 19.8, 0.63],
      [0.51, 20, 0.91],
      [0.59, 21.9, 0.79],
      [0.61, 23.4, 0.52],
      [0.62, 24.8, 0.46],
      [0.69, 24.4, 0.69],
      [0.82, 26, 0.83],
      [0.91, 27.6, 0.92],
      [1, 31, 0.94],
      [1, 34, 0.84],
      [0.94, 38, 0.65],
      [0.38, 42, 0.63],
      [-0.25, 43, 0.34]
    ]
    const rows = stacks.map(() => [])
    for (let i = n; i >= 0; i--) {
      if (i % 24 === 0) yield
      const s = mix(start, end, i / n)
      const side = clamp(min(s - start, end - s) / 22)
      const rise = h * side * (0.85 + 0.185 * wave(s, 0.113) + 0.057 * wave(s, 0.534))
      const slope = h * side * 0.115 * wave(s, 0.096)
      const ledge = abs(wave(s, 0.178)) * 0.9 + 0.33 * cos(s * 0.68)
      for (let j = 0; j < stacks.length; j++) {
        const [t, dark, level] = stacks[j]
        const a = wave(s + t * 3, 0.56)
        const x = max(
          13.5,
          dark + ledge * (1 + t * 1.2) + 0.46 * a + 0.91 * wave(s + 2.2 * t, 0.225) + 0.7 * (random() - 0.5)
        )
        const y = mix(0.55, t * rise + 2.2, side) + 0.28 * a + 0.62 * random() + slope * t
        const p = at(track, s, x + inland(track, s), y + 0.25 * inland(track, s))
        // Dissolved mineral trails darken the joints. Keep the exposed
        // faces brighter than the narrow slots where water collects.
        const runoff = clamp(0.84 * wave(s + t * 2.8, 0.27) + 0.57 * wave(s + t * 6.7, 0.076) + 0.26)
        const tint = runoff > 0.62 ? 0xa8b5b7 : runoff < 0.2 ? 0xd7d4c7 : 0xbebbb1
        const light = level * (0.92 + 0.095 * a + 0.14 * random()) * (1 - 0.32 * runoff)
        rows[j].push([...p, 0, 0, light, tint])
        if ((j === 15 || j === 10 || j === 5) && side > 0.6 && random() < (j === 15 ? 0.95 : 0.57)) {
          const q = at(track, s, x + inland(track, s) - 1.75, y + 0.25 * inland(track, s) - 0.93)
          ledges.push([...q, j === 15, false, s, x + inland(track, s), y + 0.25 * inland(track, s)])
        }
      }
    }
    yield
    unwrap(rows, end)
    sheet(rows, 0xd3d0c5, start === 797 || start === 465 ? 'fault' : 'crag')
  }
  // The Capri arch has a continuous opening. Eroded stacks at either end
  // hide the symmetry of the vault, and wet rock darkens near the water.
  function stack(origin, yaw, rx, rz, h, finish = 'fault', close = false) {
    const f = frame(origin, yaw),
      key = random() * 100
    // Small shelves occupy a few pixels from the racing line. Preserve
    // the same silhouette seam and the dark waterline on all of them.
    const n = close ? 14 : h < 28 ? 22 : 25
    const scale = close ? 9 : 13
    const repeats = max(2, Math.round(((rx + rz) * 2.4) / scale))
    const profile = [
      [0, 1.22, 0.22],
      [0.025, 1.17, 0.41],
      [0.13, 0.96, 0.71],
      [0.2, 1, 0.92],
      [0.43, 0.94, 0.77],
      [0.46, 0.82, 0.65],
      [0.49, 0.79, 0.58],
      [0.71, 0.8, 0.92],
      [0.82, 0.71, 0.87],
      [0.92, 0.59, 0.93],
      [0.986, 0.39, 0.82],
      [1, 0.12, 0.76],
      [0.99, 0, 0.82]
    ]
    const rows = []
    for (const [t, r, l] of profile) {
      const row = []
      for (let i = 0; i <= n; i++) {
        const a = (i * tau) / n
        const g = 0.91 + 0.1 * cos(a * 4 + key) + 0.082 * sin(a * 7 + 0.86 * t) + 0.064 * sin(a * 13 + key)
        const fault = clamp(0.85 * sin(a * 7 + t + key) + 0.73 * cos(a * 3 - t * 0.81) + 0.17)
        const chip = 0.051 * cos(a * 8 - t * 5 + key) + 0.044 * sin(a * 11 + t * 8)
        const w = r * (g + chip - 0.12 * fault * t)
        const crest = close ? 0 : 0.14 * sin(5 * a + key + t) * min(1, r * 4)
        const y =
          h *
          t *
          (0.98 +
            r * 0.191 * cos(a * 3 + key) +
            r * 0.113 * cos(a + key) +
            r * 0.055 * sin(a * 9 + t * 4) +
            crest)
        const p = f(rx * (sin(a) * w + 0.31 * t * cos(key)), y, rz * (cos(a) * w + 0.07 * t))
        p[1] = max(-0.2, p[1])
        // Keep the summit clear. All its columns converge at one point.
        if (!close && t >= 0.82 && r > 0.12 && i % 2 === 0) {
          ledges.push([p[0], p[1] - 1.17, p[2], false, true])
        }
        const tone = p[1] < 1.2 ? 0x829e9f : fault > 0.56 ? 0x83959c : 0xc8d0d6
        row.push([...p, 0, 0, l * (0.91 - 0.26 * fault + chip), tone])
      }
      rows.push(row)
    }
    unwrapStack(rows, repeats, scale)
    sheet(rows, 0xd7dce5, close && h < 9 ? finish : 'islet')
    // Keep the line of breakers tied to the eroded outline at sea level.
    const wash = []
    for (const t of [0, 1]) {
      const row = []
      for (let i = 0; i <= n; i++) {
        const p = rows[0][i]
        const dx = p[0] - origin[0],
          dz = p[2] - origin[2]
        const offset = (t - 0.52) * (5.12 + 0.043 * (rx + rz) + 0.74 * cos((tau * 3 * i) / n + key))
        const factor = 1 + offset / hypot(dx, dz)
        row.push([origin[0] + dx * factor, 0.023, origin[2] + dz * factor, p[3], t])
      }
      wash.push(row)
    }
    sheet(wash, 0xd6fafe, 'surf')
    return f(0.31 * rx * cos(key), 0.937 * h, 0.07 * rz)
  }
  function arch(origin, yaw) {
    const f = frame(origin, yaw)
    const rows = []
    for (let i = 0; i <= 28; i++) {
      const t = i / 28
      const row = []
      const a = Math.PI * t
      const u = cos(a),
        v = sin(a)
      for (let j = 0; j <= 18; j++) {
        const b = (j * tau) / 18
        const k = 1 + 0.12 * wave(t * 5 + cos(b), 4) + 0.09 * wave(cos(b) * 2 + sin(b), 3)
        const r = 21 + cos(b) * 7.31 * k
        const y =
          v * (r * 1.27 + 5.2) + 3.1 * wave(r * 0.11 + 0.7 * t, 4) * (0.54 + 0.38 * cos(b)) + t * 2.5 - 4
        const p = f(
          u * r + 3.1 * v + 2 * sin(b),
          y - 2.5 * wave(t, 0.93),
          10.7 * sin(b) * k + 4.8 * sin(t * 6)
        )
        p[1] = max(-0.2, p[1])
        row.push([...p, (j / 18) * 3, 4.5 * t, 0.58 + 0.36 * cos(b) + 0.13 * sin(b * 4)])
        if (v > 0.74 && cos(b) > 0.89 && random() < 0.55) ledges.push([p[0], p[1] - 0.52, p[2], false, true])
      }
      rows.push(row)
    }
    sheet(rows, 0xd5d7db, 'islet')
    for (const [x, z, w, d, h] of [
      [-35, 1, 15, 10, 21],
      [-25, -2, 11, 15, 36],
      [27, 4, 12, 16, 23],
      [37, 13, 10, 11, 13],
      [47, -11, 8, 6, 8]
    ]) {
      const top = stack(f(x, -1, z), yaw, w, d, h)
      ledges.push([...top, false, true])
    }
  }
  yield
  arch([126, -1, -261], 0.72)
  for (const [p, rx, rz, h] of [
    [[68, -1, -299], 16, 23, 33],
    [[514, -1, -105], 26, 17, 25],
    [[522, -1, -58], 26, 28, 41],
    [[275, -1, 274], 33, 27, 43],
    [[244, -1, 288], 27, 25, 29]
  ]) {
    yield
    const top = stack(p, random() * tau, rx, rz, h)
    ledges.push([...top, false, true])
    for (let k = 0; k < 4; k++) {
      const a = (k * tau) / 4
      stack(
        [p[0] + rx * cos(a), -1, p[2] + rz * sin(a)],
        a,
        rx * 0.47,
        rz * (0.43 + 0.12 * random()),
        h * (0.27 + 0.36 * random()),
        'crag',
        true
      )
    }
  }
  for (let s = 275; s < 1490; s += 8 + random() * 18) {
    yield
    if (quay(s) || track.branch(s)) continue
    const p = at(track, s, -21 - random() * 6)
    const h = p[1]
    p[1] = -1.7
    stack(p, random() * tau, 6 + random() * 2, 6, 3 + h * random() * 0.62, 'fault', true)
  }
  // The headland across from the first jump rises 22 metres out of the
  // sea. A stepped spine of wind-cut limestone breaks up the exposed road
  // foundation at the Tideway outlet. Keep the stacks clear of both lanes.
  for (const [s, distance, width, length, height] of [
    [391, 34, 9, 10, 19],
    [405, 26, 8, 12, 24],
    [417, 24, 8, 11, 23],
    [426, 29, 10, 14, 29],
    [441, 27, 8, 13, 26],
    [452, 25, 8, 11, 24],
    [464, 27, 8, 10, 20],
    [438, 47, 12, 11, 12]
  ]) {
    const p = track.sample(s, -distance)
    const crest = stack([p.x, -1.2, p.z], -p.heading, width, length, height, 'fault', true)
    ledges.push([...crest, false, true])
    // Shorter isolated shelves carry scrub partway up the face.
    if (s === 405 || s === 426 || s === 441) {
      const shelf = track.sample(s - 5, -distance - 6)
      const top = stack([shelf.x, -1.5, shelf.z], -shelf.heading, 6, 8, height * 0.57, 'crag', true)
      ledges.push([...top, false, true])
    }
  }
  return { ledges, stack }
}
