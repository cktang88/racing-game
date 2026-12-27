// Coordinates in metres. The spline is resampled by distance once, so that
// simulation, minimap and road meshes share a constant-speed centre line.
export const HALF_WIDTH = 9
const knots = [
  [0, 15, 0],
  [2, 14, -95],
  [39, 12, -167],
  [111, 10, -192],
  [187, 14, -158],
  [236, 20, -174],
  [314, 22, -225],
  [385, 17, -196],
  [406, 11, -125],
  [370, 8, -57],
  [391, 7, 11],
  [443, 9, 72],
  [428, 15, 137],
  [350, 19, 173],
  [274, 20, 136],
  [202, 17, 154],
  [144, 12, 217],
  [74, 9, 222],
  [12, 11, 163],
  [-2, 14, 86]
]

function spline(u) {
  const i = Math.floor(u),
    t = u - i
  const point = j => knots[(i + j + knots.length) % knots.length]
  return point(0).map((b, k) => {
    const a = point(-1)[k],
      c = point(1)[k],
      d = point(2)[k]
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  })
}

function bake() {
  const samples = []
  let length = 0,
    prev = spline(0)
  for (let k = 1; k <= knots.length * 240; k++) {
    const p = spline(k / 240)
    const segment = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2])
    while (samples.length < (length + segment) * 2) {
      const t = (samples.length * 0.5 - length) / segment
      const [x, y, z] = prev.map((v, i) => v + t * (p[i] - v))
      samples.push({ x, y, z })
    }
    length += segment
    prev = p
  }
  if ((length * 2) % 1 < 0.5) samples.pop()
  const get = i => samples[(i + samples.length) % samples.length]
  samples.forEach((p, i) => {
    const a = get(i - 2),
      b = get(i + 2)
    p.heading = Math.atan2(b.x - a.x, a.z - b.z)
    p.pitch = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
  })
  samples.forEach((p, i) => {
    p.curvature = angleDelta(get(i - 6).heading, get(i + 6).heading) / 6
  })
  return samples
}

export function angleDelta(a, b) {
  const d = b - a
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d
}

const points = bake()
export const LENGTH = points.length / 2

export function sample(s, lateral = 0) {
  const u = (((s * 2) % points.length) + points.length) % points.length
  const i = Math.floor(u),
    a = points[i],
    b = points[(i + 1) % points.length]
  const f = u - i
  const heading = a.heading + f * angleDelta(a.heading, b.heading)
  return {
    x: a.x + (b.x - a.x) * f + lateral * Math.cos(heading),
    y: a.y + (b.y - a.y) * f,
    z: a.z + (b.z - a.z) * f + lateral * Math.sin(heading),
    heading,
    pitch: a.pitch + (b.pitch - a.pitch) * f,
    curvature: a.curvature + (b.curvature - a.curvature) * f
  }
}
