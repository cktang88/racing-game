import { frame } from './nami-batch.js'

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
  b.beam(f(0, -0.065, 0), f(0, 1.066, 0), 0.102, steel, 'steel', 0.095, 1, false)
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
