import * as T from 'three'
import { courseTextures } from './textures.js'
import { randomSource } from './lido-batch.js'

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
      // Taper inland spurs down to wave level as they leave the road.
      if (near < 0 || abs(z) < 202) return base
      const edge = min(...row)
      const width = 164 + 19 * swell(z * 0.048)
      const f = clamp((x - edge) / width)
      const taper = clamp((near - 6) / 28)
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
export function spireSheets() {
  const xyz = [], uv = [], rgb = [], indices = [], ends = []
  function strip(rows) {
    const n = rows[0].length
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < n; i++) {
        const k = xyz.length / 3
        const [x, y, z, u, v, r, g = r, b = r] = rows[j][i]
        xyz.push(x, y, z)
        uv.push(u, v)
        rgb.push(r, g, b)
        if (i && j) indices.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
      }
    }
    ends.push(indices.length)
  }
  function* finish(group, visibility, name, material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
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
    yield* visibility.registerSteps(mesh, ends)
    return mesh
  }
  return { strip, finish }
}

// Long tilted strata eroded into narrow stacks, broader at the waterline.
// Adjacent spurs share a strike direction but fracture independently.
function outcrop(stone, surf, random, x, z, rx, rz, h, strike) {
  const phase = random() * 9, c = cos(strike), s = sin(strike)
  const n = h > 28 ? 44 : h > 9 ? 23 : 12
  const repeats = max(1, Math.round((rx + rz) * Math.PI / 17))
  const rock = [], wash = [[], []]
  for (const [t, width, light] of [
    [0, 1, 0.24], [0.06, 0.97, 0.42], [0.11, 0.9, 0.64], [0.22, 0.8, 0.61],
    [0.37, 0.72, 0.81], [0.48, 0.69, 0.57], [0.52, 0.7, 0.82],
    [0.76, 0.55, 0.93], [0.91, 0.41, 0.88], [0.97, 0.26, 1.13], [1, 0, 1.22]
  ]) {
    const row = []
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * 2 * (i % n) / n
      const ribs = 0.15 * sin(a * 5 + phase + t) + 0.09 * sin(a * 9 - phase + t * 2)
      const split = 0.06 * cos(a * 16 + phase + t * 8)
      const radius = width * (1 + ribs + split)
      const u = rx * (cos(a) * radius + t * 0.31)
      const v = rz * (sin(a) * radius - t * 0.11)
      const px = x + u * c - v * s, pz = z + u * s + v * c
      const y = t * h * (1 + width * (0.37 * cos(a + phase) + ribs + split))
      const shade = light * (0.9 + 1.34 * ribs + split + 0.1 * sin(3 * a - phase))
      row.push([px, y, pz, i * repeats / n, y / 15, shade * 0.63, shade * 0.64, shade * 0.73])
      if (t === 0) {
        const distance = hypot(px - x, pz - z)
        for (const edge of [0, 1]) {
          const k = 1 + (edge - 0.23) * (4.2 + min(8, h * 0.085) + 1.2 * cos(a * 3)) / distance
          wash[edge].push([x + (px - x) * k, 0.08, z + (pz - z) * k, i * repeats / n, edge, 1.2])
        }
      }
    }
    rock.push(row)
  }
  stone.strip(rock)
  surf.strip(wash)
}

export function* spireCoast(group, track, visibility, software) {
  const stone = spireSheets(), surf = spireSheets(), masonry = spireSheets()
  const random = randomSource(32651)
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
    [-232, -510, 102, 59, 137, -0.43], [-305, -465, 77, 36, 87, -0.48],
    [-388, -435, 26, 16, 68, -0.5], [-408, -412, 19, 13, 34, -0.5],
    [-499, -324, 23, 13, 56, -0.66], [-514, -333, 14, 7, 39, -0.66],
    [-605, -209, 61, 42, 105, -0.56], [-570, -241, 41, 22, 72, -0.62],
    [-547, -109, 11, 8, 24, -0.74], [-577, -126, 20, 10, 42, -0.89],
    [-472, -26, 13, 7, 23, 0.67], [-436, 2, 8, 6, 11, 0.39],
    [-574, 41, 38, 17, 64, -0.58], [-529, 32, 21, 15, 33, -0.58],
    [-686, 226, 101, 66, 131, 0.62], [-595, 263, 74, 40, 86, 0.5],
    [-535, 298, 34, 24, 64, 0.5], [-447, 304, 17, 8, 34, -0.11],
    [-306, 380, 36, 14, 41, 0.29], [-225, 389, 44, 30, 55, 0.23]
  ]) {
    outcrop(stone, surf, random, x, z, rx, rz, h, angle)
    for (let i = 0; i < 7; i++) {
      const a = random() * Math.PI * 2, k = random() * 0.32 + 0.09
      outcrop(stone, surf, random, x + rx * cos(a) * 1.22, z + rz * sin(a) * 1.22, rx * k, rz * k, h * k, angle)
    }
    yield
  }
  const ground = group.userData.spireGround
  for (let start = 2310; start < 3590; start += 32) {
    const panels = [[], [], [], []], wash = [[], []]
    for (let i = 0; i <= 16; i++) {
      const s = start + i * 2, p = track.sample(s, 9.32)
      const u = s / 7.5
      for (const [j, drop, shade] of [[0, 0.93, 0.33], [1, 1.65, 0.7], [2, 4, 0.91], [3, 11, 0.37]])
        panels[j].push([p.x, p.y - drop, p.z, u, drop / 7.5, shade])
      let toe = 17
      while (toe < 85) {
        const point = track.sample(s, toe)
        if (ground(point.x, point.z) <= 0.01) break
        toe += 1
      }
      for (const edge of [0, 1]) {
        const q = track.sample(s, toe + (edge ? 7 + 2 * swell(s * 0.083) : -6))
        wash[edge].push([q.x, 0.11, q.z, s / 32, edge, 1.25])
      }
    }
    masonry.strip(panels)
    surf.strip(wash)
    if ((start - 2310) % 128 === 0) yield
  }
  yield* stone.finish(group, visibility, 'Pacific sea stacks', cliffs)
  yield
  yield* surf.finish(group, visibility, 'Shoal breakers', foam)
  yield* masonry.finish(group, visibility, 'Sea wall', wall)
  return time => {
    foam.map.offset.x = (time * 0.048) % 1
    foam.opacity = 0.83 + 0.15 * sin(time * 1.63)
  }
}
