import { frame, mix, tau, MID } from './lido-batch.js'

const { cos, sin, PI, hypot, atan2 } = Math
const red = 0xe32213,
  amber = 0xffb61e,
  white = 0xfff5de
const iron = 0x323943,
  steel = 0x707d87,
  window = 0x143b4c,
  bronze = 0xaa5025
const bottom = [496.8, 21.3, 99.4],
  top = [411, 69.4, 104.4]
const yaw = atan2(top[2] - bottom[2], top[0] - bottom[0])
const span = hypot(top[2] - bottom[2], top[0] - bottom[0])
const f = frame(bottom, yaw)
const rise = t => (top[1] - bottom[1]) * t - 5.9 * sin(PI * t)
const catenary = (t, side, dx = 0, dy = 0) => f(span * t + dx, rise(t) + dy, side * 4.83)
const stop = 0.046

// The hanger hangs vertically while the cable changes gradient. Narrow
// jaws meet the two track ropes at the centre of the swinging cross pin.
function cabin(b, accent, trim) {
  const x = 4.44,
    z = 1.99
  const post = (a, c, r, paint = iron) => b.beam(a, c, r, r, paint, 5)
  for (const s of [-1, 1]) {
    const p = (x, y, z) => [x, y, s * z]
    post(p(-1.91, -4.04, 0.71), p(0, -0.49, 0.39), 0.152)
    post(p(1.91, -4.04, 0.71), p(0, -0.49, 0.39), 0.152)
    post(p(-1.19, -2.84, 0.59), p(1.19, -2.84, 0.59), 0.09, steel)
    post(p(-0.59, -1.62, 0.5), p(0.59, -1.62, 0.5), 0.09, steel)
    post(p(0, -0.72, 0.39), p(0, 0.06, 0.39), 0.213, iron)
  }
  post([0, -0.03, -0.75], [0, -0.03, 0.75], 0.225, steel)
  post([0, -0.39, -0.73], [0, -0.39, 0.73], 0.264, amber)
  for (const side of [-1, 1]) {
    post([0, -0.03, side * 0.69], [0, -0.03, side * 0.84], 0.355, iron)
    post([0, -0.03, side * 0.82], [0, -0.03, side * 0.88], 0.21, steel)
    post([0, -0.03, side * 0.88], [0, -0.03, side * 0.92], 0.109, red)
  }
  b.box([0, -3.97, 0], 6.11, 0.35, 1.97, iron)
  b.box([0, -4.31, 0], x * 2 - 0.16, 0.18, z * 2 - 0.19, white)
  b.box([0, -4.45, 0], x * 2 + 0.05, 0.2, z * 2 + 0.11, iron)
  b.box([0, -8.31, 0], x * 2 - 0.24, 0.27, z * 2 - 0.12, iron)
  for (const u of [-0.97, 0.97]) b.box([0, -8.56, u], x * 2 - 0.53, 0.29, 0.15, steel)
  b.box([0, -8.47, 0], 2.36, 0.21, 1.42, 0x485360)
  const rim = [
    [x - 0.54, z],
    [x, z - 0.53],
    [x, -z + 0.53],
    [x - 0.54, -z],
    [-x + 0.54, -z],
    [-x, -z + 0.53],
    [-x, z - 0.53],
    [-x + 0.54, z]
  ]
  for (let i = 0; i < 8; i++) {
    const near = rim[i],
      far = rim[(i + 1) % 8]
    const ring = (t, y, r) => [r * mix(near[0], far[0], t), y, r * mix(near[1], far[1], t)]
    const profiles = [
      [-8.31, 0.92, 0.52, iron],
      [-8.11, 0.987, 0.57, accent],
      [-7.96, 1, 0.8, accent],
      [-7.88, 1, 1, trim],
      [-7.78, 1, 0.93, trim],
      [-7.69, 1, 0.95, accent],
      [-6.96, 1, 0.89, accent],
      [-6.92, 1.01, 0.95, white],
      [-6.86, 1.01, 1, white],
      [-6.83, 1.01, 0.95, iron],
      [-6.79, 1, 1, iron],
      [-6.75, 1, 0.37, window],
      [-5.24, 0.993, 0.91, 0x4c7988],
      [-4.96, 0.99, 0.89, 0x387288],
      [-4.94, 0.991, 0.9, iron],
      [-4.86, 1, 0.97, iron],
      [-4.82, 1, 1, accent],
      [-4.53, 1.017, 1, accent],
      [-4.49, 1.017, 0.71, trim]
    ]
    b.sheet(
      profiles.map(([y, r, v, c]) => [0, 1].map(t => [...ring(t, y, r), t, y, v, c])),
      accent
    )
    const wide = i === 3 || i === 7
    const windows = i % 2 ? (wide ? 6 : 3) : 1
    for (let j = 0; j < windows; j++) {
      const t = j / windows
      const door = wide && j >= 2 && j <= 4
      post(ring(t, -4.94, 0.995), ring(t, door ? -8.11 : -6.86, 1), door ? 0.067 : 0.056, door ? white : iron)
      if (door && j < 4) {
        const point = (u, v) => ring((j + u) / windows, v, 1.012)
        b.face([point(0.08, -7.57), point(0.92, -7.57), point(0.92, -6.97), point(0.08, -6.97)], window)
        post(point(0.49, -6.75), point(0.49, -6.46), 0.044, white)
      }
    }
    if (wide) {
      for (let j = 0; j < 3; j++) {
        const u = 0.052 + j * 0.043
        b.face(
          [
            ring(u, -7.58, 1.013),
            ring(u + 0.025, -7.58, 1.013),
            ring(u + 0.072, -7.12, 1.013),
            ring(u + 0.047, -7.12, 1.013)
          ],
          white
        )
      }
      const sun = a => ring(0.805 + 0.033 * sin(a), -7.34 + 0.254 * cos(a), 1.01)
      b.face(
        Array.from({ length: 12 }, (_, k) => sun((k * tau) / 12)),
        trim
      )
    }
  }
}

function station(b, stone, n, upper) {
  const t = upper ? 1 - stop : stop
  const y = bottom[1] + rise(t) - 8.81
  const p = catenary(t, 0, 0, -8.81)
  const a = upper ? yaw + PI : yaw
  const local = frame(p, a)
  const box = (x, h, z, length, height, width, colour, m = 'trim', lod = 0) =>
    b.box(local(x, h, z), length, height, width, colour, a, m, lod)
  const beam = (start, end, r, c) => b.beam(local(...start), local(...end), r, r, c, 5)
  if (!upper) {
    stone.stack(local(-4, -y - 0.67), a, 17.62, 18.27, y - 2.94, 'fault')
    for (let j = 0; j < 7; j++) {
      const x = cos((j * tau) / 7) * 14,
        z = sin((j * tau) / 7) * 15
      const tip = stone.stack(local(x, -y - 0.41, z), a, 6.35, 7.96, y * 0.64 + cos(j) * 1.72, 'fault', true)
      n.bush(tip, 2.17, 2.4, j % 2 ? 4 : 2)
    }
    box(-3, -3.4, 0, 17, 5.74, 19.21, 0xdcb38d, 'ashlar')
    box(-3, -4.77, 0, 17.72, 0.49, 19.82, 0x9e7f68)
    for (const [x, z] of [
      [7.97, 7.67],
      [7.97, -7.67],
      [7.97, -1.69],
      [7.97, 1.69]
    ]) {
      box(x, -2.71, z, 0.76, 4.53, 0.79, 0xe3d2b2)
      box(x, -0.79, z, 1.02, 0.32, 1.06, white)
      box(x, -4.29, z, 1.06, 0.93, 0.99, 0xae9b84)
      b.beam(local(x + 0.34, -1.43, z), local(x + 0.58, -1.43, z), 0.196, 0.15, iron, 7, 'trim', MID)
    }
  } else {
    box(-3, -14.34, 0, 17, 22.91, 18.85, 0xc2a88d, 'ashlar')
    box(-3, -4.92, 0, 18, 1.14, 19.24, white)
  }
  // Separate boarding piers leave a vertical slot in front of each car.
  for (const side of [-1, 1]) {
    const z = side * 8.68
    box(-2, -2.64, z, 19.97, 4.91, 3.43, 0xf7c998, 'ashlar')
    box(-2, -0.16, z, 20.47, 0.41, 3.58, white)
    box(-1.85, 1.11, z + side * 1.59, 20.26, 0.12, 0.13, iron)
    for (let k = 0; k < 11; k++)
      box(k * 2 - 11.72, 0.58, z + side * 1.59, 0.088, 1.12, 0.096, steel, 'trim', MID)
    for (const x of [-5, 2]) {
      box(x, 4.42, z, 0.39, 8.91, 0.39, iron)
      beam([x - 2.1, 8.72, z], [x, 6.22, z], 0.14, iron)
      beam([x + 2.1, 8.72, z], [x, 6.22, z], 0.14, iron)
    }
    box(-4, 7.69, z, 17.2, 0.55, 0.72, red)
    box(-4, 8.36, z, 17.8, 0.81, 2.94, white)
    box(-5, 8.83, z, 16.9, 0.18, 3.19, bronze)
    for (const x of [-2.4, -0.2, 2.1]) box(x, 7.37, z, 1.59, 0.23, 0.84, 0xffce86, 'enamel')
    // The idlers return the track rope to the brake house. Follow the
    // end tangent so the two cables never terminate in empty space.
    const anchor = side * 4.83
    const height = bottom[1] + rise(upper ? 1 : 0) - y
    const x = -span * stop
    for (const rail of [-0.386, 0, 0.386]) {
      const level = height - (rail ? 0 : 0.39)
      beam([x, level, anchor + rail], [-8.43, level, anchor + rail], rail ? 0.089 : 0.056, iron)
    }
    box(x - 0.21, height + 0.43, anchor, 1.79, 0.68, 1.37, iron)
    box(x - 0.23, height + 0.89, anchor, 2.02, 0.39, 1.42, steel)
    box(x - 0.46, height + 0.88, anchor, 1.35, 0.12, 2.08, amber)
    const bearing = local(x - 0.36, height + 0.36, anchor)
    b.beam(bearing, local(x - 0.36, height + 0.36, anchor + side * 0.79), 0.47, 0.47, white, 10)
    beam([x - 0.37, height + 0.86, anchor], [-5.69, 7.79, z], 0.15, iron)
    beam([x - 0.37, height + 0.86, anchor], [-5.69, 9.74, 0], 0.19, iron)
    // Flanking glass stair towers and framed roof.
    box(-7, 4, z, 5.26, 9.04, 3.43, iron)
    box(-7, 3.33, z, 5.31, 6.53, 3.51, 0x284c58, 'glass')
    for (const h of [0.03, 3.03, 6.3]) box(-7, h, z, 5.53, 0.26, 3.73, white)
    for (const x of [-8.91, -7.43, -5.97]) box(x, 3.06, z, 0.08, 6.61, 3.64, steel)
    box(-9.72, 8.71, side * 4.8, 2.28, 2.41, 2.44, iron)
    box(-9.17, 9.51, side * 4.8, 3.21, 0.66, 1.65, red)
  }
  box(-2, -2.37, 0, 19.85, 4.56, 4.89, 0xf5d5af, 'ashlar')
  box(-2, -0.15, 0, 20.09, 0.35, 5.11, white)
  box(-11, 5.27, 0, 6.74, 10.73, 19.86, 0xdba579, 'ashlar')
  // Three lit ticket bays below the glazed control room.
  for (const z of [0, -3.97, 3.97]) {
    box(-7.59, 2.47, z, 0.32, 4.92, 3.71, white)
    box(-7.39, 2.33, z, 0.31, 4.46, 3.22, iron)
    box(-7.21, 2.24, z, 0.18, 4.09, 2.91, 0x476275, 'glass')
    box(-7.16, 1.03, z, 0.15, 1.98, 2.91, red)
    box(-7.07, 2.39, z, 0.08, 4.1, 0.17, steel)
    box(-7.07, 2.19, z, 0.11, 0.11, 3.12, white)
    box(-7.04, 4.17, z, 0.08, 0.13, 2.22, 0xffc568, 'enamel')
    box(-7.31, 4.87, z, 1.07, 0.3, 3.61, amber)
  }
  box(-7.54, 5.37, 0, 1.91, 0.73, 18.23, red)
  box(-7.54, 5.83, 0, 2.12, 0.29, 18.47, white)
  for (let i = -5; i <= 5; i++) box(-6.97, 7.31, i * 1.63, 0.3, 3.03, 0.13, white)
  box(-6.96, 7.24, 0, 0.3, 0.17, 17.76, white)
  for (const side of [-1, 1]) {
    const z = side * 10.21
    for (let j = 0; j < 4; j++) {
      const x = -13.7 + 1.76 * j
      box(x, 2.86, z, 1.26, 3.73, 0.21, iron)
      box(x, 2.36, z, 1.41, 0.32, 0.29, white)
      box(x, 4.33, z, 1.37, 0.34, 0.28, red)
    }
    box(-11.14, 5.13, z, 6.57, 0.31, 0.33, white)
    box(-11.14, 0.72, z, 6.72, 0.21, 0.37, white)
  }
  box(-10.75, 7.34, 0, 6.63, 3.18, 20.24, window, 'glass')
  box(-10.19, 10.53, 0, 9.24, 1.22, 21.34, white)
  box(-10.23, 11.23, 0, 9.32, 0.28, 21.49, bronze)
  box(-10.23, 11.57, 0, 8.96, 0.47, 21.14, red)
  beam([-9.91, 11.62, -3], [-9.91, 15.74, -3], 0.11, iron)
  b.face(
    [
      local(-9.91, 14.11, -3),
      local(-12.37, 14.3, -2.7),
      local(-12.68, 15.58, -2.52),
      local(-9.91, 15.54, -3)
    ],
    amber
  )
}

export function funivia(b, stone, n) {
  station(b, stone, n, false)
  station(b, stone, n, true)
  // The twin track ropes carry the weight. The finer haul cable runs
  // between them. Both cars move the same distance in opposite directions.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 25; j++) {
      for (const k of [-0.08, 0.08, 0]) {
        const line = t => catenary(t, side + k, 0, k ? 0 : -0.39)
        const width = k ? 0.105 : 0.061
        b.beam(line(j / 25), line((j + 1) / 25), width, width, k ? steel : iron, 4)
      }
    }
    b.rig(
      'Funivia ' + (side < 0 ? 'I' : 'II'),
      'pearl',
      body => cabin(body, side < 0 ? red : amber, side < 0 ? amber : red),
      (mesh, time) => {
        const phase = time * 0.136 + 1.31
        const t = 0.5 + side * (0.5 - stop) * cos(phase)
        mesh.position.fromArray(catenary(t, side))
        mesh.rotation.set(0, -yaw, 0.007 * sin(time * 1.61) * sin(phase), 'YXZ')
      }
    )
  }
}
