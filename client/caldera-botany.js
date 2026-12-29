import { thermal } from './caldera-geology.js'
import { inBrine } from './caldera-salt.js'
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

export function badlandsPlants(batch, road, ground) {
  const random = randomSource(7184)
  const detail = randomSource(1806)
  function tuft(x, y, z, w, h, tile, count, exposure) {
    const mesh = batch('brush', x, z)
    const rotation = random() * tau
    const straw = tile === 2 || tile === 7 || tile === 9 || tile === 14
    const agave = tile === 3 || tile === 6 || tile === 11
    const tint = straw ? 0xfbd4bd : agave ? 0xc0c9bf : sin(x * 0.1 + z * 0.23) > 0.31 ? 0xb9c8cb : 0xd6cfbc
    const leaf = (u, v) => 0.93 + (0.23 * (cos(sun) * u + sin(sun) * v)) / w
    for (let i = 0; i < count; i++) {
      const a = rotation + (i * PI) / count,
        r = w * (0.9 + 0.13 * random())
      const u = r * cos(a),
        v = r * sin(a)
      const lean = (random() - 0.5) * 0.49
      const t = h * (0.76 + random() * 0.34)
      const tip = exposure * (0.88 + 0.19 * random())
      const drift = (detail() - 0.5) * 0.23
      const topX = x + v * lean,
        topZ = z - u * lean
      // On a steep grade the downhill foliage would otherwise
      // end in the air. Bury the bottom edge along the actual slope.
      const base = y - 0.17 * h
      const low = Math.min(0.37 * h, Math.max(-0.37 * h, (ground(x + u, z + v) - ground(x - u, z - v)) * 0.5))
      mesh.face(
        [
          [x - u + v * drift, base - low, z - v - u * drift],
          [x + u + v * drift, base + low, z + v - u * drift],
          [topX + u, y + t * (1 + drift), topZ + v],
          [topX - u, y + t * (1 - drift), topZ - v]
        ],
        tint,
        [tip * 0.25, tip * 0.19, tip * leaf(u, v), tip * leaf(-u, -v)],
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
    if (inBrine(x, z) || thermal(x, z)) return
    const edge = road(x, z).d
    const h = min(height, (edge - 0.4) / 0.92)
    if (h <= 0.2) return
    const width = (slot === 2 ? 0.69 : 0.54) * h
    const y = ground(x, z) - h * 0.078
    if (slot === 1) return cedar(x, y, z, h)
    if (slot === 0 && h > 1.45) {
      // Windward shrubs lose their lower leaves. Young offshoots at
      // the base follow the slope and break up the crossed silhouettes.
      for (let i = 0; i < 5; i++) {
        const a = i * 2.4 + x,
          r = (0.56 + detail() * 0.4) * width
        const u = x + r * cos(a),
          v = z + r * sin(a)
        const w = width * (0.32 + detail() * 0.41)
        if (road(u, v).d < w + 0.4) continue
        const tile = i === 0 ? 8 : i === 1 ? 3 : i === 2 ? 4 : 2
        tuft(u, ground(u, v) - 0.11 * w, v, w, w * (1.1 + 0.51 * detail()), tile, 2, 0.85)
      }
    }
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
  function* colonies(track) {
    // Dense on the loose apron, sparse between washes. Low straw and
    // detached yucca rosettes fill the gaps down to individual stems.
    let row = 0
    for (let s = 0; s < track.length; s += 1.96 + 3.26 * random()) {
      if (++row % 24 === 0) yield
      if (s > 1774 && s < 2794) continue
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
    // On a spur the nearest road sample may belong to the cut even
    // several metres beyond its barrier. Scatter along those banks too.
    for (const [s0, s1, route, side] of [
      [12, 64, 0, 1],
      [225, 294, 1, 1],
      [394, 456, 1, 1],
      [400, 487, 0, -1],
      [1182, 1278, 2, -1],
      [776, 862, 0, -1],
      [769, 892, 0, 1],
      [1388, 1492, 0, -1],
      [1506, 1639, 0, 1]
    ]) {
      yield
      for (let i = s0; i < s1; i += 1.1 + 2.8 * detail()) {
        const d = 5 + detail() * 13
        for (let j = 0; j < 7; j++) {
          const p = track.sample(i + detail() * 5, side * ((route ? 3.25 : 9) + d + detail() * 5), route)
          const { d: edge, near } = road(p.x, p.z)
          if (edge < 1.36 || !near || near.y - ground(p.x, p.z) > (route === 2 ? 17 : 7)) continue
          const h =
            (route === 1 && i < 300 ? 0.55 : 1) * (j === 0 ? 1.97 + 1.67 * detail() : 0.84 + 1.2 * detail())
          plant(p.x, p.z, h, j === 0 ? 0 : 2)
        }
      }
    }
    // Loose grass on the outside of the mine cut gives way to taller
    // juniper stands on the collapse scar below the bridge abutment.
    for (const [s, x, route, h] of [
      [26, 15, 0, 1.1],
      [30, 19, 0, 1.6],
      [54, 23, 0, 2.1],
      [70, 21, 0, 1.4],
      [271, 6.3, 1, 0.71],
      [285, 7.5, 1, 0.81],
      [294, 7, 1, 0.83],
      [304, 8, 1, 0.74],
      [429, 21, 0, 1.2],
      [886, -22, 0, 1.91],
      [893, -20, 0, 1.55],
      [935, -24, 0, 2.41],
      [1263, -12, 0, 1.3],
      [1272, -14, 0, 1.7],
      [1278, -16, 0, 2.2],
      [1281, -19, 0, 2.6],
      [1283, -14, 0, 1.8],
      [1702, -23, 0, 1.95],
      [1707, 19, 0, 1.84]
    ]) {
      for (let j = 0; j < 14; j++) {
        const p = track.sample(s + 9 * (detail() - 0.5), x + 6 * (detail() - 0.5), route)
        if (road(p.x, p.z).d < 1.44) continue
        plant(
          p.x,
          p.z,
          h * (j === 0 ? 1.5 : j < 3 ? 1 : 0.34 + detail() * 0.43),
          j < 3 ? 0 : detail() < 0.74 ? 2 : 3
        )
      }
    }
  }
  return { plant, colonies }
}
