import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

// Tyres squeeze water sideways, briefly revealing darker, broken strips of
// aggregate in the reflected light. This map travels with the road. The
// ragged centre grooves and pale outside edge differ on successive metres.
function tread() {
  const w = 48,
    h = 96
  const pixels = new Uint8Array(w * h * 4)
  let seed = 42
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let y = 0; y < h; y++) {
    const spread = 0.75 + 0.17 * rand()
    for (let x = 0; x < w; x++) {
      const d = Math.abs((2 * x + 1) / w - 1)
      const i = (y * w + x) * 4
      const rim = Math.max(0, 1 - 13 * Math.abs(d - spread))
      const groove = Math.abs(d - 0.37) < 0.058
      const dark = Math.min(1, Math.max(0, (spread - d) * 4.8))
      pixels[i] = 7 + 131 * rim
      pixels[i + 1] = 14 + 139 * rim
      pixels[i + 2] = 24 + 163 * rim
      pixels[i + 3] = 255 * (0.63 + 0.37 * rand()) * (rim * 0.27 + dark * (groove ? 0.57 : 1))
    }
  }
  const map = new T.DataTexture(pixels, w, h)
  map.wrapT = T.RepeatWrapping
  map.generateMipmaps = map.needsUpdate = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  return map
}

const steps = 10
const drivers = 8
const capacity = 2 * drivers * steps

// One draw for all cars. Keep an independent, bounded history of the rear
// axle for each racer, sampled by distance instead of a fixed frame count.
export function wetTracks(group) {
  const g = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(capacity * 12), 3).setUsage(T.DynamicDrawUsage)
  const uv = new T.BufferAttribute(new Float32Array(capacity * 8), 2).setUsage(T.DynamicDrawUsage)
  const ink = new T.BufferAttribute(new Uint8Array(capacity * 16).fill(255), 4, true).setUsage(
    T.DynamicDrawUsage
  )
  const index = []
  for (let j = 0; j < capacity * 4; j += 4) index.push(j, j + 1, j + 2, j, j + 2, j + 3)
  g.setIndex(index)
  g.setAttribute('position', position)
  g.setAttribute('uv', uv)
  g.setAttribute('color', ink)
  const upload = uploadPrefix(position, uv, ink)
  const mat = new T.MeshBasicMaterial({
    map: tread(),
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    fog: false,
    toneMapped: false
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(g, mat)
  mesh.visible = mesh.frustumCulled = false
  mesh.renderOrder = -2
  mesh.name = 'Nami · Tyre wakes'
  group.add(mesh)
  const point = () => ({ t: 0, s: 0, x: 0, y: 0, z: 0, u: 0, v: 0, h: 0, alpha: 0 })
  const paths = Array.from({ length: drivers }, () => ({
    id: null,
    route: 0,
    axle: null,
    span: 0,
    head: 0,
    last: -1,
    rows: Array.from({ length: steps }, point)
  }))
  const current = point()
  let outside,
    frame = 0,
    segments = 0
  function edge(k, p, offset, radius, fade) {
    const a = offset - radius,
      b = offset + radius
    position.setXYZ(k, p.x + p.u * a, p.y + p.h * a, p.z + p.v * a)
    position.setXYZ(k + 1, p.x + p.u * b, p.y + p.h * b, p.z + p.v * b)
    uv.setXY(k, radius < 0 ? 1 : 0, p.s * 0.39)
    uv.setXY(k + 1, radius < 0 ? 0 : 1, p.s * 0.39)
    ink.array[k * 4 + 3] = ink.array[k * 4 + 7] = p.alpha * fade
  }
  function trace(slot, c, p, axle, u, v, grade, roll, t, low) {
    const path = paths[slot]
    if (!path || c.chassis === 'hover') return
    const rows = path.rows,
      recent = rows[path.head]
    if (
      path.last !== frame - 1 ||
      path.id !== c.id ||
      path.axle !== axle ||
      path.route !== c.route ||
      t < recent.t ||
      t - recent.t > 0.14 ||
      Math.abs(c.s - recent.s) > 5
    ) {
      path.span = 0
    }
    path.id = c.id
    path.axle = axle
    path.route = c.route
    path.last = frame
    // Same frame as the two jets, including yaw across a sloping road.
    current.x = p.x - v * axle.z
    current.y = p.y + 0.025 - grade * axle.z
    current.z = p.z + u * axle.z
    current.u = u
    current.v = v
    current.h = -roll
    current.t = t
    current.s = c.s
    current.alpha = Math.min(1, (c.v - 9) / 28) * (c.muddy ? 216 : 183)
    const dx = current.x - recent.x,
      dz = current.z - recent.z
    const d2 = dx * dx + dz * dz
    if (d2 > 25 || Math.abs(current.y - recent.y) > 1.8) path.span = 0
    const n = low ? 6 : steps
    const radius = axle.width * 0.85
    // A wake crosses the shot even if both axle centres are offscreen.
    // Bound both wheel patches and reject only a shared separating plane.
    const reach = Math.abs(axle.x[0]) + radius
    let plane = outside?.(current, reach * (1 + Math.abs(current.h)))
    let newer = current,
      fade = 1
    for (let j = d2 < 0.0001 ? 1 : 0; j < Math.min(path.span, n); j++) {
      const older = rows[(path.head - j + steps) % steps]
      const w = Math.min(1, (n - j - 1) / 3, Math.max(0, 1 - (t - older.t) * 3.1))
      const prior = outside?.(older, reach * (1 + Math.abs(older.h)))
      if (!plane || plane !== prior) {
        for (const x of axle.x) {
          const k = 4 * segments++
          edge(k, newer, x, radius, fade)
          edge(k + 2, older, x, -radius, w)
        }
      }
      plane = prior
      if (!w) break
      newer = older
      fade = w
    }
    if (!path.span || d2 > 0.86) {
      path.head = (path.head + 1) % steps
      Object.assign(rows[path.head], current)
      path.span = Math.min(steps, path.span + 1)
    }
  }
  return {
    trace,
    begin(clip) {
      outside = clip
      frame++
      segments = 0
    },
    end() {
      mesh.visible = segments > 0
      if (!segments) return
      g.setDrawRange(0, segments * 6)
      upload(segments * 4)
    }
  }
}
