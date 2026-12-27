import { randomSource } from './caldera-materials.js'
const { cos, sin, PI, min } = Math
const tau = PI * 2

// The talus fan sprawls away from the wall. A few tilted strata break
// off in large slabs. Smaller, brighter chips collect at their lower toes.
export function rockfall(batch, track, road, ground, shade) {
  const rand = randomSource(19629)
  function shard(x, z, r, angle, plate) {
    const { d, near } = road(x, z)
    if (d < 1.9 || near?.route === 1) return
    r = min(r, (d - 0.75) * 0.64)
    const m = batch('talus', x, z)
    const y = ground(x, z) - r * 0.19
    const mx = cos(angle),
      mz = sin(angle)
    const h = r * (plate ? 0.49 + 0.75 * rand() : 0.46 + 0.41 * rand())
    const roll = rand() * 0.55 - 0.27
    const tone = rand() < 0.48 ? 0xcf906f : rand() < 0.63 ? 0xa26f60 : 0x966656
    const slices = plate ? 8 : 5
    const points = []
    for (let i = 0; i < slices; i++) {
      const a = ((i + 0.11 * rand()) * tau) / slices
      const u = cos(a) * (0.83 + 0.31 * rand()),
        v = sin(a) * (0.38 + 0.31 * rand())
      const cx = r * (u * mx - v * mz),
        cz = r * (v * mx + u * mz)
      const top = y + h * (0.83 + 0.18 * rand() + roll * u)
      points.push({ cx, cz, top })
    }
    const ring = (p, t, s, h) => [x + p.cx * t + mx * r * s, h, z + p.cz * t + mz * r * s]
    const color = plate ? 0xffc189 : tone
    const lid = []
    for (let j = 0; j < slices; j++) {
      const a = points[j],
        b = points[(j + 1) % slices]
      const qa = ring(a, 0.71, 0.14, a.top),
        qb = ring(b, 0.71, 0.14, b.top)
      lid.push(qa)
      const ra = ring(a, 1.03, 0, y - r * 0.9),
        rb = ring(b, 1.03, 0, y - r * 0.9)
      if (plate) {
        const ha = ring(a, 0.94, 0.07, a.top - h * 0.21),
          hb = ring(b, 0.94, 0.07, b.top - h * 0.21)
        m.face([ra, rb, hb, ha], tone, [0.22, 0.22, 0.74, 0.83])
        m.face([ha, hb, qb, qa], tone, [0.6, 0.65, 1, 0.86])
      } else m.face([ra, rb, qb, qa], tone, [0.31, 0.28, 0.91, 1])
    }
    m.face(lid, color, 0.87)
    shade(x, z, 1.36 * r, 1.18 * r, 0.85)
  }
  const fans = [
    [40, -1],
    [85, 1],
    [117, -1],
    [138, 1],
    [162, -1],
    [214, 1],
    [255, -1],
    [413, 1],
    [467, -1],
    [491, -1],
    [509, 1],
    [687, -1],
    [716, -1],
    [812, 1],
    [892, -1],
    [940, 1],
    [982, 1],
    [1018, 1],
    [1256, -1],
    [1316, 1],
    [1352, 1],
    [1404, 1],
    [1460, -1],
    [1516, 1],
    [1524, -1],
    [1570, -1],
    [1625, 1],
    [1711, 1],
    [1889, -1],
    [1933, 1]
  ]
  for (const [s, side] of fans) {
    const p = track.sample(s, side * (15 + 7 * rand()))
    const theta = p.heading + PI * 0.5 + side * (rand() - 0.5)
    for (let i = 0; i < 47; i++) {
      const u = (rand() - 0.5) * (i < 5 ? 17 : 26),
        v = (rand() - 0.5) * (i < 5 ? 10 : 15)
      const x = p.x + cos(theta) * u - sin(theta) * v,
        z = p.z + sin(theta) * u + cos(theta) * v
      const size = i < 5 ? 1.47 + 2.76 * rand() : 0.17 + rand() ** 1.32 * 1.5
      shard(x, z, size, theta + 0.83 * (rand() - 0.5), i < 5)
    }
  }
}
