import * as T from 'three'
import { swellProfile } from './ocean.js'

const { sin, cos, max, hypot } = Math
const { smoothstep } = T.MathUtils

// The sea is a ray projected onto y=0. Use the same wind, shoal chart
// and advection as the ocean shader, sampled where that ray meets the
// actual mesh. One turbulent wave can arrive earlier at a rocky spur
// than it does in the adjacent pocket of sand.
export function* swashSteps(b, profiles, wind, compact) {
  const sea = yield* swellProfile(wind)
  const lines = []
  const count = compact ? 10 : 13
  const middle = profiles[Math.floor(profiles.length / 2)]
  const [cx, , cz] = middle.point(middle.shore)
  const meshRows = []
  const end = profiles.length - 1
  let along = 0
  for (let i = 0; i <= end; i++) {
    if (compact && i % 2 && i !== end) continue
    const { s, dx, dz, point, shore } = profiles[i]
    const [px, , pz] = point(shore)
    const x = px - cx,
      z = pz - cz
    const [u, v] = sea.phase(px, pz)
    const last = lines.at(-1)
    if (last) along += hypot(x - last.x, z - last.z)
    const fade = smoothstep(Math.min(i, end - i), 0, 7)
    lines.push({ x, z, dx, dz, u, v, fade, s, along })
    // Start with the full bounds. Even the widest surge stays inside.
    meshRows.push(
      Array.from({ length: count }, (_, k) => {
        const d = (k / (count - 1)) * 13 - 5
        return [x + d * dx, 0.6 - 0.08 * d, z + d * dz, along / 13, 0.5]
      })
    )
  }

  b.materials.swash = b.materials.surf.clone()
  b.materials.swash.opacity = 1
  let position, color, uv
  function animate(mesh, time, camera) {
    if (!position) {
      mesh.position.set(cx, 0, cz)
      const g = mesh.geometry
      position = g.attributes.position
      uv = g.attributes.uv
      color = new T.BufferAttribute(new Float32Array(position.count * 4), 4)
      g.setAttribute('color', color)
      g.boundingSphere.radius += 2
      for (const attribute of [position, color, uv]) attribute.setUsage(T.DynamicDrawUsage)
    }
    if (camera && camera.position.distanceToSquared(mesh.position) > 220 ** 2) return false
    let k = 0
    const put = (line, d, y, v, level, alpha) => {
      position.setXYZ(k, line.x + line.dx * d, y + max(0, -0.108 * d), line.z + line.dz * d)
      color.setXYZW(k, level * 0.87, level * 0.97, level, line.fade * alpha)
      uv.setXY(k, line.along / 10 + 0.018 * d, v)
      k++
    }
    for (const line of lines) {
      const { s, u, v } = line
      const roll = smoothstep(sea.height(u, v, time + 0.86), 0.38, 0.77)
      const rise = smoothstep(sea.height(u, v, time + 0.36), 0.39, 0.72)
      const front = smoothstep(sea.height(u, v, time), 0.39, 0.74)
      const ebb = smoothstep(sea.height(u, v, time - 0.42), 0.33, 0.73)
      const drain = smoothstep(sea.height(u, v, time - 0.87), 0.36, 0.75)
      const chop = sin(0.79 * s + time * 2.34) + 0.53 * cos(1.73 * s - time * 3.16)
      const head = max(0.62, 0.68 + front * 1.22 + ebb * 1.47 + drain * 0.93 + chop * 0.26)
      const froth = 0.58 + 0.49 * front + 0.2 * ebb
      // Water advances as a thin sheet, detaches into scalloped little
      // tongues, then thins as it recedes over the darker, wetter sand.
      put(line, -head - 0.24, 0.03, 0.29, 0.43, 0)
      put(line, -head, 0.046, 0.46, froth, 0.86)
      if (!compact) put(line, -head + 0.16, 0.066, 0.52, froth * 1.14, 0.88)
      put(line, -0.71 * head, 0.072 + front * 0.04, 0.82 + chop * 0.069, 1.06, 0.63)
      // Carry the aquamarine of the incoming face through the trough.
      // A narrow dry-looking strip here would split the wash in two.
      put(line, -0.18 * head, 0.082, 0.33 - chop * 0.058, 1.92, 0.59 + 0.23 * front)
      put(line, 0.07, 0.119, 0.44 + 0.06 * chop, 1.12, 0.95)
      // The bright lip overtakes the foot and folds back into the trough.
      const toe = max(0.64, 1.32 + 1.29 * roll - 0.96 * front + 0.14 * chop)
      const curl = rise * (0.27 + 0.73 * front)
      const peak = 0.12 + 0.52 * rise + 0.25 * roll + 0.039 * chop
      put(line, toe * 0.53, 0.092, 0.64, 0.83, 0.42 + 0.45 * front)
      if (!compact) put(line, toe, 0.11 + 0.07 * front, 0.54, 1.03, 0.45 + 0.39 * front)
      put(line, toe - 0.57 * curl, 0.71 * peak, 0.38, 0.88, 0.49 + 0.38 * rise)
      put(line, toe + 0.08 - 0.23 * curl, peak, 0.51, 1.17, 0.31 + 0.65 * rise)
      if (!compact) put(line, toe + 0.42, peak * 0.92, 0.63, 1.04, 0.27 + 0.45 * rise)
      put(line, toe + 1.33, peak * 0.31, 0.24, 0.93, 0.13 + 0.31 * roll)
      put(line, 7 + chop * 0.35, 0.018, 0.97, 0.8, 0)
    }
    position.needsUpdate = color.needsUpdate = uv.needsUpdate = true
  }
  b.rig('Cala · run-up', 'swash', g => g.sheet(meshRows, 0xffffff), animate, 220)
}
