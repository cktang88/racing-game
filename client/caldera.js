import * as T from 'three'
import { HALF_WIDTH, CUT_WIDTH } from '../shared/track.js'
import { calderaMaterials, randomSource } from './caldera-materials.js'
import { addMineworks } from './caldera-mine.js'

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

// The scenery uses a finite palette. Decode each sRGB swatch once rather
// than running the colour-space conversion for every beam corner.
const palette = new Map()
class Batch {
  positions = []
  uvs = []
  colors = []
  indices = []
  seams = []
  vertex([x, y, z], rgb, shade = 1, u = 0, v = 0) {
    const i = this.positions.length / 3
    this.positions.push(x, y, z)
    this.uvs.push(u, v)
    let c = palette.get(rgb)
    if (!c) {
      c = new T.Color(rgb)
      palette.set(rgb, c)
    }
    this.colors.push(c.r * shade, c.g * shade, c.b * shade)
    return i
  }
  repeat(index, u, v) {
    const i = this.positions.length / 3
    const p = index * 3
    this.positions.push(this.positions[p], this.positions[p + 1], this.positions[p + 2])
    this.colors.push(this.colors[p], this.colors[p + 1], this.colors[p + 2])
    this.uvs.push(u, v)
    this.seams.push([index, i])
    return i
  }
  quad(a, b, c, d) {
    this.indices.push(a, b, c, a, c, d)
  }
  join(a, b) {
    for (let i = 1; i < a.length; i++) this.quad(a[i - 1], a[i], b[i], b[i - 1])
  }
  face(points, rgb, shade = 1, uv) {
    let first
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      const u = uv ? uv[i * 2] : p[0] / 8 + p[2] / 7
      const v = uv ? uv[i * 2 + 1] : p[1] / 6 + p[2] / 18
      const index = this.vertex(p, rgb, Array.isArray(shade) ? shade[i] : shade, u, v)
      if (i === 0) first = index
      if (i >= 2) this.indices.push(first, index - 1, index)
    }
  }
  build(group, material, label, cast) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (material.aoMap) {
      const uv = new Float32Array((this.positions.length / 3) * 2)
      for (let i = 0, j = 0; i < this.positions.length; i += 3) {
        uv[j++] = (this.positions[i] + 150) / 768
        uv[j++] = (this.positions[i + 2] + 430) / 768
      }
      g.setAttribute('uv1', new T.BufferAttribute(uv, 2))
    }
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const normal = g.getAttribute('normal'),
      temp = new T.Vector3(),
      right = new T.Vector3()
    for (const [a, b] of this.seams) {
      temp.fromBufferAttribute(normal, a).add(right.fromBufferAttribute(normal, b)).normalize()
      normal.setXYZ(a, temp.x, temp.y, temp.z)
      normal.setXYZ(b, temp.x, temp.y, temp.z)
    }
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Caldera · ' + label
    mesh.castShadow = cast
    mesh.receiveShadow = !material.isMeshBasicMaterial
    group.add(mesh)
  }
}

// Project the cliffs onto the basin along the stage sun (-32,24,-28).
// A small CPU depth buffer is sufficient for the broad colour of bounced
// light under the outcrops. Dispose it before the first rendered frame.
// The moving shadow map still handles close bridge and arch silhouettes.
function bakeCliffShade(tiles) {
  const size = 640
  const depth = new Float32Array(size * size).fill(-100)
  const projectX = (x, y) => 0.58 * (x + (32 / 24) * y + 220)
  const projectZ = (z, y) => 0.58 * (z + (28 / 24) * y + 500)
  for (const { label, cast, mesh } of tiles.values()) {
    if (label !== 'rock' || cast) continue
    const p = mesh.positions,
      ix = mesh.indices
    for (let i = 0; i < ix.length; i += 3) {
      const a = 3 * ix[i],
        b = 3 * ix[i + 1],
        c = 3 * ix[i + 2]
      const h = p[a + 1],
        hu = p[b + 1],
        hv = p[c + 1]
      const x = projectX(p[a], h),
        z = projectZ(p[a + 2], h)
      const xu = projectX(p[b], hu),
        zu = projectZ(p[b + 2], hu)
      const xv = projectX(p[c], hv),
        zv = projectZ(p[c + 2], hv)
      const ux = xu - x,
        uz = zu - z,
        vx = xv - x,
        vz = zv - z
      const det = ux * vz - uz * vx
      if (abs(det) < 0.2) continue
      const x0 = Math.max(0, Math.ceil(Math.min(x, xu, xv)))
      const x1 = Math.min(size - 1, Math.max(x, xu, xv))
      const z0 = Math.max(0, Math.ceil(Math.min(z, zu, zv)))
      const z1 = Math.min(size - 1, Math.max(z, zu, zv))
      for (let j = z0; j <= z1; j++) {
        for (let k = x0; k <= x1; k++) {
          const u = ((k - x) * vz - (j - z) * vx) / det
          const v = ((j - z) * ux - (k - x) * uz) / det
          if (u >= 0 && v >= 0 && u + v <= 1) {
            const pos = k + size * j
            depth[pos] = Math.max(depth[pos], h + (hu - h) * u + (hv - h) * v)
          }
        }
      }
    }
  }
  for (const { label, mesh } of tiles.values()) {
    if (label !== 'rock' && label !== 'earth' && label !== 'brush' && label !== 'hardware') continue
    const p = mesh.positions,
      c = mesh.colors
    for (let i = 0; i < p.length; i += 3) {
      const y = p[i + 1],
        u = Math.round(projectX(p[i], y)),
        v = Math.round(projectZ(p[i + 2], y))
      if (u < 1 || u >= size - 1 || v < 1 || v >= size - 1) continue
      const k = u + v * size
      let shade = 0
      for (let j = k - size; j <= k + size; j += size) {
        shade += clamp((depth[j] - y - 2.5) * 0.15)
        shade += clamp((depth[j - 1] - y - 2.5) * 0.15)
        shade += clamp((depth[j + 1] - y - 2.5) * 0.15)
      }
      shade /= 9
      c[i] *= 1 - 0.55 * shade
      c[i + 1] *= 1 - 0.47 * shade
      c[i + 2] *= 1 - 0.16 * shade
    }
  }
}

// Cull whole neighborhoods. Group close shadow casters separately from
// mesas, brush and desert floor so the latter skip the sun's depth pass.
function batches(group, materials) {
  const tiles = new Map()
  function batch(label, x = 0, z = 0, cast = false) {
    const width = label === 'rock' ? 178 : 238
    const key =
      label + '/' + Number(cast) + '/' + Math.floor((x + 110) / width) + '/' + Math.floor((z + 48) / width)
    let tile = tiles.get(key)
    if (!tile) {
      tile = { label, cast, mesh: new Batch() }
      tiles.set(key, tile)
    }
    return tile.mesh
  }
  function build(shade = false) {
    if (shade) bakeCliffShade(tiles)
    for (const { label, cast, mesh } of tiles.values()) mesh.build(group, materials[label], label, cast)
  }
  return { batch, build }
}

// Cache nearby samples of every ribbon including the separate elevations
// and headings of the two cuts. Distances are to the edge, in metres.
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

// Bake ambient contact into a second UV channel spanning the whole basin.
// Two texels per metre keep even small shrubs attached to sloping ground
// without thousands of translucent cards or another shadow-map pass.
function occlusionMap(material) {
  const n = 1536
  const data = new Uint8Array(n * n).fill(255)
  const t = new T.DataTexture(data, n, n, T.RedFormat)
  t.channel = 1
  t.generateMipmaps = true
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  t.needsUpdate = true
  material.aoMap = t
  return (x, z, rx, rz, weight) => {
    const u = (x + 150) * 2,
      v = (z + 430) * 2
    const du = rx * 2,
      dv = rz * 2
    const start = Math.max(0, Math.floor(u - du)),
      end = Math.min(n, Math.ceil(u + du))
    const top = Math.max(0, Math.floor(v - dv)),
      bottom = Math.min(n, Math.ceil(v + dv))
    for (let j = top; j < bottom; j++) {
      const y = (j - v) / dv
      for (let i = start; i < end; i++) {
        const dx = (i - u) / du
        const falloff = Math.max(0, 1 - dx * dx - y * y)
        const k = j * n + i
        data[k] = Math.max(30, data[k] * (1 - weight * falloff))
      }
    }
  }
}

// The spans float above dry washes. Their pier feet and truss ends extend
// below terrain so a chase camera on the adjacent bend can see underneath.
const spans = [
  [553, 651],
  [1030, 1254],
  [1745, 1848]
]
function viaduct(s) {
  let amount = 0
  for (const [a, b] of spans) amount = Math.max(amount, smooth((s - a + 32) / 36) * smooth((b + 32 - s) / 36))
  return amount
}

function desertFloor(batch, road) {
  const step = 6,
    x0 = -119,
    z0 = -427,
    n = 120
  const edges = Array.from({ length: n + 1 }, (_, i) => i * step)
  for (let d = 10; d <= 640; d *= 2) {
    edges.unshift(edges[0] - d)
    edges.push(edges.at(-1) + d)
  }
  const elev = new Float32Array((n + 1) * (n + 1)),
    rand = randomSource(1931)
  const height = (x, z) => {
    const rolling = 5 * sin(0.036 * x + 0.013 * z) + 5 * sin(0.071 * z) + 2 * cos(0.14 * x - 0.059 * z)
    const dunes = 1.35 * (sin(x * 0.24 + z * 0.12) + cos(z * 0.18 - x * 0.039))
    const { d, near } = road(x, z)
    const basin = 1 + rolling + dunes + rand()
    if (!near) return [basin, 1, d]
    // When both decks climb above the wash keep one common grade below.
    const y = near.y - (near.route === 2 ? 5 : 0)
    const bridge = viaduct(near.s)
    const relief = smooth((d - 2) / 18)
    const bank = y - 0.95 - bridge * (Math.max(0, y) * 0.66 + 3.5)
    const slope = mix(bank, basin, smooth((d - 3) / 42))
    const sand = relief * (5 + 2.5 * cos(x * 0.113 - 0.082 * z) + 1.9 * rand())
    const level = slope + sand - 0.65 * smooth((5.5 - d) / 6)
    const occlusion =
      (0.49 + 0.51 * smooth((d + 1.5) / 8)) * (near.route === 1 && near.s > 302 && near.s < 398 ? 0.28 : 1)
    return [level, occlusion * (1 - 0.24 * bridge), d]
  }
  // Share vertices across neighbouring cells, including the skirt at the
  // horizon. One indexed surface keeps slope normals continuous at the seams.
  const floor = batch('earth')
  let last
  for (const dz of edges) {
    const row = []
    for (const dx of edges) {
      const x = x0 + dx,
        z = z0 + dz
      const [y, ao, d] = height(x, z)
      if (dx >= 0 && dx <= n * step && dz >= 0 && dz <= n * step) elev[dx / step + ((n + 1) * dz) / step] = y
      const grit = 0.91 + rand() * 0.13 + sin(0.11 * x - 0.15 * z) * 0.07
      const tint = d < 9 ? 0xffc58b : d < 23 ? 0xf8b47b : 0xe89c6c
      row.push(floor.vertex([x, y, z], tint, grit * ao, x / 8, z / 8))
    }
    if (last) floor.join(row, last)
    last = row
  }
  // Ground props sit on the same two triangles used by the renderer.
  return (x, z) => {
    const gx = (x - x0) / step,
      gz = (z - z0) / step
    const i = Math.floor(gx),
      j = Math.floor(gz),
      u = gx - i,
      v = gz - j
    if (i < 0 || i >= n || j < 0 || j >= n) return 0
    const k = i + j * (n + 1),
      a = elev[k],
      b = elev[k + 1],
      c = elev[k + n + 1],
      d = elev[k + n + 2]
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
  }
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
  [0.69, 0.38, 0.36],
  [0.73, 0.39, 0.45],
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
  [0.83, 0.48, 0.31],
  [0.84, 0.71, 0.65],
  [0.89, 0.79, 0.79],
  [0.94, 0.87, 0.96],
  [0.98, 0.81, 1],
  [1, 0.73, 1]
]
const tints = [0xf2a168, 0xde8153, 0xfba664, 0xf5af78, 0xda784e, 0xf1985f, 0xee955a]

function formationBuilder(batch, road, shade) {
  const rand = randomSource(74137)
  // Radii are maximum extents across the rotated local frame. The joint
  // displacement and apron taper are reduced at the edge of a road cut.
  return function mesa(x, z, rx, rz, top, angle = 0, profile = bench, segments = 21, base = -12) {
    const mx = cos(angle),
      mz = sin(angle),
      raised = top - base
    const phase = rand() * TAU,
      intensity = 0.63 + 0.22 * rand()
    const tint = tints[Math.floor(tints.length * rand())]
    const stone = batch('rock', x, z)
    shade(x, z, rx * 1.15, rz * 1.15, 0.76)
    const columns = []
    const squircle = k => Math.sign(k) * abs(k) ** intensity
    let length = 0
    for (let i = 0; i < segments; i++) {
      const a = (TAU * (i + rand() * 0.5)) / segments
      const groove = rand() < 0.22
      const r =
        0.96 + 0.07 * cos(3 * a + phase) + 0.055 * sin(7 * a - phase) - 0.09 * rand() - (groove ? 0.19 : 0)
      const u = rx * squircle(cos(a)) * r,
        v = rz * squircle(sin(a)) * r
      const dx = mx * u - mz * v,
        dz = mz * u + mx * v
      const { d, near } = road(x + dx, z + dz)
      const shrink = near && d < 5 ? Math.min(0.55, (5 - d) / hypot(dx, dz)) : 0
      const column = {
        a,
        dx: dx * (1 - shrink),
        dz: dz * (1 - shrink),
        ao: (groove ? 0.49 : 0.91) + 0.15 * rand(),
        warp: rand() * 0.018
      }
      columns.push(column)
    }
    columns.push(columns[0])
    for (let i = 1; i <= segments; i++) {
      const a = columns[i - 1],
        b = columns[i]
      length += hypot(b.dx - a.dx, b.dz - a.dz)
    }
    const repeats = Math.max(1, Math.round(length / 20))
    let last
    for (const [h, width, shade] of profile) {
      const row = []
      for (let i = 0; i < segments; i++) {
        const { a, dx, dz, ao, warp } = columns[i]
        const ledge = 0.035 * sin(a + phase) + 0.013 * cos(3 * a + h * 3) + warp
        const y = base + (h + ledge) * raised
        const r = width * (1 + 0.025 * sin(5 * a + 8 * h + phase) + 0.04 * (rand() - 0.5))
        const px = x + dx * r,
          pz = z + dz * r
        const crown = h >= 0.95,
          root = h < 0.4
        const color = crown ? 0xffbc83 : root ? 0xce7253 : h >= 0.68 && h < 0.78 ? 0xffca8f : tint
        const light = ao * shade * (0.95 + 0.17 * rand())
        const u = (repeats * i) / segments,
          v = y / 10 + 0.05 * sin(a * 3 + phase) + 0.012 * sin(7 * a + h)
        row.push(stone.vertex([px, y, pz], color, light, u, v))
      }
      const i = row[0]
      row.push(stone.repeat(i, repeats, stone.uvs[i * 2 + 1]))
      if (last) stone.join(row, last)
      last = row
    }
    const center = stone.vertex([x, top + raised * 0.019, z], 0xffb877, 1, 0, 0)
    for (let i = 1; i < last.length; i++) stone.indices.push(last[i], last[i - 1], center)
  }
}

function escarpments(mesa, track) {
  // Long views line up on the outside of turns. The intervening low gaps
  // let the panorama show through on the high viaducts.
  for (const a of [
    [-117, -270, 80, 142, 93, 0.24],
    [-8, -415, 103, 77, 73, -0.31],
    [155, -423, 102, 66, 49, 0.08],
    [328, -388, 152, 84, 111, 0.33],
    [487, -349, 142, 67, 83, -0.29],
    [638, -53, 91, 170, 87, 0.18],
    [495, 130, 87, 117, 77, -0.33],
    [316, 371, 176, 91, 96, -0.08],
    [137, 347, 91, 75, 50, 0.25],
    [-140, 230, 97, 113, 99, 0.53],
    [-188, -49, 111, 130, 74, -0.17],
    [89, -143, 67, 92, 71, -0.18],
    [162, -197, 47, 68, 57, -0.22],
    [182, -112, 39, 88, 80, 0.16],
    [101, 44, 80, 115, 55, 0.07],
    [144, 123, 65, 44, 69, 0.05],
    [382, -143, 58, 40, 70, -0.28],
    [304, 4, 50, 39, 57, 0.09],
    [289, 145, 41, 34, 79, 0.05],
    [402, 240, 55, 41, 64, 0.15]
  ])
    mesa(...a)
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
    [547, -203, 25, 111],
    [519, -186, 13, 85],
    [540, -190, 12, 83],
    [457, 44, 24, 96],
    [477, 40, 9, 105],
    [482, 64, 11, 79],
    [394, 260, 27, 88],
    [397, 293, 15, 95],
    [429, 280, 12, 68],
    [192, 270, 20, 84],
    [177, 280, 14, 68],
    [161, 292, 11, 51],
    [111, 28, 33, 117],
    [79, 22, 19, 92],
    [61, 44, 20, 85],
    [128, -135, 19, 118],
    [143, -148, 14, 89],
    [128, -116, 13, 102],
    [32, 106, 16, 64],
    [41, 118, 13, 78]
  ])
    mesa(x, z, r, r * 1.12, h, 0.12, needle, 17)
  for (const [x, z, r, h] of [
    [58, -208, 19, 76],
    [316, -116, 14, 67],
    [408, 122, 22, 85]
  ]) {
    mesa(x, z, r, r * 0.87, h, -0.15, balanced, 24)
  }
  mesa(-57, 165, 31, 39, 71, 0.24, caprock, 24)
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
    [1665, 1745, 1, 31],
    [1831, 1905, -1, 25],
    [1890, 1950, 1, 26]
  ]) {
    for (let s = start; s <= end; s += 10 + 13 * rand()) {
      const rx = 10 + rand() * 14,
        rz = 10 + rand() * 8
      const p = track.sample(s, side * (15 + rx + 6 * rand()))
      mesa(
        p.x,
        p.z,
        rx,
        rz,
        p.y + rise * (0.47 + 0.74 * rand()),
        p.heading,
        rand() < 0.42 ? needle : bench,
        15,
        -5
      )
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
    stone = batch('rock', p.x, p.z, true)
  const rings = 24
  let last,
    previous,
    length = 0
  for (const [x, b, t, width] of windowProfile) {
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
        0.985 + 0.047 * cos(7 * a + u * 0.15) + 0.059 * sin(5 * a - u * 0.22) + 0.09 * (rand() - 0.5)
      const round = q => Math.sign(q) * abs(q) ** 0.72
      const d = round(cos(a)) * width * erode + 2.6 * sin(0.15 * u)
      const y = (top + bottom) * 0.5 + round(sin(a)) * erode * (top - bottom) * 0.5
      const offset = 2.1 * cos(0.115 * y) + sin(a * 3 + u * 0.4) * 0.44
      const light = 0.43 + 0.59 * smooth((sin(a) + 0.89) * 1.12) + 0.13 * rand()
      const rgb = sin(a) > 0.73 ? 0xffb46e : y < 8 ? 0xc06c43 : 0xf39258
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

function addScrub(batch, road, ground, track, shade) {
  const rand = randomSource(412)
  function plant(x, z, size, slot) {
    const width = slot === 1 ? 0.64 : 0.5
    size = Math.min(size, (road(x, z).d - 0.6) / (width + 0.07))
    shade(x, z, size * 0.74, size * 0.74, 0.85)
    const y = ground(x, z) - 0.04 * size,
      brush = batch('brush', x, z)
    const u = (slot % 2) * 0.5 + 0.003,
      v = slot < 2 ? 0.503 : 0.003
    const w = size * width
    const h = size * (slot === 2 ? 0.74 : 1)
    const angle = rand() * TAU
    const brightness = 0.8 + 0.37 * rand()
    for (let i = 0; i < (slot === 1 ? 3 : 2); i++) {
      const a = angle + i * (slot === 1 ? PI / 3 : PI / 2)
      const dx = w * cos(a),
        dz = w * sin(a),
        lean = 0.14 * size * (rand() - 0.5)
      brush.face(
        [
          [x - dx, y - 0.1, z - dz],
          [x + dx, y - 0.1, z + dz],
          [x + dx + lean, y + h, z + dz],
          [x - dx + lean, y + h, z - dz]
        ],
        0xffefd5,
        [0.45, 0.45, brightness, brightness],
        [u, v, u + 0.493, v, u + 0.493, v + 0.493, u, v + 0.493]
      )
    }
  }
  function boulder(x, z, r) {
    r = Math.min(r, (road(x, z).d - 0.35) / 1.28)
    shade(x, z, r * 1.65, r * 1.35, 0.91)
    const y = ground(x, z) - r * 0.27
    const rock = batch('rock', x, z)
    const h = r * (0.6 + rand() * 0.7),
      phase = rand() * TAU
    const tone = rand() < 0.33 ? 0xbe7750 : 0xe29762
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
      lid.push(rock.vertex(p, tone, 0.97, rx / 4, rz / 4))
    }
    for (const row of [bottom, middle, crown]) {
      row.push(rock.repeat(row[0], 1, rock.uvs[row[0] * 2 + 1]))
    }
    rock.join(middle, bottom)
    rock.join(crown, middle)
    for (let i = 2; i < 6; i++) rock.indices.push(lid[0], lid[i], lid[i - 1])
  }
  function cactus(x, z, size) {
    shade(x, z, size * 0.35, size * 0.35, 0.86)
    const m = batch('rock', x, z),
      angle = rand() * TAU
    const place = frame({ x, z, y: ground(x, z) - 0.35, heading: angle })
    const lean = sin(x * 31 + z) * 0.056
    function tube(nodes, radius) {
      let last
      for (const [u, v, r, bend] of nodes) {
        const row = [],
          light = mix(0.38, 1.15, smooth(v * 1.45))
        for (let i = 0; i < 10; i++) {
          const a = (TAU * i) / 10,
            rib = r * radius * (i % 2 ? 0.94 : 1.06),
            q = cos(a) * rib
          const pos = place(
            (u + v * lean + cos(bend) * q) * size,
            (v - sin(bend) * q) * size,
            sin(a) * rib * size
          )
          row.push(m.vertex(pos, i % 2 ? 0x90a872 : 0x748f65, light, v * 0.6, i / 10))
        }
        row.push(m.repeat(row[0], v * 0.6, 1))
        if (last) m.join(last, row)
        last = row
      }
    }
    tube(
      [
        [0, 0, 0.79, 0],
        [0, 0.53, 1, 0],
        [0.015, 0.96, 0.92, 0],
        [0.015, 0.989, 0.68, 0],
        [0.015, 1, 0.01, 0]
      ],
      0.046
    )
    for (const sign of [-1, 1]) {
      const h = 0.27 + 0.31 * rand(),
        u = sign * (0.16 + 0.044 * sin(x + z * sign)),
        t = h + 0.16 + 0.24 * rand()
      if (sign < 0 && sin(7 * x + z) < -0.66) continue
      tube(
        [
          [0, h, 0.86, (sign * PI) / 2],
          [u * 0.51, h, 1, sign * 1.28],
          [u * 0.84, h + 0.035, 1, sign * 0.81],
          [u, h + 0.094, 1, sign * 0.19],
          [u, t, 0.9, 0],
          [u, t + 0.021, 0.7, 0],
          [u, t + 0.032, 0.01, 0]
        ],
        0.032
      )
    }
  }
  for (let i = 0; i < 860; i++) {
    const s = track.length * rand()
    const spread = rand() < 0.6 ? 18 : 46
    const lateral = (rand() < 0.5 ? -1 : 1) * (12 + spread * rand() ** 2)
    const p = track.sample(s, lateral)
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
}

export function addCaldera(group, track) {
  const materials = calderaMaterials()
  const { batch, build } = batches(group, materials)
  const road = roadField(track),
    ground = desertFloor(batch, road)
  const shade = occlusionMap(materials.earth)
  const mesa = formationBuilder(batch, road, shade)
  escarpments(mesa, track)
  stoneSpan(batch, track, mesa, 119, 0.12, 1.13)
  stoneSpan(batch, track, mesa, 1522, -0.14, 1)
  addScrub(batch, road, ground, track, shade)
  const train = new T.Group()
  const hoist = new T.Group(),
    wheels = new Batch()
  group.add(train, hoist)
  const cars = batches(train, materials)
  const footing = (x, z) => {
    shade(x, z, 2.1, 2.1, 0.77)
    return ground(x, z)
  }
  const update = addMineworks({
    track,
    batch,
    frame,
    mesa,
    spans,
    ground: footing,
    train,
    cars: cars.batch,
    hoist,
    wheels
  })
  // The high switchbacks look down past the edge of the world. Low
  // terraces break up the far-plane line while leaving the sky mesas in view.
  mesa(480, 225, 67, 40, 35, 0.59, bench, 17)
  mesa(519, -28, 57, 37, 32, 0.46, bench, 17)
  mesa(-61, 314, 56, 43, 26, -0.35, bench, 15)
  mesa(560, -266, 39, 58, 34, 0.09, bench, 15)
  mesa(458, 262, 40, 37, 39, -0.35, bench, 15)
  cars.build()
  wheels.build(hoist, materials.hardware, 'sheaves', false)
  build(true)
  return update
}
