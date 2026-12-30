import { randomSource } from './caldera-materials.js'
const { sin, cos, PI, max, min } = Math

// Organ pipes form when thick lava cools from two surfaces at once.
// Each cluster leans in a common direction, with broken hexagonal crowns,
// dark seams down the arrises and lateral cracks a few metres apart.
export function column(mesh, random, x, z, bottom, top, radius, tilt, azimuth, hot, close) {
  const height = top - bottom
  const shift = radius * tilt
  const n = close ? 6 : 5
  const corners = []
  const phase = azimuth + random() * 0.136
  const hue = random() < 0.21 ? 0xc4b8b7 : random() < 0.5 ? 0xbab4c7 : 0x978e98
  const exposure = 1.43 + 1.69 * random()
  for (let i = 0; i < n; i++) {
    const angle = phase + i * ((2 * PI) / n)
    const r = radius * (0.9 + random() * 0.16)
    corners.push([r * cos(angle), r * sin(angle), 0.25 + random() * 0.71])
  }
  const bands = close
    ? [
        [bottom, 1.08, 0.32],
        [top - height * 0.58, 1.01, 0.82],
        [top - height * 0.56, 0.975, 0.48],
        [top - height * 0.55, 1.02, 0.99],
        [top - radius * 0.26, 0.98, 0.9],
        [top - radius * 0.081, 0.94, 1.02],
        [top, 0.78, 1.38]
      ]
    : [
        [bottom, 1.1, 0.31],
        [top - radius * 0.26, 0.98, 0.94],
        [top, 0.79, 1.21]
      ]
  const wraps = max(1, Math.round(radius * 0.84))
  const peak = []
  let last
  for (let j = 0; j < bands.length; j++) {
    const [level, r, light] = bands[j]
    const f = (level - bottom) / height
    const row = []
    for (let i = 0; i < n; i++) {
      const [dx, dz, t] = corners[i]
      const px = x + r * dx + shift * f * cos(azimuth),
        pz = z + r * dz + shift * f * sin(azimuth)
      const y = level + (t - 0.6) * radius * f * (0.77 + 0.06 * cos(j))
      const cap = j === bands.length - 1
      const color = cap ? 0xd8c8bc : hot && f < 0.47 ? 0xe77247 : hue
      const shade = exposure * light * (0.62 + 0.43 * t)
      const point = [px, y, pz]
      row.push(mesh.vertex(point, color, shade, (i * wraps) / n, y / 7))
      // Keep the fan anchored on its original corner and wind the rim
      // upwards so a driver above the pipes can still see every crown.
      if (cap) peak[i ? n - i : 0] = point
    }
    row.push(mesh.repeat(row[0], wraps, mesh.uvs[2 * row[0] + 1]))
    if (last) mesh.join(row, last)
    last = row
  }
  // The broken ends catch far more skylight than the dark vertical joints.
  mesh.face(
    peak,
    0xf4dfbe,
    exposure * 1.38,
    peak.flatMap(([u, , v]) => [u / 6, v / 6])
  )
}

const walls = [
  // Cluster centre, angle, count, joint radius, relative base and crest,
  // curvature, graded away from the spillways.
  [-277, 356, 0.46, 10, 4.85, -7, 17, 0.66],
  [-319, 331, 0.92, 8, 6.4, -11, 28, 0.28],
  [-324, 237, 1.27, 9, 3.87, -8, 19, -0.53],
  [-376, 195, -0.69, 11, 3.62, -6, 9, 0.8],
  [-384, 81, 0.41, 9, 3.6, -7, 12, -0.67],
  [-368, 36, -0.49, 8, 3.7, -6, 23, 0.42],
  [-330, 11, -0.37, 11, 3.8, -12, 31, 0.51],
  [-258, 26, 0.13, 10, 2.65, -5, 19, -0.44],
  [-222, 14, -0.22, 9, 2.65, -4, 13, 0.21],
  [-121, 296, 0.62, 8, 2.38, -6, 6, 0.41],
  [-157, 294, 0.33, 11, 1.97, -3, 14, 0.32],
  [-181, 224, 0.54, 9, 2.87, -9, 18, 0.52],
  [-268, 106, 1.35, 9, 3.88, -7, 21, 0.51],
  [-226, 96, 0.87, 9, 3.39, -8, 17, -0.4],
  [-202, 137, 1.11, 8, 2.92, -8, 16, 0.25],
  [-248, 270, 1.66, 10, 2.05, -5, 19, -0.42],
  [-293, 292, 1.47, 8, 2.35, -5, 21, 0.16]
]

function formation(context, params, random) {
  const { batch, ground, road } = context
  const [cx, cz, a, count, r, base, rise, bend] = params
  const bank = batch('basalt', cx, cz)
  const hot = cz < 221 && cx > -275
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < count - j; i++) {
      const t = (i + 0.47 * j) / (count - 1) - 0.5
      const u = t * r * 1.62 * count
      const v = 4 * bend * t * t * r * count * 0.28 + (j - 0.5) * r * 1.3 + random() * r * 0.28
      let x = cx + u * cos(a) - v * sin(a),
        z = cz + u * sin(a) + v * cos(a)
      const d = road(x, z).d
      const radius = min(r * (1.08 + random() * 0.24), (d - 0.24) * 0.61)
      if (radius < 0.42 * r) continue
      const y = ground(x, z)
      const weight = (0.46 + 0.54 * sin((t + 0.5) * PI)) * (1.11 - 0.39 * j)
      const h = max(1.5 * radius, rise * weight * (0.79 + random() * 0.39))
      const top = y + h
      column(
        bank,
        random,
        x,
        z,
        y + base,
        top,
        radius,
        0.22 * (0.48 * sin(a) + random() - 0.49),
        a,
        hot,
        d < 30
      )
    }
  }
}

export function basalt(context) {
  const rand = randomSource(681239)
  for (const data of walls) formation(context, data, rand)
}
