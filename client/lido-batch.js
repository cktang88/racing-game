import * as T from 'three'
import { sunlight, shadeDeck } from './lido-light.js'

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

// Preserve an uninterrupted UV chart across each carved cliff or plant.
// Flat architectural faces use separate vertices for their hard normals.
function builder(name, kind, material, detail, palette) {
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
  function build(group) {
    if (!used) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(positions.slice(0, vertices * 3), 3))
    g.setAttribute('color', new T.BufferAttribute(colors.slice(0, vertices * 3), 3, true))
    g.setAttribute('uv', new T.BufferAttribute(uv.slice(0, vertices * 2), 2))
    g.setIndex(new T.BufferAttribute(index.slice(0, used), 1))
    positions = colors = uv = index = null
    if (!material.isMeshBasicMaterial) g.computeVertexNormals()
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
      (kind === 'bark' || kind === 'leaf' || kind === 'walls' || kind === 'roof' || kind === 'masonry')
    group.add(mesh)
    return mesh
  }
  function cast(light) {
    light.draw(positions, index, used)
  }
  function tint(light, weight) {
    light.tint(positions, colors, vertices, weight)
  }
  return { kind, polygon, surface, build, cast, tint }
}

export function batches(group, materials) {
  const tiles = new Map(),
    palette = new Map()
  const meshes = [],
    sea = []
  function batch(p, finish, detail) {
    const span = detail ? 80 : 150
    const cell = finish + ' ' + Math.floor(p[0] / span) + ' ' + Math.floor(p[2] / span) + ' ' + detail
    let tile = tiles.get(cell)
    if (!tile) {
      tile = builder(cell, finish, materials[finish], detail, palette)
      tiles.set(cell, tile)
    }
    return tile
  }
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
    function row(o, width, v, level) {
      const line = []
      for (let i = 0; i <= n; i++) {
        const u = cos((i * tau) / n) * width,
          w = sin((i * tau) / n) * width
        line.push([
          o[0] + a * u + ((b * y) / d) * w,
          o[1] + (s / d) * w,
          o[2] + b * u - ((a * y) / d) * w,
          i / n,
          v,
          level
        ])
      }
      return line
    }
    sheet([row(p, r, 0, 0.59), row(q, t, d / 2, 1)], paint, finish, detail)
  }
  function finish(track) {
    {
      const light = sunlight()
      const casters = new Set(['walls', 'masonry', 'roof', 'crag', 'fault', 'grass'])
      const receivers = new Set([...casters, 'trim', 'bark', 'leaf'])
      for (const tile of tiles.values()) if (casters.has(tile.kind)) tile.cast(light)
      for (const tile of tiles.values()) {
        if (receivers.has(tile.kind)) tile.tint(light, tile.kind === 'leaf' ? 0.44 : 0.33)
      }
      shadeDeck(sheet, track, light.cover)
    }
    for (const value of tiles.values()) {
      const mesh = value.build(group)
      if (mesh?.material === materials.islet || mesh?.material === materials.isletLeaf) {
        if (sea.some(m => m.material === mesh.material)) mesh.material = mesh.material.clone()
        sea.push(mesh)
      }
      if (mesh) {
        const g = mesh.geometry
        g.computeBoundingBox()
        if (mesh.material.displacementMap) {
          const margin = Math.abs(mesh.material.displacementScale)
          g.boundingSphere.radius += margin
          g.boundingBox.expandByScalar(margin)
        }
        meshes.push(mesh)
      }
    }
    tiles.clear()
    palette.clear()
    const frustum = new T.Frustum(),
      projection = new T.Matrix4()
    // Keep the silhouette. Only railings, close branches and ground cover
    // depend on distance. Share these tests across both Three renderers.
    return function update(time, dt, camera, scale = 1, sunMap = false) {
      materials.shade.opacity = sunMap ? 0.24 : 0.61
      if (!camera) return
      materials.surf.map.offset.x = 0.048 * time
      materials.surf.opacity = 0.75 + 0.11 * sin(time * 2.48)
      // A marine layer cools offshore rock gradually. Use each headland's
      // centre to drive its diffuse tint and in-scatter as the view moves.
      for (const m of sea) {
        const d = m.geometry.boundingSphere.center.distanceTo(camera.position)
        const haze = 1 - Math.exp(-d * d * 0.000011)
        m.material.color.setScalar(1 - haze)
        m.material.emissiveIntensity = 0.035 + 1.35 * haze
      }
      // The stage root stays at the origin. Test the actual extent of each
      // tile so long parapets behind the camera avoid a conservative draw.
      if (camera.isPerspectiveCamera) {
        camera.updateMatrixWorld()
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth)
      }
      for (const m of meshes) {
        const box = m.geometry.boundingBox,
          range = m.userData.range
        const seen =
          (!range || box.distanceToPoint(camera.position) < range * (scale < 0.8 ? 0.68 : 1)) &&
          (!camera.isPerspectiveCamera || frustum.intersectsBox(box))
        const shade = sunMap && m.castShadow && box.distanceToPoint(camera.position) < 81
        m.visible = seen || shade
        m.layers.set(seen ? 0 : 1)
      }
    }
  }
  return { face, sheet, box, beam, finish }
}
