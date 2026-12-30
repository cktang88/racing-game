import * as T from 'three'
import { CUT_WIDTH, HALF_WIDTH } from '../shared/track.js'
import { normalSteps } from './geometry-steps.js'
import { registerSlope } from './spire-detail.js'
import { soilLookup } from './soil.js'

const { sin, cos, ceil, min, abs, hypot } = Math
const { smoothstep } = T.MathUtils
const forest = s => smoothstep(s, 122, 224) * (1 - smoothstep(s, 808, 899))

export function* spireBanks(group, track, rock, contour, visibility, map, software) {
  const pos = [],
    uv = [],
    cliffUV = [],
    colors = [],
    bank = { indices: [], ends: [] },
    cliff = { indices: [], ends: [] },
    duff = { indices: [], ends: [] }
  const spacing = software ? 2.4 : 1.65
  function vertex(x, y, z, s, d, shade) {
    pos.push(x, y, z)
    // The needles and sticks span 1.5 m in the scan. Project across the
    // entire glade, including both slopes of the fork, without mirroring.
    if (s > 145 && s < 895)
      uv.push(x / 1.5 + 0.075 * cos(0.68 * z), z / 1.5 + 0.19 * y + 0.116 * sin(0.87 * x))
    else uv.push(d * 0.272 + 0.045 * cos(0.52 * s), s * 0.274 + 0.035 * sin(0.8 * d + s * 0.12))
    // Unwrap the exposed face along the switchback and in elevation.
    // The soil chart above would smear a few centimetres of dirt over
    // many metres wherever a high lane passes just above a low one.
    cliffUV.push((s + 0.53 * d) / 13, (y + 0.31 * d) / 13)
    const grove = forest(s)
    // Dry, rust-coloured needles settle along the cut. Keep broken moss
    // cushions and cooler dark humus above it, across uneven contours.
    const hollow = 0.5 + 0.29 * cos(0.52 * x + 0.23 * z) + 0.21 * sin(0.77 * x - 1.22 * z)
    const hummock = sin(2.24 * z + 0.61 * x) * cos(1.42 * x - 0.78 * z)
    const moss = smoothstep(hollow + 0.25 * hummock, 0.31, 0.87) * smoothstep(d, 0.52, 2.38) * grove
    const tone = shade * (1 + grove * (0.19 * hummock - 0.35))
    colors.push(
      tone * (1.39 + 0.15 * grove - 1.27 * moss),
      tone * (1.38 + 0.61 * moss),
      tone * (1.26 - 0.21 * moss)
    )
  }
  function steep(a, b) {
    const i = 3 * a,
      j = 3 * b
    const rise = pos[i + 1] - pos[j + 1]
    return rise * rise > 2.25 * ((pos[i] - pos[j]) ** 2 + (pos[i + 2] - pos[j + 2]) ** 2)
  }
  function stitch(i, n, count, side, s) {
    if (i) {
      const earth = s > 149 && s < 891 ? duff : bank
      const base = pos.length / 3 - count
      for (let j = 1; j < count; j++) {
        const a = base - count + j - 1,
          b = base + j - 1
        const rock = steep(a, a + 1) || steep(b, b + 1) || steep(a, b) || steep(a + 1, b + 1)
        const { indices } = rock ? cliff : earth
        if (side > 0) indices.push(a, a + 1, b, b, a + 1, b + 1)
        else indices.push(a, b, a + 1, b, b + 1, a + 1)
      }
      // Finish both soil batches at a change of material. Otherwise one
      // cell can straddle the entire 742 m redwood section.
      if (i === n || i % 13 === 0)
        for (const { indices, ends } of [bank, duff, cliff]) {
          if (indices.length > (ends.at(-1) || 0)) ends.push(indices.length)
        }
    }
  }
  // Follow the outside of each fork. The inside is an earth spine that
  // climbs with the higher lane and narrows to zero at the painted nose.
  const spans = [
    [0, 1850],
    // The exit bank grades back into the last two 8 m girder bays.
    [2256, track.length]
  ]
  for (const side of [-1, 1])
    for (const [from, to] of spans) {
      const n = ceil((to - from) / spacing)
      const cross =
        !software && !from
          ? [0, 0.04, 0.09, 0.152, 0.218, 0.31, 0.47, 0.66, 0.84, 1]
          : [0, 0.04, 0.1, 0.19, 0.31, 0.47, 0.66, 0.84, 1]
      for (let i = 0; i <= n; i++) {
        const s = from + ((to - from) * i) / n,
          cut = track.branch(s)
        const route = cut?.side === side ? cut.route : 0
        const p = track.sample(s, side * (route ? CUT_WIDTH : HALF_WIDTH), route)
        const dx = side * cos(p.heading),
          dz = side * sin(p.heading)
        const grove = forest(s)
        const verge = smoothstep(s, 198, 220) * (1 - smoothstep(s, 832, 854))
        const extent = 10.3 + grove * (7.3 + 2.3 * cos(s * 0.18)) + 0.91 * sin(0.2 * s)
        const apron = smoothstep(abs(s - (from ? from : to)), 0, 15)
        for (const f of cross) {
          const bite = 0.8 * sin(0.82 * s + 3 * f) + 0.41 * cos(1.8 * s + 0.37 * f)
          // Bury the inner row under the gravel, then gather the loose
          // needles in uneven drifts among the roots. The soil lookup
          // seats existing ferns and fallen timber on the same triangles.
          let d = 0.2 + f * extent + (1 - grove) * smoothstep(f, 0.25, 0.84) * bite
          if (f === 0) d -= 0.14 * verge
          if (f === 0.04) d += verge * (0.6 + 0.17 * sin(0.86 * s + side) - d)
          const x = p.x + d * dx,
            z = p.z + d * dz
          const base = rock(x, z)
          const hummock =
            0.38 * sin(x * 0.82 - z * 0.47) + 0.33 * cos(x * 0.45 + z * 0.56) + 0.21 * sin(x * 1.39 + z * 2.7)
          const slope =
            0.27 + 0.52 * cos(s * 0.078 + side) + 0.22 * sin(0.28 * s) + grove * (0.38 + 0.32 * sin(s * 0.12))
          const ridge = verge * smoothstep(d, 0.09, 0.48) * (1 - smoothstep(d, 0.6, 2.45))
          const height =
            p.y -
            0.12 +
            ridge * (0.203 + 0.136 * hummock) +
            smoothstep(d, 0.51, 3.3) * (slope + (0.67 - grove * 0.32) * hummock) +
            smoothstep(d, 2, 6) * grove * (0.38 + 0.38 * hummock)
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
        stitch(i, n, cross.length, side, s)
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
      stitch(i, n, 9, side, s)
      if (i % 96 === 0) yield
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const indices = bank.indices.concat(duff.indices, cliff.indices)
  geometry.setIndex(indices)
  yield* normalSteps(geometry)
  // Share the vertices and smooth normals at both forest boundaries.
  for (const { indices, ends } of [duff, bank, cliff]) {
    const local = new T.BufferGeometry()
    for (const [name, attr] of Object.entries(geometry.attributes)) local.setAttribute(name, attr)
    local.setIndex(indices)
    if (ends.at(-1) !== indices.length) ends.push(indices.length)
    const needles = indices === duff.indices
    const granite = indices === cliff.indices
    const mountain = group.getObjectByName('Spire · north face').material
    if (granite) local.setAttribute('uv', new T.Float32BufferAttribute(cliffUV, 2))
    const material = new T.MeshStandardMaterial({
      map: granite ? mountain.map : map(needles ? 'spire/duff' : 'road/sections/forest-diff'),
      normalMap: granite
        ? mountain.normalMap
        : software
          ? null
          : map(needles ? 'spire/duff-n' : 'road/sections/forest-normal', false),
      color: granite ? 0x74818d : 0xffffff,
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 1
    })
    const layer = new T.Mesh(local, material)
    layer.name = granite
      ? 'Spire · exposed granite'
      : needles
        ? 'Spire · redwood duff'
        : 'Spire · earth banks'
    layer.receiveShadow = true
    group.add(layer)
    if (granite) yield* visibility.registerSteps(layer, ends)
    else yield* registerSlope(visibility, layer, ends, 175, 0.25)
  }
  yield
  const soil = yield* soilLookup(
    geometry.attributes.position.array,
    indices,
    rock,
    geometry.attributes.color.array
  )
  soil.shadeRoots = (x, z, height) => {
    rock.shadeRoots(x, z, height)
    soil.shade(x, z, min(4.8, 0.92 + 0.145 * height), 0.6)
  }
  return soil
}
