import { MID, frame, tau } from './lido-batch.js'
import { LIDO_SUN } from './daylight.js'
import { wheelWear } from './vale-gardens.js'
import { barrowLoad } from './market-wares.js'

const { sin, cos } = Math
const oak = 0xae7446,
  pitch = 0x643821,
  iron = 0x443735
const axle = -0.35,
  gauge = 0.649,
  radius = 0.532

// Spokes, a deep felloe and a narrow iron tyre after the wagon at
// Walraversijde. Set the hub height separately at each ground contact.
function wheel(b, f, hub, sign, small) {
  const n = small ? 14 : 20
  const spin = (a, r, depth) => f(axle + r * sin(a), hub - r * cos(a), sign * (gauge + depth))
  const rim = (r, d, light, paint) =>
    Array.from({ length: n + 1 }, (_, i) => [...spin((tau * i) / n, r, d), i / n, d, light, paint])
  b.sheet(
    [
      rim(radius, -0.042, 0.76, iron),
      rim(radius, 0.042, 1, iron),
      rim(0.505, 0.044, 0.83, oak),
      rim(0.445, 0.043, 0.61, oak),
      rim(0.445, -0.042, 0.42, pitch)
    ],
    oak,
    'trim',
    MID
  )
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10 + 0.24
    b.beam(spin(a, 0.079, 0), spin(a, 0.46, 0), 0.036, 0.026, oak, 4, 'trim', MID)
  }
  const centre = d => spin(0, 0, d)
  b.beam(centre(-0.084), centre(0.082), 0.125, 0.111, oak, 8, 'trim', MID)
  b.beam(centre(0.075), centre(0.128), 0.112, 0.064, iron, 8, 'trim', MID)
  b.beam(centre(0.127), centre(0.138), 0.065, 0.001, oak, 8, 'trim', MID)
}

function contact(b, ground, x, z, rx, rz) {
  const p = (u, v) => ground(x + u * rx, z + v * rz, 0.006)
  b.face([p(-1, 1), p(1, 1), p(1, -1), p(-1, -1)], 0xffffff, 'shade', [0.51, 0.01, 0.99, 0.49])
}

// The shadow map does not see this thin timber or the shoes on the
// paving. Project the soft near edges along the circuit sun, sampling
// the slope through the strip to keep the marks from cutting the hill.
function castShadows(b, ground, yaw, side) {
  const [sx, sy, sz] = LIDO_SUN
  const dx = (side * (sz * sin(yaw) - sx * cos(yaw))) / sy
  const dz = -(sz * cos(yaw) + sx * sin(yaw)) / sy
  const stretch = Math.hypot(dx, dz)
  return (x, z, w, h) => {
    const rows = []
    for (let i = 0; i <= 9; i++) {
      const t = i / 9
      const spread = (w + t * 0.1) / stretch
      const reach = h * t
      rows.push(
        [-1, -0.53, 0.53, 1].map(a => [
          ...ground(x + reach * dx - a * spread * dz, z + reach * dz + a * spread * dx, 0.009),
          Math.abs(a) === 1 ? 0.994 : 0.994 - 0.132 * (1 - t * t),
          0.25
        ])
      )
    }
    b.sheet(rows, 0xffffff, 'shade')
  }
}

function barrow(b, track, soil, small, station, side, offset, angle, troupe) {
  const p = track.sample(station, side * offset)
  const yaw = p.heading + side * (Math.PI / 2 - angle)
  const origin = [p.x, soil(p.x, p.z), p.z]
  const frameAt = frame(origin, yaw)
  const f = (x, y, z) => frameAt(x * side, y, z)
  const ground = (x, z, dy = 0) => {
    const [u, , v] = f(x, 0, z)
    return [u, soil(u, v) + dy, v]
  }
  const base = (x, z) => ground(x, z)[1] - origin[1]
  const shadow = castShadows(b, ground, yaw, side)
  const hubs = []
  b.box(f(0, 0.815, 0), 2.18, 0.186, 0.925, oak, yaw)
  for (const sign of [-1, 1]) {
    const h = base(axle, sign * gauge) + radius
    hubs.push(f(axle, h, sign * gauge))
    wheel(b, f, h, sign, small)
    wheelWear(b, ground, axle, sign * gauge)
    contact(b, ground, axle, sign * gauge, 0.41, 0.21)
    const z = sign * 0.349
    b.box(f(axle, 0.626, z), 0.27, 0.211, 0.148, oak, yaw, 'trim', MID)
    b.beam(f(-1.08, 0.694, z), f(1.961, 0.681, z), 0.081, 0.058, pitch, 4, 'trim', MID)
    b.beam(f(1.939, 0.681, z), f(2.318, 0.75, z), 0.052, 0.041, oak, 6, 'trim', MID)
    b.beam(f(2.315, 0.75, z), f(2.328, 0.75, z), 0.041, 0.001, oak, 6, 'trim', MID)
    b.beam(ground(1.02, z, -0.013), f(0.91, 0.746, z), 0.063, 0.084, oak, 4, 'trim', MID)
    b.box(
      f(0, sign < 0 && side > 0 ? 0.843 : 0.939, 0.463 * sign),
      2.22,
      0.128,
      0.062,
      pitch,
      yaw,
      'trim',
      MID
    )
    b.box(f(1.046 * sign, 0.996, 0), 0.076, 0.234, 0.921, oak, yaw, 'trim', MID)
    for (const x of [-1, -0.45, 0.41, 1])
      b.box(f(x, 0.904, 0.495 * sign), 0.069, 0.371, 0.072, iron, yaw, 'trim', MID)
  }
  b.beam(hubs[0], hubs[1], 0.099, 0.096, pitch, 7, 'trim', MID)
  contact(b, ground, 0, 0, 1.64, 0.864)
  shadow(0, 0, 0.691, 1.32)
  for (const sign of [-1, 1]) shadow(axle, sign * gauge, 0.129, 0.95)
  barrowLoad(b, f, small, side < 0)
  const workers = troupe.map(([slot, pose, x, z, turn, gaze, hand]) => {
    const foot = pose === 'lean' ? z - 0.266 : z
    contact(b, ground, x, foot, 0.47, 0.35)
    shadow(x, foot, 0.254, 1.51)
    return [slot, pose, x, z, turn, gaze, hand, base(x, foot) - 0.004]
  })
  return { station, side, yaw, origin, workers }
}

export function marketBarrows(b, track, soil, small) {
  return [
    barrow(b, track, soil, small, 3268, 1, 13.58, -0.61, [
      [6, 'lean', 0.051, -0.73, 0.03, 0.39],
      [1, 'talk', 0.879, 0.951, -2.29, -2.7, -1]
    ]),
    barrow(b, track, soil, small, 3784, -1, 13.39, 0.46, [
      [3, 'talk', 0.093, -0.845, 0.23, 0.44, 1],
      [7, 'listen', 0.712, 0.964, -2.53, -2.86],
      [0, 'watch', -1.57, 0.036, 1.73, 1.9]
    ])
  ]
}
