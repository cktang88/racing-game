import * as T from 'three'
import { CUT_WIDTH, HALF_WIDTH } from '../shared/track.js'
import { normalSteps } from './geometry-steps.js'

const { sin, cos, floor, ceil, min, max, abs, hypot } = Math
const { smoothstep } = T.MathUtils
const forest = s => smoothstep(s, 122, 224) * (1 - smoothstep(s, 808, 899))

// A second, finer surface runs continuously from the gravel lip to the
// mountain mesh. Interpolate its actual triangles when seating roots and
// rocks. Keep this lookup separate from the rock used to sink the piers.
function* soilLookup(pos, indices, rock, colors) {
  const grid = new Map()
  const cell = x => floor(x / 10)
  for (let i = 0; i < indices.length; i += 3) {
    if (i % 18000 === 0) yield
    const a = indices[i] * 3,
      b = indices[i + 1] * 3,
      c = indices[i + 2] * 3
    const x0 = cell(min(pos[a], pos[b], pos[c])),
      x1 = cell(max(pos[a], pos[b], pos[c]))
    const z0 = cell(min(pos[a + 2], pos[b + 2], pos[c + 2])),
      z1 = cell(max(pos[a + 2], pos[b + 2], pos[c + 2]))
    for (let x = x0; x <= x1; x++)
      for (let z = z0; z <= z1; z++) {
        const key = x + 256 * z
        if (!grid.has(key)) grid.set(key, [])
        grid.get(key).push(i)
      }
  }
  const at = (x, z) => {
    let h = rock(x, z)
    const patch = grid.get(cell(x) + 256 * cell(z))
    if (!patch) return h
    for (const i of patch) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3
      const u = pos[b] - pos[a],
        v = pos[b + 2] - pos[a + 2]
      const m = pos[c] - pos[a],
        n = pos[c + 2] - pos[a + 2]
      const det = u * n - v * m
      if (abs(det) < 1e-7) continue
      const dx = x - pos[a],
        dz = z - pos[a + 2]
      const f = (dx * n - dz * m) / det,
        g = (dz * u - dx * v) / det
      if (min(f, g, 1 - f - g) < -1e-6) continue
      h = max(h, pos[a + 1] * (1 - f - g) + pos[b + 1] * f + pos[c + 1] * g)
    }
    return h
  }
  // Darken the irregular patch under each trunk once per vertex. These
  // shadows stay attached to the planted roots on low-end renderers too.
  const stamped = new Uint32Array(pos.length / 3)
  let stamp = 0
  at.shadeRoots = (x, z, height) => {
    rock.shadeRoots(x, z, height)
    stamp++
    const radius = min(4.8, 0.92 + 0.145 * height)
    for (let u = cell(x - radius); u <= cell(x + radius); u++)
      for (let v = cell(z - radius); v <= cell(z + radius); v++) {
        const patch = grid.get(u + 256 * v)
        if (!patch) continue
        for (const triangle of patch) {
          for (let i = triangle; i < triangle + 3; i++) {
            const vertex = indices[i]
            if (stamped[vertex] === stamp) continue
            stamped[vertex] = stamp
            const a = 3 * vertex
            const d = hypot(pos[a] - x, pos[a + 2] - z)
            if (d >= radius) continue
            const shade = 0.4 + 0.6 * smoothstep(d, 0, radius)
            for (let j = a; j < a + 3; j++) colors[j] = max(0.065, shade * colors[j])
          }
        }
      }
  }
  return at
}

export function* spireBanks(group, track, rock, contour, visibility, map, software) {
  const pos = [],
    uv = [],
    colors = [],
    indices = [],
    ends = []
  const spacing = software ? 2.4 : 1.65
  function vertex(x, y, z, s, d, shade) {
    pos.push(x, y, z)
    // Small tiles follow the grade. Broad colour changes stay in world space.
    uv.push(d * 0.272 + 0.045 * cos(0.52 * s), s * 0.274 + 0.035 * sin(0.8 * d + s * 0.12))
    const glade = 0.5 + 0.32 * cos(0.52 * x + 0.23 * z) + 0.18 * sin(x * 0.77 - z * 1.22)
    const moss = glade * smoothstep(d, 0.6, 3.4) * forest(s)
    colors.push(shade * (1.39 - 0.51 * moss), shade * (1.38 + 0.6 * moss), shade * (1.26 - 0.57 * moss))
  }
  function stitch(i, n, count, side) {
    if (i) {
      const base = pos.length / 3 - count
      for (let j = 1; j < count; j++) {
        const a = base - count + j - 1,
          b = base + j - 1
        if (side > 0) indices.push(a, a + 1, b, b, a + 1, b + 1)
        else indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
      if (i === n || i % 13 === 0) ends.push(indices.length)
    }
  }
  // Follow the outside of each fork. The inside is an earth spine that
  // climbs with the higher lane and narrows to zero at the painted nose.
  const spans = [
    [0, 1850],
    [2240, track.length]
  ]
  for (const side of [-1, 1])
    for (const [from, to] of spans) {
      const n = ceil((to - from) / spacing)
      for (let i = 0; i <= n; i++) {
        const s = from + ((to - from) * i) / n,
          cut = track.branch(s)
        const route = cut?.side === side ? cut.route : 0
        const p = track.sample(s, side * (route ? CUT_WIDTH : HALF_WIDTH), route)
        const dx = side * cos(p.heading),
          dz = side * sin(p.heading)
        const grove = forest(s)
        const extent = 10.3 + grove * (7.3 + 2.3 * cos(s * 0.18)) + 0.91 * sin(0.2 * s)
        const apron = smoothstep(abs(s - (from ? from : to)), 0, 15)
        for (const f of [0, 0.04, 0.1, 0.19, 0.31, 0.47, 0.66, 0.84, 1]) {
          const d = 0.2 + f * extent
          const x = p.x + d * dx,
            z = p.z + d * dz
          const base = rock(x, z)
          const hummock =
            0.38 * sin(x * 0.82 - z * 0.47) + 0.33 * cos(x * 0.45 + z * 0.56) + 0.21 * sin(x * 1.39 + z * 2.7)
          const slope =
            0.27 + 0.52 * cos(s * 0.078 + side) + 0.22 * sin(0.28 * s) + grove * (0.83 + 0.56 * sin(s * 0.12))
          const height =
            p.y -
            0.12 +
            smoothstep(d, 0.51, 3.3) * (slope + 0.67 * hummock) +
            smoothstep(d, 2, 6) * grove * (0.92 + 0.76 * hummock)
          const skirt = smoothstep(f, 0.43 + 0.18 * grove, 1)
          let y = height + (base - 1.73 - height) * skirt
          // Never fill the air above a lower lane at a stacked crossing.
          if (d > 2.8 && y - base > 4.5) {
            const { nearest, grade } = contour(x, z)
            if (grade < p.y - 5) y = min(y, base + (y - base) * smoothstep(nearest, -0.25, 6))
          }
          y = base - 1.7 + (y - base + 1.7) * apron
          const shade = (0.51 + 0.45 * smoothstep(d, 0.32, 2.2)) * (1 + 0.39 * hummock) * (1 - 0.39 * skirt)
          vertex(x, y, z, s, d, shade)
        }
        stitch(i, n, 9, side)
        if (i % 92 === 0) yield
      }
    }
  for (const cut of track.cuts) {
    const { start, end, side, route } = cut
    const n = ceil((end - start) / spacing)
    for (let i = 0; i <= n; i++) {
      const s = start + ((end - start) * i) / n
      const a = track.sample(s, side * track.edge(s, side, cut))
      const b = track.sample(s, -side * CUT_WIDTH, route)
      const gap = hypot(b.x - a.x, b.z - a.z)
      for (let j = 0; j <= 8; j++) {
        const u = j / 8
        const x = a.x + (b.x - a.x) * u,
          z = a.z + (b.z - a.z) * u
        const t = min(1, (min(u, 1 - u) * gap) / 3)
        const y = a.y + (b.y - a.y) * u - 0.19 + t * (0.52 + 0.33 * sin(x * 0.28) + 0.57 * cos(z * 0.46))
        vertex(x, y, z, s, gap * u, 0.43 + 0.43 * t)
      }
      stitch(i, n, 9, side)
      if (i % 96 === 0) yield
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  yield* normalSteps(geometry)
  const layer = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({
      map: map('road/sections/forest-diff'),
      normalMap: software ? null : map('road/sections/forest-normal', false),
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 1
    })
  )
  layer.name = 'Spire · earth banks'
  layer.receiveShadow = true
  group.add(layer)
  yield* visibility.registerSteps(layer, ends)
  yield
  return yield* soilLookup(geometry.attributes.position.array, indices, rock, geometry.attributes.color.array)
}
