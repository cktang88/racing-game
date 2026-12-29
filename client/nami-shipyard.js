import { frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const { sin, cos, PI } = Math
const oxide = 0x8b352c,
  dark = 0x18243b,
  steel = 0x667e93,
  tin = 0xb5c1ca,
  white = 0xe2dfcf
const red = 0xe4522c,
  brass = 0xf79b42,
  hazard = 0xf5bc45
const warm = 0xffba56,
  hot = 0xff5627,
  opal = 0xffedc1,
  arc = 0x88deff

// Locomotive-sized five-blade propeller. Elliptical sections vary from
// root to tip and acquire both rake and pitch as the chord grows.
function screw(b, origin, h, radius) {
  const f = frame(origin, h)
  const { face, beam } = b
  const station = (theta, t, v, d) => {
    const chord = (0.18 + 0.52 * Math.sin(t * PI) ** 0.57) * radius
    const r = radius * (0.18 + 0.82 * t)
    const twist = 0.46 * t * t
    const u = theta + twist
    const across = v * chord
    return f(
      r * cos(u) - across * sin(u),
      r * sin(u) + across * cos(u),
      radius * (0.04 + 0.17 * t * t) + across * (0.71 - 0.44 * t) + d
    )
  }
  for (let j = 0; j < 5; j++) {
    const a = ((j * 2 + 0.08) * PI) / 5
    for (let i = 0; i < 8; i++) {
      const p = (v, d) => station(a, i / 8, v, d),
        q = (v, d) => station(a, (i + 1) / 8, v, d)
      for (const side of [-1, 1]) {
        face(
          [p(-0.5, 0.03 * side), q(-0.5, 0.03 * side), q(-0.02, 0.077 * side), p(-0.02, 0.077 * side)],
          side === 1 ? 0xe5a359 : 0xa56b42
        )
        face(
          [p(-0.02, 0.077 * side), q(-0.02, 0.077 * side), q(0.5, 0.03 * side), p(0.5, 0.03 * side)],
          side === 1 ? 0xae663c : 0xffbe69
        )
      }
      b.cable(p(0.49, 0.041), q(0.49, 0.041), 0.069, brass)
    }
  }
  const circle = (z, r) =>
    Array.from({ length: 14 }, (_, i) => f(cos((i * PI) / 7) * r, sin((i * PI) / 7) * r, z))
  const hub = radius * 0.24
  b.join(circle(-2.17, hub), circle(0.74, hub * 1.02), 0xcb8d47, 'steel', 0.64, true)
  b.join(circle(0.74, hub * 1.02), circle(1.24, hub * 0.83), brass, 'steel', 0.83)
  b.join(circle(1.24, hub * 0.83), circle(1.54, hub * 0.34), tin, 'steel', 0.71, true)
  beam(f(0, 0, -7.12), f(0, 0, -2.17), 1.48, dark)
}

// A ship is in the graving dock with its rudder off and both screws
// exposed. From the ramp the viewer can see along the hull and slipway.
function drydock(b, sources) {
  const { box, beam, face, halo, cable, panel, reflect } = b
  const h = -2.17
  const f = frame([-136, 0, 431], h)
  const sidewall = (t, u, d) => f(u, d, 42 - t)
  const rib = [
    [0, 15.53, 16.1, 8.7],
    [2.56, 13.41, 16.79, 9.18],
    [8.42, 12.77, 17.26, 11.73],
    [12.93, 9.43, 17.68, 12.21],
    [18.11, 7.45, 17.82, 13.76],
    [24.3, 5.44, 17.91, 15.21],
    [38, 5.43, 17.92, 15.39],
    [57.11, 5.43, 17.92, 15.39],
    [72.23, 5.69, 17.82, 14.53],
    [81.33, 7.18, 15.72, 9.11],
    [87.76, 8.21, 8.51, 4.77],
    [94.42, 8.94, 0.26, 0.17]
  ]
  const point = (i, side, v, u = 1, adjust = 0) => {
    const [t, y, w, k] = rib[i]
    const width = (k + (w - k) * Math.sin(v * PI * 0.5) ** 0.57) * u + adjust
    const height = y + (23.3 - y) * v
    return sidewall(t, side * width, height)
  }
  for (let i = 0; i < rib.length - 1; i++) {
    for (const side of [-1, 1]) {
      const a = (...v) => point(i, side, ...v),
        e = (...v) => point(i + 1, side, ...v)
      const strip = (p, q, paint, mode = 'steel', shade = 0.76, gain = 1) =>
        face([a(...p), e(...p), e(...q), a(...q)], paint, mode, undefined, shade, gain)
      strip([0, 0], [0], oxide)
      strip([0], [0.08], oxide)
      for (const [j, c] of [0.113, 0.16, 0.22, 0.31, 0.42, 0.52, 0.56].entries()) {
        const low = [0.08, 0.113, 0.16, 0.22, 0.31, 0.42, 0.52][j]
        const palette = [0x8d3123, 0x9b3426, 0xaf3e2d, 0xc44a2b, 0xb54129, 0xc3502d, 0xad4129]
        strip([low], [c], palette[(j + (i % 2)) % 7], 'steel', 0.89)
      }
      strip([0.56], [0.62], brass)
      strip([0.62], [0.96], dark)
      strip([0.96], [1], tin)
      strip([1], [1, 0], 0x303f57)
      cable(a(0.62), e(0.62), 0.15, opal, 'flat', 1.19)
      cable(a(1), e(1), 0.22, arc, 'flat', 1.27)
      // Scuffed hull depth markers and thin anti-fouling stripe.
      cable(a(0.09, 1, 0.03), e(0.09, 1, 0.03), 0.104, red, 'flat', 1.16)
      if (i === 1 || i === 5 || i === 8) {
        for (let j = 0; j < 11; j++) {
          const v = 0.094 + j * 0.039
          const c = a(v, 1, 0.07)
          const d = e(v, 1, 0.07)
          cable(
            c,
            c.map((x, k) => x + (d[k] - x) * (j % 5 === 0 ? 0.21 : 0.09)),
            0.116,
            j % 5 ? tin : opal,
            'flat',
            0.97
          )
        }
      }
      if (i > 4 && i < 9) {
        for (let j = 0; j < 6; j++) {
          const mix = (v, t) => a(v, 1, 0.12).map((val, k) => val + t * (e(v, 1, 0.12)[k] - val))
          const l = (j + 0.19) / 6,
            r = (j + 0.81) / 6
          face(
            [mix(0.75, l), mix(0.75, r), mix(0.88, r), mix(0.88, l)],
            j % 4 ? 0xbde5ff : opal,
            'flat',
            undefined,
            0.43,
            j % 3 ? 0.91 : 0.11
          )
        }
      }
    }
  }
  for (const i of [0, rib.length - 1]) {
    for (const side of [-1, 1]) {
      const p = (v, x = 1) => point(i, side, v, x)
      let y = 0
      for (const q of [0.08, 0.22, 0.42, 0.56, 0.62, 0.96, 1]) {
        face([p(y, 0), p(y), p(q), p(q, 0)], q < 0.62 ? oxide : q > 0.96 ? tin : dark)
        y = q
      }
    }
  }
  for (const side of [-1, 1]) {
    const centre = 9.16 * side
    screw(b, f(centre, 10.23, 38.81), h, 4.62)
    beam(f(centre * 0.74, 11.6, 28.43), f(centre, 10.21, 35.71), 2.33, oxide, 'steel', 1.4)
    beam(f(centre * 1.4, 14.7, 31.69), f(centre, 10.21, 35.73), 0.91, tin, 'steel', 0.83)
    box(f(centre, 14.88, 42.15), 5.23, 0.18, 0.16, tin, h)
    cable(f(centre, 15.66, 41.13), f(centre, 14.71, 42.27), 0.24, steel)
    box(f(centre * 1.57, 20.01, 42.09), 1.32, 1.51, 0.21, warm, h, 'flat', 1.49)
    halo(f(centre, 10.66, 43.69), 19, 16, brass, h, 0.52)
    box(f(centre, 15.27, 41.36), 7.29, 0.41, 0.57, dark, h)
    box(f(centre, 15.02, 41.51), 6.88, 0.19, 0.34, opal, h, 'flat', 1.91)
    halo(f(centre, 14.83, 42.24), 15, 6, warm, h, 0.68)
    for (const loc of [-1, 1]) {
      cable(f(centre + loc * 2.66, 15.24, 41.36), f(centre + loc * 2.77, 16.77, 41.36), 0.18, steel)
    }
  }
  box(f(0, 15.34, 37.71), 1.83, 11.33, 4.91, oxide, h)
  box(f(0, 15.96, 40.21), 2.01, 0.62, 0.63, brass, h)
  panel(f(0, 20.81, 42.17), 15.42, 3.79, h, 'signs', signUV('repair'), white, 1.19)
  box(f(0, 25.12, 25.61), 29.91, 3.61, 19.24, 0xdfd3bb, h)
  panel(f(0, 25.38, 35.29), 28.34, 2.02, h, 'city', [0, 0.68, 0.74, 0.72], 0xffb867, 1.04)
  for (let i = -2; i <= 2; i++) {
    box(f(i * 5.83, 26.88, 25.74), 0.59, 0.49, 19.09, tin, h)
    box(f(i * 5.83, 27.14, 35.03), 0.47, 0.21, 0.21, opal, h, 'flat', 1.76)
  }
  // Dark, corrugated bulwarks carry the hull above a floodable slip.
  box(f(0, 1.57, -0.24), 45.42, 4.41, 101.81, steel, h)
  box(f(0, 4.17, -0.24), 45.74, 0.92, 102.27, 0x555d73, h)
  for (const side of [-1, 1]) {
    const x = side * 20.72
    box(f(x, 5.43, -0.27), 4.67, 5.46, 102.34, 0x303f57, h)
    box(f(x, 8.16, -0.35), 4.81, 0.52, 102.69, tin, h)
    box(f(x, 8.53, -0.42), 4.63, 0.21, 102.44, hazard, h)
    for (let i = 3; i < 9; i++) {
      const z = 47.34 - i * 8.62
      box(f(x + side * 0.92, 10.16, z), 0.29, 3.49, 0.27, steel, h)
      beam(f(x + side * 0.92, 11.83, z), f(x - side * 1.41, 12.88, z), 0.31, steel)
      box(f(x - side * 1.41, 12.88, z), 0.77, 0.72, 1.72, dark, h)
      box(f(x - side * 1.78, 12.88, z), 0.23, 0.49, 1.54, opal, h, 'flat', 1.64)
      halo(f(x - side * 1.94, 12.88, z), 9, 7, warm, h - (side * PI) / 2, 0.54)
    }
    box(f(x + 2.47 * side, 6.71, -0.42), 0.15, 0.26, 102.24, arc, h, 'flat', 1.31)
    for (let i = 0; i < 12; i++) {
      const z = 47.34 - i * 8.62
      box(f(x, 6.12, z), 5.42, 5.27, 0.94, 0x5d7286, h)
      box(f(x, 8.72, z), 5.31, 0.16, 1.33, hazard, h)
      box(f(x, 8.94, z), 0.41, 0.52, 0.41, arc, h, 'flat', 2.34)
      if (i % 3 === 0) {
        const end = h - (side * PI) / 2
        halo(f(x + 2.67 * side, 7.38, z), 12, 8, arc, end, 0.65)
        reflect(f(x + 2.87 * side, 0.066, z), 12, 18, arc, end, 0.64)
      }
      if (i > 2 && i < 10) {
        beam(f(side * 13.79, 4.58, z), f(side * 15.48, 7.58, z), 0.67, brass, 'steel', 1.14)
      }
    }
    for (let j = 0; j < 5; j++) box(f(x * 0.78, 5.2 + j * 0.58, 48.87 - j * 0.88), 3.19, 0.61, 4.67, red, h)
  }
  for (let j = 0; j < 11; j++) {
    const x = (j - 5) * 3.51
    box(f(x, 4.87, 49.01), 0.38, 0.66, 3.86, 0x1c2c42, h)
    if (j % 2 === 0) box(f(x, 5.11, 50.94), 0.59, 0.36, 0.24, opal, h, 'flat', 1.41)
  }
  for (const x of [-5.2, 6.3]) {
    const p = f(x, 7.72, 38.9)
    sources.push({
      at: p,
      colour: x < 0 ? arc : 0xf9b471,
      rise: 5.13,
      width: 1.61,
      wind: -1.49,
      period: 2.49,
      reach: 130,
      gain: 0.61
    })
    halo(f(x, 7.6, 39.19), 8, 6, x < 0 ? arc : warm, h, 0.71)
  }
}

// Uprights carry the travelling box girder and crane rail. Place the
// foundations independently of the road curvature and keep the lifting
// operation to one side of the live track.
function gantry(b, track, s, left, right, height, id, bounce) {
  const { beam, box, face, cable, halo, panel, drum, reflect } = b
  const t = track.sample(s)
  const h = t.heading
  const f = frame([t.x, t.y, t.z], h)
  const level = height - t.y,
    floor = -t.y
  const span = right - left,
    centre = (right + left) / 2
  for (const [x, sign] of [
    [left, -1],
    [right, 1]
  ]) {
    const p = (u, v, z = 0) => f(x + u * sign, v, z)
    box(p(0, 1.3 + floor), 11.46, 4.21, 11.4, dark, h)
    box(p(0, 3.76 + floor), 10.91, 0.74, 11.54, steel, h)
    for (const side of [-1, 1]) {
      const z = side * 2.39
      box(p(0, 5.11 + floor, z), 5.16, 2.16, 4.39, tin, h)
      box(p(0, 6.21 + floor, z), 5.19, 0.63, 4.46, red, h)
      box(p(0, 6.64 + floor, z), 5.26, 0.26, 4.58, hazard, h, 'flat', 1.16)
      halo(p(0, 5.26 + floor, z * 2.03), 9, 7, arc, h + (side > 0 ? 0 : PI), 0.68)
    }
    reflect(p(0, floor + 0.064, 5.73), 11, 26, warm, h, 0.79)
    const frameY = y => floor + 6.37 + (height - 6.37) * y
    const offset = t => 1.44 - 2.18 * t
    const depth = t => 4.38 - 2.11 * t
    const ring = t =>
      [-1, 1].flatMap(side => [-side, side].map(d => p(offset(t) + d * 1.92, frameY(t), side * depth(t))))
    for (let k = 0; k < 7; k++) {
      const a = k / 7,
        c = (k + 1) / 7
      b.join(ring(a), ring(c), k % 2 && k < 5 ? white : red, 'steel', 0.69)
      const p0 = ring(a),
        p1 = ring(c)
      cable(p0[2], p1[2], 0.22, k % 2 ? steel : dark)
      cable(p0[3], p1[3], 0.18, k % 2 ? steel : dark)
      if (k % 2 === 0) box(p(offset(c), frameY(c)), 4.41, 0.35, depth(c) * 2 + 0.46, oxide, h)
    }
    for (const z of [-1, 1]) {
      beam(p(-0.51, level - 11.75, z * 2.18), p(-8.4, level - 2.51, z * 2.18), 0.98, red, 'steel', 1.06)
      cable(p(-0.72, level - 12.01, z * 2.71), p(-8.44, level - 2.69, z * 2.71), 0.18, brass, 'flat', 1.37)
    }
    // Locking saddle on the climbing shoe. Enclose the service ladder
    // and winch pipes separately, on the visible face of each pier.
    const rung = (k, u, d = 0) => p(offset(k) + u, frameY(k), depth(k) + 0.31 + d)
    for (const s of [-1, 1]) {
      cable(rung(0.02, s * 0.51), rung(0.91, s * 0.51), 0.129, tin)
      cable(rung(0.01, s * 1.52), rung(0.94, s * 1.52), 0.31, steel)
      cable(rung(0.09, s * 1.88, 0.04), rung(0.68, s * 1.88, 0.04), 0.17, brass, 'flat', 1.16)
    }
    for (let k = 0; k < 38; k++) {
      const v = 0.03 + (0.86 * k) / 37
      cable(rung(v, -0.52), rung(v, 0.52), 0.111, tin)
      if (k % 3 === 0) {
        const rail = j => rung(v, 0.66 * cos((j * PI) / 5), 0.66 * sin((j * PI) / 5))
        for (let j = 0; j < 5; j++) cable(rail(j), rail(j + 1), 0.13, brass)
      }
    }
    box(p(offset(0.15) - 2.14, frameY(0.15)), 0.91, 4.31, depth(0.15) * 1.61, dark, h)
    box(p(offset(0.15) - 2.68, frameY(0.15)), 0.21, 3.84, depth(0.15) * 1.49, steel, h)
    for (let k = -2; k <= 2; k++) {
      box(
        p(offset(0.15) - 2.83, frameY(0.15) + k * 0.64),
        0.29,
        0.37,
        4.87,
        k === 1 ? warm : dark,
        h,
        k === 1 ? 'flat' : 'steel',
        1.71
      )
    }
    halo(p(offset(0.15) - 2.87, frameY(0.15) + 0.64, 2.39), 11, 9, brass, h, 0.61)
    box(p(-1.72, level - 8.16, 3.43), 6.04, 0.47, 2.23, brass, h)
    for (const d of [-2.8, 0, 2.8]) box(p(-1.72 + d, level - 7.43, 4.43), 0.11, 1.57, 0.12, tin, h)
    box(p(-1.72, level - 6.8, 4.43), 6.06, 0.11, 0.12, brass, h)
    box(p(-0.63, level - 7.81, 4.61), 2.34, 0.22, 0.47, opal, h, 'flat', 2.31)
    halo(p(-0.63, level - 7.67, 4.78), 13, 13, brass, h, 0.91)
    drum(p(0, level + 3.19), 0.21, 1.29, 0.21, dark, 6)
    drum(p(0, level + 4.42), 0.43, 0.46, 0.39, hot, 7, 'pulse' + (id % 4), 2.42)
    halo(p(0, level + 4.73, 0.21), 6, 9, hot, h, 0.83)
  }
  box(f(centre, level, 0.05), span + 10.87, 5.37, 5.85, red, h)
  for (const z of [-3, 3]) {
    box(f(centre, level - 2.47, z), span + 10.96, 0.41, 0.56, oxide, h)
    box(f(centre, level + 2.61, z), span + 10.96, 0.28, 0.51, brass, h)
    const n = Math.ceil(span / 3.7)
    for (let i = 0; i <= n; i++) {
      const x = left - 4.97 + ((span + 9.91) * i) / n
      box(f(x, level, z), 0.23, 5.29, 0.31, oxide, h)
      if (i % 3 === 0) box(f(x, level + 3.34, z), 0.124, 1.33, 0.121, tin, h)
    }
    box(f(centre, level + 4.02, z), span + 9.91, 0.14, 0.14, brass, h)
  }
  box(f(centre, level - 2.95, 2.67), span + 10.63, 0.17, 0.46, opal, h, 'flat', 1.44)
  box(f(centre, level - 2.81, -2.87), span + 10.79, 0.26, 0.19, steel, h)
  const x = centre + (id === 1 ? -4.1 : 5.1)
  panel(f(x, level, 3.27), 17.19, 4.36, h, 'signs', signUV('repair'), white, 1.21)
  halo(f(x, level, 3.44), 21, 9, hot, h, 0.49)
  const light = f(centre, level - 3.12, 2.71)
  bounce(light, warm, 3.91, 1.74)
  // The scan dies at the bridge approach, before the chain lights take over.
  for (let i = 0; i < 16; i++) {
    const x = left + 2.51 + ((span - 5) * i) / 15
    box(f(x, level - 2.51, 3.41), 1.64, 0.21, 0.42, opal, h, 'pulse' + (i % 4), 1.92)
    if (i % 5 === 0) {
      box(f(x, level - 3.03, 1.97), 2.97, 0.56, 2.17, dark, h)
      box(f(x, level - 3.37, 2.16), 2.81, 0.17, 1.94, arc, h, 'flat', 1.74)
      halo(f(x, level - 3.46, 2.84), 10, 11, arc, h, 0.54)
    }
  }
  const crane = left + (id === 1 ? 7.2 : 4.1)
  const q = (x, y, z) => f(crane + x, level + y, z)
  box(q(0, 3.37, 0), 9.86, 1.13, 8.34, brass, h)
  box(q(0, 4.97, 0.44), 6.53, 2.83, 5.66, red, h)
  box(q(0, 6.73, 0.41), 6.79, 0.71, 5.92, tin, h)
  for (let i = -1; i <= 1; i++)
    box(q(i * 1.94, 5.11, 3.31), 1.83, 1.76, 0.34, i === 0 ? opal : arc, h, 'flat', 1.37)
  for (const x of [-2.33, 2.33]) {
    for (const z of [-4.09, 4.09]) cable(q(x, 3.28, z), q(x, -3.21, z), 0.25, oxide)
    for (const z of [-2.16, 2.16]) cable(q(x, -2.78, z), q(x * 0.63, -10.22, 0), 0.113, dark)
  }
  box(q(0, -10.47, 0), 5.72, 1.22, 1.74, hazard, h)
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.69
    face(
      [q(x - 0.34, -11.03, 0.91), q(x, -11.03, 0.91), q(x + 0.44, -9.91, 0.91), q(x + 0.1, -9.91, 0.91)],
      dark,
      'flat'
    )
  }
}

export function* shipyardLights(b, track, sources, bounce) {
  b.zone('Nanko yards')
  yield
  drydock(b, sources)
  yield
  gantry(b, track, 1548, -22, 20, 32.4, 1, bounce)
  yield
  gantry(b, track, 1641, -34, 20, 42.8, 2, bounce)
}
