import { frame, randomSource, MID } from './lido-batch.js'
import { nursery } from './lido-plants.js'

// A climbing stem follows the return of the gable. Side shoots spread
// below the eave, where the overhang shelters the exposed lime render.
export function wallVine(b, wall, x, height) {
  const seed = wall(0, 0)[0]
  const { sin, cos } = Math
  const stem = (t, u = 0, v = 0, d = 0) =>
    wall(x + 0.22 * sin(10 * t + seed) + u, -1.87 + (height + 1.87) * t + v, 0.13 + 0.05 * cos(9 * t) + d)
  const inward = -Math.sign(x)
  for (let i = 1; i <= 7; i++) {
    const t = i / 7
    b.beam(stem(t - 1 / 7), stem(t), 0.07 - t * 0.04, 0.06 - t * 0.04, 0x65462c, 4, 'trim', MID)
    const length = 1.04 + t * 1.5 + 0.31 * sin(i * 2.12 + seed)
    const reach = 0.41 + t * t * (0.91 + 0.55 * cos(i + seed))
    const shoot = (u, v, d) => stem(t, inward * u * reach, v * length, d)
    b.face(
      [shoot(-0.56, -0.76, 0.21), shoot(1.12, -1, 0.32), shoot(1.32, 0.26, 0.08), shoot(-0.41, 0.33, 0.01)],
      i % 3 ? 0x82bb62 : 0xb9de79, 'leaf', [0.003, 0.003, 0.247, 0.247], 0.45, 0.96
    )
  }
}

// Cultivated plots fill selected gaps in each row. The low terrace is
// closest to the street, with stone pines or cypress behind the wall.
export function* gardens(b, track, houses, shade) {
  const random = randomSource(524876)
  const { bush, foliage, pine, cypress } = nursery(b, track, 77320)
  for (let i = 1; i < houses.length; i++) {
    const { side, s } = houses[i]
    const previous = houses[i - 1]
    const gap = s - previous.s
    if (previous.side !== side || gap > 34 || gap < 13 || random() < 0.26) continue
    const station = s - 0.5 * gap
    const p = track.sample(station, side * (16 + 2 * random()))
    const yaw = p.heading + side * Math.PI / 2
    const f = frame([p.x, p.y, p.z], yaw)
    const width = Math.min(11, gap - 8)
    const top = 0.47 + 1.16 * random()
    shade(p, width, 0.72)
    b.box(f(0, top - 2.5, 2.96), width, 5, 0.65, 0xb6a083, yaw, 'masonry', 0, 0.27)
    b.box(f(0, top, 2.96), width + 0.13, 0.19, 0.82, 0xd3b98c, yaw, 'ashlar')
    const size = 6.7 + 9.3 * random()
    const root = f(0, -2.61, -1.6 * random())
    if (random() < 0.43) cypress(root, size)
    else pine(root, size * 0.78)
    bush(f(0, -1.93, 1.83), width * 0.31, top + 3.82, random() < 0.27 ? 7 : 1)
    for (let k = -1; k <= 1; k++) {
      const centre = f(width * 0.29 * k, top - 0.11, 2.87)
      foliage(centre, width * 0.19, 0.56 + random(), k === 0 ? 5 : 4, 2, 0.64, MID)
    }
    yield
  }
}

// A pair of narrow scuffs leads back to the two iron tyres. Fade the
// outer end where the load crosses the older paving. Every strip follows
// the sampled triangles, including the downhill turn beyond the abbey.
export function wheelWear(b, ground, x, z) {
  const rows = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    const wander = 0.046 * Math.sin(13 * t) * t - 0.37 * t * t
    const light = (1 - t * t) * (0.126 + 0.044 * Math.sin(2.16 * i + z))
    rows.push(
      [-1, 0, 1].map(j => [
        ...ground(x - 3.55 * t, z + wander + j * (0.096 + 0.044 * t), 0.007),
        j ? 0.994 : 0.994 - light,
        0.25
      ])
    )
  }
  b.sheet(rows, 0xffffff, 'shade')
}
