import * as T from 'three'
import { HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'
import { normalSteps } from './geometry-steps.js'
import { soilLookup } from './soil.js'

const { sin, cos, hypot, min, max, ceil } = Math
const { smoothstep, lerp } = T.MathUtils

// Reuse the town square scan at a pedestrian scale. The racing material
// projects tyre marks, which don't belong on the far side of the rail.
function footpath(group, fallback, software) {
  const deck = group.children.find(o => o.material?.userData?.deck === 'piazza')?.material
  if (!deck) return fallback
  const base = { map: deck.map, vertexColors: true, side: T.DoubleSide }
  return software
    ? new T.MeshLambertMaterial(base)
    : new T.MeshStandardMaterial({
        ...base,
        normalMap: deck.normalMap,
        normalScale: deck.normalScale,
        roughnessMap: deck.roughnessMap,
        aoMap: deck.aoMap,
        roughness: 0.98
      })
}

// Level land along both edges, including the outside of each alternate
// route. Only the bridges in the survey retain the original drop. A low
// gutter rises to a paved way in town or a broken verge in the fields.
export function* terraces(group, track, software, { visibility, ground, turf, spans, town, grade }) {
  const pos = [],
    color = [],
    uv = [],
    tiles = []
  const paving = footpath(group, turf, software)
  const pitch = paving.map.repeat.x * 3.2
  const blocks = { material: paving, indices: [], ends: [], chart: tiles, name: 'footpaths' }
  const fields = { material: turf, indices: [], ends: [], chart: uv, name: 'verges' }
  const spacing = software ? 3.25 : 2.2
  const columns = [-0.12, 0.65, 1.03, 1.16, 2.25, 4.3, 6.64, 9.8, 13.6, 18.1, 21.4]

  function stitch(side, count, paved) {
    const base = pos.length / 3 - 2 * count
    for (let i = 0; i < count - 1; i++) {
      const a = base + i,
        b = a + count
      const indices = (i < paved ? blocks : fields).indices
      if (side > 0) indices.push(a, a + 1, b, b, a + 1, b + 1)
      else indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  function cell() {
    for (const { indices, ends } of [blocks, fields])
      if (indices.length && ends.at(-1) !== indices.length) ends.push(indices.length)
  }
  function soil(light, green) {
    color.push(light * (1.19 - 0.71 * green), light * (0.76 + 0.17 * green), light * (0.41 - 0.16 * green))
  }

  for (const side of [-1, 1]) {
    for (const [start, end] of spans) {
      const n = ceil((end - start) / spacing)
      for (let i = 0; i <= n; i++) {
        const s = start + ((end - start) * i) / n
        const cut = track.branch(s)
        const route = cut?.side === side ? cut.route : 0
        const p = track.sample(s, side * (route ? CUT_WIDTH : HALF_WIDTH), route)
        const dx = side * cos(p.heading),
          dz = side * sin(p.heading)
        const edge = min(start ? s - start : 100, end < track.length ? end - s : 100)
        const apron = smoothstep(edge, 0, 11.5)
        const street = town(s, side)
        const bank = 0.13 + 0.33 * sin(s * 0.095 + side) + 0.17 * cos(s * 0.22 - side)
        const path = 0.63 + 0.26 * sin(s * 0.24) + 0.11 * sin(s * 0.72)
        for (let j = 0; j < columns.length; j++) {
          const d = columns[j]
          const x = p.x + d * dx,
            z = p.z + d * dz
          const roll =
            0.49 * sin(x * 0.43 + z * 0.17) + 0.31 * cos(x * 1.27 - z * 0.95) + 0.2 * sin(1.67 * x + 0.81 * z)
          const green = 0.49 + 0.33 * sin(x * 0.12 + z * 0.24) + 0.18 * roll
          const rise = smoothstep(d, 0.67, 3.45)
          const level = street
            ? -0.13 + (j >= 3 ? 0.1 - 0.012 * d : 0) + roll * 0.022
            : -0.12 + rise * (bank + 0.36 * roll) - 0.058 * path * (j === 2 ? 1 : 0)
          const join = apron * (1 - smoothstep(d, 10.3 + 1.4 * roll, 21.3))
          const base = join === 1 ? p.y + level : lerp(ground(x, z) - 0.78, p.y + level, join)
          const y = grade ? grade(x, z, base, d) : base
          const shade = (0.47 + 0.53 * smoothstep(d, 0.82, 2.26)) * (1 + 0.26 * roll) * (0.7 + 0.3 * join)
          pos.push(x, y, z)
          uv.push(x / 6.7, (z + 0.39 * y) / 6.7)
          tiles.push(s / pitch, d / pitch)
          if (street && j <= 7) {
            const light = shade * (j === 2 ? 0.56 : j === 3 ? 1.19 : 1)
            color.push(light * 1.44, light * 1.26, light)
          } else soil(shade * (0.99 + 0.27 * path), green)
        }
        if (i) stitch(side, columns.length, street ? 7 : 0)
        if (i % 12 === 0 || i === n) cell()
        if (i % 72 === 0) yield
      }
    }
  }

  // The strip of land between two unequal grades tapers exactly to the
  // painted noses. Flatten the first metre each side to leave the sill
  // below the carriageway even inside a sharply turning split.
  for (const cut of track.cuts) {
    const { start, end, side, route } = cut
    const n = ceil((end - start) / spacing)
    for (let i = 0; i <= n; i++) {
      const s = start + ((end - start) * i) / n
      const a = track.sample(s, side * track.edge(s, side, cut))
      const b = track.sample(s, -side * CUT_WIDTH, route)
      const width = hypot(b.x - a.x, b.z - a.z)
      for (let j = 0; j <= 8; j++) {
        const t = j / 8
        const x = lerp(a.x, b.x, t),
          z = lerp(a.z, b.z, t)
        const f = smoothstep(width * min(t, 1 - t), 0.5, 2.86)
        const ridge = 0.42 * cos(x * 0.39 - z * 0.73) + 0.29 * sin(x * 0.14 + z * 0.18)
        // Let a steep cut expose a course of retaining stone below
        // the upper lane. Leave a level landing beside the lower one.
        const rise = b.y - a.y
        const high = rise > 0 ? t : 1 - t
        const wall = 1.44 * high * high * smoothstep(Math.abs(rise), 1.4, 5.6)
        const y = lerp(a.y, b.y, smoothstep(t, 0.09, 0.91)) - wall - 0.17 + f * (0.14 + 0.33 * ridge)
        pos.push(x, y, z)
        uv.push(x / 6.7, (z + 0.39 * y) / 6.7)
        tiles.push(0, 0)
        soil(0.39 + f * (0.61 + 0.2 * ridge), 0.6 + 0.4 * ridge)
      }
      if (i) stitch(side, 9, 0)
      if (i % 12 === 0 || i === n) cell()
      if (i % 84 === 0) yield
    }
  }

  // Share the vertex buffers and smooth normals across path and field.
  // Visibility compacts their indices independently. Keep the original
  // topology only during construction for planting and contact shading.
  const full = new T.BufferGeometry()
  full.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  full.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  full.setIndex(fields.indices.concat(blocks.indices))
  yield* normalSteps(full)
  for (const { material, indices, ends, chart, name } of [blocks, fields]) {
    const geometry = new T.BufferGeometry()
    for (const [key, attr] of Object.entries(full.attributes)) geometry.setAttribute(key, attr)
    geometry.setAttribute('uv', new T.Float32BufferAttribute(chart, 2))
    geometry.setIndex(indices)
    const layer = new T.Mesh(geometry, material)
    layer.name = track.name + ' · ' + name
    layer.receiveShadow = true
    group.add(layer)
    yield* visibility.registerSteps(layer, ends)
  }
  return yield* soilLookup(
    full.attributes.position.array,
    full.index.array,
    ground,
    full.attributes.color.array
  )
}
