import { streetGuests } from './nami-pedestrians.js'
import { frame } from './nami-batch.js'
import { signUV } from './nami-graphics.js'

const rail = 0x889bab,
  steel = 0x45556b,
  tar = 0x18212c,
  clay = 0xaf6131
const sand = 0xdbb361,
  ice = 0x99eeff,
  amber = 0xffbd73

// Only guard the open edge. Leave the shop stoops, station entrance,
// gangways and loading breaks clear. The outside of the rail is the sea.
// prettier-ignore
const guarded = {
  left: [
    [530,594],[611,673],[1233,1318],[1353,1406],[1421,1474],[1483,1534],[1547,1597],
    [2550,2645],[2698,2732],[2744,2778],[2796,2811],[2879,2941]
  ],
  right: [
    [524,575],[591,633],[780,865],[1032,1068],[1430,1484],[1503,1567],[1580,1615],
    [2420,2484],[2512,2560],[2640,2677],[2706,2715],[2727,2751],[2809,2838],[2843,2891],[2900,2941]
  ]
}

function between(a, b, t, up = 0) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + up, a[2] + (b[2] - a[2]) * t]
}

// Slot the drain lid into the two actual gutter vertices, including on a
// crowned bend. Its grille and frame fit even on the shortest sections.
function drain(b, a, c) {
  const near = t => between(a.walk[1], c.walk[1], t, 0.008)
  const far = t => between(a.walk[2], c.walk[2], t, 0.008)
  const slat = (s, t, up, color) => {
    const point = (f, x) => between(near(f), far(f), x, up)
    b.face([point(s, 0), point(s, 1), point(t, 1), point(t, 0)], color)
  }
  slat(0.4, 0.62, 0, tar)
  for (let i = 0; i < 7; i++) slat(0.4 + i * 0.035, 0.411 + i * 0.035, 0.009, rail)
}

function fender(b, f, h, y, odd) {
  // Creosote piles and rubber rub strips step down to the floating berth.
  const height = Math.min(y - 0.51, 5.86)
  const foot = 1.04 - y
  b.box(f(0, foot + 0.5 * height, -0.48), 0.62, height, 0.49, odd ? clay : steel, h)
  b.box(f(0, foot + 0.46 * height, -0.74), 0.43, height * 0.88, 0.24, tar, h)
  for (const t of [0.09, 0.79]) b.box(f(0, foot + t * height, -0.66), 0.73, 0.15, 0.52, steel, h)
  b.box(f(0, foot + height, -0.51), 0.68, 0.18, 0.57, sand, h)
  const shade = odd ? amber : ice
  b.box(f(0, -0.35, -0.49), 0.84, 0.31, 0.31, tar, h)
  b.box(f(0, -0.41, -0.66), 0.7, 0.117, 0.074, shade, h, 'flat', 1.68)
  b.halo(f(0, -0.47, -0.81), 3.2, 2.71, shade, h, 0.83)
  b.reflect(f(0, 0.057 - y, -0.86), 7.6, 11 + y * 0.64, shade, h + Math.PI, 0.42)
}

function post(b, track, row, side, i, working) {
  const p = row.walk[4],
    h = track.sample(row.s).heading + (side * Math.PI) / 2
  const f = frame(p, h)
  // The larger lamp housing already reaches through the deck.
  if (i % 4 !== 1) b.beam(f(0, -0.065, 0), f(0, 1.066, 0), 0.102, steel, 'steel', 0.095, 1, false)
  if (i % 4 === 1) {
    const lamp = working ? amber : ice
    b.box(f(0, 0.66, 0), 0.24, 1.36, 0.24, steel, h)
    b.box(f(0, 1.21, 0), 0.27, 0.14, 0.271, lamp, h, 'flat', 1.61)
    b.halo(f(0, 1.21, 0.21), 1.74, 1.85, lamp, h, 0.91)
  } else if (i % 4 === 2 && working) {
    // A low horn cleat and a pair of contrasting end bands.
    b.box(f(0, 0.067, 0.47), 0.94, 0.135, 0.54, tar, h)
    for (const sign of [-1, 1]) {
      b.cable(f(0, 0.13, 0.47), f(sign * 0.4, 0.48, 0.47), 0.236, tar)
      b.box(f(sign * 0.39, 0.49, 0.47), 0.341, 0.094, 0.32, sand, h)
    }
  }
  if (i % 5 === 3 && p[1] > 2.6) fender(b, f, h, p[1], i % 2)
}

export function berthEdge(b, track, side, rows) {
  b.zone('Moorings')
  const spans = side < 0 ? guarded.left : guarded.right
  let open = false
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      c = rows[i]
    const s = (a.s + c.s) * 0.5
    if (i % 4 === 2) drain(b, a, c)
    if (!spans.some(([lo, hi]) => s > lo && s < hi)) {
      open = false
      continue
    }
    const working = s < 700 || (s > 1340 && s < 2640)
    if (!open) post(b, track, a, side, i - 1, working)
    post(b, track, c, side, i, working)
    open = true
    const x = a.walk[4],
      z = c.walk[4]
    b.cable(between(x, z, 0, 1.026), between(x, z, 1, 1.026), 0.081, working ? sand : rail)
    b.cable(between(x, z, 0, 0.52), between(x, z, 1, 0.52), 0.052, rail)
    if (!working) b.cable(between(x, z, 0, 0.26), between(x, z, 1, 0.26), 0.039, steel)
    if (working) {
      // Paint the coping in short worn blocks, in the local grade.
      const stripe = (t, u) => between(a.walk[u], c.walk[u], t, 0.009)
      for (let k = 0; k < 4; k++) {
        const t = k * 0.25
        b.face(
          [stripe(t, 4), stripe(t + 0.053, 5), stripe(t + 0.245, 5), stripe(t + 0.192, 4)],
          k % 2 ? tar : sand
        )
      }
    }
  }
}

// From the observation wheel stop, a switchback flight reaches the launch
// pontoon beside the canal. Derive every tread and post from the height
// difference so the two paths still meet if the local road grade changes.
export function ferryLanding(b, track) {
  b.zone('Moorings')
  const p = track.sample(2841, 20.92)
  const h = p.heading + Math.PI / 2
  const y = p.y - 0.56,
    low = 1.09
  const f = frame([p.x, 0, p.z], h)
  const box = (x, y, z, w, a, d, c) => b.box(f(x, y, z), w, a, d, c, h)
  const span = 7.8
  const mid = (y + low) / 2
  box(-1.1, y - 0.18, -0.31, 2.23, 0.36, 3.83, steel)
  box(span + 0.98, mid - 0.17, -2.19, 2.05, 0.34, 3.96, steel)
  box(1.62, low - 0.42, -4.16, 17.8, 0.84, 5.47, rail)
  box(1.62, low - 0.34, -6.93, 17.87, 0.32, 0.18, tar)
  for (const sign of [-1, 1]) {
    const x = sign > 0 ? span : 0
    const z = sign > 0 ? -3.19 : -1.2
    const rise = sign > 0 ? mid : y
    const at = (t, up = 0, dz = 0) => f(x - sign * span * t, rise + (low - mid) * t + up, z + dz)
    for (let i = 0; i < 26; i++)
      b.box(at((i + 0.5) / 26, -0.073), 0.308, 0.16, 1.88, i % 13 === 0 ? sand : rail, h)
    for (const side of [-1, 1]) {
      const dz = side * 0.91
      b.beam(at(0, -0.14, dz), at(1, -0.14, dz), 0.22, steel)
      b.cable(at(0, 0.98, dz), at(1, 0.98, dz), 0.083, sand)
      for (let i = 0; i <= 5; i++) b.cable(at(i / 5, -0.01, dz), at(i / 5, 1.02, dz), 0.068, rail)
    }
  }
  for (const x of [8.24, 9.42])
    for (const z of [-0.49, -3.93]) box(x, mid / 2 - 0.2, z, 0.31, mid + 0.11, 0.31, steel)
  for (const [x, z] of [
    [-2.18, -2.17],
    [-2.18, 0.78],
    [0, -2.17]
  ]) {
    box(x, y * 0.5 - 0.19, z, 0.26, y + 0.18, 0.26, steel)
  }
  for (const [x, z, u, v] of [
    [-2.18, 0.78, -2.18, -2.17],
    [-2.18, -2.17, 0, -2.17],
    [9.72, -0.25, 9.72, -4.15],
    [7.8, -0.25, 9.72, -0.25],
    [7.8, -4.15, 9.72, -4.15]
  ]) {
    const elevation = x < 0 ? y : mid
    b.cable(f(x, elevation + 0.96, z), f(u, elevation + 0.96, v), 0.089, sand)
    for (const [a, q] of [
      [x, z],
      [u, v]
    ])
      b.cable(f(a, elevation, q), f(a, elevation + 1, q), 0.076, rail)
  }
  for (const x of [-6.62, -2.54, 1.8, 5.6, 9.93]) {
    box(x, 0.61, -7.02, 0.46, 1.53, 0.39, tar)
    box(x, 1.43, -7.02, 0.48, 0.13, 0.42, sand)
    box(x, 1.28, -6.35, 0.23, 0.43, 0.23, steel)
    box(x, 1.51, -6.35, 0.63, 0.12, 0.31, tar)
    if (x > -3 && x < 9) continue
    box(x, 1.88, -5.88, 0.14, 3.89, 0.14, steel)
    b.box(f(x, 3.76, -5.88), 0.31, 0.42, 0.33, amber, h, 'flat', 1.93)
    b.halo(f(x, 3.76, -6.11), 4, 5.2, amber, h, 1.01)
    b.reflect(f(x, 0.06, -7.1), 6.4, 16, amber, h + Math.PI, 0.94)
  }
  box(-1.89, y + 1.47, -1.41, 0.19, 3.03, 0.19, steel)
  box(-1.89, y + 2.7, -1.35, 1.28, 1.33, 0.25, tar)
  b.panel(f(-1.89, y + 2.7, -1.21), 1.18, 1.18, h, 'paper', signUV('pier'))
  streetGuests(b, 'conversation', 2843, 1, f(-2.58, low, -4.27), h)
}

// A sheltered stop opposite Pier One. There is room to walk between
// the bench, the illuminated service board and the edge of the paving.
export function pierStop(b, track) {
  b.zone('Moorings')
  const p = track.sample(2725, -13.7)
  const h = p.heading - Math.PI / 2
  const f = frame([p.x, p.y - 0.31, p.z], h)
  const box = (x, y, z, w, a, d, c) => b.box(f(x, y, z), w, a, d, c, h)
  // Wet flags from the same concrete as the path. The shaded rear row
  // sits under the bench and a warm pool falls below the departures board.
  box(0, -0.285, 0, 10.8, 0.55, 3.78, steel)
  for (let i = 0; i < 9; i++) {
    const left = -5.4 + i * 1.2
    const right = left + 1.19
    for (let j = 0; j < 3; j++) {
      const back = -1.89 + j * 1.26
      const front = back + 1.25
      b.face(
        [f(left, 0, front), f(right, 0, front), f(right, 0, back), f(left, 0, back)],
        i < 5 ? 0x9bafbf : 0xc2b5a3,
        'quay',
        [left / 24, front / 24, right / 24, back / 24],
        j === 0 ? 1.71 : 0.73,
        [0.31, 0.89, 0.94][j]
      )
    }
    b.face(
      [
        f(left, 0.012, 1.42),
        f(right - 0.02, 0.012, 1.42),
        f(right - 0.02, 0.012, 1.21),
        f(left, 0.012, 1.21)
      ],
      sand
    )
  }
  for (const x of [-4.51, 0, 4.51]) {
    box(x, 1.61, -1.09, 0.16, 3.24, 0.16, steel)
    b.beam(f(x, 2.1, -1.09), f(x, 3.18, 0.68), 0.135, steel)
    box(x, 3.12, 0, 0.16, 0.15, 3.56, rail)
  }
  box(0, 3.25, 0, 10.13, 0.18, 3.65, steel)
  box(0, 3.12, 1.76, 10.14, 0.27, 0.18, tar)
  b.box(f(0, 3.13, 1.86), 10.11, 0.096, 0.053, ice, h, 'flat', 1.58)
  b.halo(f(0, 2.95, 1.86), 11.15, 3, ice, h, 0.39)
  box(0, 1.58, -1.18, 9.23, 2.88, 0.16, tar)
  b.panel(f(-2.29, 1.97, -1.06), 4.07, 1.48, h, 'paper', signUV('ferry'))
  b.panel(f(2.25, 1.94, -1.06), 4.05, 0.98, h, 'paper', signUV('service'))
  b.box(f(2.26, 2.87, -0.92), 3.95, 0.082, 0.12, amber, h, 'flat', 1.74)
  for (const x of [-3.82, -3.01, -2.2, -1.39, -0.58]) {
    box(x, 0.24, -0.57, 0.12, 0.51, 0.33, steel)
    box(x, 0.49, -0.57, 0.76, 0.082, 0.63, clay)
    box(x, 0.77, -0.89, 0.76, 0.64, 0.072, clay)
  }
  // A ribbed roller case next to the bench, a smaller one tucked under
  // the service board. Keep the walking strip in front of them open.
  function suitcase(x, z, angle, height, color) {
    const yaw = h + angle
    const at = frame(f(x, 0, z), yaw)
    b.box(at(0, 0.038, 0), 0.41, 0.076, 0.24, tar, yaw)
    b.box(at(0, 0.068 + height / 2, 0), 0.49, height, 0.32, color, yaw)
    for (const k of [-1, 1]) {
      const u = k * 0.117
      b.cable(at(u, 0.056 + height, -0.11), at(u, 0.96, -0.11), 0.022, rail)
      b.cable(at(u, 0.13, 0.16), at(u, height, 0.16), 0.033, steel)
    }
    b.box(at(0, 0.97, -0.11), 0.28, 0.048, 0.053, tar, yaw)
    b.box(at(0.08, height + 0.023, 0.17), 0.135, 0.078, 0.014, sand, yaw)
  }
  suitcase(-3.04, 0.31, -0.37, 0.63, 0xba512f)
  suitcase(1.57, -0.42, 0.15, 0.48, 0x338389)
  streetGuests(b, 'queue', 2727, -1, f(2.15, 0, 0.38), h)
  streetGuests(b, 'commuter', 2721, -1, f(-3.77, 0, 0.52), h)
}
