import * as T from 'three'

// As on the rivers at Dōtonbori and Minato Mirai, a lamp's broken path
// points at the viewer. The tint starts at a fixed point on the waterline.
// The visible length contracts at high angles, and the back of a pier
// screens out lamps on its other face. One strip draw for the whole bay.
const steps = 6
export function waterLights(group, material, sources) {
  const capacity = sources.length * (steps + 1) * 2
  const g = new T.BufferGeometry()
  function channel(name, n) {
    const column = new T.BufferAttribute(new Float32Array(capacity * n), n)
    column.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name, column)
    return column
  }
  const p = channel('position', 3),
    rgb = channel('color', 3),
    uv = channel('uv', 2)
  const indices = []
  for (let i = 0; i < capacity; i += 2 * (steps + 1)) {
    for (let j = i; j < i + 2 * steps; j += 2) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
  }
  g.setIndex(indices)
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Nami · reflection'
  mesh.frustumCulled = false
  mesh.visible = false
  group.add(mesh)
  const bounds = new T.Sphere()
  const { sin, hypot, min, abs } = Math
  const ease = T.MathUtils.smoothstep

  return (time, frustum, eye) => {
    let i = 0
    for (const { point, width, length, radiance, east, north } of sources) {
      const [x, y, z] = point
      let u = east,
        v = north,
        reach = length,
        span = width,
        gain = 1
      if (frustum) {
        const dx = eye.x - x,
          dz = eye.z - z
        const dd = dx * dx + dz * dz
        if (dd > 360 * 360 || dd < 0.16) continue
        const distance = Math.sqrt(dd)
        u = dx / distance
        v = dz / distance
        const face = ease(u * east + v * north, -0.19, 0.51)
        if (!face) continue
        const angle = abs(eye.y - y) / hypot(distance, eye.y - y)
        reach = min(distance * 0.91, length * (1.33 - 0.92 * angle))
        span = min(distance * 0.47, width * (0.86 + 0.18 * angle))
        bounds.center.set(x + u * reach * 0.5, y, z + v * reach * 0.5)
        bounds.radius = span * 0.74 + reach * 0.5
        if (!frustum.intersectsSphere(bounds)) continue
        gain = face * (1 - 0.53 * angle) * (1 - ease(distance, 220, 360))
      }
      const phase = x * 0.53 + z * 0.17
      // Disagree slightly in speed and phase to keep the port lights
      // from all sparkling in synchrony. The map repeats along the path.
      const drift = (phase % 1) - time * (0.053 + 0.037 * sin(phase))
      for (let j = 0; j <= steps; j++) {
        const t = j / steps
        const along = reach * t
        const half = span * (0.33 + 0.31 * t)
        const bend = span * (0.016 + 0.082 * t) * sin(phase + time * 1.64 + t * 11)
        const px = x + u * along + v * bend,
          pz = z + v * along - u * bend
        p.setXYZ(i, px - v * half, y, pz + u * half)
        p.setXYZ(i + 1, px + v * half, y, pz - u * half)
        const k = gain * (1 - ease(t, 0, 1)) * (1.13 + 0.33 * sin(time * 3.7 + phase + t * 22))
        const r = radiance.r * k,
          g = radiance.g * k,
          b = radiance.b * k
        rgb.setXYZ(i, r, g, b)
        rgb.setXYZ(i + 1, r, g, b)
        uv.setXY(i, 0, t + drift)
        uv.setXY(i + 1, 1, t + drift)
        i += 2
      }
    }
    mesh.visible = i > 0
    g.setDrawRange(0, (i * 3 * steps) / (steps + 1))
    if (!i) return
    for (const attr of [p, rgb, uv]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, i * attr.itemSize)
      attr.needsUpdate = true
    }
  }
}
