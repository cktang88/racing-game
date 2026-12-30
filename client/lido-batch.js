import { normalSteps } from './geometry-steps.js'
import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { fixedTile, indexCellSteps } from './road-culling.js'
import { sunlight, shadeDeckSteps } from './lido-light.js'
import { bakeDeckSteps } from './deck-shade.js'

// Shared distance bands keep small details in the same draw even
// when they come from different generators.
export const NEAR = 90,
  MID = 119
export const tau = 2 * Math.PI
const { sin, cos, min, max, hypot } = Math
export const clamp = v => max(0, min(1, v))
export const mix = (x, y, t) => x + (y - x) * t
export function randomSource(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

export function frame(p, yaw) {
  const c = cos(yaw),
    s = sin(yaw)
  return (x, y, z = 0) => [p[0] + x * c - z * s, p[1] + y, p[2] + z * c + x * s]
}
export function at(track, s, x = 0, y = 0, route = 0) {
  const p = track.sample(s, x, route)
  return [p.x, p.y + y, p.z]
}

// Keep lime joints level as a façade turns. Project onto an orthonormal
// basis in the face plane, with a common world anchor for neighbouring
// coplanar polygons. Authored atlas coordinates always take precedence.
export function masonryChart(points) {
  let nx = 0,
    ny = 0,
    nz = 0
  let last = points.at(-1)
  for (const p of points) {
    nx += (last[1] - p[1]) * (last[2] + p[2])
    ny += (last[2] - p[2]) * (last[0] + p[0])
    nz += (last[0] - p[0]) * (last[1] + p[1])
    last = p
  }
  const h = hypot(nx, nz)
  const length = hypot(h, ny)
  const flat = h < 1e-6 * length || !length
  const sign = (Math.abs(nz) > h * 1e-6 ? nz : nx) < 0 ? -1 : 1
  const ux = flat ? 1 : (sign * nz) / h
  const uz = flat ? 0 : (-sign * nx) / h
  const vx = flat ? 0 : (-ny * nx) / (h * length)
  const vy = flat ? 0 : h / length
  const vz = flat ? 1 : (-ny * nz) / (h * length)
  const chart = []
  for (const [x, y, z] of points) chart.push((ux * x + uz * z) / 3, (vx * x + vy * y + vz * z) / 3)
  return chart
}

// Preserve an uninterrupted UV chart across each carved cliff or plant.
// Flat architectural faces use separate vertices for their hard normals.
function builder(name, kind, material, detail, palette, metric) {
  let positions,
    colors,
    uv,
    index,
    capacity = 0,
    vertices = 0,
    used = 0
  let c
  function paintColour(value) {
    let colour = palette.get(value)
    if (!colour) {
      colour = new T.Color(value)
      palette.set(value, colour)
    }
    c = colour
  }
  function grow() {
    capacity = capacity ? capacity * 2 : 128
    // Keep crowded blocks on 16-bit indices through vertex 65,534.
    // Leave 0xffff free for primitive restart.
    if (capacity === 65536) capacity--
    function expand(old, n, Type) {
      const view = new Type(capacity * n)
      if (old) view.set(old)
      return view
    }
    positions = expand(positions, 3, Float32Array)
    colors = expand(colors, 3, Uint8Array)
    uv = expand(uv, 2, Float32Array)
    index = expand(index, 6, capacity > 65535 ? Uint32Array : Uint16Array)
  }
  function put(p, u, v, shade) {
    if (vertices >= capacity) grow()
    const i = vertices * 3
    positions[i] = p[0]
    positions[i + 1] = p[1]
    positions[i + 2] = p[2]
    const light = shade * 255
    colors[i] = min(255, c.r * light + 0.5)
    colors[i + 1] = min(255, c.g * light + 0.5)
    colors[i + 2] = min(255, c.b * light + 0.5)
    uv[2 * vertices] = u
    uv[2 * vertices + 1] = v
    vertices++
  }
  function tri(a, b, d) {
    index[used++] = a
    index[used++] = b
    index[used++] = d
  }
  function polygon(points, paint, tex, base, top) {
    const start = vertices
    paintColour(paint)
    if (!tex && metric && material.map) tex = masonryChart(points)
    for (let j = 0; j < points.length; j++) {
      const p = points[j]
      const u = tex
        ? tex.length === 4
          ? tex[j === 0 || j === 3 ? 0 : 2]
          : tex[2 * j]
        : (p[0] + 0.53 * p[2]) * 0.33
      const v = tex ? (tex.length === 4 ? tex[j < 2 ? 1 : 3] : tex[2 * j + 1]) : (p[1] + 0.47 * p[2]) * 0.31
      put(p, u, v, j < 2 ? base : top)
      if (j >= 2) tri(start, start + j - 1, start + j)
    }
  }
  function surface(lines, paint) {
    const n = lines[0].length
    for (let i = 0; i < lines.length; i++) {
      for (let j = 0; j < n; j++) {
        const p = lines[i][j]
        paintColour(p[6] ?? paint)
        put(p, p[3], p[4], p[5] ?? 1)
        if (i && j) {
          const k = vertices - 1
          tri(k - n - 1, k - n, k)
          tri(k - n - 1, k, k - 1)
        }
      }
    }
  }
  function* build(group) {
    if (!used) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(positions.slice(0, vertices * 3), 3))
    g.setAttribute('color', new T.BufferAttribute(colors.slice(0, vertices * 3), 3, true))
    g.setAttribute('uv', new T.BufferAttribute(uv.slice(0, vertices * 2), 2))
    g.setIndex(new T.BufferAttribute(index.slice(0, used), 1))
    positions = colors = uv = index = null
    if (!material.isMeshBasicMaterial) yield* normalSteps(g)
    g.computeBoundingSphere()
    const mesh = new T.Mesh(g, material)
    mesh.name = 'Costa · ' + name
    mesh.userData.range = detail
    if (material.transparent) mesh.renderOrder = -2
    mesh.receiveShadow = material.isMeshStandardMaterial
    // A tree behind the eye can still shade the car. Restrict sun
    // casters to whole trunks, canopies and building envelopes.
    mesh.castShadow =
      !detail &&
      (kind === 'bark' ||
        kind === 'leaf' ||
        kind === 'walls' ||
        kind === 'painted' ||
        kind === 'jewel' ||
        kind === 'roof' ||
        kind === 'masonry' ||
        kind === 'ashlar' ||
        kind === 'canvas')
    group.add(mesh)
    return mesh
  }
  function* cast(light) {
    for (let start = 0; start < used; start += 18000) {
      if (start) yield
      const part = index.subarray(start, Math.min(used, start + 18000))
      light.draw(positions, part, part.length)
    }
  }
  function* tint(light, weight) {
    for (let start = 0; start < vertices; start += 12000) {
      if (start) yield
      light.tint(
        positions.subarray(start * 3),
        colors.subarray(start * 3),
        Math.min(vertices - start, 12000),
        weight
      )
    }
  }
  return {
    kind,
    polygon,
    surface,
    build,
    cast,
    tint,
    get large() {
      return used > 24000
    }
  }
}

const horizon = {
  trim: 294,
  ground: 100,
  shade: 182,
  surf: 244,
  bark: 344,
  leaf: 375,
  isletLeaf: 460,
  pearl: 373,
  glass: 375,
  enamel: 405,
  ashlar: 445
}

// A batch combines unrelated sources, e.g. a palm trunk and the
// apartment shutters across the square. Group opaque triangles by
// location once. Cells keep their vertex normals and shared UV charts.
function* orderOpaque(g) {
  const size = 24
  const lower = g.boundingBox.min
  const upper = g.boundingBox.max
  const cols = Math.floor((upper.x - lower.x) / size) + 1
  const rows = Math.floor((upper.z - lower.z) / size) + 1
  if (cols * rows < 2) return
  const index = g.index.array
  const positions = g.attributes.position.array
  const n = index.length / 3
  const cells = cols * rows > 65535 ? new Uint32Array(n) : new Uint16Array(n)
  const starts = new Uint32Array(cols * rows)
  for (let i = 0; i < n; i++) {
    if (i && i % 12000 === 0) yield
    const a = index[3 * i] * 3,
      b = index[3 * i + 1] * 3,
      c = index[3 * i + 2] * 3
    const x = (positions[a] + positions[b] + positions[c]) / 3
    const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3
    const j = Math.floor((x - lower.x) / size),
      k = Math.floor((z - lower.z) / size)
    // Reverse alternate rows to keep neighbours together at the ends.
    const cell = k * cols + (k % 2 ? cols - j - 1 : j)
    starts[cell] += 3
    cells[i] = cell
  }
  let offset = 0
  for (let i = 0; i < starts.length; i++) {
    const n = starts[i]
    starts[i] = offset
    offset += n
  }
  const source = index.slice()
  for (let i = 0; i < n; i++) {
    const k = cells[i],
      j = starts[k]
    index[j] = source[3 * i]
    index[j + 1] = source[3 * i + 1]
    index[j + 2] = source[3 * i + 2]
    starts[k] += 3
  }
  return starts
}

function* sectors(mesh, kind) {
  const g = mesh.geometry
  if (g.index.count < 640) return null
  const boundaries = !mesh.material.transparent && (yield* orderOpaque(g))
  // A fixed stride can straddle the empty space between opposite sides
  // of a road. End each run at its actual spatial cell first.
  const stride = 3 * (kind === 'grass' ? 68 : kind === 'trim' ? 128 : 96)
  const ends = []
  let start = 0
  for (const end of boundaries || [g.index.count]) {
    if (end === start) continue
    for (let i = start + stride; i < end; i += stride) ends.push(i)
    ends.push(end)
    start = end
  }
  const material = mesh.material
  return yield* indexCellSteps(
    mesh,
    ends,
    0.08 + (material.displacementMap ? Math.abs(material.displacementScale) : 0),
    undefined,
    !material.transparent
  )
}

export function batches(group, materials, sun, metric = false) {
  const tiles = new Map(),
    palette = new Map()
  const meshes = [],
    sea = []
  function batch(p, finish, detail) {
    // Group neighbouring opaque blocks around the grid origin. The 24 m
    // visibility cells still reject individual streets inside each draw.
    // Keep sort centres and per-island marine haze in their original tiles.
    const wide = !materials[finish].transparent && finish !== 'islet' && finish !== 'isletLeaf'
    const span = wide ? (detail >= 720 ? 600 : detail ? 192 : 396) : detail ? 96 : 198
    const slot = wide ? Math.round : Math.floor
    const cell = finish + ' ' + slot(p[0] / span) + ' ' + slot(p[2] / span) + ' ' + detail
    let tile = tiles.get(cell)
    if (!tile) {
      tile = builder(cell, finish, materials[finish], detail, palette, metric)
      tiles.set(cell, tile)
    }
    return tile
  }
  // Moving objects share the drawing helpers and stage materials. Keep
  // their vertices local so a crossing costs one matrix change per car.
  const moving = []
  function rig(name, finish, draw, pose, range = 320) {
    const body = builder(name, finish, materials[finish], 0, palette, metric)
    draw(primitives(() => body, metric))
    const mesh = finishBuild(body.build(group))
    mesh.visible = pose(mesh, 0, null, false) !== false
    moving.push((t, camera, live, ages) => {
      const ready = pose(mesh, t, camera, live, ages)
      mesh.visible =
        ready !== false && (!camera || mesh.position.distanceToSquared(camera.position) < range * range)
    })
  }
  const b = primitives(batch, metric)
  function finish(track) {
    return finishBuild(finishSteps(track))
  }

  function* finishSteps(track, project) {
    let roadInk
    {
      const light = sunlight(sun, track.id)
      const casters = new Set([
        'walls',
        'masonry',
        'ashlar',
        'canvas',
        'roof',
        'crag',
        'fault',
        'grass',
        'painted',
        'jewel'
      ])
      if (track.id === 'spire') casters.add('bark')
      const receivers = new Set([...casters, 'trim', 'bark', 'leaf', 'fern'])
      const inland = track.id === 'vale' || track.id === 'delta'
      const foliage = inland ? 0.66 : 0.44
      const masonry = inland ? 0.46 : 0.33
      // Glazing emits its own transmitted light. Its projected colour on
      // the floor comes from the caustic mesh inside the vault.
      receivers.delete('jewel')
      let n = 0
      for (const tile of tiles.values()) {
        if (casters.has(tile.kind)) yield* tile.cast(light)
        if (++n % 5 === 0) yield
      }
      if (project) yield* project(light)
      for (const tile of tiles.values()) {
        if (++n % 5 === 0) yield
        if (receivers.has(tile.kind)) yield* tile.tint(light, tile.kind === 'leaf' ? foliage : masonry)
      }
      yield
      if (group.bakeDeckShade) {
        roadInk = yield* bakeDeckSteps(group, materials.shade.color, 0.61, (x, y, z) => {
          // Match the alpha ramp at the lower right of the canopy atlas.
          // The outer penumbra is softer than the core beyond 60% cover.
          const f = light.cover(x, y, z)
          return (80 * f + 93 * max(0, f - 0.6)) / 255
        })
      } else yield* shadeDeckSteps(b.sheet, track, light.cover)
    }
    let count = 0
    for (const value of tiles.values()) {
      const large = value.large
      if (count++ % 4 === 0 || large) yield
      const mesh = yield* value.build(group)
      if (large) yield
      if (mesh?.material === materials.islet || mesh?.material === materials.isletLeaf) {
        if (sea.some(m => m.material === mesh.material)) mesh.material = mesh.material.clone()
        sea.push(mesh)
      }
      if (mesh) {
        // The headlands and retaining walls extend behind much of town.
        // Fill their exposed pixels after the facades, before the sky.
        if (
          track.id === 'lido' && !mesh.material.transparent &&
          (value.kind === 'fault' || value.kind === 'grass' || value.kind === 'masonry')
        ) mesh.renderOrder = 4
        // At the Circus, draw the seats and decorative stone first.
        // Let their depth hide the supporting walls and distant fields.
        if (track.id === 'delta' && !mesh.material.transparent) {
          if (value.kind === 'grass') mesh.renderOrder = 4
          else if (value.kind === 'ashlar' && !mesh.userData.range) mesh.renderOrder = 1
        }
        fixedTile(mesh)
        const g = mesh.geometry
        g.computeBoundingBox()
        if (mesh.material.displacementMap) {
          const margin = Math.abs(mesh.material.displacementScale)
          g.boundingSphere.radius += margin
          g.boundingBox.expandByScalar(margin)
        }
        const far = mesh.userData.range || horizon[value.kind] || 552
        meshes.push({ mesh, far, compact: yield* sectors(mesh, value.kind) })
      }
    }
    tiles.clear()
    palette.clear()
    const frustum = new T.Frustum(),
      projection = new T.Matrix4()
    // Keep probes on the same distance bands as the original bounds.
    // Avoid a temporary clamped vector and square root for every cell.
    function distance2(box, eye) {
      const x = max(0, box.min.x - eye.x, eye.x - box.max.x)
      const y = max(0, box.min.y - eye.y, eye.y - box.max.y)
      const z = max(0, box.min.z - eye.z, eye.z - box.max.z)
      return x * x + y * y + z * z
    }
    const current = {
      eye: null,
      radius2: 0,
      shadow: false,
      seen: false,
      intersectsBox(box, parent) {
        const d = distance2(box, this.eye)
        if (d < this.radius2 && frustum.intersectsBox(box)) {
          if (!parent) this.seen = true
          return true
        }
        return this.shadow && d < 81 * 81
      }
    }
    // Small details retire before the building silhouettes. The same
    // indexed cells serve the shadow and colour passes in both renderers.
    return function update(time, dt, camera, scale = 1, sunMap = false, live = false, me, ages) {
      for (const pose of moving) pose(time, camera, live, ages)
      materials.shade.opacity = sunMap ? 0.24 : 0.61
      if (roadInk) roadInk.w = materials.shade.opacity
      if (!camera) return
      if (materials.surf) {
        materials.surf.map.offset.x = 0.048 * time
        materials.surf.opacity = 0.75 + 0.11 * sin(time * 2.48)
      }
      // A marine layer cools offshore rock gradually. Use each headland's
      // centre to drive its diffuse tint and in-scatter as the view moves.
      for (const m of sea) {
        const d = m.geometry.boundingSphere.center.distanceTo(camera.position)
        const haze = 1 - Math.exp(-d * d * 0.0000055)
        m.material.color.setScalar(1 - haze)
        m.material.emissiveIntensity = 0.025 + 1.12 * haze
      }
      // The stage root stays at the origin. Test the actual extent of each
      // tile so long parapets behind the camera avoid a conservative draw.
      if (camera.isPerspectiveCamera) {
        camera.updateMatrixWorld()
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
      }
      const hidden = group.userData.deckOcclusion?.forView(camera)
      current.eye = camera.position
      for (const { mesh: m, compact, far } of meshes) {
        const box = m.geometry.boundingBox
        const d = distance2(box, camera.position)
        const shadow = sunMap && m.castShadow && d < 81 * 81
        const range = far * (scale < 0.8 && m.userData.range ? 0.68 : 1)
        let seen = d < range * range && (!camera.isPerspectiveCamera || frustum.intersectsBox(box))
        m.visible = seen || shadow
        if (compact && m.visible) {
          if (!camera.isPerspectiveCamera) compact(null)
          else {
            current.radius2 = range * range
            current.shadow = shadow
            current.seen = false
            m.visible = compact(current, null, hidden)
            seen = current.seen
          }
        }
        m.layers.set(seen ? 0 : 1)
      }
      return camera.isPerspectiveCamera ? frustum : null
    }
  }
  return { ...b, rig, finish, finishSteps, materials }
}

function primitives(batch, metric) {
  function face(points, color, finish = 'trim', tex, bottom = 1, top = 1, detail = 0) {
    batch(points[0], finish, detail).polygon(points, color, tex, bottom, top)
  }
  function sheet(rows, color, finish = 'trim', detail = 0) {
    batch(rows[0][0], finish, detail).surface(rows, color)
  }
  function box(p, w, h, d, paint, yaw = 0, finish = 'trim', detail = 0, ao = 0.73) {
    const f = frame(p, yaw)
    const corners = y => [
      f(-w * 0.5, y, -d * 0.5),
      f(w * 0.5, y, -d * 0.5),
      f(w * 0.5, y, d * 0.5),
      f(-w * 0.5, y, d * 0.5)
    ]
    const a = corners(-h * 0.5),
      b = corners(h * 0.5)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face([a[j], a[i], b[i], b[j]], paint, finish, null, ao, 1, detail)
    }
    face([b[3], b[2], b[1], b[0]], paint, finish, null, 1, 1, detail)
    face(a, paint, finish, null, ao * 0.59, ao * 0.59, detail)
  }
  function beam(p, q, r, t, paint, n = 6, finish = 'trim', detail = 0) {
    const x = q[0] - p[0],
      y = q[1] - p[1],
      z = q[2] - p[2]
    const d = hypot(x, y, z),
      s = hypot(x, z)
    if (d < 0.005) return
    const a = s ? z / s : 1,
      b = s ? -x / s : 0
    // A closed shaft needs a whole number of repeats around the seam.
    // Use mean polygon perimeter so wide towers keep their stone scale.
    const turns = metric ? Math.max(1, Math.round((n * sin(Math.PI / n) * (r + t)) / 3)) : 1
    function row(o, width, v, level) {
      const line = []
      for (let i = 0; i <= n; i++) {
        const u = cos((i * tau) / n) * width,
          w = sin((i * tau) / n) * width
        line.push([
          o[0] + a * u + ((b * y) / d) * w,
          o[1] + (s / d) * w,
          o[2] + b * u - ((a * y) / d) * w,
          (i * turns) / n,
          v,
          level
        ])
      }
      return line
    }
    sheet([row(p, r, 0, 0.59), row(q, t, d / (metric ? 3 : 2), 1)], paint, finish, detail)
  }
  return { face, sheet, box, beam }
}
