import { rimSpan } from './caldera-crossing.js'
import { finishBuild } from './build-steps.js'
import { rimLightSteps } from './caldera-radiance.js'
import { fireFields } from './caldera-fire.js'
import { quarrySteps } from './caldera-blast.js'
import { volcanicFloor, tephra, thermal } from './caldera-geology.js'
import { evaporationPonds, saltFloor, inBrine } from './caldera-salt.js'
import { basinAir } from './caldera-air.js'
import { rockfall, shoulderSpalls } from './caldera-scree.js'
import { badlandsPlants } from './caldera-botany.js'
import * as T from 'three'
import { HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'
import { calderaMaterialSteps, randomSource } from './caldera-materials.js'
import { Batch, batches } from './caldera-batch.js'
import { addMineworks } from './caldera-mine.js'
import { stands } from './gallery-sites.js'

const { sin, cos, abs, PI, hypot } = Math
const TAU = 2 * PI
const clamp = x => Math.max(0, Math.min(1, x))
const mix = (a, b, t) => a + (b - a) * t
function smooth(x) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

// x runs across the road, y is vertical, z points along the centre line.
function frame({ x, y, z, heading }, offset = 0) {
  const s = sin(heading + offset),
    c = cos(heading + offset)
  return (u, h, d = 0) => [x + c * u + s * d, y + h, z + s * u - c * d]
}

// Cache nearby samples of every ribbon including the separate elevations
// and headings of each cut. Distances are to the edge, in metres.
function roadField(track) {
  const bins = new Map()
  const key = (x, z) => Math.floor(x / 32) + 128 * Math.floor(z / 32)
  function record(s, route, radius) {
    const p = track.sample(s, 0, route)
    p.radius = radius
    p.route = route
    p.s = s
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const k = key(p.x, p.z) + i + 128 * j
        if (!bins.has(k)) bins.set(k, [])
        bins.get(k).push(p)
      }
  }
  for (let s = 0; s < track.length; s += 2.4) record(s, 0, HALF_WIDTH)
  for (const cut of track.cuts) for (let s = cut.start; s <= cut.end; s += 2) record(s, cut.route, CUT_WIDTH)
  return (x, z) => {
    let d = 50,
      near = null
    const list = bins.get(key(x, z))
    if (list) {
      for (const p of list) {
        const dx = x - p.x,
          dz = z - p.z
        const dist = dx * dx + dz * dz
        if (d + p.radius > 0 && dist < (d + p.radius) ** 2) {
          d = Math.sqrt(dist) - p.radius
          near = p
        }
      }
    }
    return { d, near }
  }
}

// The spans float above dry washes. Their pier feet and truss ends extend
// below terrain so a chase camera on the adjacent bend can see underneath.
const spans = [
  [553, 651],
  [1030, 1254],
  [1745, 1848],
  [rimSpan.start, 2695]
]
function viaduct(s) {
  let amount = 0
  for (const [a, b] of spans) amount = Math.max(amount, smooth((s - a + 32) / 36) * smooth((b + 32 - s) / 36))
  return amount
}

// Taper the fill back into the original bank before the cut lanes and
// bridge abutments. Leave the blast faces clear beyond the first two spans.
function shoulderFill(s, side, track) {
  let margin = Infinity
  for (const [a, b] of spans) margin = Math.min(margin, Math.max(a - s - 38, s - b - 48))
  for (const cut of track.cuts)
    if (side === cut.side) margin = Math.min(margin, Math.max(cut.start - s, s - cut.end) - 6)
  // The sloping apron under the elevated crater lake reaches both rails.
  margin = Math.min(margin, abs(s - 2206) - 27)
  return smooth(margin / 12)
}

function* desertFloor(batch, road, track) {
  const step = 4,
    x0 = -479,
    z0 = -427,
    nx = 270,
    nz = 240
  function axis(n) {
    const edges = Array.from({ length: n + 1 }, (_, i) => i * step)
    for (let d = 10; d <= 640; d *= 2) {
      edges.unshift(edges[0] - d)
      edges.push(edges.at(-1) + d)
    }
    // Keep cells at most 120 m wide so the frustum can reject a whole
    // band of terrain before inspecting the underlying triangle ranges.
    const cells = edges.length - 1,
      outer = (cells - n) / 2
    const breaks = [0, outer]
    for (let i = 30; i <= n; i += 30) breaks.push(i + outer)
    breaks.push(cells)
    return [edges, breaks]
  }
  const [east, cols] = axis(nx),
    [south, rows] = axis(nz)
  const elev = new Float32Array((nx + 1) * (nz + 1)),
    rand = randomSource(1931)
  const height = (x, z) => {
    const rolling = 5 * sin(0.036 * x + 0.013 * z) + 5 * sin(0.071 * z) + 2 * cos(0.14 * x - 0.059 * z)
    const dunes = 1.35 * (sin(x * 0.24 + z * 0.12) + cos(z * 0.18 - x * 0.039))
    const { d, near } = road(x, z)
    const basin = 1 + rolling + dunes + 0.68 * rand()
    if (!near) return [volcanicFloor(x, z, saltFloor(x, z, basin), d), 1, d]
    // When both decks climb above the wash keep one common grade below.
    const y = near.y - (near.route === 2 ? 5 : 0)
    const bridge = viaduct(near.s)
    const relief = smooth((d - 2) / 18)
    const bank = y - 0.95 - bridge * (Math.max(0, y) * 0.66 + 3.5)
    const slope = mix(bank, basin, smooth((d - 3) / 42))
    const alluvium = 0.41 * sin(x * 0.36 + z * 0.13) + 0.39 * cos(z * 0.47 - x * 0.19)
    const sand =
      relief * (1 - smooth((d - 32) / 16)) * (6 + 2.5 * cos(x * 0.113 - 0.082 * z) + 1.04 * rand() + alluvium)
    const apron =
      smooth((d - 4.1) / 5.7) *
      smooth((21 - d) / 8) *
      (1.17 + 0.86 * cos(0.13 * z - 0.19 * x) + 0.51 * alluvium)
    let level = slope + sand + apron - 0.65 * smooth((5.5 - d) / 6)
    // Grade the packed shoulder into the foot of the kerb. Project to
    // the local road plane so spaced samples don't leave steps on hills.
    // Keep the mine portals, cut lanes and dry washes at their own levels.
    let ceiling = Infinity
    if (near.route === 0 && d < 7.5 && d > -7) {
      const dx = x - near.x,
        dz = z - near.z
      const c = cos(near.heading),
        s = sin(near.heading)
      const across = dx * c + dz * s
      const along = (dx * s - dz * c) / (1 - near.curvature * across)
      const grade = near.y + along * Math.tan(near.pitch)
      const fall = 0.2 + 0.025 * Math.max(0, d) - 0.06 * alluvium
      const weight = smooth((d + 7) / 4) * smooth((7.5 - d) / 5)
      if (!bridge)
        level += Math.max(0, grade - fall - level) * weight * shoulderFill(near.s, Math.sign(across), track)
      // A four-metre terrain triangle can reach beneath the outside kerb
      // even with all three corners off the road. Reserve space after
      // shaping the salt shelves and crater, including the ramp approaches.
      ceiling = grade - 0.18 + 0.28 * Math.max(0, d - step) ** 2
    }
    const occlusion =
      (0.49 + 0.51 * smooth((d + 1.5) / 8)) * (near.route === 1 && near.s > 302 && near.s < 398 ? 0.28 : 1)
    const surface = volcanicFloor(x, z, saltFloor(x, z, level), d)
    return [Math.min(ceiling, surface), occlusion * (1 - 0.24 * bridge), d]
  }
  // Keep the same continuous height and tint at sector edges. A fine
  // central lattice slopes into progressively coarser outer washes.
  const terrain = []
  for (const dz of south) {
    const row = []
    for (const dx of east) {
      const x = x0 + dx,
        z = z0 + dz
      const [y, ao, d] = height(x, z)
      if (dx >= 0 && dx <= nx * step && dz >= 0 && dz <= nz * step)
        elev[dx / step + ((nx + 1) * dz) / step] = y
      const grit = 0.7 + 0.27 * rand() + 0.139 * sin(0.25 * x - 0.14 * z) + 0.127 * cos(0.45 * z - 0.18 * x)
      // A pale braided wash crosses under the first viaduct. The
      // alluvium fans out on the right before the ridge closes again.
      const pale =
        z > -272 &&
        z < -133 &&
        x > 166 &&
        x < 353 &&
        abs(z + 208 - 20 * sin(x * 0.021 + 1.8)) < 22 + 8 * sin(x * 0.12)
      const tint = pale
        ? d < 17
          ? 0xffdbb1
          : 0xffd5a3
        : d < 7
          ? 0xd2ae90
          : d < 19
            ? 0xdfa979
            : d < 32
              ? 0xd78a5c
              : 0xaa7061
      row.push([[x, y, z], tephra(x, z, tint), grit * ao, x / 6.8, z / 6.8])
    }
    terrain.push(row)
    yield
  }
  for (let j = 1; j < rows.length; j++)
    for (let i = 1; i < cols.length; i++) {
      yield
      const left = cols[i - 1],
        top = rows[j - 1]
      const floor = batch('earth', x0 + east[left], z0 + south[top])
      let last
      for (let v = top; v <= rows[j]; v++) {
        const row = []
        for (let u = left; u <= cols[i]; u++) row.push(floor.vertex(...terrain[v][u]))
        if (last) floor.join(row, last)
        last = row
      }
    }
  // Ground props sit on the same two triangles used by the renderer.
  return (x, z) => {
    const gx = (x - x0) / step,
      gz = (z - z0) / step
    const i = Math.floor(gx),
      j = Math.floor(gz),
      u = gx - i,
      v = gz - j
    if (i < 0 || i >= nx || j < 0 || j >= nz) return 0
    const k = i + j * (nx + 1),
      a = elev[k],
      b = elev[k + 1],
      c = elev[k + nx + 1],
      d = elev[k + nx + 2]
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
  }
}

export function* calderaTerrain(batch, track) {
  const road = roadField(track)
  yield
  const ground = yield* desertFloor(batch, road, track)
  return { ground, road }
}

// Silhouette profiles ascend from the broad rubble fan through the main
// sandstone beds to erosion-resistant caps. Narrow inset rows darken the
// undercuts. The upper joints follow the same azimuth all the way up.
const bench = [
  [0, 1, 0.55],
  [0.24, 0.91, 0.74],
  [0.37, 0.84, 0.98],
  [0.4, 0.74, 0.42],
  [0.44, 0.79, 0.91],
  [0.57, 0.72, 0.96],
  [0.59, 0.625, 0.35],
  [0.61, 0.69, 1],
  [0.68, 0.66, 0.96],
  [0.78, 0.64, 1],
  [0.79, 0.57, 0.42],
  [0.81, 0.65, 1],
  [0.94, 0.61, 0.97],
  [0.96, 0.56, 0.53],
  [0.97, 0.65, 0.92],
  [1, 0.6, 1],
  [1.01, 0.47, 1.09]
]
const needle = [
  [0, 1, 0.53],
  [0.24, 0.95, 0.78],
  [0.36, 0.77, 0.85],
  [0.39, 0.73, 0.53],
  [0.41, 0.75, 0.98],
  [0.63, 0.74, 0.96],
  [0.69, 0.57, 0.49],
  [0.71, 0.69, 1],
  [0.78, 0.65, 1],
  [0.82, 0.47, 0.35],
  [0.84, 0.58, 0.86],
  [0.89, 0.57, 1],
  [0.95, 0.52, 1],
  [0.99, 0.38, 1],
  [1, 0.29, 1]
]
// Slender fins weathered along vertical joints. The faces around
// Eagle Ridge rise from the same buried slab at different heights.
const fin = [
  [0, 1, 0.44],
  [0.28, 0.98, 0.66],
  [0.42, 0.86, 0.71],
  [0.49, 0.76, 0.43],
  [0.52, 0.78, 0.85],
  [0.69, 0.61, 0.95],
  [0.72, 0.49, 0.53],
  [0.74, 0.52, 0.89],
  [0.85, 0.49, 0.87],
  [0.92, 0.475, 1],
  [0.974, 0.423, 0.89],
  [1, 0.34, 1.03]
]
const balanced = [
  [0, 1, 0.49],
  [0.3, 0.75, 0.9],
  [0.4, 0.65, 0.92],
  [0.41, 0.55, 0.56],
  [0.45, 0.61, 0.83],
  [0.51, 0.57, 1],
  [0.58, 0.46, 0.92],
  [0.62, 0.37, 0.58],
  [0.65, 0.46, 0.65],
  [0.69, 0.42, 0.36],
  [0.73, 0.43, 0.45],
  [0.76, 0.66, 0.58],
  [0.78, 0.69, 0.8],
  [0.85, 0.77, 0.84],
  [0.96, 0.75, 1],
  [0.99, 0.68, 1],
  [1, 0.57, 1.03]
]
const caprock = [
  [0, 1, 0.49],
  [0.28, 0.81, 0.77],
  [0.35, 0.7, 0.85],
  [0.47, 0.58, 0.97],
  [0.52, 0.5, 0.51],
  [0.56, 0.55, 0.93],
  [0.63, 0.5, 0.87],
  [0.67, 0.48, 0.84],
  [0.72, 0.36, 0.33],
  [0.76, 0.41, 0.68],
  [0.79, 0.35, 0.41],
  [0.83, 0.54, 0.31],
  [0.84, 0.71, 0.65],
  [0.89, 0.79, 0.79],
  [0.94, 0.79, 0.96],
  [0.98, 0.76, 1],
  [1, 0.73, 1]
]
const tints = [0xe9b991, 0x91594d, 0xc48868, 0xc0967c, 0xb65e42, 0xd38d76, 0xc7835a]

// Unroll each sandstone wall from the apron to the cap. Projecting Y
// alone stretched a single repeat over entire horizontal shelves. Use
// the mean circumference of all beds for U, then blend local and mean
// climbs for V so one deep rain groove cannot drag all higher bands down.
function wrapBeds(stone, start, segments, beds) {
  const { positions, uvs } = stone
  const stride = segments + 1
  const run = new Float32Array(stride)
  const rise = new Float32Array(stride)
  const repeat = 11.7
  function distance(i, j) {
    const x = positions[i] - positions[j]
    const y = positions[i + 1] - positions[j + 1]
    const z = positions[i + 2] - positions[j + 2]
    return Math.sqrt(x * x + y * y + z * z)
  }
  for (let row = 0; row < beds; row++) {
    const first = start + stride * row
    for (let i = 1; i <= segments; i++) {
      const p = (first + i) * 3
      run[i] += distance(p, p - 3)
    }
    if (!row) continue
    let total = 0
    for (let i = 0; i < segments; i++) {
      const p = (first + i) * 3
      rise[i] = distance(p, p - stride * 3)
      total += rise[i]
    }
    rise[segments] = rise[0]
    for (let i = 0; i <= segments; i++) {
      const j = (first + i) * 2 + 1
      const near = rise[i ? i - 1 : segments - 1] + rise[i === segments ? 1 : i + 1]
      uvs[j] = uvs[j - 2 * stride] + (0.38 * rise[i] + 0.16 * near + (0.3 * total) / segments) / repeat
    }
  }
  for (let i = 1; i <= segments; i++) run[i] += run[i - 1]
  // An integer number of repeats gives the coincident seam identical
  // displacement on both sides, even in a silhouette against the sky.
  const tiles = Math.max(1, Math.round(run[segments] / (beds * repeat)))
  for (let i = 0; i <= segments; i++) {
    const u = (tiles * run[i]) / run[segments]
    for (let row = 0; row < beds; row++) uvs[(start + stride * row + i) * 2] = u
  }
}

function formationBuilder(batch, road) {
  // Radii are maximum extents across the rotated local frame. The joint
  // displacement and apron taper are reduced at the edge of a road cut.
  return function mesa(x, z, rx, rz, top, angle = 0, profile = bench, segments = 21, base = -12) {
    const rand = randomSource(74137 + Math.floor(x * 17436 + z * 26942))
    const mx = cos(angle),
      mz = sin(angle),
      raised = top - base
    const phase = rand() * TAU,
      twist = rand() * TAU
    const power = 0.85 + 0.35 * rand()
    const tilt = 0.011 + 0.029 * rand()
    const intensity = 0.56 + 0.28 * rand()
    const large = rx > 34 || rz > 44
    if (large) segments = Math.max(38, segments)
    else if (profile === bench) segments = Math.max(20, segments)
    // Scale the depth of each undercut in metres. A ledge that works on
    // a 15 m boulder used to become a paper-thin, 20 m overhang on a mesa.
    const erosion = profile === bench ? Math.min(1, 32 / Math.max(rx, rz)) : 1
    const tint = tints[Math.floor(tints.length * rand())]
    const stone = batch(profile === bench && sin(x * 0.136 + z * 0.21) > 0.01 ? 'fault' : 'rock', x, z)
    const balancedRock = profile === caprock || profile === balanced
    const lidColor = sin(x + z * 0.116) > 0.2 ? 0xe8c7ad : 0xe8ad84
    const columns = []
    const squircle = k => Math.sign(k) * abs(k) ** intensity
    for (let i = 0; i < segments; i++) {
      const a = (TAU * (i + rand() * 0.55)) / segments
      const groove = rand() < (large ? 0.32 : 0.21)
      const r =
        0.958 +
        0.093 * cos(3 * a + phase) +
        0.072 * sin(7 * a - phase) -
        0.054 * rand() -
        (groove ? (large ? 0.28 : 0.22) : 0)
      const u = rx * squircle(cos(a)) * r,
        v = rz * squircle(sin(a)) * r
      const dx = mx * u - mz * v,
        dz = mz * u + mx * v
      const { d, near } = road(x + dx, z + dz)
      const shrink = near && d < 6 ? Math.min(0.61, (6 - d) / hypot(dx, dz)) : 0
      // Pools and vertical runnels alternate along the same fracture line.
      // One whole bed can be worn away at a wet corner of a mesa.
      columns.push({
        a,
        dx: dx * (1 - shrink),
        dz: dz * (1 - shrink),
        ao: (groove ? 0.31 : 0.85) + 0.17 * rand(),
        warp: 0.027 * (rand() - 0.5),
        stain: sin(4 * a + phase) + 0.69 * sin(7 * a - twist),
        shear: 0.5 * rand() + 0.49 * cos(3 * a - twist),
        wear: rand() * 0.92 + 0.27 * sin(6 * a + twist)
      })
    }
    const start = stone.count
    let last
    for (const [fraction, width, occlusion] of profile) {
      const row = []
      const h = fraction ** power
      const taper = fraction < 0.61 ? 0.986 - 0.51 * fraction : 0.795 - 0.201 * fraction
      const bedWidth = mix(taper, width, erosion)
      for (let i = 0; i < segments; i++) {
        const { a, dx, dz, ao, warp, wear, shear, stain } = columns[i]
        const dip =
          (tilt * sin(a + phase) + 0.018 * cos(3 * a + h * 3) + warp) *
          (balancedRock ? 0.53 : profile === fin ? 0.38 : 1)
        const bed = h + (profile === fin ? 0.009 : 0.029) * sin(h * 6.38 + twist) * shear
        const y = base + (bed + dip) * raised
        const relief = 0.052 * sin(5 * a + 8 * h + phase) + 0.062 * cos(2 * a - h * 11 + twist)
        const bowl = 0.13 * wear * Math.max(0, cos(16 * h + twist + 2 * a))
        const ledge = bedWidth * (1 + relief - bowl + 0.031 * (rand() - 0.5))
        const chisel = (1 - occlusion) * 0.18 * shear * erosion
        const r = ledge + chisel
        const rake = h * h * (balancedRock ? 0.045 : 0.054)
        const px = x + dx * r + rx * rake * cos(twist),
          pz = z + dz * r + rz * rake * sin(twist)
        const layer = fraction > 0.955 || fraction === 0.78 || fraction === 0.84
        const stripped = h < 0.43 || stain < -0.9
        const packed = fraction < 0.71 && fraction > 0.62
        const color = layer
          ? lidColor
          : stripped
            ? stain < -0.9
              ? 0x815a5e
              : 0xb27868
            : packed
              ? 0xd6a989
              : tint
        const light = ao * mix(occlusion, 1, 0.21 * wear) * (0.9 + 0.19 * rand())
        const v = last ? 0 : y / 14 + 0.09 * sin(a * 3 + phase) + 0.14 * sin(a + phase)
        row.push(stone.vertex([px, y, pz], color, light, 0, v))
      }
      const i = row[0]
      row.push(stone.repeat(i, 0, stone.uvs[i * 2 + 1]))
      if (last) stone.join(row, last)
      last = row
    }
    wrapBeds(stone, start, segments, profile.length)
    // Unwrap the exposed crown separately to preserve its grain as it
    // turns through ninety degrees from the upright sandstone beds.
    const center = stone.vertex([x, top + raised * 0.02, z], lidColor, 0.97, x / 15, z / 15)
    let prev
    for (const index of last) {
      const j = index * 3
      const i = stone.repeat(index, stone.positions[j] / 15, stone.positions[j + 2] / 15)
      if (prev !== undefined) stone.triangle(i, prev, center)
      prev = i
    }
  }
}

function* escarpments(mesa, track) {
  // Long views line up on the outside of turns. The intervening low gaps
  // let the panorama show through on the high viaducts.
  for (const a of [
    [-117, -270, 80, 142, 93, 0.24],
    [-8, -415, 103, 77, 73, -0.31],
    [155, -423, 102, 66, 49, 0.08],
    [328, -388, 152, 84, 111, 0.33],
    [487, -349, 126, 61, 66, -0.29],
    // The high switchback looks over a dry basin. Two receding benches
    // leave a glimpse of the valley floor through the freestanding fins.
    [656, -108, 73, 82, 48, 0.33],
    [706, 15, 98, 63, 64, -0.46],
    [536, 141, 69, 103, 56, -0.47],
    [323, 389, 132, 81, 43, -0.08],
    [147, 360, 79, 50, 62, 0.25],
    [-172, -82, 111, 98, 74, -0.17],
    [-361, -88, 126, 90, 81, 0.13],
    [-511, 257, 118, 101, 72, -0.21],
    [-267, 508, 141, 69, 87, 0.07],
    [-59, 470, 107, 88, 51, 0.25],
    // Low benches frame the long jump off the rim. Their tops line up
    // immediately below the horizon of the sky panorama in chase view.
    [53, 433, 115, 63, 57, -0.18],
    [89, -143, 67, 92, 71, -0.18],
    [162, -197, 47, 68, 57, -0.22],
    [178, -122, 34, 49, 41, 0.16],
    [102, 43, 71, 54, 38, -0.11],
    [119, 129, 36, 25, 36, 0.05],
    [382, -143, 58, 40, 70, -0.28],
    [293, 151, 37, 32, 63, -0.32],
    [402, 240, 55, 41, 64, 0.15]
  ]) {
    yield
    mesa(...a)
  }
  // Recessed ledges step down the west wall into a broken apron.
  mesa(-57, -245, 13, 24, 54, 0.25, caprock, 21)
  mesa(-45, -229, 9, 16, 34, -0.22, bench, 18)
  for (const [x, z, r, top] of [
    [-40, -220, 8, 21],
    [-34, -231, 5, 16],
    [-30, -226, 3, 12],
    [-36, -247, 6, 18],
    [-32, -212, 4, 12],
    [-31, -217, 2, 10]
  ])
    mesa(x, z, r, r * 1.21, top, z * 0.3, bench, 12)
  // Freestanding chimneys and balanced fragments break up the broad shelves.
  for (const [x, z, r, h] of [
    [-21, -372, 25, 119],
    [-48, -352, 12, 87],
    [-3, -365, 12, 90],
    [26, -390, 17, 73],
    [177, -344, 17, 65],
    [199, -351, 11, 40],
    [202, -375, 21, 85],
    [288, -317, 18, 109],
    [301, -302, 12, 75],
    [277, -298, 9, 60],
    [547, -203, 26, 82],
    [519, -186, 13, 85],
    [540, -190, 12, 77],
    [576, -109, 25, 68],
    [597, -60, 23, 91],
    [587, -33, 15, 63],
    [521, 83, 23, 51],
    [462, 44, 17, 78],
    [477, 40, 10, 86],
    [485, 70, 13, 67],
    [126, 337, 20, 76],
    [111, 339, 14, 58],
    [29, 388, 16, 72],
    [5, 402, 12, 61],
    [394, 260, 27, 88],
    [397, 293, 15, 95],
    [429, 280, 12, 68],
    [111, 28, 33, 117],
    [79, 22, 19, 92],
    [61, 44, 20, 85],
    [128, -135, 19, 118],
    [143, -148, 14, 89],
    [128, -116, 13, 102],
    [32, 106, 16, 64],
    [41, 118, 13, 78],
    [373, -247, 13, 51],
    [387, -247, 7, 44],
    [414, -137, 11, 55],
    [403, -194, 8, 46],
    [436, 61, 16, 79],
    [416, 62, 12, 71],
    [412, 77, 11, 62],
    [438, 95, 17, 67],
    [428, 115, 15, 68],
    [460, 139, 20, 74],
    [452, 154, 12, 60],
    [164, 42, 13, 47]
  ]) {
    yield
    mesa(x, z, r, r * 1.12, h, 0.12, needle, 17)
  }
  for (const [x, z, r, h] of [
    [265, 92, 8, 43],
    [263, 98, 8, 49],
    [260, 106, 8, 52],
    [176, 38, 7, 46],
    [170, 32, 5, 38],
    [407, -246, 11, 54],
    [409, -258, 9, 60],
    [423, -244, 8, 62],
    [427, -249, 7, 72],
    [435, -258, 7, 53],
    [439, -262, 6, 47],
    [540, -121, 17, 44],
    [543, -103, 14, 51],
    [535, -99, 9, 57],
    [548, -87, 16, 59],
    [557, -86, 10, 63],
    [551, -61, 11, 42],
    // A string of split fins around the outer bank of Eagle Ridge.
    [222, -95, 12, 43],
    [229, -127, 17, 76],
    [232, -144, 12, 55],
    [151, -4, 16, 49],
    [158, -16, 13, 59]
  ]) {
    yield
    mesa(x, z, r, r * 0.82, h, 0.34, fin, 16)
  }
  for (const [x, z, r, h] of [
    [58, -208, 19, 76],
    [312, -116, 13, 76],
    [408, 122, 22, 85]
  ]) {
    mesa(x, z, r, r * 0.87, h, -0.15, balanced, 24)
  }
  mesa(-438, 382, 29, 34, 65, 0.24, caprock, 24)
  // Pinnacles taper into a broad talus cone. Each joint cluster shares
  // a low shelf and a common strike but erodes to uneven heights.
  for (const [x, z, axis, r, top] of [
    [121, 104, -0.48, 12, 74],
    [307, 291, 0.23, 13, 74],
    [278, 314, -0.32, 17, 55],
    [365, 330, 0.15, 12, 63],
    [-91, -146, -0.49, 17, 77],
    [285, 129, 0.4, 9, 72],
    [305, 151, 0.5, 10, 75],
    [324, -104, 0.22, 9, 71],
    [543, -187, -1.28, 11, 81],
    [541, -220, -1.3, 10, 64],
    [536, -222, -1.1, 7, 80]
  ]) {
    yield
    const random = randomSource(Math.floor(18731 * x + 4863 * z))
    const n = 3 + Math.floor(3 * random())
    const offset = random() * 0.72 - 0.36
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * r * 0.78
      const v = r * (random() - 0.5) * 0.7
      const h = top * (0.95 - 0.18 * Math.abs((i - (n - 1) / 2) / n + offset) + 0.16 * (random() - 0.5))
      const size = r * (0.61 + 0.45 * random())
      mesa(
        x + u * cos(axis) - v * sin(axis),
        z + v * cos(axis) + u * sin(axis),
        size,
        size * 1.38,
        h,
        axis,
        fin,
        12
      )
    }
  }
  // Recessed gullies alternate with close walls on the faster sections.
  const rand = randomSource(23)
  for (const [start, end, side, rise] of [
    [15, 91, -1, 36],
    [132, 227, 1, 44],
    [204, 311, -1, 33],
    [463, 545, -1, 43],
    [528, 589, 1, 31],
    [656, 740, -1, 30],
    [780, 824, 1, 33],
    [927, 1035, 1, 36],
    [1094, 1135, 1, 44],
    [1232, 1300, -1, 31],
    [1307, 1410, 1, 42],
    [1410, 1461, -1, 23],
    [1532, 1661, -1, 39],
    [1665, 1745, 1, 31]
  ]) {
    yield
    for (let s = start; s <= end; s += 10 + 13 * rand()) {
      const rx = 10 + rand() * 14,
        rz = 10 + rand() * 8
      const p = track.sample(s, side * (15 + rx + 6 * rand()))
      const top = p.y + rise * (0.47 + 0.74 * rand())
      const profile = rand() < 0.42 ? needle : bench
      if (start === 1232 || start === 1532) continue
      mesa(p.x, p.z, rx, rz, top, p.heading, profile, 15, -5)
    }
  }
}

// Sculpt transverse arches as a series of joined, eroded sections. The
// underside, both abutments and the top have a continuous silhouette.
const windowProfile = [
  [-49, -35, 17, 18],
  [-43, -32, 28, 18],
  [-37, -32, 35, 19],
  [-31, -27, 37, 17],
  [-25, -16, 39, 15],
  [-21, -3, 40, 12],
  [-19, 7, 40, 11],
  [-16, 15, 39, 10],
  [-13, 19, 39, 9],
  [-10, 21, 38, 8],
  [-8, 23, 38, 8],
  [-5, 24, 39, 8],
  [-1, 24, 38, 8],
  [2, 23, 38, 9],
  [7, 22, 39, 9],
  [10, 19, 39, 10],
  [13, 17, 38, 11],
  [16, 13, 39, 12],
  [18, 8, 43, 13],
  [21, 0, 46, 15],
  [22, -12, 47, 15],
  [28, -31, 48, 17],
  [34, -32, 47, 15],
  [41, -32, 36, 16],
  [46, -30, 12, 13]
]
function stoneSpan(batch, track, mesa, s, skew, scale) {
  const rand = randomSource(s)
  const p = track.sample(s),
    place = frame(p, skew),
    stone = batch('vault', p.x, p.z, true)
  const rings = 36
  let last,
    previous,
    length = 0
  const sections = []
  for (let i = 1; i < windowProfile.length; i++) {
    const a = windowProfile[i - 1],
      b = windowProfile[i]
    sections.push(a)
    sections.push(a.map((v, j) => (v + b[j]) * 0.5))
  }
  sections.push(windowProfile.at(-1))
  for (const [x, b, t, width] of sections) {
    const u = x * scale,
      bottom = b * scale,
      top = t * scale
    const row = []
    let edge = 0,
      prevY,
      prevD
    if (previous) length += hypot(u - previous.u, 0.66 * (bottom - previous.bottom))
    previous = { u, bottom }
    const texU = length / 15
    // Unwrap from the crown all the way around the jamb. A flat front
    // projection collapses the strata on the underside of the arch.
    for (let i = 0; i < rings; i++) {
      const a = PI / 2 + (TAU * i) / rings
      const erode =
        0.982 + 0.059 * cos(7 * a + u * 0.15) + 0.06 * sin(5 * a - u * 0.22) + 0.06 * (rand() - 0.5)
      const round = q => Math.sign(q) * abs(q) ** 0.72
      const rib = 0.065 * sin(1.31 * u + sin(2 * a)) + 0.093 * cos(0.31 * u + cos(a))
      const d = round(cos(a)) * width * (erode + rib) + 2.6 * sin(0.15 * u)
      const y =
        (top + bottom) * 0.5 +
        round(sin(a)) * erode * (top - bottom) * 0.5 +
        0.74 * sin(0.36 * u + sin(a)) +
        0.46 * cos(0.68 * u + 3 * a)
      const offset = 2.1 * cos(0.115 * y) + sin(a * 3 + u * 0.4) * 0.44
      const light = (0.34 + 0.66 * smooth((sin(a) + 0.85) * 1.13) + 0.13 * rand()) * (1 + 1.5 * rib)
      const lip = sin((y + 1.36 * sin(0.21 * u)) * 0.71)
      const rgb =
        sin(a) > 0.73
          ? 0xeaba97
          : y < 8
            ? 0xa9614c
            : lip < -0.65
              ? 0xba7157
              : lip > 0.81
                ? 0xd89e7a
                : 0xdd8f6d
      if (i > 0) edge += hypot(y - prevY, d - prevD)
      const texV = mix((top - edge) / 10, 4 - (i * 8) / rings, 0.35 + 0.57 * smooth(-sin(a) * 1.5))
      row.push(stone.vertex(place(u + offset, y, d), rgb, light, texU, texV))
      prevY = y
      prevD = d
    }
    row.push(stone.repeat(row[0], texU, mix((top - edge - width * 0.25) / 10, -4, 0.35)))
    if (last) stone.join(row, last)
    last = row
  }
  for (const side of [-1, 1]) {
    const [x, y, z] = place(side * 44 * scale, 0)
    mesa(x, z, 29, 31, y + (side > 0 ? 42 : 33) * scale, p.heading + skew, bench, 25)
  }
}

// Leave the two timber galleries a clear footprint. Generate any rejected
// clumps into a scratch batch so their seeded choices still advance, keeping
// the rest of the valley identical when a stand moves.
function* shoulders(batch, road, ground, track, quarries) {
  const margin = 2.4 // allow for the crown radius of a shrub or a slab
  const halfLength = 6.23 + margin,
    halfDepth = 1.57 + margin
  const plots = stands.caldera.map(([s, side]) => {
    const p = track.sample(s, side * 13.1)
    return { x: p.x, z: p.z, u: cos(p.heading), v: sin(p.heading) }
  })
  const rejected = new Batch()
  const drills = [...quarries.values()].flatMap(site => site.row.map(hole => hole.p))
  const scatter = (label, x, z) => {
    // The working shelves are bare rock. Keep scrub silhouettes out of
    // the powder front while preserving the established rock scatter.
    if (label === 'brush' || label === 'timber')
      for (const p of drills) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 6.2 ** 2) return rejected
    for (const p of plots) {
      const dx = x - p.x,
        dz = z - p.z
      if (abs(dx * p.u + dz * p.v) < halfDepth && abs(dx * p.v - dz * p.u) < halfLength) return rejected
    }
    return batch(label, x, z)
  }
  yield* addScrub(scatter, road, ground, track)
  yield
  yield* rockfall(scatter, track, road, ground, quarries)
}

function* addScrub(batch, road, ground, track) {
  const rand = randomSource(412)
  const { plant, colonies } = badlandsPlants(batch, road, ground)
  function boulder(x, z, r) {
    if (inBrine(x, z) || thermal(x, z)) return
    r = Math.min(r, (road(x, z).d - 0.35) / 1.28)
    const y = ground(x, z) - r * 0.27
    const rock = batch('talus', x, z)
    const h = r * (0.6 + rand() * 0.7),
      phase = rand() * TAU
    const tone = rand() < 0.33 ? 0xb5806a : 0xd69a6d
    const bottom = [],
      middle = [],
      crown = [],
      lid = []
    for (let i = 0; i < 6; i++) {
      const a = phase + (i * TAU) / 6,
        u = i / 6
      const rx = r * (0.68 + rand() * 0.54) * cos(a),
        rz = r * (0.74 + 0.14 * sin(3 * a)) * sin(a)
      const top = y + h * (0.68 + 0.3 * rand() + 0.15 * cos(a))
      bottom.push(rock.vertex([x + rx, y - r * 0.84, z + rz], tone, 0.38, u, -r * 0.14))
      middle.push(rock.vertex([x + rx * 0.94, y + h * 0.4, z + rz * 0.93], tone, 0.7, u, h * 0.09))
      const p = [x + rx * 0.58 + 0.21 * r, top, z + rz * 0.63]
      crown.push(rock.vertex(p, tone, 0.9, u, (top - y) / 4))
      lid.push(rock.repeat(crown[i], rx / 4, rz / 4))
    }
    for (const row of [bottom, middle, crown]) {
      row.push(rock.repeat(row[0], 1, rock.uvs[row[0] * 2 + 1]))
    }
    rock.join(middle, bottom)
    rock.join(crown, middle)
    for (let i = 2; i < 6; i++) rock.triangle(lid[0], lid[i], lid[i - 1])
  }
  function cactus(x, z, size) {
    if (inBrine(x, z) || thermal(x, z)) return
    const m = batch('skin', x, z),
      angle = rand() * TAU
    const place = frame({ x, z, y: ground(x, z) - 0.35, heading: angle })
    const lean = sin(x * 31 + z) * 0.056
    const sides = road(x, z).d < 12 ? 24 : 16
    function tube(nodes, radius, twist = 0) {
      const ca = cos(twist),
        sa = sin(twist)
      let last,
        arc = 0
      for (let j = 0; j < nodes.length; j++) {
        const [u, v, r, bend] = nodes[j]
        if (j > 0) arc += hypot(u - nodes[j - 1][0], v - nodes[j - 1][1])
        const row = [],
          light = mix(0.53, 1.04, smooth(v * 1.45))
        const tint = j === nodes.length - 1 ? 0xf7bd73 : j === 0 ? 0xc7a481 : 0xcaf8ff
        const height = arc / (radius * 10.4)
        for (let i = 0; i < sides; i++) {
          const a = (TAU * i) / sides,
            rib = r * radius * (i % 2 ? 1.06 : 0.935) * (1 + 0.036 * sin(a * 3 + v * 7)),
            q = cos(a) * rib,
            forward = u + cos(bend) * q,
            side = sin(a) * rib
          const pos = place(
            (ca * forward - sa * side + v * lean) * size,
            (v - sin(bend) * q) * size,
            (sa * forward + ca * side) * size
          )
          row.push(m.vertex(pos, tint, light, i / 8, height))
        }
        row.push(m.repeat(row[0], sides / 8, height))
        if (last) m.join(last, row)
        last = row
      }
    }
    const arc = sin(z * 0.72 + x) * 0.012
    tube(
      [
        [0, 0, 0.75, 0],
        [arc, 0.26, 0.91, 0],
        [arc * 0.66, 0.53, 1, 0],
        [0.015, 0.79, 0.91, 0],
        [0.015, 0.95, 0.82, 0],
        [0.015, 0.977, 0.7, 0],
        [0.015, 0.993, 0.43, 0],
        [0.015, 1, 0.01, 0]
      ],
      0.045
    )
    for (const sign of [-1, 1]) {
      const h = 0.27 + 0.31 * rand(),
        u = sign * (0.144 + 0.046 * sin(x + z * sign)),
        t = h + 0.16 + 0.24 * rand()
      if (sign < 0 && sin(7 * x + z) < -0.66) continue
      const tip = u + 0.034 * sin(x * sign + z * 8)
      tube(
        [
          [0, h, 0.79, (sign * PI) / 2],
          [u * 0.48, h, 0.95, sign * 1.52],
          [u * 0.72, h + 0.013, 0.97, sign * 1.03],
          [u * 0.89, h + 0.039, 1, sign * 0.62],
          [u, h + 0.076, 1, sign * 0.17],
          [mix(u, tip, 0.64), mix(h + 0.076, t, 0.55), 0.92, 0],
          [tip, t, 0.8, 0],
          [tip, t + 0.016, 0.65, 0],
          [tip, t + 0.024, 0.39, 0],
          [tip, t + 0.028, 0.01, 0]
        ],
        0.03,
        0.83 * sin(z * sign + x * 11)
      )
    }
  }
  for (let i = 0; i < 860; i++) {
    if (i % 32 === 0) yield
    const s = rand() * (track.length - 1020)
    const station = s > 1774 ? s + 1020 : s
    const spread = rand() < 0.6 ? 18 : 46
    const lateral = (rand() < 0.5 ? -1 : 1) * (12 + spread * rand() ** 2)
    const p = track.sample(station, lateral)
    const spot = road(p.x, p.z)
    if (spot.d < 3.2 || spot.near?.route === 1) continue
    const big = rand()
    if (big < 0.078) cactus(p.x, p.z, 2.7 + 3.5 * rand())
    else if (big < 0.32) boulder(p.x, p.z, 1 + 2 * rand())
    else if (big < 0.45) plant(p.x, p.z, 3.7 + 3 * rand(), 1)
    else plant(p.x, p.z, 1.3 + 2 * rand(), 0)
    for (let j = 0; j < 4; j++) {
      const x = p.x + 12 * (rand() - 0.5),
        z = p.z + 12 * (rand() - 0.5)
      const foot = road(x, z)
      if (foot.d < 2.1 || foot.near?.route === 1) continue
      const r = 0.66 + 1.1 * rand()
      if (rand() < 0.18) boulder(x, z, 0.53 * r)
      else plant(x, z, r, rand() < 0.63 ? 2 : 3)
    }
  }
  yield* colonies(track)
  yield* shoulderSpalls({ batch, track, road, ground, plant, shoulderFill })
}

export function addCaldera(group, track, software) {
  return finishBuild(addCalderaSteps(group, track, software))
}

export function* addCalderaSteps(group, track, software) {
  const materials = yield* calderaMaterialSteps(group, software)
  const { batch, buildSteps } = batches(group, materials)
  yield
  const { ground, road } = yield* calderaTerrain(batch, track)
  group.userData.quarries = yield* quarrySteps(track, ground, software)
  yield
  const mesa = formationBuilder(batch, road)
  yield* escarpments(mesa, track)
  yield
  stoneSpan(batch, track, mesa, 119, 0.12, 1.13)
  yield
  stoneSpan(batch, track, mesa, 1522, -0.14, 1)
  yield
  yield* shoulders(batch, road, ground, track, group.userData.quarries)
  yield
  evaporationPonds(batch)
  yield
  const flow = yield* fireFields({ batch, track, road, ground, frame, materials })
  const train = new T.Group()
  const rail = new T.Vector3().copy(track.sample(953))
  const hoist = new T.Group(),
    wheels = new Batch()
  const hub = new T.Group(),
    rotor = new Batch()
  const head = new T.Group(),
    drums = new Batch()
  group.add(train, hoist, hub, head)
  const cars = batches(train, materials)
  yield
  const update = yield* addMineworks({
    track,
    batch,
    frame,
    mesa,
    spans,
    ground,
    train,
    cars: cars.batch,
    hoist,
    hub,
    rotor,
    head,
    drums,
    wheels
  })
  // The high switchbacks look down past the edge of the world. Low
  // terraces break up the far-plane line while leaving the sky mesas in view.
  mesa(480, 225, 67, 40, 35, 0.59, bench, 17)
  mesa(519, -28, 43, 32, 28, 0.46, needle, 17)
  mesa(613, 50, 68, 44, 25, 0.63, bench, 17)
  mesa(560, -266, 39, 58, 34, 0.09, bench, 15)
  mesa(458, 262, 40, 37, 39, -0.35, bench, 15)
  yield
  yield* cars.buildSteps()
  yield
  wheels.build(hoist, materials.hardware, 'sheaves', false)
  yield
  rotor.build(hub, materials.hardware, 'vanes', false)
  yield
  drums.build(head, materials.hardware, 'buckets', false)
  yield
  const cull = yield* buildSteps(track)
  const light = yield* rimLightSteps(group)
  const air = basinAir(group, track, frame, ground, materials.dust)
  return (time, dt, camera, scale, sunMap, _live, _me, ages) => {
    light(ages)
    update(time)
    flow(time)
    // Beyond the ridge neither the bridge nor its train is visible.
    // Panorama bakes supply no perspective camera and retain the train.
    train.visible = !camera?.isPerspectiveCamera || camera.position.distanceToSquared(rail) < 250 * 250
    cull(camera, scale, sunMap)
    air(time, camera, scale)
  }
}
