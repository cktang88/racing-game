import { at, mix, NEAR } from './lido-batch.js'
import { LIDO_SUN } from './daylight.js'
const { sin, cos, max, min, ceil, abs, hypot } = Math

// Stamp the canopy on the asphalt, following its curvature and clipping to
// the verge. Solve the projected height against the road again on a crest.
export function shadows(b, track) {
  const dx = -LIDO_SUN[0] / LIDO_SUN[1],
    dz = -LIDO_SUN[2] / LIDO_SUN[1]
  function drop(point, start) {
    let s = start,
      p,
      x,
      z
    for (let i = 0; i < 5; i++) {
      p = track.sample(s)
      x = point[0] + dx * (point[1] - p.y) - p.x
      z = point[2] + dz * (point[1] - p.y) - p.z
      s += x * sin(p.heading) - z * cos(p.heading)
    }
    return { s, x: x * cos(p.heading) + z * sin(p.heading) }
  }
  function contact(point, yaw, w, d) {
    const u = cos(yaw),
      v = sin(yaw)
    const [x, y, z] = point
    const p = (a, c) => [x + w * a * u - d * c * v, y + 0.064, z + w * a * v + d * c * u]
    b.face([p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)], 0xffffff, 'ground', [0.51, 0.01, 0.99, 0.49], 1, 1, NEAR)
  }
  function cast(origin, tip, station, radius, kind) {
    const centre = drop(tip, station)
    const a = centre.s,
      d = centre.x
    const heading = track.sample(a).heading
    const width = radius * (1 + 0.23 * abs(dx * cos(heading) + dz * sin(heading)))
    const depth = radius * (1 + 0.23 * abs(dx * sin(heading) - dz * cos(heading)))
    const count = ceil(depth * 1.76)
    if (abs(d) < width + 9) {
      const rows = []
      const u = (kind % 2) * 0.5,
        v = kind > 1 ? 0 : 0.5
      const x1 = d - width,
        x2 = d + width
      for (let i = 0; i <= count; i++) {
        const t = i / count,
          s = mix(a - depth, a + depth, t)
        const left = -track.edge(s, -1),
          right = track.edge(s, 1)
        const row = []
        for (let k = 0; k <= 4; k++) {
          const x = max(left, min(right, mix(x1, x2, k / 4)))
          row.push([...at(track, s, x, 0.014), u + 0.01 + (0.48 * (x - x1)) / (x2 - x1), v + 0.01 + 0.48 * t])
        }
        rows.push(row)
      }
      b.sheet(rows, 0xffffff, 'shade')
    }
    if (!origin) return
    const rows = []
    const n = ceil(hypot(dx, dz) * abs(tip[1] - origin[1]) * 0.76)
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const p = drop(
        [mix(origin[0], tip[0], t * t), mix(origin[1], tip[1], t), mix(origin[2], tip[2], t * t)],
        station
      )
      const h = track.sample(p.s).heading
      const u = dx * cos(h) + dz * sin(h),
        v = dx * sin(h) - dz * cos(h)
      // Extend beyond the hard trunk and sample across the soft atlas
      // falloff so the contact edge widens as the crown rises.
      const w = mix(0.36, 0.255, t) / hypot(u, v)
      const row = []
      for (const sign of [-1, 1]) {
        const s = p.s + sign * u * w,
          x = p.x - sign * v * w
        row.push([
          ...at(track, s, max(-track.edge(s, -1), min(track.edge(s, 1), x)), 0.013),
          0.75 + sign * 0.19,
          0.25
        ])
      }
      if (abs(p.x) < 9) rows.push(row)
    }
    if (rows.length > 1) b.sheet(rows, 0xffffff, 'shade')
  }
  return { cast, contact }
}
