import * as T from 'three'
import { uploadPrefix } from './wet-buffer.js'

const { min, max, abs, floor } = Math
const { smoothstep } = T.MathUtils

// Grains per metre at full speed. The coarse pebbles and bouncing clods
// are separate in gravel.js. These finer grains form short ballistic fans.
const density = { beach: 22, arena: 13, sand: 17, ash: 12, scree: 7, gravel: 6, earth: 7, shale: 6, mud: 3, hardpan: 3, cinder: 7, saltpan: 4 }

// Feathered clump on a triangular sprite. Centre the heavy head inside
// the triangle so the edges stay invisible even in close photo views.
function clump() {
  const n = 32,
    pixels = new Uint8Array(n * n * 4).fill(255)
  for (let i = 0; i < n * n; i++) {
    const u = 2 * (((i % n) + 0.5) / n) - 1,
      v = (floor(i / n) + 0.5) / n
    const d = Math.hypot(u / (0.88 - v * 0.75), (v - 0.32) / (v < 0.32 ? 0.32 : 0.64))
    const edge = min(1 - v - abs(u), v)
    pixels[4 * i + 3] = 255 * (1 - smoothstep(d, 0.19, 0.95)) * smoothstep(edge, 0, 0.17)
  }
  const t = new T.DataTexture(pixels, n, n)
  t.generateMipmaps = t.needsUpdate = true
  t.magFilter = T.LinearFilter
  t.minFilter = T.LinearMipmapLinearFilter
  return t
}

// The grains and the much larger plumes share a shader. Skip clear
// corners when several wakes overlap, keeping the soft fading edge.
export function tyreParticleMaterial(map) {
  return new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    transparent: true,
    alphaTest: 1 / 16384,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true
  })
}

export function tyreGrit(scene, compact) {
  const capacity = compact ? 384 : 1024
  const pool = Array.from({ length: capacity }, () => ({
    origin: new T.Vector3(),
    velocity: new T.Vector3(),
    colour: new T.Color()
  }))
  const g = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(capacity * 9), 3).setUsage(T.StreamDrawUsage)
  const ink = new T.BufferAttribute(new Uint8Array(capacity * 12), 4, true).setUsage(T.StreamDrawUsage)
  const upload = uploadPrefix(pos, ink)
  g.setAttribute('position', pos)
  g.setAttribute('color', ink)
  const uv = new T.BufferAttribute(new Float32Array(capacity * 6), 2)
  for (let k = 0; k < uv.count; k += 3) {
    uv.setXY(k, 0, 0)
    uv.setXY(k + 1, 1, 0)
    uv.setXY(k + 2, 0.5, 1)
  }
  g.setAttribute('uv', uv)
  const particles = new T.Mesh(g, tyreParticleMaterial(clump()))
  particles.name = 'Tyre grit'
  particles.visible = particles.frustumCulled = false
  particles.renderOrder = 1
  scene.add(particles)
  let oldest = 0,
    next = 0,
    time = 0,
    seed = 317
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  // Distribute launch times and positions along the actual contact path.
  // The same distance at 30 and 120 Hz sheds the same number of grains.
  function cast(trail, prev, contact, car, right, forward, side, length, dt, kind, energy, gap) {
    if (gap > 30 || !density[kind]) return
    const profile = prev.profile
    const rate =
      density[kind] * (compact ? 0.53 : 1) * min(1.28, energy) * (1 - 0.87 * smoothstep(gap, 1, 27))
    const n = length * rate
    const phase = trail.phase
    trail.phase = (n + phase) % 1
    const power = (0.48 + 0.52 * energy) * (car.boosting ? 1.16 : 1)
    const skid = T.MathUtils.clamp((car.vx || 0) - car.v * Math.sin(car.yaw || 0), -13, 13)
    for (let i = 1; i <= floor(n + phase); i++) {
      const fraction = (i - phase) / n
      const p = pool[next++ % capacity]
      const mass = random() ** 1.8
      const sign = side || (random() < 0.5 ? -1 : 1)
      const spread = sign * (0.49 + random() ** 1.4 * 1.8) * profile.throwOut * power + 0.49 * skid
      const carry = car.v * (0.07 + 0.65 * random())
      p.origin.lerpVectors(prev, contact, fraction).addScaledVector(right, (random() - 0.5) * 0.25)
      p.origin.y -= 0.046
      p.velocity.copy(forward).multiplyScalar(carry).addScaledVector(right, spread)
      p.lift = (0.58 + profile.lift * (0.31 + 1.83 * random() ** 1.6)) * (1 - 0.41 * mass) * power
      p.radius = 0.009 + 0.021 * mass
      const light = random()
      p.colour.copy(light > 0.76 ? profile.sunlit : profile.core).multiplyScalar(0.28 + 0.72 * light)
      p.start = time + dt * fraction
      p.life = 0.23 + 0.19 * random()
    }
    oldest = max(oldest, next - capacity)
  }
  const point = new T.Vector3(),
    view = new T.Vector3(),
    streak = new T.Vector3(),
    edge = new T.Vector3()
  function render(dt, camera, outside) {
    time += dt
    let n = 0
    while (oldest < next && time - pool[oldest % capacity].start > 0.43) oldest++
    for (let i = oldest; i < next; i++) {
      const p = pool[i % capacity]
      const a = time - p.start
      if (a >= p.life) continue
      const height = a * (p.lift - 4.905 * a)
      if (height < -0.04) continue
      // In-plane drag and gravity are evaluated from birth, independent of dt.
      point.copy(p.origin).addScaledVector(p.velocity, a * (1 - 0.85 * a))
      point.y += height
      view.subVectors(point, camera.position)
      const d = view.lengthSq()
      // Allow for the full motion streak before building its view basis.
      if (d < 1 || d > 38 * 38 || outside?.(point, 0.38)) continue
      const fade =
        smoothstep(d, 1, 8) * (1 - smoothstep(d, 20 * 20, 38 * 38)) * (1 - smoothstep(a / p.life, 0.57, 1))
      // Taper along the projected motion during a short exposure.
      streak.copy(p.velocity).multiplyScalar(1 - 1.7 * a)
      streak.y += p.lift - 9.81 * a
      const length = 2.45 * p.radius + 0.0026 * streak.length()
      edge.crossVectors(streak, view).setLength(p.radius)
      streak.crossVectors(view, edge).setLength(length)
      pos.setXYZ(n, point.x - edge.x, point.y - edge.y, point.z - edge.z)
      pos.setXYZ(n + 1, point.x + edge.x, point.y + edge.y, point.z + edge.z)
      pos.setXYZ(n + 2, point.x - streak.x, point.y - streak.y, point.z - streak.z)
      const { r, g, b } = p.colour
      ink.setXYZW(n, r, g, b, fade)
      ink.setXYZW(n + 1, r, g, b, fade)
      ink.setXYZW(n + 2, r, g, b, 0.28 * fade)
      n += 3
    }
    g.setDrawRange(0, n)
    particles.visible = !!n
    if (n) upload(n)
  }
  function reset() {
    oldest = next = time = 0
    seed = 317
    g.setDrawRange(0, 0)
    particles.visible = false
  }
  return { cast, render, reset }
}
