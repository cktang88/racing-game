import * as T from 'three'
import { reflectTraffic } from './wet-traffic.js'
import { pool, shoreline, shorelineCutoff } from './wet-surface.js'
import { uploadPrefix } from './wet-buffer.js'

const { min, max, sin, cos, floor } = Math
const { half, span } = pool
const segments = Math.ceil((2 * span) / pool.step)
const step = (2 * span) / segments
const point = () => ({ x: 0, z: 0, q: 0, u: 0, v: 0 })

// Clip a reflected face in the tangent plane. Interpolate UV/w at each cut,
// including the first and last visible centimetres of the wet area.
function clip(source, out, n, axis, sign, bound) {
  let used = 0
  if (n < 3) return 0
  let a = source[n - 1],
    da = bound - sign * a[axis]
  for (let j = 0; j < n; j++) {
    const b = source[j],
      db = bound - sign * b[axis]
    if (da < 0 !== db < 0) {
      const t = da / (da - db),
        c = out[used++]
      c.x = a.x + t * (b.x - a.x)
      c.z = a.z + t * (b.z - a.z)
      c.q = a.q + t * (b.q - a.q)
      c.u = a.u + t * (b.u - a.u)
      c.v = a.v + t * (b.v - a.v)
    }
    if (db >= 0) {
      const c = out[used++]
      c.x = b.x
      c.z = b.z
      c.q = b.q
      c.u = b.u
      c.v = b.v
    }
    a = b
    da = db
  }
  return used
}

function surface(track, p) {
  const center = track.sample(p.s, p.x)
  const u = cos(center.heading),
    v = sin(center.heading)
  const cp = cos(center.pitch),
    sp = sin(center.pitch)
  const stretch = max(0.67, 1 - p.x * center.curvature)
  const rows = []
  for (let j = 0; j <= segments; j++) {
    const q = track.sample(p.s + j * step - span, p.x)
    rows.push({ x: q.x, y: q.y, z: q.z, u: cos(q.heading), v: sin(q.heading) })
  }
  const scene = []
  function project(x, y, z, result) {
    x -= center.x
    y -= center.y
    z -= center.z
    const along = x * v - z * u
    result.x = x * u + z * v
    result.z = (along * cp + y * sp) / stretch
    result.h = y * cp - along * sp
  }
  function add(face) {
    const dx = face.x - center.x,
      dz = face.z - center.z
    const d = dx * dx + dz * dz
    if (d > 135 * 135 || dx * v - dz * u < -9) return
    const a = face.position,
      i = face.i
    const local = []
    for (let j = 0; j < 4; j++) {
      const q = { x: 0, z: 0, h: 0 }
      project(a.getX(i + j), a.getY(i + j), a.getZ(i + j), q)
      local.push(q)
    }
    if (local[2].h < 1.3) return
    scene.push({ face, local, d })
  }
  return { s: p.s, lane: p.x, orientation: pool.orientation(p.s), project, add, scene, rows }
}

function projectedLayer(group, map, mask, sign) {
  const traffic = !map
  const capacity = traffic ? 3840 : sign ? 2304 : 4608
  const geometry = new T.BufferGeometry()
  function attribute(name, size) {
    const a = new T.BufferAttribute(new Float32Array(capacity * size), size).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const pos = attribute('position', 3),
    uv = attribute(traffic ? 'color' : 'uv', traffic ? 3 : 2),
    uv1 = attribute('uv1', 2)
  const upload = uploadPrefix(pos, uv, uv1)
  const material = new T.MeshBasicMaterial({
    map,
    alphaMap: mask,
    alphaTest: shorelineCutoff,
    transparent: true,
    opacity: traffic ? 0.73 : sign ? 0.68 : 0.56,
    color: traffic ? 0xffffff : sign ? 0xecf6ff : 0xd0e2ff,
    vertexColors: traffic,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = traffic ? 'Nami · Traffic in water' : sign ? 'Nami · Signs in water' : 'Nami · Windows in water'
  mesh.renderOrder = traffic ? -3.5 : sign ? -4 : -5
  mesh.visible = mesh.frustumCulled = false
  group.add(mesh)
  let vertices = 0,
    red,
    green,
    blue
  function tint(r, g, b) {
    red = r
    green = g
    blue = b
  }
  function begin() {
    vertices = 0
  }
  function emit(p, w, t) {
    const x = p.x + 0.039 * sin(p.z * 13 + t * 4 + p.x * 3) + 0.048 * sin(p.z * 7 - t * 3)
    const z = (p.z + span) / step
    const k = min(segments - 1, max(0, floor(z)))
    const a = w.rows[k],
      b = w.rows[k + 1],
      u = z - k
    pos.setXYZ(
      vertices,
      a.x + x * a.u + u * (b.x - a.x + x * (b.u - a.u)),
      a.y + 0.026 + u * (b.y - a.y),
      a.z + x * a.v + u * (b.z - a.z + x * (b.v - a.v))
    )
    if (traffic) uv.setXYZ(vertices, red, green, blue)
    else uv.setXY(vertices, p.u / p.q, p.v / p.q)
    uv1.setXY(vertices, 0.5 + x / (2 * half), 0.5 + (w.orientation * p.z) / (2 * span))
    vertices++
  }
  function draw(w, t, poly, n) {
    if (vertices + 3 * (n - 2) > capacity) return
    for (let j = 2; j < n; j++) {
      emit(poly[0], w, t)
      emit(poly[j - 1], w, t)
      emit(poly[j], w, t)
    }
  }
  function end() {
    mesh.visible = vertices > 0
    if (!vertices) return
    geometry.setDrawRange(0, vertices)
    upload(vertices)
  }
  return { begin, draw, end, tint }
}

// Reproject actual lit panels into the nearest pools. Their geometry and
// atlases already exist in the stage. Keep only nearby faces, sorted from
// distant towers to the buildings directly alongside each road section.
export function wetMirrors(group, track) {
  const pools = track.dirt.map(p => surface(track, p))
  const mask = shoreline()
  const layers = new Map()
  for (const mesh of group.children) {
    const sign = mesh.name === 'Nami · signs'
    if (!sign && !(mesh.name.startsWith('Nami · ') && mesh.name.endsWith(' city'))) continue
    const map = mesh.material.map
    if (!layers.has(map)) layers.set(map, projectedLayer(group, map, mask, sign))
    const layer = layers.get(map)
    const { position, uv, normal } = mesh.geometry.attributes
    for (let i = 0; i < position.count; i += 4) {
      const x = (position.getX(i) + position.getX(i + 2)) * 0.5
      const z = (position.getZ(i) + position.getZ(i + 2)) * 0.5
      const nx = normal.getX(i),
        nz = normal.getZ(i)
      const face = { position, i, uv, layer, x, z, nx, nz }
      for (const w of pools) w.add(face)
    }
  }
  for (const w of pools) w.scene.sort((a, b) => b.d - a.d)
  const eye = { x: 0, z: 0, h: 0 }
  const a = Array.from({ length: 12 }, point),
    b = Array.from({ length: 12 }, point)
  const c = Array.from({ length: 12 }, point),
    d = Array.from({ length: 12 }, point)
  function projectFace(w, t, entry, stride) {
    const { face, local } = entry
    const { uv, i } = face
    let left = Infinity,
      right = -Infinity,
      from = Infinity,
      to = -Infinity
    for (let j = 0; j < 4; j++) {
      const v = local[j],
        out = a[j]
      const q = eye.h / (eye.h + max(0.06, v.h))
      const x = eye.x + q * (v.x - eye.x)
      const z = eye.z + q * (v.z - eye.z)
      left = min(left, x)
      right = max(right, x)
      from = min(from, z)
      to = max(to, z)
      out.x = x
      out.z = z
      out.q = q
      if (uv) {
        out.u = uv.getX(i + j) * q
        out.v = uv.getY(i + j) * q
      }
    }
    if (right < -half || left > half || to < -span || from > span) return
    let n = clip(a, b, 4, 'x', 1, half)
    n = clip(b, a, n, 'x', -1, half)
    if (n < 3) return
    const start = max(0, floor((from + span) / step / stride) * stride)
    for (let k = start; k < segments && k * step - span < to; k += stride) {
      const m = clip(a, c, n, 'z', -1, span - k * step)
      const count = clip(c, d, m, 'z', 1, min(span, (k + stride) * step - span))
      if (count >= 3) face.layer.draw(w, t, d, count)
    }
  }
  const cars = projectedLayer(group, null, mask, false)
  const traffic = reflectTraffic(track, cars, projectFace)
  return function update(t, camera, me, scale, field) {
    cars.begin()
    for (const layer of layers.values()) layer.begin()
    if (camera && me && !me.route) {
      const p = camera.position
      for (const w of pools) {
        const ds = track.gap(w.s - me.s)
        if (ds < -16 || ds > 74) continue
        w.project(p.x, p.y, p.z, eye)
        if (eye.h < 0.15) continue
        for (const entry of w.scene) {
          const f = entry.face
          if ((p.x - f.x) * f.nx + (p.z - f.z) * f.nz < 0) continue
          projectFace(w, t, entry, scale < 0.78 || ds > 35 ? 4 : 2)
        }
        if (field && ds > -13 && ds < 44) traffic(w, t, me, field)
      }
    }
    cars.end()
    for (const layer of layers.values()) layer.end()
  }
}
