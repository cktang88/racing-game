import { at, frame, tau } from './lido-batch.js'
import { fountainStation } from './course-cues.js'

const { cos, sin, hypot } = Math
// Local X runs from the spout to the opposite basin, whichever side
// of the road the fountain sits on. Y is height above this cross-section.
export const nozzle = { x: -10.4, y: 3.14 }
export const basin = { x: 11.58, y: 1.28 }
export const fountains = [
  { s: fountainStation - 20, side: -1, start: 0, flight: 2.22 },
  { s: fountainStation, side: 1, start: 0.2, flight: 2.5 },
  { s: fountainStation + 20, side: -1, start: 0.46, flight: 2.33 }
]

const gold = 0xcba060, bronze = 0x7c8063, patina = 0x31483e, cream = 0xffebc3
const detail = 185

function corbels(b, p, yaw, side) {
  // The inner course continues under the parapet. Two consoles carry
  // the outer edge of each cistern above the lower arcades.
  b.box(p(side * 11.56, -0.68), 5.2, 0.92, 4.65, 0xd0976a, yaw, 'ashlar')
  b.box(p(side * 11.56, -0.19), 5.36, 0.22, 4.79, cream, yaw, 'ashlar')
  for (const z of [-1.49, 1.49]) {
    b.beam(p(side * 8.34, -4.33, z), p(side * 13.53, -0.78, z), 0.77, 0.46, cream, 5, 'ashlar')
    b.box(p(side * 9.14, -4.46, z), 1.34, 0.79, 1.21, 0xb9764c, yaw, 'ashlar')
  }
}

// A cast sea creature coiled around the pipe. Rings are normal to the
// spine, broadening at the crest of the head and narrowing at the fork.
function dolphin(b, p, flight) {
  b.beam(p(-11.87, -0.09), p(-11.87, 0.23), 1.87, 1.77, cream, 12, 'ashlar')
  b.beam(p(-11.87, 0.23), p(-11.87, 1.01), 1.58, 1.37, 0xc78153, 12, 'ashlar')
  b.beam(p(-11.87, 1.01), p(-11.87, 1.24), 1.67, 1.7, gold, 12, 'pearl')
  b.beam(p(-11.87, 1.24), p(-11.87, 1.26), 1.7, 0.02, patina, 12, 'pearl')
  const spine = [
    [-13.3, 3.41, 0.13], [-13.01, 3.2, 0.24], [-13.28, 2.53, 0.34],
    [-13.1, 1.94, 0.49], [-12.62, 1.51, 0.58], [-12.03, 1.42, 0.72],
    [-11.42, 1.66, 0.86], [-11.14, 2.12, 0.91], [-11.06, 2.51, 0.72],
    [-10.84, 2.77, 0.51], [-10.61, 2.96, 0.38]
  ]
  const curve = []
  for (let i = 0; i < spine.length - 1; i++) {
    const a = spine[Math.max(i - 1, 0)], d = spine[Math.min(spine.length - 1, i + 2)]
    const u = spine[i], v = spine[i + 1]
    curve.push(u, u.map((n, j) => (9 * (n + v[j]) - a[j] - d[j]) / 16))
  }
  curve.push(spine.at(-1))
  const bands = curve.map(([x, y, radius], i) => {
    const a = curve[Math.max(0, i - 1)], d = curve[Math.min(curve.length - 1, i + 1)]
    const dx = d[0] - a[0], dy = d[1] - a[1], length = hypot(dx, dy)
    return Array.from({ length: 29 }, (_, k) => {
      const angle = tau * k / 28
      const fluted = radius * (1 + 0.049 * cos(14 * angle + i * 0.57))
      const r = fluted * cos(angle) / length
      const light = 0.81 + 0.42 * cos(angle - 0.4) + 0.15 * sin(angle * 4 + i)
      const stain = cos(5 * angle + 2 * i)
      const paint = stain < -0.7 ? 0x42655b : stain > 0.7 ? 0xa38656 : bronze
      return [...p(x - r * dy, y + r * dx, fluted * sin(angle)), k / 28, i / 3, light, paint]
    })
  })
  b.sheet(bands, bronze, 'pearl')
  for (const sign of [-1, 1]) {
    const fin = (x, y, z) => p(x, y, z * sign)
    for (const [x, y, radius, colour] of [[-11.13, 2.46, 0.168, gold], [-11.1, 2.48, 0.098, 0x1b242c]]) {
      const z = radius < 0.15 ? 0.824 : 0.778
      b.beam(fin(x, y, z - 0.22), fin(x, y, z), radius, radius, colour, 10, 'pearl', detail)
      b.beam(fin(x, y, z), fin(x, y, z + 0.024), radius, 0, colour, 10, 'pearl', detail)
    }
    const brow = u => fin(-10.86 - 0.98 * u, 2.53 + 0.19 * sin(5.1 * u) - 0.14 * u, 0.68 - 0.45 * u ** 3)
    for (let k = 0; k < 9; k++) {
      const r = 0.112 - 0.008 * k
      b.beam(brow(k / 9), brow((k + 1) / 9), r, r - 0.008, gold, 6, 'pearl', detail)
    }
    const fan = (base, tip) => {
      for (let k = 0; k < 5; k++) {
        const a = k / 5, d = (k + 1) / 5
        b.face([base, tip(a), tip(d)], k % 2 ? bronze : 0x677459, 'pearl', null, 0.75, 1, detail)
        b.beam(base, tip(a), 0.042, 0.019, gold, 4, 'pearl', detail)
      }
    }
    fan(fin(-13.06, 3.12, 0), u => fin(-13.33 + 0.41 * u, 3.46 + 0.56 * sin(u * 1.68), 1.06 * u))
    fan(fin(-11.21, 1.88, 0.74), u => fin(-12.46 + 0.57 * u, 1.52 + 0.89 * u, 1.02 + 0.41 * sin(u * 3.1)))
    for (let k = 0; k < 4; k++) {
      const x = -12.78 + 0.188 * k
      b.beam(fin(x, 1.45, 0.51), fin(x + 0.32, 1.9, 0.66), 0.054, 0.017, gold, 5, 'pearl', detail)
    }
  }
  // The flared mouth points along the actual launch velocity.
  const dx = basin.x - nozzle.x, dy = basin.y - nozzle.y + 4.905 * flight * flight
  const mouth = u => p(nozzle.x + u * dx / hypot(dx, dy), nozzle.y + u * dy / hypot(dx, dy))
  b.beam(mouth(-0.51), mouth(-0.12), 0.32, 0.41, patina, 14, 'pearl')
  b.beam(mouth(-0.13), mouth(0), 0.46, 0.45, gold, 16, 'pearl')
  b.beam(mouth(0), mouth(0.018), 0.45, 0.299, gold, 16, 'pearl')
  b.beam(mouth(0.018), mouth(-0.32), 0.299, 0.19, 0x192a2c, 16, 'pearl')
}

function bowl(b, p) {
  const rows = [
    [-0.1, 1.41, 0.61], [0.23, 1.24, 0.81], [0.29, 1.36, 1], [0.41, 1.31, 0.47],
    [1.12, 1.96, 0.86], [1.24, 1.94, 0.71], [1.29, 2.06, 0.94], [1.43, 2.07, 1],
    [1.48, 1.91, 1.1], [1.28, 1.76, 0.51]
  ]
  b.sheet(rows.map(([y, r, gain], j) => Array.from({ length: 41 }, (_, k) => {
    const a = tau * k / 40
    const w = r + (k % 2) * (j === 4 ? 0.091 : 0)
    return [...p(basin.x + w * cos(a), y, w * sin(a)), k / 10, y / 3, gain, j === 6 ? gold : cream]
  })), cream, 'ashlar')
  const water = [1.79, 1.66, 1.47, 1.32, 1.22, 0.85, 0.64, 0.5, 0.03, 0]
  b.sheet(water.map((r, j) => Array.from({ length: 25 }, (_, k) => {
    const a = tau * k / 24
    const ripple = sin(6 * a + 5 * j) * cos(a * 5 - j)
    const y = basin.y + 0.024 * ripple * r
    const value = j === 0 ? 0.21 : 0.75 + 0.4 * ripple
    return [...p(basin.x + r * cos(a), y, r * sin(a)), 0, 0, value]
  })), 0x68a399, 'pearl')
}

export function aqueductFountains(b, track) {
  for (const { s, side, flight } of fountains) {
    const yaw = track.sample(s).heading
    const local = frame(at(track, s), yaw)
    const p = (x, y, z) => local(-side * x, y, z)
    corbels(b, p, yaw, -1)
    corbels(b, p, yaw, 1)
    dolphin(b, p, flight)
    bowl(b, p)
  }
}
