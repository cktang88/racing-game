import { randomSource } from './caldera-materials.js'
const { sin, cos, min, max, ceil, hypot, PI, abs } = Math
const tau = 2 * PI

// The dike below Firebreak, the large lake spatter cone and the higher
// hanging valley have distinct silhouettes. A flow runs down a notch
// in each cone. Radii and section heights are in metres.
const outcrops = [
  // centre x,z, foot, lip, radii, cascade azimuths, overspill
  [
    -238,
    125,
    25,
    76,
    33,
    37,
    [
      [1.82, 16, 0.85],
      [0.15, 7.2, 0.38],
      [4.25, 9, 0.54]
    ],
    29.3
  ],
  [
    -190,
    253,
    -3,
    64,
    48,
    33,
    [
      [1.62, 11, 0.88],
      [-0.84, 9, 0.44]
    ],
    8.4
  ],
  [
    -410,
    22,
    5,
    97,
    89,
    59,
    [
      [0.91, 8.54, 0.88],
      [0.79, 5, 0.78],
      [0.36, 5, 0.73]
    ],
    32.1
  ]
]

function ridge({ batch }, [cx, cz, bottom, rim, rx, rz, falls, level], random) {
  const bank = batch('basalt', cx, cz),
    melt = batch('incandescent', cx, cz)
  const current = batch('current', cx, cz)
  const height = rim - bottom
  const phase = random() * tau
  // Radius, height, shadow, exposed bed tint. A small throat folds
  // inwards at the rim and cuts down to the lava level inside the vent.
  const rings = [
    [1.26, 0, 0.28, 0xae8283],
    [1, 0.28, 0.94, 0xa89196],
    [0.89, 0.36, 1, 0xa49da7],
    [0.86, 0.39, 0.61, 0x654750],
    [0.83, 0.53, 0.92, 0xa0948a],
    [0.82, 0.66, 0.84, 0xa99d97],
    [0.75, 0.69, 0.48, 0x746470],
    [0.73, 0.73, 0.81, 0xb2a8b6],
    [0.68, 0.84, 0.95, 0xbcabab],
    [0.6, 0.91, 0.62, 0x7e6c6b],
    [0.54, 1, 1, 0xc7a8a0],
    [0.42, 0.997, 1.13, 0xd9ac81],
    [0.36, 0.94, 0.82, 0xfe7840],
    [0.27, 0.905, 0.58, 0xea3d18]
  ]
  const ellipse = (angle, w) => {
    const shape = cos(angle * 5 + phase) * 0.066 + sin(angle * 11 - phase) * 0.044 + cos(angle * 29) * 0.018
    return [cos(angle) * rx * (w + shape), sin(angle) * rz * (w + shape)]
  }
  function point(angle, index) {
    const [w, h] = rings[index]
    const amplitude = (cx < -350 ? 0.027 : 0.036) + (cx < -350 ? 0.05 : 0.14) * max(0, h - 0.7)
    let cut = 0
    for (const [a, width] of falls) {
      const span = width / (max(rx, rz) * 0.65)
      cut = max(cut, max(0, 1 - (2 * (1 - cos(angle - a))) / (span * span)))
    }
    const vein = 0.49 * cos(angle * 5 + phase) + 0.37 * sin(angle * 13 - phase) + 0.14 * cos(23 * angle - 0.7)
    const relief =
      0.036 * sin(angle * 12 + index * 0.95 + phase) +
      0.015 * cos(37 * angle + index * 0.28) +
      0.038 * sin(7 * angle + phase)
    const [dx, dz] = ellipse(angle, w + relief - 0.023 * cut)
    const y = bottom + height * (h + amplitude * vein - 0.056 * cut + 0.016 * sin(phase + h * 3 + angle * 8))
    return [cx + dx, y, cz + dz]
  }
  const n = 105
  const wraps = Math.round((tau * max(rx, rz) * 0.81) / 9)
  let last
  for (let j = 0; j < rings.length; j++) {
    const row = []
    const [, height, shade, tint] = rings[j]
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      const p = point(a, j)
      const seam = sin(a * 17 + phase) + 0.83 * cos(a * 23 - phase) + 0.17 * sin(a * 41 + j * 0.7)
      const light = shade * (seam < -0.92 ? 0.38 : 1) * (0.72 + 0.52 * random()) * 2.36
      const mineral = seam > 1.23 && height < 0.88 ? 0xe3d1bf : tint
      const v = p[1] / 9 + 0.13 * j
      row.push(bank.vertex(p, mineral, light, (i * wraps) / n, v))
    }
    row.push(bank.repeat(row[0], wraps, bank.uvs[row[0] * 2 + 1]))
    if (last) bank.join(row, last)
    last = row
  }
  const core = melt.vertex([cx, rim - 1.5, cz], 0xef7334, 0.86, cx * 0.06, cz * 0.06)
  let prev
  for (let i = 0; i <= n; i++) {
    const p = point((tau * i) / n, rings.length - 1)
    const q = melt.vertex(p, 0xff4c22, 0.76, p[0] * 0.06, p[2] * 0.06)
    if (i) melt.triangle(prev, q, core)
    prev = q
  }

  // The notch and the spill share a wall profile. Offset the actual
  // sheet just enough to follow chutes and bridge vertical breaks.
  for (const [a, width, speed] of falls) {
    const slices = max(12, ceil(width * 1.46))
    const span = width / (max(rx, rz) * 0.74)
    const offset = random()
    let last,
      travel = 0,
      previous
    function strip(levels, extend, bias, reach) {
      const row = []
      const lip = point(a, levels)
      lip[0] += cos(a) * extend
      lip[1] = reach ?? lip[1] + bias
      lip[2] += sin(a) * extend
      if (previous) travel += hypot(lip[0] - previous[0], lip[1] - previous[1], lip[2] - previous[2])
      previous = lip
      for (let i = 0; i <= slices; i++) {
        const u = i / slices
        const angle =
          a + span * (u - 0.5) * (1 + 0.11 * sin(levels * 0.71 + phase)) + 0.028 * sin(levels * 0.72)
        const p = point(angle, levels)
        const distance =
          extend + (1.07 * cos(24 * u + levels * 0.47) + 0.24 * random()) * (1 - abs(2 * u - 1) ** 3)
        p[0] += cos(angle) * distance
        p[2] += sin(angle) * distance
        p[1] += bias
        if (reach) p[1] = reach + 0.17 * sin(8 * u)
        const glow = (0.76 + 0.28 * cos(u * 12 + 1.23) + 0.39 * random()) * min(1, 8 * u, 8 - 8 * u)
        row.push(
          current.vertex(
            p,
            0xff6331,
            glow,
            offset + u * max(0.38, width * 0.091),
            -travel / (15 * speed) + 0.049 * sin(13 * u + phase)
          )
        )
      }
      if (last) current.join(last, row)
      last = row
    }
    for (let j = rings.length - 1; j >= 1; j--) {
      if (point(a, j)[1] < level + 1.1) break
      strip(j, j > 9 ? 0.51 : 1.83, j > 9 ? 0.97 : 0.81)
    }
    strip(1, 2.38, 0.8, level + 0.34)
    strip(1, 7, 0.1, level - 0.75)
  }
}

export function* lava(context) {
  const random = randomSource(12517)
  for (const cone of outcrops) {
    ridge(context, cone, random)
    yield
  }
}
