import { randomSource } from './caldera-materials.js'
import { CALDERA_SUN } from './daylight.js'
const { sin, cos, PI, min } = Math
const tau = PI * 2
const sun = Math.atan2(CALDERA_SUN[2], CALDERA_SUN[0])
const atlas = Array.from({ length: 16 }, (_, i) => {
  const u = (i % 4) * 0.25,
    v = (3 - (i >> 2)) * 0.25
  return [u + 0.003, v + 0.003, u + 0.247, v + 0.003, u + 0.247, v + 0.247, u + 0.003, v + 0.247]
})

export function badlandsPlants(batch, road, ground, shade) {
  const random = randomSource(7184)
  function tuft(x, y, z, w, h, tile, count, exposure) {
    const mesh = batch('brush', x, z)
    const rotation = random() * tau
    for (let i = 0; i < count; i++) {
      const a = rotation + (i * PI) / count,
        r = w * (0.9 + 0.13 * random())
      const u = r * cos(a),
        v = r * sin(a)
      const lean = (random() - 0.5) * 0.49
      const t = h * (0.85 + random() * 0.29)
      const tip = exposure * (0.88 + 0.19 * random())
      const topX = x + v * lean,
        topZ = z - u * lean
      mesh.face(
        [
          [x - u, y - 0.06 * h, z - v],
          [x + u, y - 0.06 * h, z + v],
          [topX + u, y + t, topZ + v],
          [topX - u, y + t, topZ - v]
        ],
        tile === 7 || tile === 10 ? 0xffdaab : 0xffdfb5,
        [tip * 0.32, tip * 0.41, tip, tip * 0.92],
        atlas[tile]
      )
    }
  }

  // Juniper trunks twist immediately above the soil. Tilted branch ends
  // support individual crowns with different light and age.
  function cedar(x, y, z, size) {
    const stem = batch('timber', x, z)
    const spin = random() * tau
    const knee = [x + 0.09 * size * sin(spin), y + 0.23 * size, z + 0.09 * size * cos(spin)]
    function branch(from, to, r) {
      const a = [],
        b = []
      for (let j = 0; j <= 5; j++) {
        const angle = (j * tau) / 5
        const u = r * cos(angle),
          v = r * sin(angle)
        a.push(stem.vertex([from[0] + u, from[1], from[2] + v], 0x8f7963, 0.57, j / 5, 0))
        b.push(stem.vertex([to[0] + 0.4 * u, to[1], to[2] + 0.4 * v], 0xcc9865, 0.89, j / 5, 0.66))
      }
      stem.join(a, b)
    }
    branch([x, y - 0.21, z], knee, 0.075 * size)
    for (let j = 0; j < 6; j++) {
      const a = spin + j * 2.39998
      const r = size * (j === 0 ? 0.05 : 0.23 + 0.14 * random())
      const end = [x + r * cos(a), y + size * (j === 0 ? 0.62 : 0.34 + 0.14 * random()), z + r * sin(a)]
      const exposure = 0.82 + 0.21 * cos(a - sun)
      branch(knee, end, size * (j ? 0.024 : 0.042))
      tuft(
        end[0],
        end[1] - 0.12 * size,
        end[2],
        size * 0.29,
        size * (0.28 + 0.22 * random()),
        j % 2 ? 1 : 15,
        2,
        exposure
      )
    }
  }

  function plant(x, z, height, slot) {
    const edge = road(x, z).d
    const h = min(height, (edge - 0.4) / 0.92)
    if (h <= 0.2) return
    const width = (slot === 2 ? 0.69 : 0.54) * h
    const y = ground(x, z) - h * 0.078
    shade(x, z, width * 1.4, width * 1.3, 0.88)
    if (h > 1.4) {
      // The canted silhouette stretches beyond the circular root contact.
      const projection = (0.63 * h) / CALDERA_SUN[1]
      shade(
        x - projection * CALDERA_SUN[0],
        z - projection * CALDERA_SUN[2],
        width * 1.34,
        width * 1.28,
        0.67
      )
    }
    if (slot === 1) return cedar(x, y, z, h)
    const pick = random()
    const tile =
      slot === 0
        ? pick < 0.48
          ? 0
          : pick < 0.7
            ? 4
            : pick < 0.82
              ? 13
              : pick < 0.93
                ? 8
                : 10
        : slot === 2
          ? pick < 0.51
            ? 2
            : pick < 0.69
              ? 7
              : pick < 0.87
                ? 14
                : 9
          : pick < 0.39
            ? 3
            : pick < 0.55
              ? 6
              : pick < 0.76
                ? 5
                : pick < 0.88
                  ? 11
                  : 12
    tuft(x, y, z, width, h * (slot === 2 ? 0.68 : 1), tile, slot === 0 ? 3 : 2, 0.78 + 0.28 * random())
  }
  function colonies(track) {
    // Dense on the loose apron, sparse between washes. Low straw and
    // detached yucca rosettes fill the gaps down to individual stems.
    for (let s = 0; s < track.length; s += 1.96 + 3.26 * random()) {
      const sign = random() > 0.5 ? 1 : -1
      const base = 10.96 + random() * 7.75
      for (let i = 0; i < 10; i++) {
        const p = track.sample(s + random() * 7, sign * (base + random() * 3.14))
        const { d, near } = road(p.x, p.z)
        if (d < 1.32 || near?.route === 1 || p.y - ground(p.x, p.z) > 3.8) continue
        const tile = random() < 0.48 ? 2 : 3
        const h = i === 0 ? 1.8 + random() * 1.23 : 0.75 + 1.21 * random()
        plant(p.x, p.z, h, i === 0 ? 0 : tile)
      }
    }
  }
  return { plant, colonies }
}
