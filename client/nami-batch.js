import { finishBuild } from './build-steps.js'
import * as T from 'three'
import { harborMaps } from './nami-paint.js'
import { waterLights } from './nami-glints.js'
import { fixedTile, roadVisibility } from './road-culling.js'

export const tau = Math.PI * 2
const { sin, cos } = Math

export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

// Every frame's +z faces the viewer. Yaw follows track.sample().heading.
export function frame([x, y, z], heading = 0) {
  const c = cos(heading),
    s = sin(heading)
  return (u, v, w) => [x + u * c - w * s, y + v, z + u * s + w * c]
}

export function at(track, s, offset = 0, height = 0, route = 0) {
  const p = track.sample(s, offset, route)
  return [p.x, p.y + height, p.z]
}

// Test the actual road and both detours, including their local tangents.
// A point-sampled rectangle dilated by the half-width also protects corners.
export function clearance(track) {
  const line = []
  for (let s = 0; s < track.length; s++) {
    const main = track.sample(s)
    line.push([main.x, main.z, 10.1])
    const cut = track.branch(s)
    if (cut) {
      const point = track.sample(s, 0, cut.route)
      line.push([point.x, point.z, 4.25])
    }
  }
  return ([x, , z], w, d, heading = 0, margin = 0) => {
    const c = cos(heading),
      s = sin(heading)
    for (const [u, v, r] of line) {
      const dx = u - x,
        dz = v - z
      if (Math.abs(dx) > w + d + r + margin || Math.abs(dz) > w + d + r + margin) continue
      const a = Math.max(0, Math.abs(dx * c + dz * s) - w * 0.5)
      const b = Math.max(0, Math.abs(dz * c - dx * s) - d * 0.5)
      if (a * a + b * b < (r + margin) ** 2) return false
    }
    return true
  }
}

const white = 0xffffff
const full = [0, 0, 1, 1]

// The detailed district meshes have hundreds of thousands of vertices.
// Build directly into typed arrays. Holding the same data in boxed JS
// arrays until the end of scene selection caused a large heap spike.
function makeBatch(finish) {
  let capacity = 0
  let count = 0,
    indices = 0
  let pos, normal, tex, color, index
  const breaks = []
  let part
  const a = new T.Vector3(),
    ab = new T.Vector3(),
    ac = new T.Vector3()
  function grow() {
    capacity = capacity ? capacity * 2 : 256
    function expand(previous, stride, Type = Float32Array) {
      const array = new Type(capacity * stride)
      if (previous) array.set(previous)
      return array
    }
    pos = expand(pos, 3)
    normal = expand(normal, 3)
    tex = expand(tex, 2)
    color = expand(color, 3)
    index = expand(index, 3, capacity > 65536 ? Uint32Array : Uint16Array)
  }
  function polygon(points, paint, uv, shade, zone) {
    if (zone !== part) {
      if (indices) breaks.push(indices)
      part = zone
    }
    // The top index of a 16-bit buffer is reserved for primitive restart.
    if (count + points.length >= capacity) grow()
    // Separate vertices on each polygon keep steel corners sharp. One
    // face normal suffices for the whole panel, including circular caps.
    a.fromArray(points[0])
    ab.fromArray(points[1]).sub(a)
    ac.fromArray(points[2]).sub(a)
    const n = ab.cross(ac).normalize()
    const start = count
    for (let j = 0; j < points.length; j++) {
      const k = j < 2 ? shade : 1
      const p = points[j]
      const i = count * 3
      pos[i] = p[0]
      pos[i + 1] = p[1]
      pos[i + 2] = p[2]
      normal[i] = n.x
      normal[i + 1] = n.y
      normal[i + 2] = n.z
      color[i] = paint.r * k
      color[i + 1] = paint.g * k
      color[i + 2] = paint.b * k
      tex[count * 2] = uv[j === 0 || j === 3 ? 0 : 2]
      tex[count * 2 + 1] = uv[j < 2 ? 1 : 3]
      if (j >= 2) {
        index[indices++] = start
        index[indices++] = count - 1
        index[indices++] = count
      }
      count++
    }
  }
  function build() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.BufferAttribute(pos.slice(0, count * 3), 3))
    geometry.setAttribute('normal', new T.BufferAttribute(normal.slice(0, count * 3), 3))
    geometry.setAttribute('color', new T.BufferAttribute(color.slice(0, count * 3), 3))
    geometry.setAttribute('uv', new T.BufferAttribute(tex.slice(0, count * 2), 2))
    geometry.setIndex(new T.BufferAttribute(index.slice(0, indices), 1))
    geometry.computeBoundingSphere()
    return geometry
  }
  return { polygon, build, finish, breaks }
}

// Pack static structures with shared surfaces into 16-bit index buffers.
// Keep moving vehicles and quay occluders independent. Promenade holds
// the three districts with the shorter draw distance.
const groups = {
  __proto__: null,
  'Harbour lights': 'Viaduct',
  Aquarium: 'East quay',
  'Outer wharves': 'Skyline',
  'South bank': 'Skyline',
  Canal: 'Skyline',
  'Mirror Bridge': 'North bank',
  'Lantern Tower': 'North bank',
  'Harbour wheel': 'North bank',
  'North Market flyover': 'North bank',
  Theatre: 'North bank',
  'Nanko yards': 'Drydock',
  'Nanko block lift': 'Drydock',
  'Aonagi terminal': 'Drydock',
  'Pier One': 'Drydock',
  'East Port furnace': 'East Port',
  'East Port steelworks': 'East Port',
  'Moon Lane': 'Promenade',
  'Pier town': 'Promenade',
  'Star carp': 'Promenade'
}

export function shipyard(group, sheets = harborMaps()) {
  // The merged meshes run for hundreds of metres. Cull contiguous groups
  // of complete triangles, reusing the deck's in-place index compaction.
  // Keep captures from non-perspective probes on the full city.
  // At 470 m the harbour fog transmits less than 0.1% of the light.
  // Keep the skyline and elevated crossings at the camera's full depth.
  // A fully fogged silhouette still masks the brighter panorama behind it.
  const visible = roadVisibility(470, group.userData.deckOcclusion)
  // Rails, drain covers and rubber fenders vanish in the dark long
  // before the main structures. Keep the underlying quay at full range.
  const fittings = roadVisibility(172, group.userData.deckOcclusion)
  const skyline = roadVisibility(Infinity, group.userData.deckOcclusion)
  const base = { vertexColors: true, side: T.DoubleSide }
  const lit = (map, options) => new T.MeshBasicMaterial({ ...base, map, ...options })
  const wash = (map, alphaTest = 0) =>
    lit(map, {
      transparent: true,
      alphaTest,
      depthWrite: false,
      blending: T.AdditiveBlending,
      forceSinglePass: true
    })
  const dock = group.children.find(o => o.material?.userData?.deck === 'dock')?.material
  const materials = {
    steel: new T.MeshStandardMaterial({ ...base, map: sheets.grain, metalness: 0.34, roughness: 0.51 }),
    // The public waterfront shares the metre-scaled cast concrete and wet
    // roughness from the port road, without another image or network fetch.
    quay: new T.MeshStandardMaterial({
      ...base,
      map: dock?.map ?? sheets.grain,
      normalMap: dock?.normalMap ?? null,
      normalScale: new T.Vector2(0.78, 0.78),
      roughnessMap: dock?.roughnessMap ?? null,
      roughness: 0.91,
      metalness: 0.07
    }),
    cargo: new T.MeshStandardMaterial({
      ...base,
      map: sheets.cargo,
      emissiveMap: sheets.cargo,
      emissive: 0xffffff,
      emissiveIntensity: 0.36,
      metalness: 0.26,
      roughness: 0.59
    }),
    flat: lit(null),
    city: lit(sheets.city),
    signs: lit(sheets.signs),
    paper: lit(sheets.signs),
    shop: lit(sheets.shop),
    // The lamp halo is circular inside its square panel.
    flare: wash(sheets.flare, 0.002),
    reflection: wash(sheets.reflection)
  }
  const waves = []
  for (let i = 0; i < 4; i++) {
    const m = lit(null)
    materials['pulse' + i] = m
    waves.push(m)
  }
  const paint = new T.Color()
  const buckets = new Map()
  let district = 'Bay'
  const near = new Set()
  const rigs = new Map()
  function zone(name, detail = false) {
    district = name
    const batch = groups[name] ?? name
    if (detail) {
      near.add(batch + ' steel')
      near.add(batch + ' flat')
    }
  }
  // Shop fittings share the short range and materials of the handrails.
  // The enclosing buildings, shop windows and signs stay visible across the bay.
  function interior(draw) {
    const current = district
    district = 'Moorings'
    draw()
    district = current
  }
  // Build in local coordinates and transform once for the lighting bake.
  // Keep both batches of each moving vehicle on the same longitudinal axis.
  function motion(name, center, bearing, transform) {
    zone(name)
    const pivot = new T.Vector3(...center)
    const axis = new T.Vector3(cos(bearing), 0, sin(bearing))
    const pose = new T.Matrix4().makeRotationY(-bearing).setPosition(pivot)
    const sample = { roll: 0, surge: 0, heave: 0 }
    const parts = []
    const animate = t => {
      transform(sample, t)
      const { quaternion, position } = parts[0]
      quaternion.setFromAxisAngle(axis, sample.roll)
      position.copy(pivot).applyQuaternion(quaternion).negate().add(pivot)
      position.addScaledVector(axis, sample.surge)
      position.y += sample.heave
      for (let i = 1; i < parts.length; i++) {
        parts[i].quaternion.copy(quaternion)
        parts[i].position.copy(position)
      }
    }
    const rig = { pose, animate, parts }
    rigs.set(name + ' steel', rig)
    rigs.set(name + ' flat', rig)
  }
  function face(points, rgb, finish = 'steel', uv = full, shade = 1, intensity = 1) {
    const area =
      finish === 'steel' || finish === 'flat'
        ? (groups[district] ?? district)
        : finish === 'city'
          ? 'Windows'
          : null
    const key = area ? area + ' ' + finish : finish
    let data = buckets.get(key)
    if (!data) {
      data = makeBatch(finish)
      buckets.set(key, data)
    }
    paint.set(rgb).multiplyScalar(intensity)
    data.polygon(points, paint, uv, shade, area ? district : null)
  }
  // The ring is clockwise from above in x/z space. Faces have separate
  // normals and slightly darker bottom edges to suggest contact shadows.
  function join(a, b, color, finish, shade = 1, cap = false, light = 1) {
    const n = a.length
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      face([a[j], a[i], b[i], b[j]], color, finish, full, shade, light)
    }
    if (cap) {
      face(a, color, finish, full, 1, light * 0.53)
      face(b.slice().reverse(), color, finish, full, 1, light)
    }
  }
  function box(p, w, h, d, color, heading = 0, finish = 'steel', light = 1) {
    const f = frame(p, heading),
      x = w / 2,
      z = d / 2
    const ring = y => [f(-x, y, -z), f(x, y, -z), f(x, y, z), f(-x, y, z)]
    join(ring(-h / 2), ring(h / 2), color, finish, finish === 'steel' ? 0.72 : 1, true, light)
  }
  // Keep the shells of the street buildings, including the quays they
  // stand on, even when their shutters and signage fade into the fog.
  function block(p, w, h, d, color, heading) {
    const current = district
    district = 'Street foundations'
    box(p, w, h, d, color, heading)
    district = current
  }
  function drum(p, r, h, top, color, sides = 12, finish = 'steel', light = 1) {
    const ring = (y, r) =>
      Array.from({ length: sides }, (_, i) => [
        p[0] + cos((i * tau) / sides) * r,
        p[1] + y,
        p[2] + sin((i * tau) / sides) * r
      ])
    join(ring(0, r), ring(h, top), color, finish, finish === 'steel' ? 0.61 : 1, true, light)
  }
  function beam(a, b, w, color, finish = 'steel', d = w, light = 1, cap = true) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2]
    const len = Math.hypot(x, y, z)
    if (len < 0.0001) return
    const h = Math.hypot(x, z)
    const u = h ? z / h : 1,
      v = h ? -x / h : 0
    const cross = p => {
      const pt = (l, r) => [
        p[0] + l * u + (r * v * y) / len,
        p[1] + (r * h) / len,
        p[2] + l * v - (r * u * y) / len
      ]
      return [pt(-w / 2, -d / 2), pt(w / 2, -d / 2), pt(w / 2, d / 2), pt(-w / 2, d / 2)]
    }
    join(cross(a), cross(b), color, finish, 1, cap, light)
  }
  // Thin wire without end caps. A triangular section retains its silhouette
  // from all sides without wasting geometry on subpixel curves.
  function cable(a, b, w, color, finish = 'steel', light = 1) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      z = b[2] - a[2]
    const len = Math.hypot(x, y, z),
      h = Math.hypot(x, z)
    if (len < 0.0001) return
    const u = h ? z / h : 1,
      v = h ? -x / h : 0
    const cross = p => {
      const pt = (l, r) => [
        p[0] + l * u + (r * v * y) / len,
        p[1] + (r * h) / len,
        p[2] + l * v - (r * u * y) / len
      ]
      return [pt(-w * 0.57, -w * 0.33), pt(w * 0.57, -w * 0.33), pt(0, w * 0.66)]
    }
    join(cross(a), cross(b), color, finish, 1, false, light)
  }
  function panel(p, w, h, heading, finish, uv = full, color = white, light = 1, shade = 1) {
    const f = frame(p, heading)
    face(
      [f(-w / 2, -h / 2, 0), f(w / 2, -h / 2, 0), f(w / 2, h / 2, 0), f(-w / 2, h / 2, 0)],
      color,
      finish,
      uv,
      shade,
      light
    )
  }
  function halo(p, w, h, rgb, heading = 0, light = 1) {
    panel(p, w, h, heading, 'flare', full, rgb, light)
  }
  const sources = []
  function reflect(point, width, length, rgb, heading = 0, light = 1) {
    const radiance = new T.Color(rgb).multiplyScalar(light)
    sources.push({ point, width, length, radiance, east: -sin(heading), north: cos(heading) })
  }
  function finish() {
    return finishBuild(finishSteps())
  }

  function* finishSteps() {
    const animated = []
    for (const [name, b] of buckets) {
      yield
      const mesh = new T.Mesh(b.build(), materials[b.finish])
      mesh.name = 'Nami · ' + name
      // The nearer docks and bridges hide large parts of the skyline
      // and foundations. Keep coplanar lamps and signs over their steel.
      if (name === 'Skyline steel' || name === 'Street foundations steel') mesh.renderOrder = 1
      if (['flat', 'city', 'signs'].includes(b.finish) || b.finish.startsWith('pulse')) mesh.renderOrder = 2
      group.add(mesh)
      const n = mesh.geometry.index.count
      const rig = rigs.get(name)
      if (rig) {
        mesh.geometry.applyMatrix4(rig.pose)
        if (!rig.parts.length) animated.push(rig.animate)
        rig.parts.push(mesh)
      } else {
        fixedTile(mesh)
        if (n <= 640) continue
        const ends = []
        let start = 0
        for (const end of [...b.breaks, n]) {
          for (let i = start + 144; i < end; i += 144) ends.push(i)
          ends.push(end)
          start = end
        }
        const visibility = name.startsWith('Moorings ') ? fittings : near.has(name) ? visible : skyline
        yield* visibility.registerSteps(mesh, ends)
      }
    }
    buckets.clear()
    const glints = sources.length ? waterLights(group, materials.reflection, sources) : null
    return function update(elapsedSeconds, camera) {
      for (const move of animated) move(elapsedSeconds)
      const view = visible.update(camera)
      fittings.update(camera)
      skyline.update(camera)
      for (let i = 0; i < waves.length; i++) {
        const s = 0.5 + 0.5 * Math.cos(elapsedSeconds * 3.4 - (i * tau) / 4)
        waves[i].color.setScalar(0.27 + 1.36 * s * s)
      }
      glints?.(elapsedSeconds, view, camera?.position)
    }
  }
  return {
    zone,
    interior,
    motion,
    box,
    block,
    drum,
    join,
    beam,
    cable,
    face,
    panel,
    halo,
    reflect,
    finish,
    finishSteps
  }
}
