import * as T from 'three'
import { SPIRE_SUN } from './daylight.js'
import { shore, spireCoast, spireSheets } from './spire-coast.js'
import { uploadInstances } from './instances.js'
import { roadVisibility } from './road-culling.js'
import { courseTextures } from './textures.js'
import { finishBuild } from './build-steps.js'
import { registerSlope } from './spire-detail.js'
import { spireBanks } from './spire-banks.js'

const { sin, cos, min, max, floor, hypot, abs, exp } = Math
const saturate = x => min(1, max(0, x))

function generator(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

// Sample both decks. The lower carriageway sets the terrain ceiling at
// crossings. The high bridge casts shade in the valley but never lifts it.
function contours(track) {
  const bins = new Map()
  const key = (x, z) => floor(x / 48) + 128 * floor(z / 48)
  function add(p, width, high, bank = 0) {
    const k = key(p.x, p.z)
    const mark = { ...p, width, high, bank, rightX: cos(p.heading), rightZ: sin(p.heading) }
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const index = k + i + 128 * j
        if (!bins.has(index)) bins.set(index, [])
        bins.get(index).push(mark)
      }
  }
  for (let s = 0; s < track.length; s += 5) {
    const bank = T.MathUtils.smoothstep(s, 508, 538) * (1 - T.MathUtils.smoothstep(s, 781, 821))
    add(track.sample(s), 10, s > 1875 && s < 2270, bank)
  }
  for (const cut of track.cuts)
    for (let s = cut.start; s < cut.end; s += 4) add(track.sample(s, 0, cut.route), 4, false)
  return (x, z) => {
    let ceiling = Infinity,
      nearest = Infinity,
      grade = 0,
      bank = 0,
      shadow = 0
    const entries = bins.get(key(x, z))
    // Along the uphill redwood bend, leave an uneven forest bench
    // between the carriageway and the foot of the exposed rock.
    const grove = T.MathUtils.smoothstep(x, 214, 278) * T.MathUtils.smoothstep(-z, 175, 285)
    const bench = grove && (12 + 3 * sin(x * 0.074 + z * 0.16) + 2.3 * cos(z * 0.264)) * grove
    if (entries)
      for (const p of entries) {
        const dx = p.x - x,
          dz = p.z - z
        if (dx * dx + dz * dz > 2304) continue
        const d = Math.sqrt(dx * dx + dz * dz) - p.width
        shadow = max(shadow, saturate(1 - (d + 2) / 12) * (p.high ? 0.38 : 1))
        if (p.high) {
          // Leave the crossing open even above a spire of exposed rock.
          ceiling = min(ceiling, p.y - 8.5 + max(0, d - 5) * 2.4)
          continue
        }
        if (d < nearest) {
          nearest = d
          grade = p.y
          bank = dx * p.rightX + dz * p.rightZ > 0 ? p.bank : 0
        }
        // The wide planting terrace follows the outer edge of the
        // lower bend. The inner edge backs onto the summit switchback.
        // Carrying the terrace across both decks cut the rock away
        // under the higher road and stretched its soil down the cliff.
        const outer = dx * p.rightX + dz * p.rightZ > 0
        const shelf = outer ? max(bench, 10 * p.bank) : 0
        const run = max(0, d - 7)
        const rise = 1.96 + (outer ? 0 : 1.52 * grove)
        ceiling = min(ceiling, p.y - 2.8 + run * 0.24 + max(0, run - shelf) * rise)
      }
    return { ceiling, nearest, grade, shadow, bank }
  }
}

const crags = [
  [296, -212, 205, 73, 76],
  [357, -175, 184, 69, 67],
  [213, -194, 142, 97, 129],
  [375, -237, 89, 129, 93],
  [-334, 179, 87, 97, 92],
  [-346, -178, 104, 111, 105],
  [-136, 90, 76, 94, 153],
  [271, 80, 151, 155, 143],
  [-86, -427, 202, 190, 141],
  [511, 229, 168, 132, 152]
]

// A small lattice, evaluated only while baking the terrain. Sampling
// world coordinates keeps the same ridgelines on both grid resolutions.
function rockField() {
  const random = generator(48231)
  const field = new Float32Array(256 * 256)
  for (let i = 0; i < field.length; i++) field[i] = random() * 2 - 1
  return (x, z) => {
    const i = floor(x),
      j = floor(z)
    const l = i & 255,
      r = (i + 1) & 255,
      lo = (j & 255) * 256,
      hi = ((j + 1) & 255) * 256
    const tx = x - i,
      tz = z - j,
      u = tx * tx * (3 - 2 * tx),
      v = tz * tz * (3 - 2 * tz)
    const a = field[lo + l] * (1 - u) + field[lo + r] * u
    const b = field[hi + l] * (1 - u) + field[hi + r] * u
    return a * (1 - v) + b * v
  }
}

const azimuth = Math.hypot(SPIRE_SUN[0], SPIRE_SUN[2])
const west = SPIRE_SUN[0] / azimuth,
  north = SPIRE_SUN[2] / azimuth

function relief(x, z, field) {
  let h = 4
  for (const ridge of crags) {
    const dx = (x - ridge[0]) / ridge[3],
      dz = (z - ridge[1]) / ridge[4]
    h += ridge[2] * exp(-1.38 * (dx * dx + dz * dz))
  }
  const radius = hypot(x, z * 1.14)
  const range = T.MathUtils.smoothstep(radius, 416, 698)
  // Bend the fault lines around broad shoulders. Steeper cuts follow
  // the same strike, interrupted by shorter, oblique fracture planes.
  const u = x + 43 * field(0.0085 * x, 0.009 * z)
  const v = z + 34 * field(0.012 * z + 59, 0.009 * x)
  const ridge = abs(field(0.008 * u + 0.004 * v, 0.013 * v - 0.007 * u))
  h += range * (231 + 116 * field(u * 0.0056, v * 0.006) - 144 * ridge)
  h -= 0.33 * max(0, h - 205)
  const block = field(0.028 * u - 0.017 * v, 0.015 * v + 0.008 * u)
  const joint = abs(field(0.044 * x + 0.02 * v, 0.024 * v - 0.014 * x))
  const detail = field(0.097 * x, 0.086 * z)
  h += (8 + 0.135 * h) * (block + 0.63 * joint + 0.25 * detail - 0.21)
  // A hanging valley opens Fir Hollow to the low setting sun. Work in
  // the sun's horizontal frame so both flanks still enclose the grove,
  // leaving room for tree crowns on the valley floor.
  const reach = (x - 232) * west + (z + 332) * north
  if (reach > 6) {
    const cross = abs((z + 332) * west - (x - 232) * north + 12 * field(0.009 * u, 0.006 * v))
    const valley = T.MathUtils.smoothstep(reach, 6, 36) * (1 - T.MathUtils.smoothstep(cross, 40, 151))
    const bed = 11 + reach * 0.081 + block * 6 + 2 * detail + 0.0028 * cross * cross
    h += min(0, bed - h) * valley
  }
  return h
}

// Keep the persistent terrain sampler separate from the temporary build
// arrays used while baking hillside shadows and charting the mesh.
function terrainHeight(heights, radius, step, size) {
  // Interpolate the actual grid triangles, including the diagonal split,
  // so roots and foundations never hover above a sloping hillside.
  return (x, z) => {
    const u = (x + radius) / step,
      v = (z + radius) / step
    const k = floor(u) + size * floor(v),
      a = u % 1,
      b = v % 1
    return (
      heights[k + 1] * min(a, 1 - b) +
      heights[k + size] * min(1 - a, b) +
      (a + b < 1 ? heights[k] * (1 - a - b) : heights[k + size + 1] * (a + b - 1))
    )
  }
}

function* massif(group, rock, contour, software, visibility, coast) {
  const step = software ? 6.25 : 4
  const radius = 800,
    size = (2 * radius) / step + 1
  const heights = new Float32Array(size * size)
  const shade = new Float32Array(size * size)
  const field = rockField()
  const last = size - 1
  for (let j = 0; j < size; j++) {
    const z = j * step - radius
    for (let i = 0; i < size; i++) {
      const x = i * step - radius
      const index = j * size + i
      const base = relief(x, z, field)
      const { ceiling, nearest, grade, shadow, bank } = contour(x, z)
      const influence = saturate((37 - nearest) / 30)
      const reliefY = base + max(0, grade - 4 - base) * influence * influence * (3 - 2 * influence)
      heights[index] = min(ceiling, coast(x, z, reliefY, nearest, grade))
      if (bank) {
        // A raised, irregular bed on the uphill side of Fir Hollow
        // brings the understorey into view over the edge of the deck.
        const shelf = T.MathUtils.smoothstep(nearest, 4.5, 10) * (1 - T.MathUtils.smoothstep(nearest, 18, 28))
        const lift = 3.2 + 0.9 * field(x * 0.18, z * 0.18) + 0.55 * field(x * 0.057, z * 0.08)
        heights[index] += bank * shelf * min(lift, max(0, grade + 1.4 - heights[index]))
      }
      shade[index] = 1 - shadow * 0.57
    }
    if (j % 4 === 0) yield
  }
  // The road cut only samples the closest 48 m. Carry its shoulders
  // into the high rock in both directions so the outer sample cannot
  // form a vertical curtain. Leave the sea shelves below the road alone.
  for (const sign of [1, -1]) {
    for (let j = 1; j <= last; j++) {
      const row = sign > 0 ? j : last - j
      for (let i = 1; i <= last; i++) {
        const col = sign > 0 ? i : last - i
        const k = row * size + col
        if (col * step - radius < -130) continue
        const neighbour = min(heights[k - sign], heights[k - sign * size])
        if (heights[k] <= neighbour + 2 * step) continue
        const rise = step * (3.06 + field(0.027 * col * step, 0.025 * row * step))
        heights[k] = min(heights[k], neighbour + rise)
      }
      if (j % 32 === 0) yield
    }
  }
  // Match the two triangles of Three's grid at each sample. Their
  // cross products simplify to height differences on a uniform grid.
  // Keep the original accumulation order across row and chart boundaries.
  const normals = new Float32Array(heights.length * 3)
  const area = step * step
  function addSlope(i, nx, nz) {
    const offset = i * 3
    normals[offset] += nx
    normals[offset + 1] += area
    normals[offset + 2] += nz
  }
  for (let j = 0; j < last; j++) {
    for (let i = j * size; i < j * size + last; i++) {
      const b = i + size,
        c = b + 1,
        d = i + 1
      const nx = step * (heights[i] - heights[d])
      const nz = step * (heights[i] - heights[b])
      addSlope(i, nx, nz)
      addSlope(b, nx, nz)
      addSlope(d, nx, nz)
      const sx = step * (heights[b] - heights[c])
      const sz = step * (heights[d] - heights[c])
      addSlope(b, sx, sz)
      addSlope(c, sx, sz)
      addSlope(d, sx, sz)
    }
    if (j % 16 === 0) yield
  }
  const color = new T.BufferAttribute(new Float32Array(heights.length * 3), 3)
  const rgb = new T.Color(),
    snow = new T.Color(0xbacde2),
    grass = new T.Color(0x749248)
  const horizons = [1, 2, 4, 8, 16, 29, 48]
  const direction = new T.Vector3().fromArray(SPIRE_SUN).normalize()
  const rays = horizons.map(k => ({
    dx: Math.round(-k * direction.x),
    row: Math.round(-k * direction.z) * size,
    distance: k * step
  }))
  const granite = new T.Color(0x8d9699)
  for (let i = 0; i < heights.length; i++) {
    if (!(i % 2048)) yield
    const h = heights[i]
    const x = (i % size) * step - radius,
      z = floor(i / size) * step - radius
    const slope =
      hypot(heights[i + 1] - heights[i - 1], heights[i + size] - heights[i - size]) / step / 2 || 0
    // Remnants of late snow collect on high ledges. Keep the dark
    // stone visible on abrupt slopes, even on the tallest peaks.
    const strata = field(0.09 * x + 0.032 * z, 0.087 * h - 0.018 * z)
    const cover = saturate((h - 179 + 19 * strata) / 68) * saturate(1.67 - 0.76 * slope)
    // The low sun lights the north-west faces. Trace a coarse horizon
    // so the gullies stay cool even when dynamic shadows are disabled.
    let obstruction = 0
    const column = i % size
    for (const ray of rays) {
      if (column < ray.dx || i < ray.row) break
      obstruction = max(obstruction, (heights[i - ray.row - ray.dx] - h) / ray.distance - direction.y)
    }
    const shelter = saturate(obstruction * 1.55)
    rgb
      .copy(granite)
      .lerp(grass, saturate(1.38 - slope * 1.6))
      .lerp(snow, cover)
    const pocket =
      column > 1 && column < last - 1 && i > 2 * size && i < heights.length - 2 * size
        ? saturate(
            (heights[i - 2] + heights[i + 2] + heights[i - 2 * size] + heights[i + 2 * size] - 4 * h) /
              (7 * step)
          )
        : 0
    rgb.multiplyScalar(shade[i] * (1.24 + 0.32 * strata + cover * 0.48) * (1 - 0.59 * pocket))
    // Broken olive seams follow pockets of moisture in the rock.
    const crease = field(0.04 * x, 0.035 * z) + 0.49 * strata
    const moss = saturate(1.1 * shelter + crease + 0.73 * pocket - 0.36) * (1 - cover)
    rgb.lerp(grass, moss * 0.52).multiplyScalar((1 - 0.66 * shelter) * (1 - 0.56 * moss))
    color.setXYZ(i, rgb.r * (1 - 0.15 * shelter), rgb.g, rgb.b * (1 + 0.15 * shelter))
  }

  const height = terrainHeight(heights, radius, step, size)

  function tint(k, factor) {
    color.setXYZ(k, color.getX(k) * factor, color.getY(k) * factor, color.getZ(k) * factor)
  }
  function shadeRoots(x, z, h, sink = tint, weight = 0.62) {
    const u = (x + radius) / step,
      v = (z + radius) / step
    const reach = (h * 0.45) / step
    for (let j = floor(v - reach); j <= v + reach; j++) {
      for (let i = floor(u - reach); i <= u + reach; i++) {
        const k = j * size + i
        const r = ((i - u - reach * 0.21) ** 2 + (j - v - reach * 0.24) ** 2) / (reach * reach)
        const factor = 1 - weight * max(0, 1 - r) ** 2
        sink(k, factor)
      }
    }
  }
  const faceTrees = yield* woodland(group, height, contour, software, shadeRoots)

  // Project by dominant axis per triangle. Prevent UV collapse on steep
  // cuts while sharing vertices, shading and normals across chart seams.
  // Assign each chart vertex once. Delay allocating the output
  // attributes until the active grid area and seam count are known.
  const indices = new Uint32Array(last * last * 6)
  const ends = []
  const remap = new Int32Array(heights.length * 3)
  let used = 0,
    count = 0
  function vertex(i, axis) {
    const key = i * 3 + axis
    if (!remap[key]) remap[key] = ++count
    indices[used++] = remap[key] - 1
  }
  // Narrow cells keep whole rock spurs behind the camera out of the
  // draw without splitting any normals, UV charts or shadow triangles.
  const cell = 8
  for (let row = 0; row < last; row += cell) {
    for (let col = 0; col < last; col += cell) {
      for (let j = row; j < min(row + cell, last); j++) {
        for (let i = col; i < min(col + cell, last); i++) {
          const k = j * size + i
          if (heights[k] + heights[k + 1] + heights[k + size] + heights[k + size + 1] === 0) continue
          const dx = abs(heights[k + 1] - heights[k]) + abs(heights[k + size + 1] - heights[k + size])
          const dz = abs(heights[k + size] - heights[k]) + abs(heights[k + size + 1] - heights[k + 1])
          const axis = max(dx, dz) < step * 2 ? 0 : dx > dz ? 1 : 2
          vertex(k, axis)
          vertex(k + size, axis)
          vertex(k + 1, axis)
          vertex(k + size, axis)
          vertex(k + size + 1, axis)
          vertex(k + 1, axis)
        }
      }
      if (used > (ends.at(-1) || 0)) ends.push(used)
    }
    yield
  }
  const g = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const norm = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const colours = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const tex = new T.BufferAttribute(new Float32Array(count * 2), 2)
  const normal = new T.Vector3()
  for (let i = 0; i < heights.length; i++) {
    if (!(i % 4096)) yield
    const x = (i % size) * step - radius,
      z = floor(i / size) * step - radius,
      y = heights[i]
    normal.fromArray(normals, 3 * i).normalize()
    for (let axis = 0; axis < 3; axis++) {
      const j = remap[3 * i + axis] - 1
      if (j < 0) continue
      pos.setXYZ(j, x, y, z)
      norm.setXYZ(j, normal.x, normal.y, normal.z)
      colours.copyAt(j, color, i)
      tex.setXY(j, (axis === 1 ? z : x) / 19, (axis ? y : z) / 19)
    }
  }
  g.setAttribute('position', pos)
  g.setAttribute('normal', norm)
  g.setAttribute('color', colours)
  g.setAttribute('uv', tex)
  g.setIndex(
    new T.BufferAttribute(
      count > 65535 ? indices.slice(0, used) : new Uint16Array(indices.subarray(0, used)),
      1
    )
  )
  const mesh = new T.Mesh(g, rock)
  mesh.name = 'Spire · north face'
  // Let trunks and roadside rock reject hidden cliff pixels before the
  // mountain samples its rock maps. Keep the sky (5) behind the summit.
  mesh.renderOrder = 4
  mesh.receiveShadow = true
  group.add(mesh)
  yield* registerSlope(visibility, mesh, ends, 220, 0.5)
  // Landmark trees are planted after the cliff charts are split.
  // Darken all copies of each vertex, including chart seams.
  const paint = g.attributes.color
  function darkenRock(k, factor) {
    for (let axis = 0; axis < 3; axis++) {
      const j = remap[k * 3 + axis] - 1
      if (j < 0) continue
      paint.setXYZ(j, paint.getX(j) * factor, paint.getY(j) * factor, paint.getZ(j) * factor)
    }
  }
  height.shadeRoots = (x, z, h) => shadeRoots(x, z, h, darkenRock, 0.94)
  height.castRock = function* (light) {
    for (let i = 0; i < g.index.count; i += 24000) {
      const faces = g.index.array.subarray(i, i + 24000)
      light.draw(pos.array, faces, faces.length)
      yield
    }
  }
  return { height, faceTrees }
}

function* woodland(group, ground, contour, software, shadeRoots) {
  const random = generator(874)
  const trees = new Map()
  const trials = software ? 9200 : 16400
  // Young trees form a second layer on the broken slope behind the
  // trunks. Batch them alongside the existing camera-facing firs.
  for (let i = 0; i < trials + (software ? 750 : 1220); i++) {
    if (i % 384 === 0) yield
    const bank = i >= trials
    const x = bank ? 246 + random() * 292 : (random() - 0.5) * 1190,
      z = bank ? -425 + random() * 268 : (random() - 0.5) * 978
    const y = ground(x, z)
    const d = contour(x, z).nearest
    const fringe = sin(z * 0.088 + cos(x * 0.046)) + cos(x * 0.108)
    if (bank && (d > 37 || d < 10)) continue
    if (x < -145 && abs(ground(x, z + 2) - y) > 1.2) continue
    if (hypot(x + 457, z - 181) < 27) continue
    if (y > 110 + 12 * fringe || y < 3 || abs(ground(x + 2, z) - y) > 2.8 || d < 7 || fringe < -1.3) continue
    const h = (5 + 17 * random()) * (1 - 0.36 * saturate((y - 74) / 42))
    // A fir rooted in a near-vertical face exposes the squared-off
    // atlas base. Check downhill in both axes before planting.
    if (d < 78 && max(abs(y - ground(x, z + 2)), abs(y - ground(x, z - 2)), abs(y - ground(x - 2, z))) > 3.1)
      continue
    const key = floor(x / 183) + 32 * floor(z / 183)
    if (!trees.has(key)) trees.set(key, [])
    trees.get(key).push({ x, y, z, h, close: d < 38, bank })
    shadeRoots(x, z, h)
  }
  const map = courseTextures(group).load('/spire/firs.webp')
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  const wood = new T.MeshBasicMaterial({ map, side: T.DoubleSide, vertexColors: true, alphaTest: 0.43 })
  // Left and right half-widths at the crown of each fir in firs.webp.
  // Keep 3% of the tile clear of the needles for filtering. Moving the UV
  // and vertex together cuts off empty corners without stretching the tree.
  const tips = [[0.28, 0.4], [0.52, 0.8], [0.22, 0.28]]
  // Rotate only the roadside crowns around their vertical axes. Looking
  // along a static third plane used to leave a vertical line in the canopy.
  const patches = []
  // The cards face the camera. Project a tapered crown instead, so a
  // camera pan cannot move the light on the road or shade an empty
  // corner of the transparent atlas. Drop this copy after the bake.
  const crowns = []
  ground.castFirs = function* (light) {
    const triangle = [0, 1, 2]
    for (let i = 0; i < crowns.length; i++) {
      if (i % 512 === 0) yield
      light.draw(crowns[i], triangle, 3)
    }
  }
  for (const grove of trees.values()) {
    yield
    const pos = [],
      near = [],
      tex = [],
      rgb = [],
      indices = []
    // Keep all mutable crowns in one prefix so distant static planes
    // never need to be uploaded a second time.
    grove.sort((a, b) => b.close - a.close)
    for (const { x, y, z, h, close, bank } of grove) {
      const yaw = random() * Math.PI,
        width = h * (bank ? 0.248 + 0.199 * random() : 0.224 + 0.119 * random())
      const cell = floor(random() * 3)
      const u = cell * 0.25
      const [left, right] = tips[cell]
      const sun = 0.41 + 0.62 * random() + 0.19 * sin(z * 0.18 + x * 0.06)
      const lean = (random() - 0.5) * h * (bank ? 0.21 : 0.09)
      const dx = -north * width * 0.58,
        dz = west * width * 0.58
      crowns.push([x - dx, y, z - dz, x + dx, y, z + dz, x + lean, y + h - 0.53, z])
      if (close) near.push({ i: pos.length / 3, x, z, width, lean, left, right })
      const count = close ? 1 : 2
      for (let n = 0; n < count; n++) {
        const angle = yaw + (n * Math.PI) / count
        const dx = cos(angle) * width,
          dz = sin(angle) * width
        const i = pos.length / 3
        const foot = y - max(1.2, h * 0.14),
          top = y + h - 0.53
        pos.push(
          x - dx,
          foot,
          z - dz,
          x + dx,
          foot,
          z + dz,
          x + dx * right + lean,
          top,
          z + dz * right,
          x - dx * left + lean,
          top,
          z - dz * left
        )
        tex.push(u + 0.002, 0, u + 0.248, 0, u + 0.125 + 0.123 * right, 1, u + 0.125 - 0.123 * left, 1)
        rgb.push(0.19, 0.2, 0.18, 0.19, 0.2, 0.18, sun, sun * 0.94, sun * 0.84, sun, sun * 0.94, sun * 0.84)
        indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
    g.setIndex(indices)
    const mesh = new T.Mesh(g, wood)
    mesh.name = 'Spire · subalpine firs'
    group.add(mesh)
    if (near.length) {
      g.computeBoundingSphere()
      g.boundingSphere.radius += 12
      const attribute = g.attributes.position
      // StreamDrawUsage accepts frequent writes on WebGL while Three's
      // WebGPU backend still checks the version before uploading again.
      attribute.setUsage(T.StreamDrawUsage)
      patches.push({ near, attribute, last: new T.Vector3(Infinity, 0, Infinity) })
    }
  }
  return camera => {
    for (const { near, attribute, last } of patches) {
      if (last.distanceToSquared(camera) < 0.09) continue
      let changed = false
      for (const { i, x, z, width, lean, left, right } of near) {
        const dx = camera.x - x,
          dz = camera.z - z
        if (dx * dx + dz * dz > 320 * 320 && Number.isFinite(last.x)) continue
        const scale = width / max(0.01, hypot(dx, dz))
        const a = dz * scale,
          b = dx * scale
        attribute.setX(i, x - a).setZ(i, z + b)
        attribute.setX(i + 1, x + a).setZ(i + 1, z - b)
        attribute.setX(i + 2, x + a * right + lean).setZ(i + 2, z - b * right)
        attribute.setX(i + 3, x - a * left + lean).setZ(i + 3, z + b * left)
        changed = true
      }
      last.copy(camera)
      if (changed) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, near.length * 12)
        attribute.needsUpdate = true
      }
    }
  }
}

// Chamfered corners, a channel under each bearing and a foot flared
// into the slope. Follow the deck heading around the Raptor shortcut.
function pier(skin, top, foot, across, size, ground) {
  const depth = top.y - foot.y
  const section = [
    [0.76, -1, 0.96],
    [1, -0.78, 1],
    [1, -0.29, 0.84],
    [0.91, -0.24, 0.43],
    [0.91, 0.24, 0.45],
    [1, 0.29, 0.83],
    [1, 0.78, 1],
    [0.76, 1, 0.91],
    [-0.76, 1, 0.91],
    [-1, 0.78, 1],
    [-1, 0.29, 0.83],
    [-0.91, 0.24, 0.45],
    [-0.91, -0.24, 0.43],
    [-1, -0.29, 0.84],
    [-1, -0.78, 1],
    [-0.76, -1, 0.96],
    [0.76, -1, 0.96]
  ]
  const profile = [
    [depth, 1.26, 0.18],
    [depth - 3, 1.19, 0.43],
    [2.54, 0.96, 0.84],
    [1.93, 1.21, 0.46],
    [1.84, 1.21, 0.93],
    [1.53, 1.21, 0.72],
    [1.46, 1.12, 0.29],
    [0.65, 1.12, 0.49]
  ]
  skin.strip(
    profile.map(([drop, width, ao], row) =>
      section.map(([x, z, gain], i) => {
        const a = 0.86 * x * width * size
        const b = 1.1 * z * width * size
        const c = gain * ao
        const px = top.x + a * across.x - b * across.z
        const pz = top.z + a * across.z + b * across.x
        // At the west abutment the cliff falls over five metres across
        // a footing. Bury the entire rim, including its downhill corners.
        const d = row ? drop : max(drop, top.y - ground(px, pz) + 1)
        return [px, top.y - d, pz, i / 16 + top.z, d / 5.1, c * 0.74, c * 0.84, c]
      })
    )
  )
}

// The upper section is cable stayed, leaving both lower roads entirely
// clear. A pair of tapered girders supports each of the curved approaches.
function* viaduct(group, track, ground, visibility, stone) {
  const members = []
  // Each open hexagonal sleeve costs the same twelve triangles as a box.
  // The ends disappear into the tower and socket. Smooth normals keep
  // the sunset from blinking on and off along a single bright bevel.
  const sleeves = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1, true)
  sleeves.computeBoundingBox()
  const sheath = new T.MeshStandardMaterial({ color: 0xd7cbbc, roughness: 0.9 })
  const stays = new T.InstancedMesh(sleeves, sheath, 64)
  stays.name = 'Spire · cable stays'
  stays.castShadow = stays.receiveShadow = true
  stays.count = 0
  const skin = spireSheets()
  const up = new T.Vector3(0, 1, 0),
    dir = new T.Vector3()
  const steel = 0x315560,
    enamel = 0xcd4930,
    concrete = 0x777471
  const part = new T.Object3D()
  const rotation = new T.Matrix4(),
    transverse = new T.Vector3(),
    normal = new T.Vector3()
  function member(a, b, width, depth, face, overlap = 0) {
    part.position.lerpVectors(a, b, 0.5)
    dir.subVectors(b, a)
    part.scale.set(width, dir.length() + overlap, depth)
    dir.normalize()
    // Lock the broad face to the deck normal or the front of the tower.
    // A shortest-arc rotation alone rolls the section as the road turns.
    if (face) {
      transverse.crossVectors(dir, face).normalize()
      normal.crossVectors(transverse, dir)
      part.quaternion.setFromRotationMatrix(rotation.makeBasis(transverse, dir, normal))
    } else part.quaternion.setFromUnitVectors(up, dir)
    part.updateMatrix()
    return part.matrix.clone()
  }
  function beam(a, b, width, depth, color, face, overlap) {
    members.push([member(a, b, width, depth, face, overlap), color])
  }
  function at(s, x, dy, route = 0) {
    const p = track.sample(s, x, route)
    return new T.Vector3(p.x, p.y + dy, p.z)
  }
  function support(s, route, offset) {
    // The cap is horizontal. Align its 1.4 m section vertically even as
    // the track turns. A shortest-arc rotation rolls the 2.5 m face up
    // through the pavement at oblique headings (e.g. the 551 m pier).
    const a = at(s, -offset, -1.64, route),
      b = at(s, offset, -1.64, route)
    dir.subVectors(b, a)
    const span = dir.length()
    dir.normalize()
    const across = dir.clone()
    const front = new T.Vector3().crossVectors(up, across)
    const frame = new T.Matrix4().makeBasis(up, across, front)
    const center = new T.Vector3().lerpVectors(a, b, 0.5)
    const bar = (drop, height, length, width, paint) => {
      const cap = frame.clone().scale(new T.Vector3(height, length, width))
      cap.setPosition(center.x, center.y - drop, center.z)
      members.push([cap, paint])
    }
    bar(0, 1.4, span, 2.5, steel)
    const tower = offset === 8
    const left = ground(a.x, a.z),
      right = ground(b.x, b.z)
    const clearance = min(a.y - left, b.y - right)
    const raised = clearance > (route ? 1.55 : 3.5)
    for (const [point, base] of [
      [a, left],
      [b, right]
    ]) {
      const foot = point.clone()
      foot.y = base - 4
      if (foot.y >= point.y) continue
      if (raised) {
        pier(skin, point, foot, across, tower ? 2.13 : 1, ground)
      } else {
        beam(foot, point, 1.7, 2.25, concrete, front)
        beam(point.clone().addScaledVector(up, -1.5), point, 2.3, 2.8, steel, front)
      }
    }
    if (raised) {
      const edge = span + (tower ? 4.2 : 1.98)
      const width = tower ? 5.61 : 2.8
      bar(0.39, 0.57, edge, width, 0x303b40)
      bar(0.19, 0.14, edge + 0.18, width + 0.24, 0x924532)
      bar(0.75, 0.15, edge + 0.14, width + 0.15, 0x33323a)
      // Lock the tall pairs together below the deck.
      for (let d = 11; d < clearance; d += 15) {
        bar(d, 1.32, span, 1.52, 0x655c54)
        bar(d - 0.66, 0.18, span, 1.74, 0x8d7561)
      }
    }
  }
  const firstBay = 1832, lastBay = 2272
  for (let s = 0; s < track.length; s += 29) {
    if (s >= firstBay - 8 && s <= lastBay) continue
    support(s, 0, track.branch(s) ? 1.55 : 5.7)
    if (s % 928 === 0) yield
  }
  for (const cut of track.cuts) {
    for (let s = cut.start + 25; s < cut.end; s += 33) support(s, cut.route, 1.65)
    yield
  }
  // Seat the curved approach before the switchback. Both towers and
  // the approach piers sit at joints in the 8 m truss bays.
  for (const s of [firstBay, 1856, 1880, 1936, 2240, lastBay - 8]) support(s, 0, 7)
  const firstTower = 2000
  for (const s of [firstTower, 2176]) {
    yield
    const axis = at(s + 1, 0, 0).sub(at(s - 1, 0, 0))
    axis.y = 0
    axis.normalize()
    support(s, 0, 8)
    for (const side of [-1, 1]) {
      // A low knee carries a level bearing out to each pylon. The top
      // of the diagonal must stay below the downhill edge of the road.
      beam(at(s, side * 8, -2.84), at(s, side * 11.6, -1.12), 2.56, 3, steel, axis)
      beam(at(s, side * 9.85, -1.15), at(s, side * 13.12, -1.15), 3.76, 1.3, steel, up)
      beam(at(s, side * 11.6, -1), at(s, side * 7, 59), 2.15, 3, enamel, axis)
      // External flanges, segmented seams and caps on the tapered pylon.
      const post = (y, dx, dz) =>
        at(s, side * (11.6 - ((y + 1) * 4.6) / 60 + dx), y).addScaledVector(axis, dz)
      for (const face of [-1, 1]) {
        for (const dx of [-0.86, 0.86]) {
          beam(post(0, dx, 1.56 * face), post(59, dx, 1.56 * face), 0.22, 0.24, 0xd84c2e, axis)
        }
        beam(post(1, 0, 1.52 * face), post(58, 0, 1.52 * face), 0.36, 0.12, 0x6c2820, axis)
        for (let y = 3; y < 59; y += 4.6) {
          beam(post(y, -1, 1.67 * face), post(y, 1, 1.67 * face), 0.14, 0.13, 0x802c23, axis)
        }
      }
      for (const [y, w, d, c] of [
        [1.6, 2.8, 3.9, steel],
        [2.1, 2.5, 3.56, enamel],
        [59, 2.6, 3.7, steel],
        [59.4, 1.96, 2.89, enamel]
      ]) {
        beam(post(y, 0, 0), post(y + 0.32, 0, 0), w, d, c, axis)
      }
      for (const sign of [-1, 1]) {
        // End the backstays over the piers at 1936 and 2240. Longer
        // chords across the approach bends pass through the rail.
        const outer = s === firstTower ? sign < 0 : sign > 0
        for (let k = 1; k <= 8; k++) {
          const anchor = s + sign * k * (outer ? 8 : 10)
          const boot = at(anchor, side * 11.04, -0.84)
          const end = post(30 + k * 3.3, 0, 0)
          stays.setMatrixAt(stays.count++, member(boot, end, 0.31, 0.31, axis))
          beam(boot, boot.clone().lerp(end, 0.066), 0.48, 0.48, 0x28363d, axis)
          beam(boot.clone().lerp(end, 0.064), boot.clone().lerp(end, 0.072), 0.54, 0.54, 0xe3ad48, axis)
          // Carry each shoe back into the main girder, across the edge lattice.
          beam(at(anchor, side * 7, -1.12), at(anchor, side * 11.46, -1.12), 1.2, 1.4, steel, up)
        }
      }
    }
    for (const y of [17, 53, 57]) {
      const w = 11.6 - ((y + 1) * 4.6) / 60
      // Assemble I-sections in the tower's coordinate system so the
      // narrow flange faces the street even where the deck turns.
      const section = (x, h, z, width, height, depth, color) => {
        const part = new T.Object3D()
        part.position.copy(at(s, x, y + h)).addScaledVector(axis, z)
        part.rotation.y = Math.atan2(axis.x, axis.z)
        part.scale.set(width, height, depth)
        part.updateMatrix()
        members.push([part.matrix, color])
      }
      for (const dy of [-1.35, 1.35]) {
        section(0, dy, 0, w * 2, 0.62, 0.93, 0x8c3026)
        for (const edge of [-1, 1]) section(0, dy + edge * 0.3, 0, w * 2, 0.1, 1.54, enamel)
        for (let j = 1; j < 8; j++) {
          const x = w * (j / 4 - 1)
          section(x, dy, 0, 0.105, 0.55, 1.46, 0xbe402b)
          if ((j % 2 === 0) === dy > 0) {
            section(x, dy - Math.sign(dy) * 0.26, 0, 0.83, 0.85, 1.11, 0xb6432e)
          }
        }
      }
      for (let j = 0; j < 8; j++) {
        const x = w * (j / 4 - 1),
          dy = j % 2 ? 1.35 : -1.35
        beam(at(s, x, y - dy), at(s, x + w / 4, y + dy), 0.38, 0.88, 0x842c21, axis)
      }
      for (const side of [-1, 1])
        beam(at(s, side * w, y - 1.62), at(s, side * w, y + 1.62), 2.38, 3.18, 0x992a1b, axis)
    }
  }
  yield
  // Carry the girders past the cable anchors to the rock abutments.
  // The exit road is still high above the valley at the last backstay.
  for (let s = firstBay; s <= lastBay; s += 8) {
    beam(at(s, -9, -2.35), at(s, 9, -2.35), 0.52, 0.54, steel, up)
    for (const side of [-1, 1]) {
      beam(at(s, side * 9, -2.35), at(s, side * 9, -0.5), 0.44, 0.6, enamel)
      if (s === lastBay) continue
      // At the steep first bearing, extend the upper corner of the
      // girder back onto the cap. Overlap the remaining joints slightly.
      const overlap = s === firstBay ? 0.48 : 0.21
      beam(at(s, side * 7, -2.1), at(s + 8, side * 7, -2.1), 1.7, 2.3, steel, up, overlap)
      beam(at(s, side * 9, -2.35), at(s + 8, side * 9, -2.35), 0.38, 0.56, 0x75271a, up, 0.06)
      beam(at(s, side * 9, -2.35), at(s + 8, side * 9, -0.5), 0.26, 0.35, steel, up)
      beam(at(s, side * 9, -1.1), at(s + 8, side * 9, -1.1), 1, 1, enamel, up, 0.13)
    }
  }
  yield
  const piers = yield* skin.finish(
    group,
    visibility,
    'concrete piers',
    new T.MeshStandardMaterial({
      map: stone,
      roughness: 0.9,
      vertexColors: true
    })
  )
  piers.castShadow = piers.receiveShadow = true
  const profile = new T.BoxGeometry()
  const normals = profile.attributes.normal
  const pigment = new T.BufferAttribute(new Float32Array(normals.count * 3), 3)
  for (let i = 0; i < pigment.count; i++) {
    const f = normals.getY(i) < 0 ? 0.44 : normals.getX(i) ? 0.71 : 1
    pigment.setXYZ(i, f, f, f)
  }
  profile.setAttribute('color', pigment)
  const mesh = new T.InstancedMesh(
    profile,
    new T.MeshStandardMaterial({ roughness: 0.56, metalness: 0.24, vertexColors: true }),
    members.length
  )
  mesh.name = 'Spire · high crossing'
  mesh.castShadow = mesh.receiveShadow = true
  members.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, new T.Color(color))
  })
  group.add(mesh, stays)
  // Tall pylons and diagonal beams can pass through the camera
  // frustum even when their centres are behind the car. Test whole groups
  // of beams, retaining nearby casters and matching each tint to its matrix.
  const cells = []
  const beamBox = new T.Box3()
  profile.computeBoundingBox()
  // Keep each group small enough to reject the under-deck truss
  // without losing its exposed cable sockets or the other verge.
  for (let i = 0; i < members.length; i += 3) {
    if (i % 384 === 0) yield
    const end = min(i + 3, members.length)
    const box = new T.Box3()
    for (let j = i; j < end; j++) {
      box.union(beamBox.copy(profile.boundingBox).applyMatrix4(members[j][0]))
    }
    cells.push({
      box,
      offset: i,
      count: end - i,
      matrices: mesh.instanceMatrix.array.slice(i * 16, end * 16),
      colours: mesh.instanceColor.array.slice(i * 3, end * 3)
    })
  }
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
  mesh.instanceColor.setUsage(T.StreamDrawUsage)
  return (frustum, eye, sunMap, hidden) => {
    let count = 0,
      first = Infinity,
      end = 0
    for (const cell of cells) {
      const outside = frustum && !frustum.intersectsBox(cell.box)
      if ((outside && (!sunMap || cell.box.distanceToPoint(eye) > 72)) || hidden?.(cell.box)) {
        cell.offset = -1
        continue
      }
      if (cell.offset !== count) {
        mesh.instanceMatrix.array.set(cell.matrices, 16 * count)
        mesh.instanceColor.array.set(cell.colours, 3 * count)
        cell.offset = count
        first = min(first, count)
        end = count + cell.count
      }
      count += cell.count
    }
    if (end) uploadInstances(mesh, first, end)
    mesh.count = count
    mesh.visible = !!count
  }
}

export function addSpire(group, track, software) {
  return finishBuild(addSpireSteps(group, track, software))
}

export function* addSpireSteps(group, track, software) {
  const loader = courseTextures(group)
  function map(file, colour = true) {
    const tex = loader.load('/' + file + '.webp')
    if (colour) tex.colorSpace = T.SRGBColorSpace
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    tex.anisotropy = 4
    return tex
  }
  const rock = new T.MeshStandardMaterial({
    map: map('caldera/plate'),
    normalMap: software ? null : map('caldera/plate-n', false),
    vertexColors: true,
    roughness: 0.95
  })
  const contour = contours(track)
  yield
  const visibility = roadVisibility(Infinity, group.userData.deckOcclusion)
  const { height: ground, faceTrees } = yield* massif(
    group,
    rock,
    contour,
    software,
    visibility,
    shore(track)
  )
  group.userData.spireGround = ground
  group.userData.spireSoil = yield* spireBanks(group, track, ground, contour, visibility, map, software)
  yield
  const crossing = yield* viaduct(group, track, ground, visibility, map('vale/limestone'))
  yield
  const water = yield* spireCoast(group, track, visibility, software)
  return (time, _dt, camera, scale = 1, sunMap = true) => {
    // Only a live shadow map needs pylons and piers behind the eye.
    const frustum = visibility.update(camera, sunMap, scale)
    const hidden = group.userData.deckOcclusion?.forView(camera)
    water(time, frustum, hidden)
    crossing(frustum, camera?.position, sunMap, hidden)
    if (camera?.position) faceTrees(camera.position)
  }
}
