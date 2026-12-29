import { craneRails, quay } from './nami-quay.js'
import { frame } from './nami-batch.js'
import { tile, signUV } from './nami-graphics.js'

const dark = 0x233047,
  red = 0xe74b2d,
  enamel = 0xe9e4cc,
  metal = 0x6d7c92,
  lamp = 0xffbb69
const colors = [0x7e2d23, 0x29648c, 0xb9bec5, 0x296a68, 0x6f3837, 0x274376, 0xb86429, 0x827a76]

// Every shipping box uses four distinct faces. Its side panel, stencilled
// ribs, locking bars and hazard tape live on the same corrugated steel map.
function container(b, p, angle, kind, shade = 1) {
  const f = frame(p, angle)
  const side = tile([0, kind * 128, 1536, 128], 2048, 1024)
  const door = tile([1536, kind * 128, 512, 128], 2048, 1024)
  const w = 6,
    h = 2.72,
    d = 1.24
  for (const k of [-1, 1]) {
    b.face(
      [f(-k * w, 0, k * d), f(k * w, 0, k * d), f(k * w, h, k * d), f(-k * w, h, k * d)],
      0xffffff,
      'cargo',
      side,
      0.57,
      shade
    )
    b.face(
      [f(k * w, 0, k * d), f(k * w, 0, -k * d), f(k * w, h, -k * d), f(k * w, h, k * d)],
      0xffffff,
      'cargo',
      door,
      0.48,
      shade * 0.91
    )
  }
  b.face([f(-w, h, d), f(w, h, d), f(w, h, -d), f(-w, h, -d)], colors[kind])
}

function crane(b, p, h, id, suspended) {
  const { box, beam, cable, panel, halo, drum } = b
  const f = frame(p, h)
  // One crane has its seaward jib parked upright. Hinge the rails, stripe
  // paint, handrails, lights and suspension together around the same pin.
  function boom(x, y, z) {
    if (id !== 1 || z <= 5) return f(x, y, z)
    const dy = y - 25.5,
      dz = z - 5
    return f(x, 25.5 + dy * 0.42262 + dz * 0.90631, 5 + dz * 0.42262 - dy * 0.90631)
  }
  // Rail bogies and braced portal legs. The waterside sill is offset from
  // the landward sill so the quay lane stays open through the portal.
  for (const sign of [-1, 1]) {
    box(f(sign * 6, 0.14, 0), 0.56, 0.27, 21, metal, h)
    for (const side of [-1, 1]) {
      const q = side * 7.5
      box(f(sign * 6, 0.9, q), 2.4, 1.43, 4.18, dark, h)
      box(f(sign * 6, 1.84, q), 2.1, 0.52, 4, red, h)
      for (let j = 0; j < 5; j++)
        box(f(7.24 * sign, 1.07, q + 1.52 - 0.73 * j), 0.09, 0.73, 0.31, lamp, h, 'flat')
      beam(f(sign * 6, 2, q), f(sign * 4.92, 25.65, side * 4.7), 1.85, red, 'steel', 1.7)
      beam(f(sign * 5.68, 8, side * 6.7), f(sign * 1.5, 17, side * 5.65), 0.68, red)
      beam(f(sign * 4.96, 24.2, side * 4.7), f(sign * 2.86, 39.12, 2.86), 1.15, side === 1 ? red : enamel)
      box(f(sign * 5.6, 8.3, side * 6.74), 2.02, 1.4, 1.99, enamel, h)
      box(f(sign * 5.97, 2.5, q), 0.1, 0.23, 2.06, 0xffcd70, h, 'flat')
      if (sign === 1) box(f(0, 16.7, side * 5.59), 10.95, 1.77, 1.47, red, h)
    }
    box(f(sign * 5.6, 8.35, 0), 1.49, 1.4, 14.5, red, h)
    for (const side of [-1, 1]) {
      beam(f(sign * 5.59, 9, -6.58 * side), f(sign * 5.1, 21, 5 * side), 0.42, red)
      beam(f(sign * 3.05, 38.55, 3), boom(sign * 2.05, 27.46, side === 1 ? 34 : -22), 0.16, metal)
      cable(f(sign * 3.12, 38.2, 2.8), boom(sign * 2.1, 27.42, side === 1 ? 17 : -14), 0.1, enamel)
    }
    // Warren truss under the trolley track, maintenance walkway and rails.
    for (const y of [25.5, 27.52, 28.52]) {
      beam(
        boom(sign * 2.08, y, -25),
        boom(sign * 2.08, y, 5),
        y > 28 ? 0.09 : 0.55,
        red,
        'steel',
        y > 28 ? 0.1 : 0.48
      )
      for (let z = 5; z < 37; z += 4) {
        beam(
          boom(sign * 2.08, y, z),
          boom(sign * 2.08, y, z + 4),
          y > 28 ? 0.09 : 0.55,
          (z - 5) % 8 === 0 ? red : enamel,
          'steel',
          y > 28 ? 0.1 : 0.48
        )
      }
    }
    for (let i = 0; i < 31; i++) {
      const z = -25 + i * 2
      beam(
        boom(sign * 2.05, i % 2 ? 27.5 : 25.54, z),
        boom(sign * 2.05, i % 2 ? 25.54 : 27.5, z + 2),
        0.22,
        i % 4 < 2 ? red : enamel
      )
      if (i % 2 === 0) cable(boom(sign * 2.08, 27.52, z), boom(sign * 2.08, 28.52, z), 0.1, metal)
      if (sign === 1 && i % 3 === 0) beam(boom(-2.1, 25.54, z), boom(2.1, 25.54, z), 0.18, red)
    }
    for (const z of [-25, 5])
      beam(boom(sign * 2.6, 27.35, z), boom(sign * 2.6, 27.35, z < 0 ? 5 : 37), 1.1, metal, 'steel', 0.22)
    for (const z of [-20, -3, 13, 27, 36]) {
      const q = boom(sign * 2.48, 25.11, z)
      box(q, 0.83, 0.29, 1.66, 0xffefd7, h, 'flat', 2.3)
      halo(q, 9, 8, lamp, h - sign * 1.1, 0.97)
    }
    // Marker lamps and housings on both ends of the loading boom.
    for (const z of [-25, 36]) {
      box(boom(sign * 2, 27.45, z), 0.48, 0.8, 1.14, enamel, h)
      box(boom(sign * 2, 28.08, z), 0.38, 0.52, 0.38, 0xff3526, h, 'pulse' + (id % 4), 3)
      halo(boom(sign * 2, 28.14, z), 3.5, 3.5, 0xff6623, h + 0.64, 0.86)
    }
    drum(f(sign * 2.94, 39.6, 3), 0.31, 0.63, 0.3, red, 8, 'pulse' + (id % 4), 2.2)
    halo(f(sign * 2.94, 40, 3), 4.5, 4.5, 0xff522b, h - 1.17, 0.9)
    // Operator cabin and wraparound port insignia.
    box(f(sign * 4.76, 22.4, -4.8), 3.27, 3.18, 4.7, enamel, h)
    box(f(sign * 4.76, 22.82, -4.8), 3.43, 1.39, 4.84, 0x91e5ed, h, 'flat', 0.85)
    for (let k = -2; k <= 2; k++) box(f(sign * 6.5, 22.82, -4.8 + k * 1.12), 0.16, 1.56, 0.1, dark, h)
    for (const q of [-1, 1]) box(f(sign * 4.76, 22.82, -4.8 + q * 2.44), 0.13, 1.56, 0.1, dark, h)
    box(f(sign * 4.76, 24.09, -4.8), 3.67, 0.45, 5.18, red, h)
    box(f(sign * 6.61, 17.65, 0), 0.42, 4.85, 9.56, metal, h)
    panel(
      f(sign * 6.86, 17.65, 0),
      9.35,
      4.67,
      h - (sign * Math.PI) / 2,
      'signs',
      signUV('port'),
      0xffffff,
      0.96
    )
    const side = h - (sign * Math.PI) / 2
    box(f(sign * 4.22, 23.62, -19.32), 1.42, 0.47, 11.38, metal, h)
    panel(f(sign * 3.68, 26.02, -19.11), 7.81, 3.86, side, 'signs', signUV('market'), 0xffffff, 0.82)
    for (const y of [24.49, 28.68]) box(f(sign * 3.76, y, -19.32), 0.3, 0.23, 10.8, red, h)
    for (let k = 0; k < 7; k++)
      cable(f(sign * 4.84, 23.8, -24.73 + k * 1.8), f(sign * 4.84, 24.92, -24.73 + k * 1.8), 0.13, red)
    box(f(sign * 4.84, 24.93, -19.32), 0.12, 0.13, 11.03, red, h)
  }
  box(f(0, 39.08, 2.9), 7.35, 0.89, 1.55, enamel, h)
  box(f(0, 25, 0), 11.6, 1.06, 12.55, red, h)
  box(f(0, 25.82, -19.32), 7.3, 5.8, 10.65, enamel, h)
  box(f(0, 28.95, -19.32), 8, 0.61, 11.45, red, h)
  box(f(0, 25.82, -24.72), 4.91, 2.92, 0.25, dark, h)
  for (let i = 0; i < 5; i++) box(f(0, 24.69 + 0.55 * i, -24.91), 5, 0.12, 0.26, metal, h)
  if (suspended) {
    const z = 21.5
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        cable(f(sx * 1.64, 25.5, z + sz * 1.3), f(sx * 4.35, 18.8, z + sz * 0.9), 0.09, metal)
    box(f(0, 18.56, z), 10, 0.63, 2.42, 0xf5942f, h)
    container(b, f(0, 15.47, z), h, 1)
  }
}

function freighter(b, rand) {
  const { box, face, beam, cable, panel, drum, halo, reflect } = b
  const h = -Math.PI / 2
  const f = frame([267, 0, -125], h)
  const ribs = [
    [-71, 7, 10],
    [-64, 10.2, 8],
    [-56, 11.3, 8],
    [44, 11.3, 8],
    [57, 10.8, 8.6],
    [66, 8.63, 10.2],
    [74, 4.6, 11.5],
    [81, 0.04, 13.7]
  ]
  for (let i = 1; i < ribs.length; i++) {
    const [a, w0, y0] = ribs[i - 1],
      [z, w1, y1] = ribs[i]
    for (const k of [-1, 1]) {
      const hull = (x, w, y) => [
        f(x, -1, k * (w - 0.85)),
        f(x, 2.24, k * w),
        f(x, y - 0.53, k * (w + 0.14)),
        f(x, y, k * (w + 0.21))
      ]
      const p = hull(a, w0, y0),
        q = hull(z, w1, y1)
      for (let j = 0; j < 3; j++) face([p[j], q[j], q[j + 1], p[j + 1]], [0xbb402b, 0x285179, 0xf8cbb7][j])
      for (let s = a; s < z; s += 8) {
        const t = (s - a) / (z - a),
          width = w0 + (w1 - w0) * t
        box(f(s, 6.49, k * (width + 0.23)), 1.23, 0.5, 0.16, dark, h)
      }
    }
    face([f(a, y0, -w0), f(z, y1, -w1), f(z, y1, w1), f(a, y0, w0)], metal)
  }
  face([f(-71, 0, -7), f(-71, 0, 7), f(-71, 10, 7), f(-71, 10, -7)], dark)
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 8; j++) {
      const levels = 1 + Math.floor(rand() * 3)
      for (let k = 0; k < levels; k++)
        container(b, f(-34 + i * 12.52, 8 + k * 2.75, -9.41 + j * 2.64), h, (rand() * 8) | 0, 0.83)
    }
  // Stepped accommodation block, wraparound window strips, stack and radar.
  for (let i = 0; i < 5; i++) {
    const y = 9.21 + i * 2.49
    box(f(-54, y, 0), 11.55, 2.49, 18, enamel, h)
    box(f(-54, y + 0.87, 0), 12.46, 0.34, 19.05, metal, h)
    for (let j = 0; j < 8; j++) {
      box(f(-48.15, y, -7.3 + j * 2.12), 0.28, 0.83, 1.06, j % 3 ? 0xffedb5 : 0x344b62, h, 'flat')
      if (j < 5) box(f(-58 + j * 2, y, -9.08), 1.2, 0.83, 0.14, (i + j) % 3 ? 0xffedb5 : 0x344b62, h, 'flat')
    }
  }
  box(f(-53, 22, 0), 14, 3, 21, enamel, h)
  box(f(-53, 22.19, 0), 14.13, 1.4, 21.14, 0x85efff, h, 'flat', 0.75)
  box(f(-53, 23.62, 0), 14.63, 0.42, 21.63, enamel, h)
  box(f(-62, 17, 0), 5.3, 15.5, 7.71, red, h)
  box(f(-62, 24.1, 0), 5.5, 2, 8.14, dark, h)
  for (const x of [-54, 63]) {
    const y = x < 0 ? 24 : 11
    drum(f(x, y, 0), 0.38, 10.6, 0.12, enamel, 8)
    for (const z of [-1, 1]) cable(f(x, y + 9, 0), f(x, y, z * 6), 0.07, enamel)
    for (let j = 0; j < 3; j++) box(f(x, y + 4 + j * 2, 0), 0.35, 0.24, 8 - j * 2, metal, h)
    drum(f(x, y + 10.6, 0), 0.3, 0.47, 0.25, red, 8, 'pulse2', 3)
    halo(f(x, y + 10.93, 0), 5, 5, red, h, 0.94)
  }
  panel(f(2, 5, -11.6), 21, 4.3, h + Math.PI, 'signs', signUV('port'), 0xffffff, 0.63)
  reflect(f(-53, 0.07, -11), 17, 28, lamp, h + Math.PI, 0.66)
}

export function* port(b, clear, rand) {
  b.zone('East quay')
  const { box, drum, halo, reflect } = b
  box([150, 1.98, -139], 186, 5.6, 159, 0x424962)
  // The textured concrete surface at quay.y covers the recessed cap.
  box([quay.x, 4.89, quay.z], quay.w, 0.56, quay.d, 0x626d85)
  craneRails(b)
  box([150, 4.12, -139], 186.3, 0.53, 159.3, 0xbc6a33)
  for (let i = 0; i < 16; i++) {
    box([63 + i * 11.5, 2.04, -218.92], 1.77, 5.04, 1.2, dark)
    box([243.05, 2, -213 + i * 9.5], 1.6, 5.01, 1.91, dark)
  }
  function* row(x, z, count, angle, min, max) {
    yield
    const start = frame([x, 5.25, z], angle)
    for (let i = 0; i < count; i++) {
      const p = start(i * 12.48, 0, 0)
      if (!clear(p, 12.28, 2.67, angle, 1.04)) continue
      const levels = Math.floor(rand() * (max - min + 1)) + min
      for (let j = 0; j < levels; j++)
        container(b, [p[0], p[1] + j * 2.77, p[2]], angle, (rand() * 8) | 0, 0.85 + rand() * 0.26)
    }
  }
  for (let j = 0; j < 5; j++) yield* row(71, -183.6 - j * 3.02, 12, 0, 2, 5)
  for (let j = 0; j < 7; j++) yield* row(113, -139 + j * 3.16, 8, 0, 2, 4)
  for (let j = 0; j < 3; j++) yield* row(134, -92 - j * 3.22, 5, 0, 2, 5)
  for (let j = 0; j < 3; j++) yield* row(216 + j * 3.1, -189, 10, Math.PI / 2, 2, 5)
  for (let j = 0; j < 3; j++) yield* row(88 + j * 3.1, -136, 6, Math.PI / 2, 1, 3)
  for (const [i, x] of [98, 158].entries()) {
    yield
    crane(b, [x, 5.21, -207], Math.PI, i, false)
  }
  for (const [i, z] of [-158, -89].entries()) {
    yield
    crane(b, [232, 5.21, z], -Math.PI / 2, i + 2, i === 1)
  }
  // High-mounted paired banks of harbour floodlights.
  for (const [x, z, h] of [
    [70, -190, 0],
    [135, -201, 0.17],
    [192, -195, 0.5],
    [221, -122, 1.7],
    [157, -102, 2.82],
    [81, -87, 3.7]
  ]) {
    const f = frame([x, 5.21, z], h)
    drum(f(0, 0, 0), 0.43, 22, 0.24, metal, 9)
    box(f(0, 21.92, 0), 5.66, 2.47, 0.65, metal, h)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 5; k++) {
        box(f(k * 1.09 - 2.18, 21.39 + j * 1.1, 0.39), 0.88, 0.86, 0.37, 0xffecc5, h, 'flat', 2.16)
      }
    halo(f(0, 21.92, 0.64), 18, 14, lamp, h, 0.79)
    halo(f(0, 21.92, 0.68), 28, 2, 0xffead9, h, 0.81)
    reflect(f(0, -5.15, 0), 6, 14, lamp, h, 0.81)
  }
  yield
  freighter(b, rand)
}
