import { randomSource } from './caldera-materials.js'

const { PI, sin, cos } = Math
const slate = 0x1c2530,
  dark = 0x273639,
  steel = 0x6d766f,
  rust = 0x983725,
  ember = 0xde561d,
  cream = 0xfff4d8,
  yellow = 0xe99c1f,
  ochre = 0x9e622e,
  enamel = 0x1d787d

// The buckets cut into the toe of a stockpile. The control house, cables
// and the delivery belt belong to the fixed boom. Only the cutting head
// turns, with its own spin axis through the journal on the end of the arm.
const turntable = { x: 67, y: 12.12, z: 255, heading: 0.55 }
const reach = 24.6,
  lift = 11.7,
  radius = 6.4

export function cuttingHead(frame) {
  return frame(turntable)(reach, lift, 0)
}

function buckets(wheel, beam) {
  const point = (a, r, d) => [r * cos(a), r * sin(a), -d]
  const step = (2 * PI) / 11
  // A pair of continuous rolled flanges carries the bolted scoops.
  for (const sign of [-1, 1]) {
    let prev
    for (const [r, d, tone, light] of [
      [5.07, 0.95, dark, 0.57],
      [4.84, 0.95, slate, 0.6],
      [4.84, 1.19, ochre, 0.81],
      [4.93, 1.19, cream, 1],
      [4.98, 1.07, yellow, 1.1],
      [5.44, 1.07, ember, 0.87],
      [5.48, 1.21, rust, 0.82],
      [5.74, 1.21, ember, 1.1],
      [5.74, 0, dark, 0.48]
    ]) {
      const row = []
      for (let j = 0; j < 44; j++) {
        const t = step * j * 0.25
        row.push(wheel.vertex(point(t, r, sign * d), tone, light, j / 4, (r + d) * 0.21))
      }
      row.push(wheel.repeat(row[0], 11, (r + d) * 0.21))
      if (prev) wheel.join(prev, row)
      prev = row
    }
    for (let j = 0; j < 11; j++) {
      const a = j * step
      beam(
        wheel,
        point(a - 0.17, 0.56, sign * 0.5),
        point(a, 5.02, sign * 0.92),
        0.27,
        0.33,
        j === 0 ? cream : ember
      )
      if (sign === 1) {
        beam(wheel, point(a, 0.54, 0.68), point(a + 0.32, 5.02, 0.71), 0.12, 0.19, rust)
        beam(wheel, point(a, 5.21, 1.1), point(a, 5.21, 1.24), 0.2, 0.18, steel)
      }
    }
  }
  for (let j = 0; j < 11; j++) {
    const a = j * step
    const path = [
      [a - 0.22, 5.6],
      [a - 0.16, radius],
      [a, radius + 0.56],
      [a + 0.2, radius + 0.42],
      [a + 0.28, radius + 0.29]
    ]
    let last
    for (const [angle, r] of path) {
      const row = [-1.29, 1.29].map(z => point(angle, r, z))
      if (last) wheel.face([...last, row[1], row[0]], r > radius ? rust : dark, r > radius ? 1 : 0.61)
      last = row
    }
    for (const sign of [-1, 1]) {
      const d = sign * 1.29
      const edge = path.map(([t, r]) => point(t, r, d))
      edge.push(point(a + 0.09, radius - 0.82, d))
      wheel.face(edge, ember, [0.57, 0.82, 0.99, 1, 1.3, 0.72])
      beam(wheel, edge[2], edge[4], 0.18, 0.17, yellow)
    }
    for (const d of [-1.02, -0.34, 0.34, 1.02])
      beam(wheel, point(a + 0.19, radius + 0.4, d), point(a + 0.33, radius + 0.25, d), 0.21, 0.23, steel)
  }
  // Two annular castings bolt to the axle. Their lip is visible beyond
  // the raised spreader arm from both the ramp and the far crest.
  for (const sign of [-1, 1]) {
    let last
    for (const [r, d, tone] of [
      [1.14, 0, rust],
      [1.14, 0.95, ember],
      [0.81, 1.28, ochre],
      [0.68, 1.28, dark],
      [0.6, 1.7, steel],
      [0.01, 1.71, slate]
    ]) {
      const row = []
      for (let j = 0; j <= 20; j++)
        row.push(wheel.vertex(point(j * PI * 0.1, r, d * sign), tone, 1, j / 10, d / 4))
      if (last) wheel.join(last, row)
      last = row
    }
  }
}

// Rounded salt piles wind-scoured at the shoulder. Radial slip lines
// broaden towards the foot and terminate at a discoloured damp apron.
function stockpile(mesh, x, z, w, d, h, seed) {
  const random = randomSource(seed)
  const count = 42,
    rings = []
  const phi = random() * PI
  for (let i = 0; i < count; i++) {
    const a = (2 * PI * (i + random() * 0.52)) / count
    const slip = sin(4 * a + phi) * 0.053 + 0.057 * sin(7 * a) + random() * 0.051
    rings.push({ a, slip, shade: random() * 0.28 + 0.8 })
  }
  let previous
  for (const [r, y, c, light] of [
    [1.19, -0.53, 0x9a6b5a, 0.8],
    [1, 0, 0xffe5bb, 1.32],
    [0.95, 0.03, 0xffefca, 1.61],
    [0.82, 0.14, 0xfff8de, 2.41],
    [0.71, 0.26, 0xf5f8fa, 2.04],
    [0.29, 0.79, 0xf4f7fa, 2.32],
    [0.16, 0.93, 0xfff8e7, 2.45],
    [0.08, 0.99, 0xffffff, 2.5],
    [0, 1, 0xfff9ee, 2.32]
  ]) {
    const row = []
    for (const { a, slip, shade } of rings) {
      const q = r * (1 + slip + 0.03 * sin(a * 3 + y * 6) - 0.014 * random())
      const u = x + cos(a) * q * w + (1 - r) * w * 0.11
      const v = z + sin(a) * q * d
      row.push(
        mesh.vertex(
          [u, turntable.y + h * y + 0.69 * q * (random() - 0.5), v],
          c,
          light * shade,
          u * 0.2,
          v * 0.16 + y * 1.13
        )
      )
    }
    row.push(row[0])
    if (previous) mesh.join(previous, row)
    previous = row
  }
}

export function reclaimer({ frame, batch, head, drums }, beam, turnedShell, plate) {
  const f = frame(turntable)
  const weld = batch('hardware', 71, 250)
  const painted = batch('print', 71, 250)
  const lamps = batch('bulbs', 71, 250)
  const yard = batch('earth', 71, 250)
  const bar = (a, b, w, h, c) => beam(weld, f(...a), f(...b), w, h, c)
  const tube = (a, b, w, c) => bar(a, b, w, w, c)

  // The turntable and the two sets of tracks are self-supporting.
  for (const sign of [-1, 1]) {
    const v = sign * 3.5
    bar([-8, -1, v], [8, -1, v], 2.75, 3.18, steel)
    bar([-8, 0.57, v], [8, 0.57, v], 2.94, 0.58, slate)
    bar([-8, 2.32, v], [8, 2.32, v], 2.94, 0.46, dark)
    for (let j = 0; j <= 7; j++)
      bar([-8.1 + 2.01 * j, 1.46, v], [-6.2 + 2.01 * j, 1.46, v], 2.8, 1.2, j % 3 ? rust : ochre)
    bar([-8, 2.72, v], [8, 2.72, v], 2.74, 0.58, yellow)
  }
  turnedShell(weld, f, 0, 0, [
    [1.42, 4.4, steel],
    [3.05, 5.7, dark],
    [3.22, 5.7, cream],
    [3.53, 5.7, yellow],
    [3.81, 5.41, rust],
    [4.41, 5.41, dark],
    [4.94, 6.4, steel]
  ])
  bar([-8.5, 5.12], [6.1, 5.12], 11.8, 0.71, slate)
  bar([-8.45, 5.59], [6, 5.59], 11.76, 0.27, cream)
  bar([-8.2, 7.35], [-2.1, 7.35], 9.14, 3.31, enamel)
  bar([-8.35, 9.02], [-2.11, 9.02], 9.46, 0.37, slate)
  bar([-1.66, 7.72], [2.34, 7.72], 4.42, 4.3, dark)
  // Twin A frames carry a stayed boom, a discharge chute, and ballast.
  for (const sign of [-1, 1]) {
    const z = sign * 2.8
    bar([-6.8, 5.64, z], [0, 24.5, z * 0.72], 0.7, 0.95, cream)
    bar([4.6, 5.66, z], [0, 24.5, z * 0.72], 0.63, 0.82, enamel)
    for (let i = 0; i < 5; i++) {
      const a = 5.8 + i * 3.55,
        b = a + 3.55
      tube(
        [i % 2 ? -6.8 * (1 - i / 5) : 4.6 * (1 - i / 5), a, z * (1 - 0.053 * i)],
        [i % 2 ? 4.6 * (1 - (i + 1) / 5) : -6.8 * (1 - (i + 1) / 5), b, z * (1 - 0.053 * (i + 1))],
        0.24,
        steel
      )
    }
    for (const [x, y] of [
      [19.4, 14.8],
      [8.3, 14.5],
      [-17.9, 18.5]
    ]) {
      tube([0, 23.6, z * 0.7], [x, y, z * 0.86], 0.19, dark)
      tube([-0.48, 23.6, z * 0.7], [x - 0.81, y, z * 0.86], 0.11, steel)
    }
    bar([-18.7, 17, z], [0, 10.72, z], 0.65, 0.79, enamel)
    bar([-18.7, 18.68, z], [0, 14.51, z], 0.53, 0.49, steel)
    for (let j = 0; j < 8; j++) {
      const a = -18.7 + j * 2.34,
        b = a + 2.34
      const y = i => (i % 2 ? 18.68 - 0.52 * i : 17 - 0.78 * i)
      tube([a, y(j), z], [b, y(j + 1), z], 0.27, ochre)
    }
  }
  bar([-2.3, 24.1], [1.36, 24.1], 5.68, 0.58, slate)
  bar([-1.75, 24.5], [1, 24.5], 5.5, 0.46, yellow)
  bar([-19.6, 16.9], [-15.24, 16.9], 6.35, 4.42, dark)
  for (const y of [15.1, 15.8, 16.5]) bar([-19.61, y], [-15.3, y], 6.52, 0.15, steel)
  bar([-19.64, 19.24], [-15.21, 19.24], 6.7, 0.38, yellow)
  plate(painted, (x, y, z) => f(-x, y, -z), 3, 17.45, 17.56, -3.23, 4.05, 1.09)
  // Box truss for the intake belt. Three yellow rails and a small
  // ladder convey its scale when silhouetted against the open sky.
  for (const sign of [-1, 1]) {
    const z = sign * 2.22
    bar([-0.5, 10.63, z], [reach, lift, z], 0.66, 0.7, cream)
    bar([-0.5, 14.12, z], [21.3, 14.94, z], 0.49, 0.49, enamel)
    bar([21.3, 14.94, z], [reach, lift, z], 0.53, 0.59, steel)
    for (let j = 0; j < 10; j++) {
      const u = j * 2.11
      const y = i => 11 + i * 0.087 + (i % 2 ? 3.09 : 0)
      tube([u, y(j), z], [u + 2.11, y(j + 1), z], 0.32, j % 2 ? dark : steel)
    }
    for (let i = 0; i <= 6; i++)
      tube([i * 3.47, 11.05 + i * 0.15, z * 1.25], [i * 3.47, 12.34 + i * 0.15, z * 1.25], 0.095, ochre)
    for (const h of [11.72, 12.35]) tube([0, h, z * 1.25], [21, h + 0.92, z * 1.25], 0.085, yellow)
    bar([-0.4, 10.95, z * 1.16], [21.49, 11.86, z * 1.16], 1.18, 0.18, steel)
  }
  bar([-0.76, 11.28], [18.41, 12.02], 3.42, 0.57, rust)
  bar([-0.81, 11.64], [18.29, 12.43], 3.38, 0.26, slate)
  bar([reach, lift, -2.7], [reach, lift, 2.7], 1.37, 1.44, steel)
  for (const z of [-2.82, 2.82]) bar([reach, lift, z - 0.2], [reach, lift, z + 0.2], 0.78, 0.82, yellow)
  // The control cab is slung under the belt on the track side.
  bar([11.27, 10.67, 2.58], [17.43, 10.94, 2.58], 5.55, 0.4, dark)
  bar([11.18, 10.35, 3.61], [17.49, 10.35, 3.61], 3.46, 0.22, cream)
  bar([11.42, 8.92, 3.55], [17.16, 8.92, 3.55], 3.19, 2.72, 0x214555)
  bar([11.14, 7.42, 3.59], [17.38, 7.42, 3.59], 3.37, 0.57, cream)
  for (let i = 0; i < 5; i++)
    tube([11.43 + i * 1.43, 7.39, 5.2], [11.43 + i * 1.43, 10.45, 5.2], 0.15, yellow)
  for (const x of [11.44, 17.18]) tube([x, 7.48, 2], [x, 10.34, 2], 0.18, cream)
  for (const x of [11.89, 16.91])
    beam(lamps, f(x - 0.28, 10.07, 5.21), f(x + 0.28, 10.07, 5.21), 0.27, 0.17, 0xffd681)
  plate(painted, (x, y, z) => f(-x, y, -z), 1, 5.18, 7.6, -4.64, 5.68, 1.57)
  for (const [a, b, h, z] of [
    [-8, 6, 5.71, 5.83],
    [-2.13, 1.17, 24.55, 2.61]
  ]) {
    for (let i = a; i < b; i += 1.35) tube([i, h, z], [i, h + 1.14, z], 0.071, ochre)
    for (const off of [0.62, 1.13]) tube([a, h + off, z], [b, h + off, z], 0.082, yellow)
  }
  for (const z of [4.78, 5.57]) {
    tube([5.8, 5.64, z], [-1.1, 10.86, z], 0.19, steel)
    tube([5.8, 6.84, z], [-1.1, 12.06, z], 0.1, yellow)
  }
  for (let j = 0; j <= 11; j++) {
    const u = 5.8 - 0.623 * j,
      h = 5.64 + 0.47 * j
    bar([u - 0.28, h, 5.17], [u + 0.28, h, 5.17], 0.95, 0.13, dark)
    if (j % 2 === 0) tube([u, h, 5.6], [u, h + 1.2, 5.6], 0.068, yellow)
  }
  tube([-1, 24.55, 1.1], [-1, 27.03, 1.1], 0.19, slate)
  beam(lamps, f(-1, 26.98, 1.1), f(-1, 27.48, 1.1), 0.46, 0.43, 0xff712a)
  head.position.set(...cuttingHead(frame))
  head.rotation.set(0, -turntable.heading, 0, 'YXZ')
  buckets(drums, beam)
  stockpile(yard, 108, 267, 24, 24, 15.3, 324)
  stockpile(yard, 96, 275, 14, 21, 11.1, 725)
  stockpile(yard, 139, 284, 21, 12, 12.5, 10862)
}
