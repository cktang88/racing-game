import * as T from 'three'
import { courseTextures } from './textures.js'
import { randomSource } from './lido-batch.js'
import { rockyShore, stackWash, tide } from './spire-tide.js'
import { SPIRE_WIND, swellProfile } from './ocean.js'

const { min, max, sin, cos, hypot, abs } = Math
const clamp = v => min(1, max(0, v))
const blend = (a, b, t) => a + (b - a) * t
const swell = a => sin(a) + 0.52 * cos(2.41 * a) + 0.22 * sin(6.7 * a)

// Scan-convert the winding outline once per terrain row. A single left
// boundary per row would bridge the narrow inlet below the light station.
export function shore(track) {
  const line = [{ x: -130, z: -900 }, { x: -138, z: -345 }]
  for (let s = 2275; s <= 3600; s += 3) line.push(track.sample(s))
  line.push({ x: -191, z: 455 }, { x: -195, z: 900 })
  const beacon = track.sample(3240, 35)
  const rows = new Map()
  return (x, z, base, near, grade) => {
    if (x > 94) return base
    let row = rows.get(z)
    if (!row) {
      row = []
      for (let i = 1; i < line.length; i++) {
        const p = line[i - 1], q = line[i]
        if ((p.z > z) !== (q.z > z)) row.push(blend(p.x, q.x, (z - p.z) / (q.z - p.z)))
      }
      rows.set(z, row)
    }
    let sea = false
    for (const edge of row) if (x < edge) sea = !sea
    if (!sea) {
      // A row may contain two land intervals across the inlet. Taper
      // each to its own shore so one point cannot lift its neighbour.
      if (near < 0 || abs(z) < 157) return base
      let edge = -Infinity
      for (const r of row) if (r <= x) edge = max(r, edge)
      const width = 164 + 19 * swell(z * 0.048)
      const f = clamp((x - edge) / width)
      const taper = clamp((near - 6) / 28) * T.MathUtils.smoothstep(abs(z), 157, 261)
      return base * blend(1, f ** 0.84, taper)
    }
    // Expose jagged strata below the narrow ribbon of road. Keep the
    // lighthouse on a higher shelf of rock with a neck back to the road.
    const neck = hypot(x - beacon.x, z - beacon.z)
    const lip = 3.7 + 1.1 * swell(z * 0.31 - 0.18 * x)
    const toe = 30 + 5.1 * swell(0.049 * x + z * 0.082)
    const t = clamp((near - lip) / (toe - lip))
    const scallop = 2.8 * swell(0.61 * x + 0.33 * z) + 1.4 * cos(x * 1.91 + z * 0.31)
    const slope = blend(grade - 3.2, -2, t ** 0.81) + t * scallop
    const station = beacon.y - 3.5 + min(0, 20 - neck) * 2.3 + clamp((neck - 16) / 6) * scallop
    return max(0, station, t >= 1 ? 0 : slope)
  }
}

// Build connected strips, keeping the UV seams of each rock separate.
// Each stack, breaker and wall panel gets its own visibility cell.
export function spireSheets(alpha = false) {
  const xyz = [], uv = [], rgb = [], indices = [], ends = []
  function strip(rows, extend = false) {
    const n = rows[0].length
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < n; i++) {
        const k = xyz.length / 3
        const [x, y, z, u, v, r, g = r, b = r, a = 1] = rows[j][i]
        xyz.push(x, y, z)
        uv.push(u, v)
        rgb.push(r, g, b)
        if (alpha) rgb.push(a)
        if (i && j) indices.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
      }
    }
    if (extend) ends[ends.length - 1] = indices.length
    else ends.push(indices.length)
  }
  function* finish(group, visibility, name, material, detail) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, alpha ? 4 : 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    yield
    // Share the same face-weighted normals across strip vertices, but
    // cap the work per slice while the menu is accepting input.
    const positions = geo.attributes.position
    const normal = new T.BufferAttribute(new Float32Array(xyz.length), 3)
    const edge = new T.Vector3(),
      side = new T.Vector3(),
      origin = new T.Vector3()
    function add(i) {
      normal.setXYZ(i, normal.getX(i) + edge.x, normal.getY(i) + edge.y, normal.getZ(i) + edge.z)
    }
    for (let i = 0; i < indices.length; i += 3) {
      if (i % 12288 === 0) yield
      const a = indices[i],
        b = indices[i + 1],
        c = indices[i + 2]
      origin.fromBufferAttribute(positions, b)
      side.fromBufferAttribute(positions, a).sub(origin)
      edge.fromBufferAttribute(positions, c).sub(origin).cross(side)
      add(a)
      add(b)
      add(c)
    }
    for (let i = 0; i < normal.count; i++) {
      if (i % 8192 === 0) yield
      edge.fromBufferAttribute(normal, i).normalize()
      normal.setXYZ(i, edge.x, edge.y, edge.z)
    }
    geo.setAttribute('normal', normal)
    yield
    const mesh = new T.Mesh(geo, material)
    mesh.name = 'Spire · ' + name
    group.add(mesh)
    yield* visibility.registerSteps(mesh, ends, alpha ? 1.25 : undefined, null, detail)
    return mesh
  }
  return { strip, finish }
}

// Short wind-pruned crowns collect on the broadest ledges. Interpolate
// along a real mesh edge so that their roots follow the fractured ridge.
function copse(brush, row, below, crest, seed) {
  let planted = false
  for (let i = 1; i <= (row.length - 1) / (crest ? 2 : 1); i++) {
    const [x, y, z] = row[i - 1],
      [xx, yy, zz] = row[i]
    const [bx, by, bz] = below[i]
    const length = hypot(xx - x, zz - z)
    if (!crest && abs(by - yy) > 1.35 * hypot(bx - xx, bz - zz)) continue
    if (abs(yy - y) > length || sin(x * 0.14 + z * 0.24) + seed() < -0.12) continue
    for (let d = seed() * 3; d < length; d += 1.1 + 2.7 * seed()) {
      const a = d / length
      const px = blend(x, xx, a),
        pz = blend(z, zz, a),
        py = blend(y, yy, a)
      const h = (2.1 + seed() ** 2 * 5.2) * (crest ? 0.8 : 0.95)
      const w = h * (0.32 + 0.27 * seed())
      const shift = h * seed() * 0.28
      const tone = 0.26 + 0.62 * seed()
      const u = Math.floor(seed() * 3) * 0.25
      const yaw = seed() * Math.PI
      for (const angle of [yaw, yaw + Math.PI * 0.5]) {
        const dx = cos(angle) * w,
          dz = sin(angle) * w
        brush.strip(
          [
            [
              [px - dx, py - h * 0.32, pz - dz, u + 0.003, 0, 0.15],
              [px + dx, py - h * 0.32, pz + dz, u + 0.247, 0, 0.15]
            ],
            [
              [px - dx + shift, py + h, pz - dz, u + 0.003, 1, tone, tone, tone * 0.6],
              [px + dx + shift, py + h, pz + dz, u + 0.247, 1, tone, tone, tone * 0.6]
            ]
          ],
          planted
        )
        // Cull a whole stand at once instead of each crossed card.
        planted = true
      }
    }
  }
}

// Keep both rows touched by stackWash, the complete ridgeline and every
// edge carrying trees. Distant faces can span the smaller horizontal
// fractures using the original UVs, normals and vertex colours.
const ledges = [0, 1, 4, 7, 8, 9, 10]
const teeth = [0, 1, 4, 7, 10]
function distantStack(indices, stack) {
  if (!stack) return // Preserve wooded headlands and the continuous coastal shelf.
  const { n, rings } = stack
  const result = new indices.constructor((rings.length - 1) * n * 6)
  let k = 0
  for (let j = 1; j < rings.length; j++) {
    const lower = indices[0] + rings[j - 1] * (n + 1)
    const upper = indices[0] + rings[j] * (n + 1)
    for (let i = 0; i < n; i++) {
      result[k++] = lower + i
      result[k++] = upper + i
      result[k++] = upper + i + 1
      result[k++] = lower + i
      result[k++] = upper + i + 1
      result[k++] = lower + i + 1
    }
  }
  return result
}

// The windward faces break off in slabs. Keep a long, tilted crest
// above the wash, with narrow offshore teeth and broad wooded points.
function outcrop(stone, surf, brush, random, x, z, rx, rz, h, strike) {
  const phase = random() * 9,
    c = cos(strike),
    s = sin(strike)
  const point = clamp((rx - 20) / 36)
  const n = h > 28 ? 48 : h > 9 ? 24 : 10
  const repeats = max(1, Math.round(((rx + rz) * Math.PI) / 17))
  const backbone = 0.23 + 0.35 * point + 0.11 * sin(phase * 4.7)
  const lean = 0.28 * cos(phase) * (1 - point * 0.63)
  const tilt = cos(phase * 2.1) * 0.33 + point * 0.17
  const seed = randomSource(32768 + Math.floor(phase * 1777))
  const rock = []
  for (const [t, width, light] of [
    [0, 1, 0.15],
    [0.05, 0.96, 0.32],
    [0.1, 0.94, 0.68],
    [0.22, 0.83, 0.53],
    [0.33, 0.73, 0.86],
    [0.39, 0.64, 0.48],
    [0.44, 0.67, 0.74],
    [0.68, 0.6, 0.95],
    [0.82, 0.41, 0.75],
    [0.91, 0.23, 1.07],
    [1, 0, 1.29]
  ]) {
    const row = []
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI * 2 * (i % n)) / n
      // Use the same q along both sides of the final row to close the
      // ridgeline, even where a joint cuts into the summit.
      const q = cos(a)
      const joint = abs(sin(q * (4 + sin(phase)) + phase * 3)) ** 0.54
      const ribs = 0.2 * sin(a * 5 + phase + t) + 0.085 * sin(a * 9 - phase + t * 2)
      const split = 0.055 * cos(a * 16 + phase + t * 8)
      const radius = width * (1 + ribs + split)
      const u = rx * (q * (radius + backbone * (1 - width)) + t * lean)
      const v = rz * (sin(a) * radius - t * 0.13)
      const px = x + u * c - v * s,
        pz = z + u * s + v * c
      const ridge =
        0.79 +
        0.19 * joint +
        tilt * q +
        0.052 * sin(17 * q + phase * 2) -
        point * (0.15 * q * q + 0.11 * sin(q * 2 + phase))
      const y = t * h * max(0.07, ridge + width * (0.25 * sin(a) + ribs + split))
      const shade = light * (0.57 + joint * 0.34 + ribs + 2 * split)
      const turf = point * clamp(4.4 * (t - 0.58) + 2.5 * ribs + 0.3 * sin(6 * a - phase))
      row.push([
        px,
        y,
        pz,
        (i * repeats) / n,
        (y + v * 0.42) / 14,
        shade * (0.37 - 0.22 * turf),
        shade * (0.4 - 0.15 * turf),
        shade * (0.49 - 0.4 * turf)
      ])
    }
    if (point > 0.5 && t >= 0.68) copse(brush, row, rock.at(-1), t === 1, seed)
    rock.push(row)
  }
  stone.strip(rock)
  stackWash(surf, rock, x, z, h)
  return point > 0.5 ? null : { n, rings: h > 28 ? ledges : teeth }
}

export function* spireCoast(group, track, visibility, software) {
  const stone = spireSheets(), masonry = spireSheets(), brush = spireSheets()
  const surf = tide(spireSheets(true), yield* swellProfile(SPIRE_WIND))
  const random = randomSource(32651)
  const stacks = []
  function addStack(...shape) {
    stacks.push(outcrop(stone, surf, brush, random, ...shape))
  }
  const loader = courseTextures(group)
  function image(file, colour = true) {
    const map = loader.load(file + '.webp')
    map.wrapS = map.wrapT = T.RepeatWrapping
    if (colour) map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    return map
  }
  const common = { vertexColors: true, side: T.DoubleSide }
  const foam = new T.MeshBasicMaterial({
    ...common, map: image('/lido/surf'), transparent: true, opacity: 0.87,
    depthWrite: false, forceSinglePass: true
  })
  const cliffs = new T.MeshStandardMaterial({
    ...common, map: image('/caldera/plate'), roughness: 0.91,
    normalMap: software ? null : image('/caldera/plate-n', false)
  })
  const wall = new T.MeshStandardMaterial({
    ...common, map: image('/lido/ashlar'), roughness: 0.93,
    normalMap: software ? null : image('/lido/ashlar-normal', false)
  })
  yield
  // Frame the sun between opposing headlands. The nearest cluster
  // reappears from above as the car descends around the first hairpin.
  for (const [x, z, rx, rz, h, angle] of [
    [-232, -510, 116, 61, 126, -0.43], [-305, -465, 77, 36, 77, -0.48],
    [-388, -435, 26, 16, 68, -0.5], [-408, -412, 19, 13, 34, -0.5],
    [-499, -324, 23, 13, 56, -0.66], [-514, -333, 14, 7, 39, -0.66],
    [-608, -206, 83, 43, 73, 1.12], [-570, -241, 46, 26, 48, -0.62],
    [-547, -109, 11, 8, 24, -0.74], [-577, -126, 20, 10, 42, -0.89],
    [-472, -26, 13, 7, 23, 0.67], [-436, 2, 8, 6, 11, 0.39],
    [-574, 41, 38, 17, 45, -0.58], [-529, 32, 21, 15, 27, -0.58],
    [-672, 193, 121, 65, 66, 0.76], [-595, 263, 83, 41, 62, 0.29],
    [-535, 298, 39, 24, 42, 0.5], [-447, 304, 17, 8, 27, -0.11],
    [-306, 380, 36, 14, 41, 0.29], [-225, 389, 44, 30, 55, 0.23],
    [-711, 131, 63, 31, 69, 1.06]
  ]) {
    addStack(x, z, rx, rz, h, angle)
    for (let i = 0; i < 7; i++) {
      const a = random() * Math.PI * 2, k = random() * 0.32 + 0.09
      addStack(x + rx * cos(a) * 1.22, z + rz * sin(a) * 1.22, rx * k, rz * k, h * k, angle)
    }
    yield
  }
  const ground = group.userData.spireGround
  const wash = rockyShore(surf, track, ground, stone)
  for (let start = 2310; start < 3590; start += 32) {
    const panels = [[], [], [], []]
    for (let i = 0; i <= 16; i++) {
      const s = start + i * 2, p = track.sample(s, 9.32)
      const u = s / 7.5
      for (const [j, drop, shade] of [[0, 0.93, 0.33], [1, 1.65, 0.7], [2, 4, 0.91], [3, 11, 0.37]])
        panels[j].push([p.x, p.y - drop, p.z, u, drop / 7.5, shade])
    }
    masonry.strip(panels)
    wash(start)
    if ((start - 2310) % 128 === 0) yield
  }
  yield* stone.finish(group, visibility, 'Pacific sea stacks', cliffs, {
    distance: 390,
    reduce: (indices, cell) => distantStack(indices, stacks[cell])
  })
  yield
  yield* brush.finish(group, visibility, 'Sheltered coves', group.getObjectByName('Spire · subalpine firs').material)
  const washAt = yield* surf.finish(group, visibility, 'Shoal breakers', foam)
  yield* masonry.finish(group, visibility, 'Sea wall', wall)
  return washAt
}
