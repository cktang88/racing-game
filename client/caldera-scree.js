import { JUMP } from '../shared/surfaces.js'
import { HALF_WIDTH } from '../shared/track.js'
import { inBrine } from './caldera-salt.js'
import { randomSource } from './caldera-materials.js'
const { cos, sin, PI, min } = Math
const tau = PI * 2

// The talus fan sprawls away from the wall. A few tilted strata break
// off in large slabs. Smaller, brighter chips collect at their lower toes.
export function* rockfall(batch, track, road, ground, quarries = []) {
  function shard(x, z, r, angle, plate, rand, cinder = false) {
    if (inBrine(x, z)) return
    const { d, near } = road(x, z)
    if (d < 1.9 || (near?.route === 1 && near.s > 302 && near.s < 394)) return
    r = min(r, (d - 0.75) * 0.64)
    const m = batch('talus', x, z)
    const y = ground(x, z) - r * 0.31
    const mx = cos(angle),
      mz = sin(angle)
    const h = r * (plate ? 0.51 + 0.63 * rand() : 0.47 + 0.38 * rand())
    const roll = rand() * 0.55 - 0.27
    const tone = cinder
      ? rand() < 0.46
        ? 0x856c66
        : rand() < 0.58
          ? 0x574b53
          : 0x624d51
      : rand() < 0.48
        ? 0xbd8f76
        : rand() < 0.63
          ? 0x987a6d
          : 0xa57463
    const slices = plate ? 10 : 5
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
    const rings = [[], [], []]
    // The upper edge is bevelled on the larger slabs. A turn around
    // the fracture measures roughly five radii, so repeat once for
    // each metre of radius, always meeting on a whole tile.
    const wraps = Math.max(1, Math.round(r))
    for (let j = 0; j < slices; j++) {
      const p = points[j]
      const u = (j * wraps) / slices
      rings[0].push(m.vertex(ring(p, 1.03, 0, y - r * 1.1), tone, 0.19, u, -r * 0.22))
      if (plate)
        rings[1].push(
          m.vertex(ring(p, 0.93, 0.06, p.top - h * 0.23), tone, 0.71, u, (p.top - h * 0.23 - y) * 0.2)
        )
      rings[2].push(m.vertex(ring(p, 0.72, 0.14, p.top), tone, 0.96, u, (p.top - y) * 0.2))
    }
    let last
    for (const row of rings) {
      if (!row.length) continue
      row.push(m.repeat(row[0], wraps, m.uvs[2 * row[0] + 1]))
      if (last) m.join(row, last)
      last = row
    }
    const lid = points.map(({ cx, cz }, i) => m.repeat(last[i], cx * 0.17, cz * 0.17))
    for (let i = 2; i < lid.length; i++) m.triangle(lid[0], lid[i], lid[i - 1])
  }
  rampScree(batch, track)
  const fans = [
    [28, 1],
    [40, -1],
    [85, 1],
    [117, -1],
    [138, 1],
    [162, -1],
    [214, 1],
    [255, -1],
    [398, 1],
    [445, 1],
    [448, -1],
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
    [1229, -1],
    [1245, 1],
    [1256, -1],
    [1273, -1],
    [1316, 1],
    [1352, 1],
    [1404, 1],
    [1460, -1],
    [1516, 1],
    [1524, -1],
    [1570, -1],
    [1625, 1],
    [1531, 1],
    [1711, 1],
    [2830, -1],
    [2878, -1]
  ]
  for (const [s, side] of fans) {
    yield
    const rand = randomSource(6157061 + side * s * 3253)
    const p = track.sample(s, side * (15 + 7 * rand()))
    const theta = p.heading + PI * 0.5 + side * (rand() - 0.5)
    for (let i = 0; i < 47; i++) {
      const u = (rand() - 0.5) * (i < 5 ? 17 : 26),
        v = (rand() - 0.5) * (i < 5 ? 10 : 15)
      const x = p.x + cos(theta) * u - sin(theta) * v,
        z = p.z + sin(theta) * u + cos(theta) * v
      const size = i < 5 ? 1.28 + 2.5 * rand() : 0.14 + rand() ** 1.48 * 1.35
      shard(x, z, size, theta + 0.83 * (rand() - 0.5), i < 5, rand)
    }
  }
  // Keep the broken ledges on the graded shelf under each charge.
  // A broad scatter here would leave slabs overhanging the deep wash.
  for (const [station, { row, side }] of quarries) {
    const random = randomSource(44133 + station)
    for (const drill of row) {
      yield
      for (let i = 0; i < 11; i++) {
        const x = i === 0 ? drill.x : drill.x - 5.8 * random()
        const s = drill.s + (random() - 0.5) * 5.3
        const p = track.sample(s, side * x)
        const radius = i === 0 ? 1.72 + random() * 0.65 : 0.21 + 0.86 * random() ** 2
        shard(p.x, p.z, radius, p.heading + 0.43 * (random() - 0.5), i === 0, random)
      }
    }
  }
  // Spalls collect in the channels between ledges. Keep the springs
  // and open views across the lava free of loose rubble.
  for (const [s, side] of [
    [1931, 1],
    [2097, -1],
    [2144, -1],
    [2173, 1],
    [2209, -1],
    [2242, 1],
    [2265, -1],
    [2311, 1],
    [2364, -1],
    [2387, 1],
    [2417, -1],
    [2459, 1],
    [2498, -1],
    [2544, -1],
    [2577, -1],
    [2702, -1]
  ]) {
    const random = randomSource(54153 + side * s)
    for (let i = 0; i < 28; i++) {
      const p = track.sample(s + (random() - 0.5) * 22, side * (10.9 + 8 * random()))
      const large = i < 5
      const radius = large ? 1.24 + 1.33 * random() : 0.26 + random() ** 1.4 * 0.94
      shard(p.x, p.z, radius, p.heading + side * (0.42 + random()), large, random, true)
    }
  }
  // Fallen fragments below the exposed jamb stop short of the
  // entrance. Keep the aperture readable from the split.
  const sorted = randomSource(24748)
  for (let i = 0; i < 136; i++) {
    if (i % 16 === 0) yield
    const p = track.sample(276 + sorted() * 31, 5.8 + sorted() * 5.9, 1)
    const r = i < 8 ? 1.05 + sorted() * 0.47 : 0.14 + 0.79 * sorted() ** 1.7
    shard(p.x, p.z, r, p.heading + sorted() * 0.67, i < 12, sorted)
  }
}

// Short fingers of loose gravel run downhill from the broken road cuts.
// One split ridge gives each small stone six exposed faces. Sample the
// terrain at the rim so even the downhill side is buried in the bank.
export function* shoulderSpalls({ batch, track, road, ground, plant, shoulderFill }) {
  const sand = [0xcc784e, 0xd9925c, 0xe7b281, 0xab7157, 0xe19b70]
  const slag = [0x705655, 0x775e5e, 0xa78878, 0x534a53, 0x916e5f]
  const random = randomSource(374181)
  function stone({ x, z }, radius, angle, tone) {
    const mesh = batch('talus', x, z)
    const mx = cos(angle) * radius,
      mz = sin(angle) * radius
    const h = radius * (0.53 + 0.45 * random())
    function point(u, v, y, light) {
      const a = x + mx * u - mz * v,
        b = z + mz * u + mx * v
      return mesh.vertex([a, ground(a, b) + y, b], tone, light, a * 0.39, b * 0.39)
    }
    const depth = -0.11 - 0.16 * radius
    const a = point(-1, -0.26, depth, 0.29)
    const b = point(-0.58, 0.48, depth, 0.36)
    const c = point(0.94, 0.36, depth, 0.27)
    const d = point(0.57, -0.57, depth, 0.23)
    const e = point(-0.47, -0.03, h * (0.52 + random() * 0.55), 1.07)
    const f = point(0.28, 0.09, h * (0.74 + random() * 0.26), 0.94)
    mesh.triangle(a, b, e)
    mesh.quad(b, c, f, e)
    mesh.triangle(c, d, f)
    if (radius < 1) mesh.quad(d, a, e, f)
    else {
      const g = point(-0.04, -0.23, h * 0.87, 1.16)
      mesh.triangle(d, a, g)
      mesh.triangle(a, e, g)
      mesh.triangle(e, f, g)
      mesh.triangle(f, d, g)
    }
  }
  for (const side of [-1, 1]) {
    for (let s = random() * 12; s < track.length; s += 9 + random() * 22) {
      if (shoulderFill(s, side, track) < 0.9) continue
      yield
      const palette = s > 1880 && s < 2710 ? slag : sand
      const skew = (random() - 0.5) * 1.8
      const count = 7 + Math.floor(random() * 10)
      for (let i = 0; i < count; i++) {
        const large = i < 4
        const d = large ? 3.2 + random() * 3.8 : 1.55 + random() ** 1.4 * 3.8
        const p = track.sample(s + d * skew + (random() - 0.5) * (large ? 6 : 12), side * (HALF_WIDTH + d))
        if (inBrine(p.x, p.z) || p.y - ground(p.x, p.z) > 1.2) continue
        const edge = road(p.x, p.z)
        if (edge.near?.route || edge.d < 1.32) continue
        const r = large ? 1.06 + random() * 1.41 : 0.23 + random() ** 2 * 0.73
        stone(
          p,
          min(r, edge.d - 0.95),
          p.heading + skew + random() * 1.3,
          palette[Math.floor(random() * palette.length)]
        )
        if (i % 3 === 0) {
          const u = p.x + sin(p.heading) * r
          const v = p.z - cos(p.heading) * r
          if (road(u, v).d > 2.3) plant(u, v, 1.45 + 0.86 * random(), 2)
        }
      }
    }
  }
}

// The second blast throws pale sandstone over the ridge. Traffic sweeps
// the middle clean, leaving a low drift against each launch rail.
export function rampScree(batch, track) {
  const ramp = track.ramps.find(r => r.s === 1284)
  if (!ramp) return
  const start = ramp.s - JUMP.run
  const p = track.sample(start, ramp.x)
  const mesh = batch('earth', p.x, p.z)
  const random = randomSource(281403)
  const tones = [0xffce91, 0x9e6653, 0xffe3b6, 0xdf8a5a, 0xe9bfaa]
  function vertex(x, d, h, tone, light) {
    const q = track.sample(start + d, x)
    return mesh.vertex([q.x, q.y + h, q.z], tone, light, q.x * 0.41, q.z * 0.41)
  }
  for (const side of [-1, 1]) {
    const edge = ramp.x + side * (ramp.width ?? JUMP.half)
    // The windward rail catches a wider fan. Bury the outer edge in
    // the road plane so the margin breaks naturally into the asphalt.
    const windward = side < 0
    const width = windward ? 1.28 : 0.96
    const drift = (x, d, h, k) => vertex(edge + side * x, d, h, 0xecaa79, k)
    let last
    for (let j = 0; j <= 14; j++) {
      const d = (j - 1) * 0.7
      const mass = min(1, (14 - j) * 0.31, j) * (0.51 + 0.52 * random())
      const spread = 0.08 + width * mass * (1 + 0.21 * cos(d * 1.8))
      const row = [
        drift(-0.04, d, mass * 0.031 - 0.006, 0.55),
        drift(spread * 0.24, d, mass * 0.081 - 0.006, 1.78),
        drift(spread, d + random() * 0.12, -0.006, 1.12)
      ]
      if (last) mesh.join(windward ? row : last, windward ? last : row)
      last = row
    }
    // Fines blow around the heel and taper into the first tread.
    // Keep the last guide light and both wheel tracks exposed.
    last = null
    for (let j = 0; j <= 8; j++) {
      const across = width * (j / 8 - 0.25)
      const tip = across > 0.43 ? 0.36 + 1.07 * random() : 0.43
      const reach = 0.32 + 0.48 * random()
      const top = across > 0.33 ? (reach * JUMP.height) / JUMP.run + 0.024 : -0.004
      const thickness = min(1, j * 0.71, (8 - j) * 0.42)
      const row = [
        drift(-across, -tip, -0.005, 0.97),
        drift(-across, -0.17, 0.042 * thickness - 0.006, 1.64),
        drift(-across, 0, 0.064 * thickness - 0.006, 1.16),
        drift(-across, reach, top, 0.91)
      ]
      if (last) mesh.join(windward ? row : last, windward ? last : row)
      last = row
    }
    // Angular chips with a slanted fracture. The larger fragments
    // lie closest to the rail, with smaller pieces scattered downhill.
    for (let j = 0; j < (windward ? 32 : 21); j++) {
      const fine = j % 4 === 0
      const r = fine ? 0.044 + 0.053 * random() : 0.091 + 0.167 * random() ** 1.71
      const offset = fine
        ? -0.44 - 0.62 * random()
        : 1.06 * r + width * random() ** 1.35 * (1.61 - r * 3.9)
      const d = fine ? -0.18 - 1.09 * random() : -0.25 + 7.21 * random() ** 2.43
      const x = edge + side * offset
      const tone = tones[Math.floor(random() * tones.length)]
      const a = random() * PI
      const u = r * cos(a),
        v = r * sin(a)
      const chip = (i, k, h, light) => vertex(x + u * i - v * k, d + v * i + u * k, h, tone, light)
      const h = r * (0.41 + 0.28 * random())
      const a0 = chip(-1, -0.34, -0.013, 0.32)
      const b0 = chip(0.52, -0.76, -0.013, 0.47)
      const c0 = chip(0.92, 0.27, -0.013, 0.51)
      const d0 = chip(-0.45, 0.66, -0.013, 0.35)
      const a1 = chip(-0.42, 0.04, h, 2.68)
      const a2 = chip(0.42, -0.11, h * 0.71, 1.97)
      mesh.triangle(d0, a0, a1)
      mesh.quad(a0, b0, a2, a1)
      mesh.triangle(b0, c0, a2)
      mesh.quad(c0, d0, a1, a2)
    }
  }
}
