import { column } from './caldera-basalt.js'
import { randomSource } from './caldera-materials.js'
const { sin, cos, PI } = Math

// A collapsed passage leaves the driver on a ledge above a pool. The
// open flank is on the driver's right. Look through the two skylights
// to see the spill running down the opposite wall.
function tube({ track, batch, frame }, random) {
  const crust = batch('basalt', -210, 335)
  const near = batch('basalt', -210, 335, false, 261)
  const sheet = batch('current', -202, 347, false, 329)
  const n = 42
  const bore = [
    // Horizontal offset, elevation and section UV of the inside of the tube.
    [-5.76, -7, 0],
    [-5.67, 0.4, 0.96],
    [-5.74, 1.5, 1.19],
    [-5.68, 2.5, 1.35],
    [-5.69, 4.2, 1.54],
    [-5.74, 6.9, 1.87],
    [-5.82, 8.7, 2.13],
    [-5.72, 10.8, 2.46],
    [-4.73, 11.9, 2.6],
    [-3.1, 12.5, 2.86],
    [-1.63, 13.2, 3.05],
    [0.78, 13.6, 3.41],
    [2.3, 13.1, 3.62],
    [3.72, 12.7, 3.83],
    [5.11, 11.87, 4.12],
    [6.22, 10.86, 4.4],
    [7.8, 10.67, 4.71],
    [8.91, 10.1, 4.94]
  ]
  let last
  const channel = []
  for (let i = 0; i <= n; i++) {
    const s = 2011 + i * 1.57
    const at = frame(track.sample(s, 0, 3))
    const fade = sin((i * PI) / n)
    const axis = sin(i * 0.73) + 0.61 * cos(i * 0.51)
    const p = 1.21 * fade + 0.6 * axis
    const start = i === 0,
      end = i === n
    const inside = [],
      outside = []
    const wall = [
      [-6.62 - fade * 2.7, -8],
      [-6.79 - fade * 2.6, 0.22],
      [-6.73 - fade * 2.6, 1.68],
      [-6.95 - fade * 2.58, 3.25],
      [-6.81 - fade * 2.78, 5.71],
      [-6.94 - fade * 2.49, 7.5],
      [-6.77 - fade * 2.46, 10.9],
      [-6.79 - fade * 2.96, 13.41],
      [-6.05 - fade * 3.86, 17.44 + p],
      [-4.51 - fade * 2.92, 19.7 + p * 2],
      [-1.86, 21.04 + p],
      [0.74, 21.24 + p * 1.5],
      [4.8, 22.05 + p],
      [7.3, 21.7 + p * 1.67],
      [9.07, 21.04 + p * 1.9],
      [11.42, 19.2 + p],
      [12.3, 14.3 + p],
      [12.34, 10.99 + p]
    ]
    const inner = [],
      outer = []
    for (let j = 0; j < bore.length; j++) {
      const [x, y, u] = bore[j]
      const [rx, ry] = wall[j]
      const ripple = sin(0.83 * i + 0.52 * j) + cos(0.47 * i + 0.74 * j) + random() - 0.5
      const dx = (x < -5 ? 0.125 : 0.22) * ripple
      const dy = (y > 9 ? 0.24 : 0.66) * ripple
      const skin = at(x + dx, y + dy)
      const bank = at(rx + (j < 8 ? 0.071 : 0.29) * ripple, ry + 0.39 * ripple)
      const orange = y < 6 && y > 1 && x < 0 && cos(0.26 * i + 0.65 * j) > -0.31
      const occluded = 0.28 + 0.72 * (1 - fade)
      const fill = orange ? 1.14 : 0.74
      const shade = fill * (0.81 + 0.4 * random()) * (1.92 + occluded * 1.51 + 0.64 * ripple)
      const tone = orange ? 0xff7e35 : y > 9 ? 0x9d949d : 0xab94a7
      const run = (s - 2000) / 9
      inside.push(crust.vertex(skin, tone, shade, u, run))
      outside.push(crust.vertex(bank, ry > 18 ? 0xe4d4b8 : 0xb9a5a7, 1.76 + random() * 1.61, u, run))
      inner.push(skin)
      outer.push(bank)
      // Roll the end walls between inner and outer lips. Uneven lengths
      // and a row of chipped noses prevent a perfectly planar portal.
      if ((start || end) && j) {
        const prev = bore[j - 1]
        const p = (a, b) => [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5]
        const face = (A, B, C, D, lower, higher, weight) => {
          crust.face([A, B, C, D], 0xe5cdb4, weight, [prev[2], lower, u, lower, u, higher, prev[2], higher])
        }
        const a = inner[j - 1],
          b = inner[j],
          c = outer[j - 1],
          d = outer[j]
        const tip = k => {
          const q = p(inner[k], outer[k]),
            thrust = at(0, 0, (end ? 1 : -1) * (1.19 + 0.76 * sin(k * 0.9 + i)))
          return [q[0] + thrust[0] - at(0, 0)[0], q[1] + 0.49 * cos(k + i), q[2] + thrust[2] - at(0, 0)[2]]
        }
        const A = tip(j - 1),
          B = tip(j)
        face(a, b, B, A, 0, 0.57, 1.59)
        face(A, B, d, c, 0.57, 1.25, 2.53)
      }
    }
    if (last) {
      crust.join(inside, last.inside)
      crust.join(last.outer, outside)
      const stitch = (k, shade) =>
        crust.face([last.inner[k], inner[k], outer[k], last.outerPoints[k]], 0xb6957d, shade)
      stitch(0, 0.47)
      stitch(bore.length - 1, 1.69)
    }
    channel.push({ at, inner })
    last = { inside, outer: outside, inner, outerPoints: outer }
  }

  // A thin plate wedges open between the two ends of a crack. Emit only
  // inside the recess. The chipped lips and buried tips taper the glow
  // around the perimeter, leaving intervals of unbroken basalt.
  const edgeLight = batch('glow', -211, 339)
  const lining = batch('incandescent', -209, 332, false, 172)
  const fissures = [
    [1, 6, 1.4, 2.61],
    [5, 10, 2.6, 1.5],
    [6, 9, 2.27, 3.25],
    [11, 14, 2.12, 1.35],
    [14, 18, 1.44, 2.92],
    [17, 18, 2.7, 3.54],
    [17, 22, 2.53, 1.04],
    [21, 22, 1.32, 1.8],
    [25, 30, 1.44, 3.34],
    [27, 32, 2.3, 1.92],
    [30, 34, 3.5, 1.73],
    [36, 41, 1.21, 2.36]
  ]
  for (const [start, end, lower, upper] of fissures) {
    let seam
    const width = 0.09 + random() * 0.19
    for (let j = 0; j <= (end - start) * 3; j++) {
      const t = j / ((end - start) * 3),
        q = start + j / 3
      const i = Math.floor(q)
      const wiggle = 0.35 * sin(j * 1.82 + i) + 0.39 * (random() - 0.5)
      const level = lower + (upper - lower) * t + wiggle
      const h = Math.floor(level)
      const depth = 0.08 + 0.12 * random()
      const half = width * (0.48 + 0.62 * random()) * sin(PI * t)
      // Interpolate along the real deformed section between columns.
      const at = (k, index) => {
        const a = channel[k].inner[h],
          b = channel[k].inner[h + 1]
        return a[index] + (b[index] - a[index]) * (level - h)
      }
      const p = [0, 1, 2].map(index => at(i, index) + (at(i + 1, index) - at(i, index)) * (q - i))
      const axis = channel[i].at(1, 0),
        base = channel[i].at(0, 0)
      const vertex = (extension, lift) =>
        p.map((n, k) => n + extension * (axis[k] - base[k]) + (k === 1 ? lift : 0))
      const row = [
        vertex(-0.12, half + 0.24),
        vertex(depth + 0.22, half + 0.116),
        vertex(depth + 0.05, half),
        vertex(depth + 0.04, -half),
        vertex(depth + 0.25, -half - 0.092),
        vertex(-0.15, -half - 0.21)
      ]
      if (seam) {
        for (let k = 0; k < 5; k++) {
          const patch = [seam[k], seam[k + 1], row[k + 1], row[k]]
          const uv = patch.flatMap((p, j) => [(q + (j < 2 ? -0.33 : 0)) * 0.24, p[1] * 0.16])
          if (k === 2) lining.face(patch, 0xff5721, 1.53, uv)
          else if (k % 2) sheet.face(patch, 0xd2471d, 0.83, uv)
          else near.face(patch, k === 0 ? 0xb44624 : 0xad806d, k === 0 ? 1.26 : 1.65, uv)
        }
      }
      seam = row
    }
  }
  // Warm bounce on the road and rails. Keep the glow attached to the
  // pitched surface, and use the same soft footprint as the mine lamps.
  for (const [s, side, length, power] of [
    [2017, -1, 10, 0.34],
    [2022, 1, 13, 0.15],
    [2030, -1, 8, 0.22],
    [2039, -1, 12, 0.32],
    [2050, 1, 16, 0.47],
    [2056, -1, 14, 0.33],
    [2071, -1, 8, 0.2]
  ]) {
    let last
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      const sample = frame(track.sample(s + (t - 0.5) * length, 0, 3))
      const row = []
      for (let j = 0; j <= 4; j++) {
        const x = j / 4
        row.push(edgeLight.vertex(sample(side * x * 3.07, 0.021), 0xff5b24, power, 0.011 + 0.437 * x, t))
      }
      if (last) edgeLight.join(last, row)
      last = row
    }
  }
  // Broken ribs support the daylight side and a lower bench of cooled
  // clinker follows the left shoulder. Keep the outermost columns clear
  // of the camera where it moves to the outside of the hairpin.
  for (const [s0, s1, radius] of [
    [2009, 2019, 2.32],
    [2034, 2044, 2.38],
    [2065, 2079, 2.47]
  ]) {
    for (let i = s0; i <= s1; i += 1.6) {
      const p = track.sample(i, 8.98 + 0.89 * sin(0.63 * i), 3)
      column(
        crust,
        random,
        p.x,
        p.z,
        p.y - 5.2,
        p.y + 13.7 + 1.56 * sin(i * 0.51),
        radius * (0.84 + random() * 0.26),
        0.14,
        p.heading,
        true,
        true
      )
      const q = track.sample(i, 7 + random() * 0.51, 3)
      column(near, random, q.x, q.z, q.y - 5.1, q.y + 2.3 + 8 * random(), 1.23, 0.21, q.heading, true, true)
    }
  }
  for (let i = 2013; i < 2075; i += 1.28) {
    const p = track.sample(i, -5.74, 3)
    const height = random() < 0.33 ? 1.6 + 0.49 * random() : 0.29 + random()
    column(
      near,
      random,
      p.x,
      p.z,
      p.y - 6,
      p.y + height,
      0.64 + 0.22 * random(),
      0.094,
      p.heading,
      false,
      false
    )
  }
  // A fine drip leaps over the exposed face and pools by the right bank.
  for (const [station, width] of [
    [2023, 0.29],
    [2051, 2.29],
    [2053.84, 0.46],
    [2055.2, 0.36]
  ]) {
    const at = frame(track.sample(station, 0, 3))
    let last
    for (const [j, x, y, d] of [
      [0, 9.3, 21.17, 1.41],
      [1, 12.42, 19, 0.97],
      [2, 12.94, 14, 0.89],
      [3, 13.34, 9, 0.81],
      [4, 13.6, 4, 0.64],
      [5, 13.7, -1, 0.81],
      [6, 14.52, -3, 1.74],
      [7, 17.15, -5, 2.07]
    ]) {
      const row = []
      for (let i = 0; i <= 5; i++) {
        const p = at(x + 0.38 * cos(i * 3 + 0.26 * j), y, (i / 5 - 0.5) * width * d)
        row.push(sheet.vertex(p, 0xff6021, 0.68, 0.53 + i * 0.043, y * 0.075))
      }
      if (last) sheet.join(last, row)
      last = row
    }
  }
}

export function firebreak(context) {
  const random = randomSource(50891)
  tube(context, random)
}
