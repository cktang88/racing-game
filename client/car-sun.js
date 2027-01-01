import * as T from 'three'
import { CUT_WIDTH } from '../shared/track.js'
import { JUMP } from '../shared/surfaces.js'
import { bodyId, coachwork } from './coachwork.js'
import { uploadPrefix } from './wet-buffer.js'
import { tailX, tailY, tailZ, taper } from './trike.js'

const { min, max, cos, sin } = Math
const { clamp, lerp } = T.MathUtils
const rows = 25,
  stride = 4 * rows,
  capacity = 8

// A small set of points on each physical shell, roof and tyre. The same
// road root survives swapping the detailed model for the traffic meshes.
function outline(model, c) {
  const { rideHeight = 0, wheels = [] } = model.userData
  const body = coachwork[bodyId(c.model, c.chassis)] || coachwork.pack
  const trike = c.chassis === 'trike'
  const points = []
  function pair(x, y, z) {
    const t = trike ? taper(z) : 0
    const w = tailX(x, t)
    const h = rideHeight + lerp(y, tailY(y), t)
    for (const sign of [-1, 1]) points.push(new T.Vector3(sign * w, h, trike ? tailZ(z) : z))
  }
  for (const [z, w, , h] of body.profile) {
    pair(w, h, z)
    pair(w * 0.97, 0.14, z)
  }
  for (const [z, h, w] of body.roof) pair(w, h, z)
  for (const { position: p, userData } of wheels) {
    const r = userData.radius ?? p.y
    points.push(new T.Vector3(p.x, 0, p.z), new T.Vector3(p.x, r * 2, p.z))
  }
  // Keep the projection slots tied to their body vertices. The sorted
  // references then start each frame in the previous frame's order.
  const projected = points.map(() => new T.Vector2())
  return { points, projected, sorted: projected.slice(), hull: [] }
}

// One convex silhouette avoids dark overlaps where the roof covers
// the bonnet. Work in metres across and along the receiving road.
const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
const rearFirst = (a, b) => a.y - b.y || a.x - b.x
function boundary({ sorted, hull }) {
  // A few neighbouring projections switch places as the car turns.
  // Insertion sort also keeps equal points stable between frames.
  for (let i = 1; i < sorted.length; i++) {
    const p = sorted[i]
    let k = i
    while (k && rearFirst(sorted[k - 1], p) > 0) {
      sorted[k] = sorted[k - 1]
      k--
    }
    sorted[k] = p
  }
  hull.length = 0
  for (let pass = 0; pass < 2; pass++) {
    const base = hull.length
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[pass ? sorted.length - 1 - i : i]
      while (hull.length > base + 1 && turn(hull[hull.length - 2], hull[hull.length - 1], p) <= 0) hull.pop()
      hull.push(p)
    }
    hull.pop()
  }
}

export function carSun(scene, sun, sky) {
  const cache = new WeakMap()
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(capacity * stride * 3), 3).setUsage(T.DynamicDrawUsage)
  const ink = new T.BufferAttribute(new Uint8Array(capacity * stride * 4), 4, true).setUsage(
    T.DynamicDrawUsage
  )
  for (let i = 0; i < ink.count; i++) ink.setXYZ(i, 0.003, 0.006, 0.012)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', ink)
  const upload = uploadPrefix(pos, ink)
  const indices = []
  for (let i = 0; i < capacity; i++)
    for (let r = 0; r < rows - 1; r++)
      for (let j = 0; j < 3; j++) {
        const k = i * stride + 4 * r + j
        indices.push(k, k + 1, k + 4, k + 4, k + 1, k + 5)
      }
  geo.setIndex(indices)
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Road sun silhouettes'
  mesh.frustumCulled = mesh.visible = false
  mesh.renderOrder = -1.6
  scene.add(mesh)
  const light = new T.Vector3(),
    v = new T.Vector3()
  let count = 0
  function project(track, model, c, bounce) {
    const p = model.userData.sample ?? track.sample(c.s, c.x, c.route)
    const u = cos(p.heading),
      w = sin(p.heading)
    const rate = max(0.45, (p.rate ?? 1) * (cos(p.pitch) - p.curvature * c.x))
    const ramp =
      c.lift > 0 &&
      !c.air &&
      !c.route &&
      track.ramps.find(
        f => Math.abs(f.x - c.x) <= (f.width ?? JUMP.half) && Math.abs(track.gap(c.s - f.s)) <= JUMP.run
      )
    const slope = (sin(p.pitch) * (p.rate ?? 1) + (ramp ? JUMP.height / JUMP.run : 0)) / rate
    const along = light.x * w - light.z * u
    const across = light.x * u + light.z * w
    const incidence = light.y - slope * along
    if (incidence <= 0) return
    const gap = c.air ? c.lift : 0
    // Limit the length on crests under the low evening sun. Fade as
    // the surface turns away. Sky and ground bounce survive the cast.
    const scale = 1 / max(0.12, incidence)
    const direct = sun.intensity * incidence
    const fill = sky.intensity + 0.38 * scene.environmentIntensity
    const opacity = (((0.86 * direct) / (direct + fill)) * bounce) / (1 + gap * 0.23)
    if (opacity < 0.015) return
    if (!cache.has(model)) cache.set(model, outline(model, c))
    const shape = cache.get(model)
    for (let i = 0; i < shape.points.length; i++) {
      v.copy(shape.points[i]).applyQuaternion(model.quaternion)
      const forward = v.x * w - v.z * u
      const ray = max(0, gap + v.y - forward * slope) * scale
      shape.projected[i].set(v.x * u + v.z * w - across * ray, forward - along * ray)
    }
    boundary(shape)
    const { hull, sorted } = shape
    const first = sorted[0].y
    // A car straddling a jump lip can otherwise cast a suspended
    // strip of shade past the end of the ramp.
    const last = min(sorted.at(-1).y, ramp ? track.gap(ramp.s - c.s) * rate : Infinity)
    if (last - first < 0.001) return
    const soft = 0.105 + min(gap * 0.06, 0.24)
    let a = 0,
      b = hull.length
    // Cross sections bend with the road and stop at the same cut or
    // bridge edge as the wheels. Clip a ramp to its actual deck.
    for (let i = 0; i < rows; i++) {
      const y = lerp(first + 0.0001, last - 0.0001, i / (rows - 1))
      while (a + 1 < hull.length && hull[a + 1].y < y) a++
      while (b > 1 && hull[b - 1].y < y) b--
      const lo = intersect(hull[b % hull.length], hull[b - 1], y) + c.x
      const hi = intersect(hull[a], hull[a + 1], y) + c.x
      const s = c.s + y / rate,
        q = track.sample(s, 0, c.route)
      let left = -CUT_WIDTH,
        right = CUT_WIDTH,
        height = q.y + 0.044
      if (ramp) {
        left = ramp.x - (ramp.width ?? JUMP.half)
        right = 2 * ramp.x - left
        height += clamp(1 + track.gap(s - ramp.s) / JUMP.run, 0, 1) * JUMP.height
      } else if (!c.route) {
        // Both edges use the same fork at this station.
        const cut = track.branch?.(s) ?? null
        left = -track.edge(s, -1, cut)
        right = track.edge(s, 1, cut)
      }
      const blur = min(soft, (hi - lo) * 0.5)
      const sideX = cos(q.heading),
        sideZ = sin(q.heading)
      for (let j = 0; j < 4; j++) {
        const x = clamp(j < 2 ? lo + j * blur : hi - (3 - j) * blur, left, right)
        const k = count * stride + i * 4 + j
        pos.setXYZ(k, q.x + sideX * x, height, q.z + sideZ * x)
        const fade = clamp(min(x - lo, hi - x, y - first, last - y) / soft, 0, 1)
        ink.setW(k, fade * opacity)
      }
    }
    count++
  }
  return (track, models, cars, mapped, illumination) => {
    mesh.visible = false
    if (mapped || !sun.intensity) return
    light.subVectors(sun.position, sun.target.position).normalize()
    count = 0
    for (let i = 0; i < models.length && count < capacity; i++) {
      if (models[i].visible) project(track, models[i], cars[i], illumination?.(cars[i].s) ?? 1)
    }
    if (!count) return
    geo.setDrawRange(0, count * (rows - 1) * 18)
    upload(count * stride)
    mesh.visible = true
  }
}

function intersect(a, b, y) {
  return lerp(a.x, b.x, (y - a.y) / (b.y - a.y))
}
