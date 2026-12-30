import { inWorker } from './paint-source.js'
import * as T from 'three'
import { insulaPlot, portico, recess, shopGoods, shopWall } from './insula.js'
import { doorsteps, streetFrame } from './doorsteps.js'
import { roadVisibility } from './road-culling.js'
import { terraces } from './terraces.js'
import { addAugustus } from './rome-augustus.js'
import { aqueductFountains } from './imperial-fountains.js'
import { at, batches, clamp, frame, mix, MID, randomSource } from './lido-batch.js'
import { finishBuild } from './build-steps.js'
import { nursery } from './lido-plants.js'
import { shadows } from './lido-shade.js'
import { seasideMaterials } from './lido-materials.js'
import { shopPeople, shopPlaces } from './rome-shops.js'
import { circusSeats } from './rome-circus.js'
import { monuments, romanFabric, romanSand, romanStone, relief } from './rome-monuments.js'

const { sin, cos, hypot, abs, min, max, floor, PI } = Math
const marble = 0xffefcb,
  brick = 0xb96742,
  gold = 0xffbf50,
  wine = 0x972639
const waterline = 0.24
const river = x => {
  // Round the turn above the aqueduct. Both the river plane and the
  // landscape sample this curve at different intervals.
  const bend = 247 - x
  const arm = bend < -30 ? 0 : bend > 30 ? bend : (bend + 30) ** 2 / 120
  return -243 + 29 * sin(x * 0.017) - arm * 2.3
}
const halfChannel = x => 39 + 4 * cos(x * 0.031)
const bank = (x, z) => abs(z - river(x)) - halfChannel(x)
const podium = (x, z) => hypot((x + 518) / 120, (z + 134) / 130)
const circus = (x, z) => x > -54 && x < 78 && z < 61 && z > -315
const temple = (x, z) => hypot(x - 299, z - 126)
const far = 1260

// A row of shops needs a clear way from the lane to its columns.
// Share the same plots with the planting pass so no cypress or hedge
// sprouts through a paved square. The opposite verge can stay green.
const streets = [
  [336, 512, 1, 2],
  [410, 619, -1, 2],
  [816, 961, 1, 2],
  [1240, 1410, 1, 3],
  [1470, 1610, 1, 2],
  [2550, 2670, -1, 3],
  [2564, 2660, 1, 2],
  [2788, 2868, 1, 3],
  [3120, 3380, -1, 3],
  [3200, 3344, 1, 2],
  [4560, 4665, -1, 1],
  [4890, 5070, 1, 2],
  [4960, 5120, -1, 2],
  [5390, 5625, -1, 2],
  [5500, 5570, 1, 2],
  [5670, 5875, 1, 3],
  [5760, 6005, -1, 3],
  [5926, 6028, 1, 2]
]
function paved(s, side) {
  return (
    s < 325 ||
    s > 6007 ||
    (s > 1708 && s < 1774) ||
    (s > 2705 && s < 2793) ||
    (s > 3908 && s < 4236) ||
    (side > 0 && s > 3397 && s < 3435) ||
    streets.some(([a, c, edge]) => side === edge && s >= a - 11 && s <= c + 10)
  )
}

// The aqueduct crosses the valley, so only the lower road can affect
// local terrain. Keep both cut elevations in the clearance field.
function survey(track) {
  const cells = new Map()
  const index = (x, z) => floor(x / 60) + 128 * floor(z / 60)
  function add(s, route) {
    const p = track.sample(s, 0, route)
    p.radius = route ? 4 : 9
    const k = index(p.x, p.z)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const cell = k + i + 128 * j
        if (!cells.has(cell)) cells.set(cell, [])
        cells.get(cell).push(p)
      }
  }
  for (let s = 0; s < track.length; s += 5) if (s < 1810 || s > 2510) add(s, 0)
  for (const c of track.cuts) for (let s = c.start; s < c.end; s += 4) add(s, c.route)
  return (x, z) => {
    let grade = 0,
      d = 100,
      ceiling = 500
    const nearby = cells.get(index(x, z))
    if (nearby)
      for (const p of nearby) {
        const dx = x - p.x,
          dz = z - p.z
        if (dx * dx + dz * dz > 3600) continue
        const gap = Math.sqrt(dx * dx + dz * dz) - p.radius
        if (gap < d) {
          d = gap
          grade = p.y
        }
        ceiling = min(ceiling, p.y - 2.6 + max(0, gap - 10) * 1.05)
      }
    return { grade, d, ceiling }
  }
}

// One landscape for terraces, olive groves and the valley cut by the Tiber.
// Preserve the signed slope under the river. Clamping the bed at zero
// made the waterline trace entire 8 or 10 metre cells on a bend.
export function* campagna(group, b, track, software) {
  const inspect = survey(track)
  const step = software ? 10 : 8
  const size = 2400 / step
  const data = new Float32Array((size + 1) * (size + 1))
  const key = (i, j) => i + (size + 1) * j
  for (let j = 0; j <= size; j++) {
    const z = j * step - 1200
    for (let i = 0; i <= size; i++) {
      const x = i * step - 1200
      const { grade, d, ceiling } = inspect(x, z)
      const rolling = sin(0.014 * x + 0.31 * sin(z * 0.082)) + cos(0.025 * z + 0.64 * cos(x * 0.07))
      const hill = Math.exp(-(((x - 312) / 272) ** 2 + ((z - 246) / 189) ** 2))
      const rim = clamp((hypot(x, z * 1.21) - 692) / 321)
      const folds = sin(x * 0.098 + 1.7 * sin(z * 0.067)) + cos(z * 0.13 - x * 0.071)
      const highland = 49 + 14 * rolling + 3.3 * folds + 17 * sin(z * 0.012 - x * 0.008)
      const base = 17 + rolling * 6.6 + hill * 60 + rim * highland
      let y = mix(grade - 2.2, base, clamp((d - 7) / 49))
      y = mix(18, y, clamp((podium(x, z) - 1) * 4))
      y = mix(10.7, y, clamp((hypot(x - 490, z + 424) - 51) / 32))
      // Keep the summit level beneath the temple. The shoulders spread
      // along the existing folds instead of outlining a circular cone.
      const distance = temple(x, z)
      if (distance < 114) {
        const spur = 49 + 9 * sin(z * 0.038 + x * 0.022) + 6 * folds
        const t = clamp((distance - 42) / spur)
        y = mix(76.7, y, t * t * (3 - 2 * t))
      }
      if (circus(x, z)) y = 11.35
      if (!circus(x, z) || x < 16) y = min(ceiling, y)
      const shore = bank(x, z)
      data[key(i, j)] = min(max(0, y), shore * 0.5)
    }
    if (j % 6 === 0) yield
  }
  function ground(x, z) {
    const u = (x + 1200) / step,
      v = (z + 1200) / step
    const i = floor(u),
      j = floor(v),
      a = u - i,
      c = v - j
    const k = key(i, j)
    // sheet emits the far row first. Its diagonal joins (0,1) to (1,0).
    return (
      data[k] * max(0, 1 - a - c) +
      data[k + 1] * min(a, 1 - c) +
      data[k + size + 1] * min(c, 1 - a) +
      data[k + size + 2] * max(0, a + c - 1)
    )
  }
  for (let j = 0; j < size; j += 10) {
    for (let i = 0; i < size; i += 10) {
      if (i && i % 60 === 0) yield
      const rows = []
      for (let v = j; v <= j + 10; v++) {
        const z = v * step - 1200,
          row = []
        for (let u = i; u <= i + 10; u++) {
          const x = u * step - 1200,
            y = data[key(u, v)]
          const crop = sin(x * 0.068 + z * 0.012) + cos(z * 0.102)
          const margin = bank(x, z)
          const grass = crop > 0.45 ? 0xe8dfc0 : crop < -0.57 ? 0x92ad76 : 0xb8c693
          const colour = margin < 3 ? 0xb5986b : margin < 10 ? 0xdfbf8c : grass
          // Broken bands of darker scrub follow folds on the upper hills.
          const fold = sin(x * 0.053 + 0.115 * y) + cos(z * 0.046 + 0.63 * sin(x * 0.11))
          const scrub = clamp((y - 27) / 31) * clamp(0.48 + 0.52 * fold)
          const value = 0.93 + 0.12 * sin(x * 0.76 + z * 0.44) - 0.48 * scrub
          row.push([x, y, z, x / 19, z / 19, value, scrub > 0.65 ? 0x778358 : colour])
        }
        rows.push(row)
      }
      // Split rows at the waterline to skip the submerged riverbed.
      for (let v = 0; v < 10; v++) {
        const a = rows[v],
          c = rows[v + 1]
        let first = 0
        for (let u = 0; u <= 10; u++) {
          if (u === 10 || max(a[u][1], a[u + 1][1], c[u][1], c[u + 1][1]) <= waterline) {
            if (u > first) b.sheet([c.slice(first, u + 1), a.slice(first, u + 1)], 0xffffff, 'grass', far)
            first = u + 1
          }
        }
      }
    }
    yield
  }
  const visibility = roadVisibility(Infinity, group.userData.deckOcclusion)
  const soil = yield* terraces(group, track, software, {
    visibility,
    ground,
    turf: b.materials.grass,
    spans: [
      [0, 1820],
      [2530, 2880],
      [3080, track.length]
    ],
    town: paved
  })
  return { ground: soil, inspect, visibility }
}

// The road occupies the crown. Two real hollow arcades span the valley,
// including a widened central arch for the Circus straight below.
function* aqueduct(b, track) {
  const { face, box } = b
  aqueductFountains(b, track)
  yield
  function span(a, c, lower, upper, inset, w) {
    const r = (c - a) / 2 - w
    const rise = min(upper - lower - 2.4, r)
    const steps = rise > 10 ? 24 : 14
    const y = upper - rise - 2.1
    const arch = (i, offset, extra = 0) => {
      const angle = (i / steps) * PI
      const s = (a + c) / 2 - (r + extra) * cos(angle)
      return at(track, s, offset, y + (rise + extra) * sin(angle))
    }
    const left = -inset,
      right = inset
    for (let i = 0; i < steps; i++) {
      const k = i + 1
      face(
        [arch(i, left), arch(k, left), arch(k, right), arch(i, right)],
        0xab7557,
        'ashlar',
        null,
        0.64,
        0.59,
        far
      )
      for (const side of [-1, 1]) {
        const x = side * inset
        const p = arch(i, x),
          q = arch(k, x)
        const top = j => at(track, (a + c) / 2 - r * cos((j * PI) / steps), x, upper)
        face([p, q, top(k), top(i)], 0xe9b07d, 'masonry', null, 0.73, 1, far)
        const rim = side * (inset + 0.18)
        face(
          [arch(i, rim), arch(k, rim), arch(k, rim, 1.12), arch(i, rim, 1.12)],
          i % 2 ? marble : 0xebc393,
          'ashlar',
          null,
          0.83,
          1,
          far
        )
      }
    }
  }
  const stations = []
  for (let s = 2070; s >= 1820; s -= 25) stations.unshift(s)
  stations.push(2091, 2127)
  for (let s = 2152; s <= 2277; s += 25) stations.push(s)
  stations.push(2305)
  for (const [i, s] of stations.entries()) {
    const p = track.sample(s)
    const h = p.y - 1.1
    if (s === 2091 || s === 2127) {
      for (const up of [0.42, 2.6, 8.8, 12.1]) {
        const y = 12 + up
        box([p.x, y, p.z], 19.7, 0.65, 5.1, marble, p.heading, 'ashlar')
        box([p.x, y + 0.43, p.z], 19.1, 0.22, 4.8, brick, p.heading)
      }
    }
    // Buttresses widen at the foundation. Conceal the joints between
    // the facing and structural core with overlapping courses.
    const local = frame([p.x, 0, p.z], p.heading)
    const base = 11.05
    for (const side of [-1, 1]) {
      const faceZ = side * 2.14
      for (const sign of [-1, 1]) {
        const x = sign * 8.21
        box(local(x, h * 0.5, faceZ), 1.64, h - 3, 0.78, 0xc99572, p.heading, 'ashlar', far)
        box(local(x, h - 2.26, faceZ), 1.89, 0.64, 1.04, marble, p.heading, 'ashlar', far)
      }
      if (s === 2091 || s === 2127) {
        const panels = (x, y, z) => local(x, y, z * side)
        // The corners facing the Circus have a recessed rust-red
        // terracotta band and progressively darker lower courses.
        for (const x of [-6, 0, 6]) {
          box(panels(x, base + 4.64, 2.14), 5.8, 6.51, 0.27, 0xb67851, p.heading, 'masonry')
          box(panels(x, base + 4.72, 2.36), 5.14, 5.77, 0.28, 0xe8c99b, p.heading, 'ashlar')
        }
        relief(
          b,
          [
            panels(-9.05, base + 10.65, 2.24),
            panels(9.05, base + 10.65, 2.24),
            panels(9.05, base + 12.49, 2.24),
            panels(-9.05, base + 12.49, 2.24)
          ],
          1,
          10
        )
        box(panels(0, base, 2.26), 18.31, 3.43, 0.72, 0xa36f53, p.heading, 'masonry')
      }
      const x = 9.6 * side
      for (const z of [-1.38, 0, 1.38]) {
        box(local(x, h - 3.72, z), 1.28, 0.87, 0.86, 0xc88d67, p.heading, 'ashlar', 230)
        box(local(x + side * 0.31, h - 3.07, z), 1.2, 0.51, 1.01, marble, p.heading, 'ashlar', 230)
      }
    }
    const full = s > 1870 && s < 2280
    const w = 4.2
    for (const [level, depth, cap] of [
      [h / 2 - 1, h + 2, 0],
      [h - 14.4, 1.5, 1.1],
      [h - 15.3, 0.33, 1.44],
      [h - 2, 2, 0.5]
    ]) {
      box([p.x, level, p.z], 18 + cap, depth, w + cap, cap ? marble : 0xe6a574, p.heading, 'ashlar', far)
    }
    if (i) {
      const a = stations[i - 1]
      span(a, s, -16, -1.04, 8.86, 2.04)
      if (full) span(a, s, -41, -15, 9.04, 2.04)
    }
    yield
  }
  for (let s = 1820; s < 2305; s += 5) {
    for (const side of [-1, 1]) {
      const x = side * 9.15
      const p = (a, y) => at(track, s + a, x, y)
      face([p(0, -2.3), p(5, -2.3), p(5, -0.93), p(0, -0.93)], marble, 'ashlar', null, 0.63, 1, far)
      if (s % 10 !== 0) continue
      const f = track.sample(s, x)
      const yaw = f.heading
      const panel = frame(at(track, s, x + side * 0.66), yaw)
      const edge = (y, z) => panel(-side * 0.396, y, z)
      relief(b, [edge(0.38, -0.32), edge(0.38, 0.32), edge(1.27, 0.32), edge(1.27, -0.32)], 0, 1)
      if (s % 30 === 0) {
        b.beam(panel(0, 1.8), panel(0, 2.22), 0.28, 0.22, 0xb78344, 10, 'pearl', MID)
        b.beam(panel(0, 2.22), panel(0, 2.47), 0.24, 0.01, gold, 10, 'pearl', MID)
      }
      for (const [up, h, w, paint] of [
        [0.67, 1.75, 0.74, marble],
        [1.61, 0.24, 0.96, gold],
        [1.82, 0.19, 0.74, marble]
      ])
        box(at(track, s, x + side * 0.66, up), w, h, w, paint, yaw, 'ashlar', MID)
    }
  }
  yield
}

// Pale stone around the opening, darker brick above it, as at the
// Ponte Fabricio. The road drops up to 3 m in a bay. Keep the springs
// level and take up that fall in the wall above each arch.
function tiberVault({ sheet }, track, centre) {
  const crown = track.sample(centre).y - 3.9
  const rise = min(8, crown - 1.15)
  const steps = rise < 5 ? 8 : 10
  const soffit = []
  for (const x of [-8.76, 8.76]) {
    const inner = [],
      outer = [],
      wall = [],
      barrel = []
    for (let i = 0; i <= steps; i++) {
      const angle = (PI * i) / steps
      // Follow the turn through the width of the ring. The first and
      // last blocks tuck into the pier even on the outside of the bend.
      const s = centre - 8.4 * cos(angle)
      const t = centre - 9.46 * cos(angle)
      const p = track.sample(s, x)
      const q = track.sample(t, x)
      const y = crown - rise * (1 - sin(angle))
      const h = y + 1.06 * sin(angle)
      barrel.push([p.x, y, p.z, x / 3, s / 3])
      inner.push([p.x, y, p.z, s / 3, y / 3, 0.84])
      outer.push([q.x, h, q.z, t / 3, h / 3])
      wall.push([q.x, q.y - 1.73, q.z, t / 3, (q.y - 1.73) / 3, 0.67])
    }
    soffit.push(barrel)
    sheet(x < 0 ? [outer, inner] : [inner, outer], marble, 'ashlar', far)
    sheet(x < 0 ? [wall, outer] : [outer, wall], 0xd69f76, 'ashlar', far)
  }
  sheet(soffit, 0x825d46, 'ashlar', far)
}

// A stone roadbed follows the landing ramp and crosses both banks.
export function* causeways(b, track) {
  let previous = -Infinity
  for (let s = 0; s < track.length; s += 4) {
    if (s >= 1820 && s < 2324) continue
    if (s % 200 === 0) yield
    for (const route of [0, ...(track.branch(s) ? [track.branch(s).route] : [])]) {
      const bridge = (s >= 2324 && s <= 2524) || (s >= 2884 && s <= 3064)
      const end = s === 2524 || s === 3064
      // The upper crossing lands 21 m above the bank. Carry its retaining
      // walls into the slope until the usual 9 m foundation reaches soil.
      const depth = bridge && !end ? 2.7 : s >= 2524 && s < 2540 ? 23 : 9
      const bed = bridge ? [] : null
      for (const sign of [-1, 1]) {
        const x = sign * (route ? 3.5 : track.edge(s, sign) + 0.2)
        const edge = (ds, y) => at(track, s + ds, x, y, route)
        const a = edge(0, -depth),
          c = edge(4, -depth)
        b.face([a, c, edge(4, -0.87), edge(0, -0.87)], 0xdac3a0, 'ashlar', null, 0.41, 1, far)
        if (bridge) {
          const other = end ? edge(0, -2.7) : c
          bed.push(sign < 0 ? a : other, sign < 0 ? other : a)
        }
      }
      if (!bridge) continue
      b.face(bed, 0x936a52, 'ashlar', null, 0.6, 0.6, far)
      if (s % 20 === 4) {
        const p = track.sample(s)
        b.box([p.x, p.y / 2 - 2, p.z], 17.8, p.y, 4, 0xdcae88, p.heading, 'ashlar', far)
        if (bank(p.x, p.z) < 3) b.box([p.x, 0, p.z], 18.8, 2.4, 5, 0x977c5c, p.heading, 'ashlar', far)
        // Grade and curvature lift the uphill corner by up to 0.52 m.
        // Bed the level cap 0.57 m into the 1.17 m deck at its centre.
        b.box(at(track, s, 0, -1.75), 18.3, 2.3, 6.1, 0xe7bd93, p.heading, 'ashlar', far)
        if (s - previous === 20) tiberVault(b, track, s - 10)
        previous = s
        yield
      }
    }
  }
}

// Ostia's insulae have shallow relieving arches over deep windows.
// Build each recess into the wall so the returning jamb
// remains visible from the steep angle of the chase camera.
function insulaWall(b, p, w, levels, stucco, detailed, style, balcony, plot, end = 0) {
  const bays = floor(w * (end ? 0.48 : 0.58) + style() * 0.95)
  const pitch = (2 * w) / bays
  const timber = [0x734533, 0x87482e, 0x674838, 0x774022][floor(style() * 4)]
  const wood = plot?.wood ?? timber
  const finish = plot?.finish ?? 'masonry'
  const phase = style()
  const arches = style() < 0.66
  function panel(x, right, y, top, dye, bottom, light) {
    b.face(
      [p(x, y), p(right, y), p(right, top), p(x, top)],
      dye,
      finish,
      [phase + x * 0.28, y * 0.63, phase + right * 0.28, top * 0.63],
      bottom,
      light
    )
  }
  for (let k = detailed ? 1 : 0; k < levels.length - 1; k++) {
    const y = levels[k],
      top = levels[k + 1]
    const sill = y + (k && !(balcony && k === 1) ? 1.06 : 0.21)
    const head = top - (k ? 1.02 : 0.78)
    const r = k ? 0.46 + style() * 0.28 : pitch * 0.32
    const tone = k ? stucco : (plot?.shop ?? 0xf9bc87)
    const surface = 0.82 + style() * 0.21
    if (k) panel(-w, w, y, sill, tone, 0.83, 0.96)
    panel(-w, w, head, top, tone, surface, k + 2 === levels.length ? 0.41 : 0.92)
    let left = -w
    for (let j = 0; j < bays; j++) {
      const x = -w + (j + 0.5) * pitch
      const edge = x - r
      panel(left, edge, sill, head, tone, k ? 0.87 : 0.49, surface)
      left = x + r
      const closed = k && style() < 0.27
      recess(b, p, edge, left, sill, head, detailed ? 0.49 : 0, tone, finish, closed ? 0xa0704a : 0x543c2b)
      if (!detailed) continue
      const sillEdge = r + 0.16
      b.face(
        [
          p(x - sillEdge, sill - 0.12, 0.14),
          p(x + sillEdge, sill - 0.12, 0.14),
          p(x + sillEdge, sill, 0.14),
          p(x - sillEdge, sill, 0.14)
        ],
        0xe1b997,
        'trim',
        null,
        0.53,
        1,
        MID
      )
      if (arches) {
        const rows = []
        for (let i = -3; i <= 3; i++) {
          const t = i / 3
          const y = head + 0.36 * (1 - t * t)
          rows.push([
            [...p(x + t * (r + 0.21), y, 0.05), t, 0, 0.44],
            [...p(x + t * (r + 0.33), y + 0.22, 0.07), t, 0.65, 1]
          ])
        }
        b.sheet(rows, 0xe39968, 'ashlar', MID)
      }
      for (const sign of [-1, 1]) {
        const u = x + sign * r
        const angle = closed ? PI : 0.19 + style() ** 2 * 1.89
        const end = u + sign * r * cos(angle),
          z = r * sin(angle) + 0.08
        const point = (t, y, offset = 0) => p(mix(u, end, t), y, mix(0.08, z, t) + offset)
        const plank = (a, h, dye, offset) =>
          b.face(
            [point(0, a, offset), point(1, a, offset), point(1, h, offset), point(0, h, offset)],
            dye,
            'trim',
            null,
            0.94,
            0.61,
            MID
          )
        plank(sill, head, wood, 0)
        for (const h of [sill + 0.21, head - 0.35]) plank(h, h + 0.11, 0x492b1f, 0.034)
      }
    }
    panel(left, w, sill, head, tone, 0.79, surface)
  }
}

// The shop colonnade can carry a first-floor gallery instead of a
// pitched roof. Timber balusters sit behind the projecting fascia.
function gallery(b, f, yaw, w, d) {
  const front = d + 3.3
  const timber = 0x77432a
  b.box(f(0, 3.45, d + 1.8), 2 * w + 0.97, 0.53, 3.67, 0xddae85, yaw, 'ashlar')
  function rail(x1, z1, x2, z2, n) {
    b.beam(f(x1, 4.91, z1), f(x2, 4.91, z2), 0.11, 0.11, timber, 5, 'trim', MID)
    // The long rail already supplies the corner posts.
    const posts = z1 === z2 ? n + 1 : n
    for (let i = 0; i < posts; i++) {
      const x = mix(x1, x2, i / n)
      const z = mix(z1, z2, i / n)
      const r = i % 4 ? 0.048 : 0.113
      b.beam(f(x, 3.67, z), f(x, 4.91, z), r, r, timber, 4, 'trim', MID)
    }
  }
  rail(-w, front, w, front, 24)
  for (const side of [-1, 1]) rail(w * side, d, w * side, front, 6)
}

function shopShade(b, f, x, z, w, fabric, style) {
  const reach = 0.49 + style() * 1.05
  const height = 2.84 - reach * 0.26
  const stripe = style() < 0.53
  const coords = (i, h, d, light) => [...f(x + (i * w) / 4, h, z + d), 0, 0, light]
  const cloth = []
  for (let i = -4; i <= 4; i++) {
    const sag = 1 - (i / 4) ** 2
    const k = stripe && i % 2 ? 0.58 : 1
    cloth.push([
      coords(i, 3.16, 0.26, 0.51 * k),
      coords(i, (3.16 + height) / 2 - 0.12 * sag, (reach + 0.26) / 2, 0.78 * k),
      coords(i, height, reach, k),
      coords(i, height - 0.17 - 0.07 * (i % 2 === 0), reach + 0.02, 0.46 * k)
    ])
  }
  b.sheet(cloth, fabric, 'canvas')
  for (const sign of [-1, 1]) {
    const p = x + sign * w
    b.beam(f(p, 3.16, z + 0.22), f(p, height, z + reach), 0.053, 0.043, 0x6a472d, 4, 'trim', MID)
  }
}

// Limewashed insulae and courtyard farms. The street-facing shop bay
// sits behind a tiled loggia; the roof ridges run along the street.
function villa(b, center, yaw, rng, floors, plot, soil) {
  const detailed = !!plot
  const finish = plot?.finish ?? 'masonry'
  const { box, face, beam } = b
  const w = 5.8 + 3 * rng(),
    d = 4.1 + rng() * 2
  const f = streetFrame(center, yaw, soil, w + 0.5, d + 3.915, 0.1)
  const style = randomSource(1 + floor(abs(center[0] * 77 + center[2] * 4562)))
  const rise = 3.28 + style() * 0.67
  const profile = style()
  if (floors > 2 && profile < 0.25) floors--
  const levels = Array.from({ length: floors + 1 }, (_, k) => (k ? 3.71 + (k - 1) * rise : 0))
  const h = levels[floors]
  const roofHeight = 1.41 + style() * 1.34
  const ridge = w - 3.7 * style()
  const terrace = profile > 0.69
  const covered = detailed && plot.porch !== 'court' && plot.porch !== 'shed'
  const balcony = covered && floors > 1 && (profile * 4) % 1 < 0.51
  const base = [0xffd49f, 0xf5e3b8, 0xe29969, 0xebc78c, 0xffedae][floor(5 * rng())]
  const stucco = plot?.wall ?? base
  const roof = rng() > 0.5 ? 0xfba791 : 0xffe5be
  box(f(0, -4), 2 * w, 8, 2 * d, base, yaw, 'masonry')
  box(f(0, -1.9), 2 * w + 0.57, 4.27, 2 * d + 0.48, 0xe1c99e, yaw, 'ashlar')
  box(f(0, h - 0.13), 2 * w + 0.42, 0.27, 2 * d + 0.36, 0xd4a682, yaw, 'ashlar')
  for (const side of [-1, 1]) {
    if (terrace) {
      box(f(0, h + 0.4, d * side), 2 * w + 0.34, 0.82, 0.38, stucco, yaw, finish)
      box(f(w * side, h + 0.4), 0.38, 0.82, 2 * d, stucco, yaw, finish)
    } else {
      const low = side * (d + 0.57)
      face(
        [f(-w - 0.4, h, low), f(w + 0.4, h, low), f(ridge, h + roofHeight), f(-ridge, h + roofHeight)],
        roof,
        'roof',
        [0, 0, w / 2, d / 3],
        0.8,
        1
      )
      face(
        [
          f(side * (w + 0.4), h, -d - 0.57),
          f(side * (w + 0.4), h, d + 0.57),
          f(side * ridge, h + roofHeight)
        ],
        roof,
        'roof',
        [0, 0, d / 2, 0, d / 4, 1]
      )
    }
    if (detailed) {
      const end = (z, y, x = 0) => f(side * (w + x), y, z)
      shopWall(b, end, d, plot, soil, side)
      insulaWall(b, end, d, levels, stucco, true, randomSource(plot.seed + 4712 * side), false, plot, side)
    } else {
      face(
        [f(side * w, 0, -d), f(side * w, 0, d), f(side * w, h, d), f(side * w, h, -d)],
        stucco,
        finish,
        [0, 0, 0.56 * d, h * 0.61],
        0.63,
        0.97
      )
    }
    const wall = (x, y, z = 0) => f(x, y, side * (d + z))
    if (detailed && side === 1) shopWall(b, wall, w, plot, soil)
    insulaWall(b, wall, w, levels, stucco, detailed && side === 1, style, balcony && side === 1, plot)
  }
  // A stair head and a shaded roof terrace break up the silhouette of
  // taller insulae. The set-back room also reads from the valley below.
  if (terrace) {
    const x = (style() - 0.5) * w
    box(f(x, h + 1.46, -1), 5.6, 2.94, 4.8, stucco, yaw, finish)
    box(f(x, h + 2.97, -1), 6.2, 0.34, 5.5, roof, yaw, 'roof')
    face(
      [f(x - 0.6, h, 1.41), f(x + 0.6, h, 1.41), f(x + 0.6, h + 2.24, 1.41), f(x - 0.6, h + 2.24, 1.41)],
      0x43352e
    )
    if (detailed) {
      for (let i = -1; i <= 1; i++) {
        const u = i * 2.71 + x
        beam(f(u, h, d - 0.42), f(u, h + 2.62, d - 0.42), 0.077, 0.066, 0x63452f)
      }
      face(
        [
          f(x - 2.79, h + 2.62, d - 0.47),
          f(x + 2.79, h + 2.62, d - 0.47),
          f(x + 2.79, h + 2.94, 1.5),
          f(x - 2.79, h + 2.94, 1.5)
        ],
        0xe5ba82,
        'canvas'
      )
    }
  } else if (detailed) {
    beam(f(-ridge, h + roofHeight), f(ridge, h + roofHeight), 0.15, 0.15, 0xc47754, 6, 'roof')
    for (const side of [-1, 1]) {
      beam(f(side * ridge, h + roofHeight), f(side * (w + 0.4), h, d + 0.57), 0.13, 0.13, 0xc47754, 6, 'roof')
    }
  }
  if (!detailed) return
  if (floors > 1 && !balcony)
    relief(
      b,
      [f(-w, 3.78, d + 0.12), f(w, 3.78, d + 0.12), f(w, 4.28, d + 0.12), f(-w, 4.28, d + 0.12)],
      floors % 3,
      Math.round(4 * w),
      0xebd1af,
      MID
    )
  const front = d + 3.15
  box(f(0, -1.94, d + 1.81), 2 * w + 1, 4.08, 4.21, marble, yaw, 'ashlar')
  portico(b, f, yaw, w, d, plot, roof, balcony)
  if (balcony) gallery(b, f, yaw, w, d)
  shopGoods(b, f, yaw, w, front, plot)
  // Vines run along the sloping eaves and drape over the end columns.
  // Keep their much finer leaves and flowers in the existing near atlas.
  const plant = randomSource(1 + floor(abs(center[0] * 715 + center[2] * 191)))
  if (covered && plot.trade !== 'fuller' && (plant() < 0.65 || center[2] < -400)) {
    const end = plant() < 0.5 ? -1 : 1
    for (let j = 0; j < 14; j++) {
      const x = end * (w - j * 0.56)
      const drop = 1.14 + plant() * 1.12 + 0.86 * cos(j * 0.61)
      const r = 0.63 + plant() * 0.51
      const color = j % 4 ? 0xffb5ff : 0xd5c6ad
      const y = 3.62 + 0.33 * plant()
      const z = front + 0.62 + 0.29 * plant()
      const uv = j % 4 ? [0.003, 0.006, 0.247, 0.241] : [0.003, 0.514, 0.244, 0.748]
      face(
        [
          f(x - r, y - drop, z + 0.39),
          f(x + r, y - drop, z + 0.24),
          f(x + r, y, z - 0.48),
          f(x - r, y, z - 0.59)
        ],
        color,
        'leaf',
        uv,
        0.62,
        0.97,
        MID
      )
      face(
        [
          f(x - r, y - 1.31, z),
          f(x + r, y - 1.29, z),
          f(x + r, y + 0.17, z - 1.61),
          f(x - r, y + 0.27, z - 1.9)
        ],
        0xc6d59a,
        'leaf',
        [0.001, 0.508, 0.247, 0.749],
        0.59,
        1,
        MID
      )
    }
  }
  // Keep two settlement draws per landing even for a bare court.
  // Shape the awnings from a separate local stream.
  const fabric = rng() < 0.53 ? wine : 0xb68e31
  const cloth = randomSource(plot.seed)
  const spans = plot.porch === 'columns' ? 5 : plot.trade === 'tavern' ? 3 : 0
  for (let i = -2; i <= 2; i++) {
    const shaded = rng() > 0.28
    const stocked = rng() < 0.7
    if (shaded && abs(i) < spans / 2) {
      const width = w / spans
      shopShade(b, f, 2 * i * width, front, width * 0.93, cloth() < 0.31 ? 0xe4c996 : fabric, cloth)
    }
    if (!i || (abs(i) === 2 && !stocked))
      doorsteps(b, soil, f, i * w * 0.4, 0.1, d + 3.915, min(2.4, w * 0.3), 2.04)
  }
  return { f, w, front, yaw, plot }
}

function reserved(x, z, size) {
  return (
    circus(x, z) ||
    temple(x, z) < 45 + size ||
    podium(x, z) < 1.04 + size / 105 ||
    bank(x, z) < size + 5 ||
    (x > -312 - size && x < 315 + size && abs(z + 161) < 39 + size)
  )
}

function* settlements(b, track, land, software) {
  const { inspect, ground } = land
  const rng = randomSource(37329)
  const shops = []
  // Every density check is at most 24 m. Index houses once for the
  // settlement pass and reuse the same footprint test for the groves.
  const blocks = new Map()
  const cell = (x, z) => floor(x / 24) + 256 * floor(z / 24)
  function reserve(point) {
    const key = cell(point.x, point.z)
    if (!blocks.has(key)) blocks.set(key, [])
    blocks.get(key).push(point)
  }
  function crowded(x, z, distance) {
    const key = cell(x, z)
    for (let j = -1; j <= 1; j++)
      for (let i = -1; i <= 1; i++) {
        const nearby = blocks.get(key + i + 256 * j)
        if (nearby)
          for (const p of nearby) if ((x - p.x) ** 2 + (z - p.z) ** 2 < distance * distance) return true
      }
    return false
  }
  for (const [a, c, sign, levels] of streets) {
    for (let s = a, lot = 0; s < c; s += 21 + rng() * 6, lot++) {
      const setback = 22.5 + rng() * 4
      const p = track.sample(s, sign * setback)
      if (reserved(p.x, p.z, 11) || inspect(p.x, p.z).d < 11) continue
      ground.shade(p.x, p.z, 13.4, 0.72)
      const plot = insulaPlot(a, lot, sign, s)
      const floors = levels + floor(rng() * 1.52)
      const porch = villa(b, [p.x, p.y, p.z], p.heading + (sign * PI) / 2, rng, floors, plot, ground)
      shops.push({ ...porch, station: s, span: porch.w / (setback - porch.front) })
      reserve(p)
      yield
    }
    yield
  }
  for (let j = 0; j < (software ? 390 : 680); j++) {
    if (j % 12 === 0) yield
    const x = 1430 * (rng() - 0.5),
      z = (rng() - 0.5) * 1010
    if (reserved(x, z, 24) || inspect(x, z).d < 46 || (x < -285 && z < 0 && z > -298)) continue
    if (crowded(x, z, 24)) continue
    const y = ground(x, z)
    if (abs(y - ground(x + 9, z + 9)) > 5) continue
    villa(b, [x, y + 0.26, z], (rng() - 0.5) * 0.37, rng, 1 + floor(3 * rng()))
    reserve({ x, z })
  }
  return { crowded, places: shopPlaces(b, shops) }
}

// Carry the bark grain through each fork. Project the previous ring's
// first radius onto the next cross section to avoid twisting at bends.
// Shared rings also let the batch smooth normals through the elbow.
function limb(b, path, widths, sides, tint) {
  const axis = new T.Vector3()
  const across = new T.Vector3(1, 0, 0)
  const around = new T.Vector3()
  const points = []
  const radii = []
  // Round just the two exposed elbows. Preserve the attachment at both ends.
  for (let i = 0; i < path.length; i++) {
    const point = new T.Vector3(...path[i])
    if (sides === 5 && i && i + 1 < path.length) {
      for (const j of [i - 1, i + 1]) {
        points.push(point.clone().lerp(new T.Vector3(...path[j]), 0.21))
        radii.push(mix(widths[i], widths[j], 0.21))
      }
    } else {
      points.push(point)
      radii.push(widths[i])
    }
  }
  const rows = []
  let v = 0
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    const prev = points[i - 1] || p
    const next = points[i + 1] || p
    axis.subVectors(next, prev).normalize()
    if (i === 0 && abs(axis.x) > 0.9) across.set(0, 0, 1)
    across.projectOnPlane(axis).normalize()
    around.crossVectors(axis, across)
    v += p.distanceTo(prev) / 2.6
    const row = []
    for (let j = 0; j <= sides; j++) {
      const u = j / sides
      const a = u * 2 * PI
      const width = radii[i] * (1 + 0.07 * sin(3 * a + i * 0.5))
      const x = width * cos(a),
        z = width * sin(a)
      row.push([
        p.x + x * across.x + z * around.x,
        p.y + x * across.y + z * around.y,
        p.z + x * across.z + z * around.z,
        u,
        v,
        i === 0 ? 0.51 : 0.88
      ])
    }
    rows.push(row)
  }
  b.sheet(rows, tint, 'bark')
}

function* templeGardens(b, track, land, crowded) {
  const p = track.sample(4100, 65)
  const yaw = p.heading + PI / 2
  const f = frame([p.x, 78, p.z], yaw)
  const { foliage } = nursery(b, track, 8614)
  const rng = randomSource(4076)
  // A low retaining course turns the corners below the temple podium.
  // Leave the paved forecourt and the procession in front of it open.
  const wall = (u, v, w, d) => {
    b.box(f(u, -7.2, v), w, 13.8, d, 0xbf956d, yaw, 'ashlar', far)
    b.box(f(u, -0.29, v), w + 0.38, 0.38, d + 0.38, marble, yaw, 'ashlar', far)
  }
  wall(0, -33, 65, 6)
  for (const side of [-1, 1]) {
    wall(side * 30, 0, 5, 59.24)
    for (const [u, v, height] of [
      [38, -28, 18],
      [36, -17, 13],
      [39, 19, 15],
      [36, 24, 11]
    ]) {
      const [x, , z] = f(side * u, 0, v + side * rng() * 5)
      const h = height + 3 * rng()
      foliage([x, land.ground(x, z) - 0.7, z], h * 0.123, h, 3, 3, 0.84, far)
    }
    for (let i = 0; i < 35; i++) {
      const [x, , z] = f(side * (30 + 5 * rng()), 0, 29 + 24 * rng())
      const h = 2.6 + rng() * 4.8
      foliage([x, land.ground(x, z) - 0.43, z], h * 0.68, h, i % 3 ? 2 : 4, 3, 0.67)
    }
    yield
  }
  // Keep broken bands of holm oak visible on the far face of the hill
  // from the river crossing, past the normal roadside foliage cutoff.
  for (let i = 0; i < 78; i++) {
    if (i % 12 === 0) yield
    const a = -1.92 + rng() * 3.84
    const r = 45 + 42 * rng()
    if (sin(a * 7) + cos(r * 0.32 + 1.3 * a) < -0.75) continue
    for (let j = 0; j < 4; j++) {
      const [x, , z] = f(r * sin(a) + 15 * (rng() - 0.5), 0, -r * cos(a) + 11 * (rng() - 0.5))
      if (land.inspect(x, z).d < 8 || crowded(x, z, 11) || temple(x, z) < 43) continue
      const h = 5.5 + 7.5 * rng()
      foliage([x, land.ground(x, z) - 1.27, z], h * 0.72, h, j % 2 ? 0 : 2, 2, 0.45 + 0.35 * rng(), far)
    }
  }
}

function* groves(b, track, land, crowded, software) {
  yield* templeGardens(b, track, land, crowded)
  const { ground, inspect } = land
  // Low scrub follows the arena base. On the opposite bank, olive trees
  // break up the bare slope between the crossing and the hillside houses.
  const bankside = nursery(b, track, 4891)
  const patch = randomSource(2039)
  for (const [start, end, depth] of [
    [1230, 1480, 8],
    [2995, 3140, 35]
  ]) {
    for (let s = start; s < end; s += 8 + 12 * patch()) {
      const offset = 15 + depth * patch()
      for (let i = 0; i < 9; i++) {
        const p = track.sample(s + 14 * patch(), -offset - patch() * 5)
        if (inspect(p.x, p.z).d < 4 || bank(p.x, p.z) < 5 || crowded(p.x, p.z, 11)) continue
        const h = i < 3 ? 3.3 + patch() * (offset > 25 ? 4.8 : 1.7) : 1.7 + patch() * (i % 2 ? 1.94 : 0.8)
        const root = [p.x, ground(p.x, p.z) - 0.36, p.z]
        bankside.foliage(root, h * 0.73, h, i < 3 ? 2 : i % 2 ? 4 : 6, 2, 0.49 + 0.27 * patch())
      }
      yield
    }
  }
  for (let i = 0; i < 21; i++) {
    const p = track.sample(3007 + patch() * 10, -28 - patch() * 9)
    const root = [p.x, ground(p.x, p.z) - 0.31, p.z]
    bankside.foliage(root, 1.61, 1.39 + 1.25 * patch(), i % 3 ? 4 : 6, 2, 0.59, MID)
  }
  const { foliage, bush, cypress } = nursery(b, track, 91961)
  // Dark core and overlapping side shoots break up the circular texture
  // silhouettes. A separate seed keeps the landmark tree positions stable.
  const scrub = nursery(b, track, 3015)
  const relief = randomSource(1172)
  function thicket(p, w, h) {
    const light = 0.33 + relief() * 0.32
    b.beam([p[0], p[1] - 0.53, p[2]], [p[0], p[1] + h * 0.52, p[2]], 0.18, 0.06, 0x9a8969, 5, 'bark')
    scrub.foliage(p, w, h, 2, 3, light)
    for (let j = 0; j < 3; j++) {
      const a = j * 2.09 + p[0]
      const x = p[0] + cos(a) * w * 0.75,
        z = p[2] + sin(a) * w * 0.75
      scrub.foliage(
        [x, ground(x, z) - 0.33, z],
        w * 0.68,
        h * (0.41 + relief() * 0.46),
        j === 1 ? 4 : 0,
        2,
        light + 0.12 * cos(a),
        MID
      )
    }
  }
  const { cast } = shadows(b, track)
  // Pinus pinea has a few heavy limbs rising from a slanted bole.
  // Each carries a fan of finer, shorter twigs reaching its own tuft.
  const sprays = nursery(b, track, 4371)
  function pine(p, h, s, avenue = false) {
    // A private seed keeps adjacent trees stable when a fork is added.
    const shape = randomSource(913 + floor(s * 101))
    const f = frame(p, shape() * PI * 2)
    const radius = h * (0.37 + shape() * 0.11)
    const thickness = 0.25 + h * 0.01
    const lean = h * (0.041 + 0.149 * shape())
    const twist = shape() * 2 * PI
    const height = 0.28 + 0.12 * shape()
    const bole = t =>
      f(
        lean * (t + 0.11 * sin(8 * t)) + h * 0.014 * (cos(13 * t + twist) - cos(twist)),
        h * t,
        h * 0.045 * (sin(6 * t + twist) - sin(twist))
      )
    const trunk = [0, 0.05, 0.16, height - 0.065, height, height + 0.092, height + 0.15, 0.68]
    const widths = [1.48, 1.14, 0.94, 0.84, 0.9, 0.73, 0.56, 0.23].map(w => thickness * w)
    limb(b, trunk.map(bole), widths, 8, 0xddd6d3)
    const stems = avenue ? 3 : 4
    const sunward = shape() * 2 * PI
    const lower = floor(shape() * stems)
    const shade = 0.62 + shape() * 0.15
    for (let j = 0; j < stems; j++) {
      const a = (2 * PI * j) / stems + 0.52 * shape()
      const length = radius * (0.6 + 0.32 * shape())
      const fork = trunk[j === lower ? 3 : 4 + (j % 3)]
      const pitch = 0.61 + 0.091 * shape() + 0.026 * sin(a + twist) - (j === lower ? 0.058 : 0)
      const branch = (r, t, angle) => {
        const base = bole(t)
        return [base[0] + r * length * cos(angle), base[1], base[2] + r * length * sin(angle)]
      }
      const crook = shape() - 0.5
      const joint = branch(0.54, pitch, a + 0.31 * crook)
      const heel = branch(0.21, mix(fork, pitch, 0.38), a + crook * 1.98)
      const bend = branch(0.44, mix(fork, pitch, 0.69), a - 0.32 * sin(a + twist))
      const width = thickness * (0.49 + shape() * 0.17)
      const timber = 0xccc1b2
      limb(b, [bole(fork), heel, bend, joint], [width, 0.81 * width, 0.66 * width, 0.51 * width], 5, timber)
      // Shaded needles cluster around the lower fork. Grow them
      // directly from the bend so no bare spur spans a sky gap.
      const light = shade + 0.16 * cos(a - sunward)
      sprays.foliage(joint, radius * 0.49, h * 0.218, 0, 3, light * 0.81)
      if (j === lower || cos(a + twist) < 0) {
        sprays.foliage(bend, radius * 0.38, h * 0.172, 0, 2, light * 0.68)
      }
      const count = j === 1 ? 3 : 2
      for (let k = 0; k < count; k++) {
        const turn = a + 0.83 * (k / (count - 1) - 0.5) + 0.22 * (shape() - 0.5)
        const reach = 0.77 + 0.36 * shape()
        const lift = pitch + 0.091 + shape() * 0.078
        const elbow = branch(mix(0.54, reach, 0.65), mix(pitch, lift, 0.41), turn + 0.14 * crook)
        const tip = branch(reach, lift, turn)
        limb(b, [joint, elbow, tip], [0.092, 0.054, 0.019], 4, timber)
        const spread = radius * (0.41 + 0.17 * shape())
        sprays.foliage(tip, spread, h * (0.18 + shape() * 0.076), 0, 3, light + 0.16)
      }
      if (!avenue && j % 2 === 0) cast(null, joint, s, radius * 0.65, 1)
    }
    sprays.foliage(bole(0.68), radius * 0.95, h * 0.322, 0, 4, shade)
    if (!avenue) cast(p, bole(0.68), s, radius * 0.88, 1)
  }
  const rng = randomSource(2879)
  for (const side of [-1, 1]) {
    for (let s = 332; s < 6040; s += 9 + rng() * 7) {
      if (
        paved(s, side) ||
        (s > 843 && s < 1712 && side < 0) ||
        (s > 1700 && s < 2536) ||
        (s > 2705 && s < 2793) ||
        (s > 3910 && s < 4230)
      )
        continue
      const near = s < 940 || (s > 3400 && s < 4800) || (s > 5080 && s < 5500)
      const p = track.sample(s, side * (13.3 + rng() * (near ? 4.2 : 9.2)))
      if (reserved(p.x, p.z, 1) || inspect(p.x, p.z).d < 3 || crowded(p.x, p.z, 10)) continue
      const root = [p.x, ground(p.x, p.z) - 0.39, p.z]
      const h = 11 + rng() * 10
      ground.shade(p.x, p.z, h * 0.29, 0.58)
      if ((s > 5100 || s < 930) && rng() < 0.38) pine(root, h, s)
      else if (rng() < 0.62) {
        // Umbrella pines break the cypress avenue on the high road.
        // The higher crowns share the original stone pine branching pattern.
        if (s > 3280 && s < 3890 && sin(s * 0.11 + side) > 0.07) {
          // Pull wide crowns away from the sight line to the Cistern
          // shortcut board on the outside of the bend.
          if (side > 0 && s > 3460 && s < 3490) {
            const q = track.sample(s, 21)
            pine([q.x, ground(q.x, q.z) - 0.39, q.z], h * 0.88, s, true)
          } else pine(root, h * 0.88, s, true)
        } else cypress(root, h * (s < 930 || (s > 3280 && s < 3890) ? 0.63 : 0.8))
      } else {
        if (near) thicket(root, 2.94, h * 0.47)
        else foliage(root, 4.1, h * 0.61, 2, 4, 0.63)
        if (near) cast(null, [p.x, root[1] + h * 0.32, p.z], s, 3.8, 1)
      }
      for (let j = 0; j < 4; j++) {
        const q = track.sample(s + j * 2.2, side * (12.8 + rng() * 2.4))
        if (paved(s + j * 2.2, side) || inspect(q.x, q.z).d < 2.2) continue
        const root = [q.x, ground(q.x, q.z) - 0.35, q.z]
        const height = 2.3 + rng() * 2.4
        if (j === 0 && sin(s) > 0.38) bush(root, 1.48, height, 5, MID)
        else
          scrub.foliage(
            root,
            1.25 + relief(),
            height * (0.86 + relief() * 0.42),
            j % 2 ? 0 : 4,
            3,
            0.38 + 0.29 * relief(),
            MID
          )
      }
      yield
    }
  }
  // Rough meadow follows the valley floor. Keep the tall spikes
  // behind the parapet and inside the existing short-range foliage pass.
  const field = randomSource(1646)
  const appia = nursery(b, track, 4734)
  for (const side of [-1, 1]) {
    for (let s = 3300; s < 3890; s += 3.2 + 2.1 * field()) {
      const f = sin(s * 0.058 + side)
      if (f < -0.66 || paved(s + 2.5, side)) continue
      for (let j = 0; j < (software ? 3 : 5); j++) {
        const p = track.sample(s + field() * 5, side * (13.4 + field() * (7 + 3 * f)))
        if (inspect(p.x, p.z).d < 3) continue
        const root = [p.x, ground(p.x, p.z) - 0.15, p.z]
        appia.foliage(
          root,
          1.3 + field(),
          1.1 + field() * 1.34,
          j === 0 ? 2 : j % 2 ? 6 : 11,
          2,
          0.36 + field() * 0.38,
          MID
        )
      }
      yield
    }
  }
  // Broken hedges and olive rows catch the slope behind the avenue.
  for (let s = 3290; s < 3860; s += 4 + field() * 6) {
    const p = track.sample(s, 30 + 8 * sin(s * 0.053) + field() * 11)
    if (inspect(p.x, p.z).d < 6 || crowded(p.x, p.z, 7) || reserved(p.x, p.z, 2)) continue
    const height = 2.9 + 4.4 * field()
    const width = height * (0.79 + 0.25 * field())
    appia.foliage([p.x, ground(p.x, p.z) - 0.65, p.z], width, height, field() < 0.6 ? 2 : 4, 2, 0.57)
  }
  // Low ground cover groups along the outer edges of the lane. Keep
  // gaps between clumps to expose the dry field and sunlit edges.
  for (let s = 3300; s < 3825; s += 11 + 12 * field()) {
    const side = field() > 0.24 ? 1 : -1
    const offset = 21 + 7 * field()
    for (let j = 0; j < 7; j++) {
      const p = track.sample(s + 10 * field(), side * (offset + field() * 5))
      if (inspect(p.x, p.z).d < 4 || crowded(p.x, p.z, 6)) continue
      const root = [p.x, ground(p.x, p.z) - 0.36, p.z]
      const h = 1.66 + 1.3 * field()
      appia.foliage(root, h * 1.37, h, j % 2 ? 2 : 4, 2, 0.66, MID)
    }
  }
  // Cypress windbreaks cross the contours in short dense groups. Use the
  // existing grove texture, with a longer view distance for the far ridge.
  const hill = randomSource(14569)
  const crest = nursery(b, track, 7253)
  for (const [x, z, n, yaw] of [
    [875, 192, 7, 1.88],
    [926, 215, 9, 1.52],
    [911, 287, 6, 0.71],
    [839, 108, 8, 2.06],
    [933, 153, 11, 1.03]
  ]) {
    for (let i = 0; i < n; i++) {
      const u = x + 4.6 * i * cos(yaw) + 1.8 * hill()
      const v = z + 4.6 * i * sin(yaw) + 2 * hill()
      const height = 9 + 6 * hill()
      crest.foliage([u, ground(u, v) - 1.4, v], height * 0.153, height, 3, 2, 0.53, 0, 'windbreak')
    }
  }
  // Holm oak clumps grow down the ravines with bare belts between.
  for (let i = 0; i < 115; i++) {
    if (i % 12 === 0) yield
    const x = 708 + hill() * 256
    const z = 24 + hill() * 327
    const y = ground(x, z)
    if (sin(y * 0.17 + z * 0.053) + cos(z * 0.098 - x * 0.022) < -0.29) continue
    for (let j = 0; j < 7; j++) {
      const u = x + 25 * (hill() - 0.5)
      const v = z + 38 * (hill() - 0.5)
      const h = 5 + hill() * 7
      crest.foliage([u, ground(u, v) - 2, v], h * 0.89, h, 3, 2, 0.41, 0, 'windbreak')
    }
  }
  // Wild thyme and grass break the long top edge of the roadside
  // stone. Keep this independent of the landmark planting sequence.
  const verge = randomSource(43321)
  const low = nursery(b, track, 33118)
  for (const side of [-1, 1]) {
    for (let s = 344; s < 5800; s += 4 + verge() * 6) {
      if ((s > 817 && s < 5360) || paved(s, side)) continue
      for (let i = 0; i < 4; i++) {
        const d = s + i * 0.63
        const x = side * (track.edge(d, side) + 0.69 + verge() * 0.43)
        low.foliage(
          at(track, d, x, -0.22),
          0.41 + verge() * 0.27,
          0.57 + verge() * 0.94,
          i % 2 ? 4 : 7,
          3,
          0.81,
          MID
        )
      }
      yield
    }
  }
  // Tie the exposed rise beside Augustus back into the wooded plain.
  // Leave the statue itself silhouetted across the road.
  for (let s = 1705; s < 1811; s += 4.7 + 1.9 * cos(s)) {
    for (let j = 0; j < (software ? 2 : 3); j++) {
      const q = track.sample(s, -20 - 11 * j - 3 * sin(s * 0.22 + j))
      if (reserved(q.x, q.z, 3) || crowded(q.x, q.z, 8) || inspect(q.x, q.z).d < 6) continue
      const root = [q.x, ground(q.x, q.z) - 0.64, q.z]
      if (j === 1 && sin(s * 0.38) > -0.31) foliage(root, 1.81, 16 + 4 * cos(s), 3, 3, 0.71)
      else foliage(root, 5.7 + sin(s), 10 + 3 * cos(s * 0.35), j ? 2 : 0, 3, 0.76)
    }
  }
  yield
  const seed = randomSource(91962)
  // Dark cypress windbreaks follow the contours of the outer slopes.
  // Break long rows into irregular blocks of silver olives and holm oak.
  for (let s = 342; s < 921; s += 4.8 + seed() * 2.3) {
    for (const side of [-1, 1]) {
      if (s > 820 && side < 0) continue
      const p = track.sample(s, side * (12.2 + seed() * 1.4))
      if (!paved(s, side) && !crowded(p.x, p.z, 8) && inspect(p.x, p.z).d > 2.7) {
        bush([p.x, ground(p.x, p.z) - 0.41, p.z], 1.57, 2.3 + seed() * 1.75, seed() < 0.52 ? 2 : 4, MID)
      }
      for (let j = 0; j < (software ? 4 : 6); j++) {
        const q = track.sample(s + seed() * 4, side * (24 + j * 13 + 5 * sin(s / 29) + seed() * 3))
        if (reserved(q.x, q.z, 4) || crowded(q.x, q.z, 11) || inspect(q.x, q.z).d < 11) continue
        const root = [q.x, ground(q.x, q.z) - 0.85, q.z]
        if (j === 2 && cos(s * 0.042) > -0.31) {
          foliage(root, 1.77, 13 + seed() * 5, 3, 3, 0.72)
        } else {
          const h = 7 + seed() * 6
          foliage(root, h * 0.55, h, j % 2 ? 2 : 0, 2, 0.66 + seed() * 0.25)
        }
      }
    }
    yield
  }
  // Taller sentinel trees on the outside of the crest interrupt the
  // exposed ridge between the lower, more distant olive groves.
  for (const s of [576, 585, 589, 601, 616, 631, 635]) {
    const p = track.sample(s, 22 + 3 * sin(s * 0.23))
    if (crowded(p.x, p.z, 9)) continue
    const root = [p.x, ground(p.x, p.z) - 0.63, p.z]
    cypress(root, 13 + 4.5 * sin(s * 0.34))
    foliage(root, 4.66, 9.44, 2, 3, 0.8)
  }
  for (let i = 0; i < (software ? 3500 : 5800); i++) {
    if (i % 105 === 0) yield
    const x = (rng() - 0.5) * 1770,
      z = (rng() - 0.5) * 1360
    if (reserved(x, z, 4) || inspect(x, z).d < 15 || crowded(x, z, 12)) continue
    if (x < -316 && z < 10 && z > -321 && x > -690) continue
    const h = 4.5 + rng() * 13
    const cover = h * (0.56 + 0.12 * cos(x))
    foliage([x, ground(x, z) - 0.9, z], cover, h, i % 2 ? 0 : 3, 2, 0.52 + 0.18 * sin(z * 0.16))
  }
}

// The Tiber turns away to the north-west below the aqueduct.
function* tiber(b, materials) {
  const side = 128
  const normals = new Uint8Array(side * side * 4)
  for (let y = 0; y < side; y++) {
    if (y % 32 === 0) yield
    const v = (y * 2 * PI) / side
    for (let x = 0; x < side; x++) {
      const u = (x * 2 * PI) / side
      const i = 4 * (x + y * side)
      // Bend the short ripples around slower eddies. Integer phases
      // close the normal tile in both directions as it drifts.
      const eddy = 1.8 * sin(u * 2 + 3 * v) + 1.1 * sin(v * 4 - u)
      const curl = sin(13 * u - 21 * v + 2 * eddy)
      normals[i] = 128 + 5 * curl + 4 * cos(5 * u + eddy) + 3 * sin(33 * u + 17 * v)
      normals[i + 1] = 128 + 9 * cos(10 * v + 1.4 * eddy) - 6 * curl + 4 * sin(11 * u + 28 * v - eddy)
      normals[i + 2] = normals[i + 3] = 255
    }
  }
  const map = new T.DataTexture(normals, side, side)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = map.needsUpdate = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  materials.stream = new T.MeshStandardMaterial({
    color: 0x4f694f,
    vertexColors: true,
    normalMap: map,
    roughness: 0.24,
    metalness: 0.04,
    envMapIntensity: 1.12
  })
  // In the shelter of the bank the river picks up less sky. Carry the
  // last strip under the soil, even on the outside of the tight turn.
  const lanes = [1.5, 1, 0.7, 0, -0.7, -1, -1.5]
  for (let x = -216; x < 1200; x += 72) {
    const rows = lanes.map(() => [])
    for (let dx = 0; dx <= 72; dx += 8) {
      const u = x + dx
      const center = river(u)
      const half = halfChannel(u)
      for (let j = 0; j < lanes.length; j++) {
        const lane = lanes[j]
        const z = center + half * lane
        const current = sin(z * 0.052 + u * 0.034)
        const light = 0.97 + current * 0.05 - 0.58 * clamp((abs(lane) - 0.62) / 0.38)
        rows[j].push([u, waterline, z, u / 23 + 0.19 * current, z / 17 + 0.23 * sin(u * 0.037), light])
      }
    }
    b.sheet(rows, 0xffffff, 'stream', far)
  }
  // River craft with shallow hulls, cargo jars and furled canvas.
  for (const [x, offset, yaw] of [
    [368, -12, 0.23],
    [463, 6, -0.17],
    [533, -17, -0.31],
    [670, 8, 0.04]
  ]) {
    const f = frame([x, waterline, river(x) + offset], yaw)
    b.box(f(0, 0.31), 14, 1.12, 3.8, 0x70422b, yaw)
    for (const side of [-1, 1]) {
      b.box(f(0, 1.23, side * 1.85), 14, 0.76, 0.27, 0x734027, yaw)
      b.box(f(0, 1.57, side * 1.85), 14, 0.18, 0.29, gold, yaw)
      b.beam(f(side * 6, 0), f(side * 8.69, 2.4), 1.7, 0.21, 0x763e25, 7)
      for (let i = 0; i < 5; i++) {
        const p = -5 + i * 1.12,
          z = 0.76 * side
        b.beam(f(p, 0.85, z), f(p, 1.68, z), 0.28, 0.48, brick, 7)
        b.beam(f(p, 1.68, z), f(p, 2.1, z), 0.48, 0.14, brick, 7)
      }
    }
    b.beam(f(1, 0), f(1, 13), 0.21, 0.14, 0x5a3921, 8)
    b.beam(f(-3, 11), f(5, 11), 0.13, 0.13, 0x5a3921, 7)
    for (let j = 0; j < 8; j++) {
      const a = j - 3
      b.face(
        [f(a, 4, 0.36), f(a + 1, 4, 0.36), f(a + 1, 8, 1.2), f(a, 8, 1.2)],
        j % 2 ? marble : wine,
        'canvas'
      )
      b.face([f(a, 8, 1.2), f(a + 1, 8, 1.2), f(a + 1, 11), f(a, 11)], j % 2 ? marble : wine, 'canvas')
    }
  }
  return time => {
    map.offset.x = (time * 0.06) % 1
    map.offset.y = (time * 0.032) % 1
  }
}

export function addDelta(group, track, software) {
  return finishBuild(addDeltaSteps(group, track, software))
}

export function* addDeltaSteps(group, track, software) {
  const materials = seasideMaterials(group, software, { bark: '/spire/redwood.webp', coast: false })
  // Geometry-only bakes run without a DOM or a network loader.
  const browser = inWorker || typeof document !== 'undefined'
  materials.roman = browser ? romanFabric() : materials.canvas
  if (browser) addAugustus(group, track, software)
  materials.sand = romanSand(group)
  romanStone(group, materials, software)
  materials.windbreak = materials.leaf
  const b = batches(group, materials, undefined, true)
  yield
  const land = yield* campagna(group, b, track, software)
  const tide = yield* tiber(b, materials)
  yield
  yield* causeways(b, track)
  yield* aqueduct(b, track)
  yield* monuments(b, track, software)
  const { crowded, places } = yield* settlements(b, track, land, software)
  yield* groves(b, track, land, crowded, software)
  let crowd
  const render = yield* b.finishSteps(track, function* (light) {
    crowd = yield* circusSeats(group, track, software, light)
  })
  const residents = shopPeople(group, places, track, software)
  const { visibility } = land
  return (time, dt, camera, scale, sun, live, me) => {
    tide(time)
    const frustum = visibility.update(camera)
    render(time, dt, camera, scale, sun, live)
    crowd(time, camera, scale, live, me)
    residents(time, camera, frustum, scale, live ? me : null)
  }
}
