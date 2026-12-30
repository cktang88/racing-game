import { valeShoulders } from './vale.js'
import { spireShoulders } from './spire.js'
import { deltaShoulders } from './delta.js'
import { HALF_WIDTH } from './track.js'

// All sizes are metres. Height is relative to the grade under the feature.
export const JUMP = { run: 12, half: 2.1, height: 1.7, guide: 6.5 }
export const PAD = { half: 1.6 }
export const LOOSE = { half: 2.5, span: 9 }

// Pad stations mark the centre of a strip. The lane width is fixed,
// but the length follows the available run on each part of the circuit.
export function padSpan(feature) {
  return feature.length / 2
}

// Lateral coordinate and distance behind the timing line for each grid slot.
export function gridSlots(track) {
  // On longer straights the front row starts closer to its preferred lanes, leaving
  // room for a launch through the centre from the middle row.
  const staggered = ['nami', 'spire', 'delta', 'vale'].includes(track.id)
  return [
    [0, 12],
    [-5, 12],
    [5, 12],
    [2.5, 19],
    [-2.5, 19],
    [staggered ? 5.75 : -5, 5],
    [staggered ? -5 : 5, 5],
    [staggered ? 3.25 : 0, 5]
  ]
}

// Main road only. Distances in metres, side -1 left / +1 right.
// Widths at one quarter, halfway and three quarters along each bank.
// The ends meet the wall. Keep the passing lanes clear at pickup rows.
export const shoulders = {
  vale: valeShoulders, spire: spireShoulders, delta: deltaShoulders,
  lido: [
    [498, 554, 1, 3.7, 6.3, 2.6], [673, 765, -1, 6.7, 4.8, 5.6],
    [1290, 1358, 1, 5.8, 3.5, 2.3], [1692, 1742, 1, 2.1, 3.6, 5.1],
    [2270, 2368, 1, 4.6, 3.2, 7.1], [2552, 2630, -1, 5.2, 3, 4.3]
  ],
  caldera: [
    [478, 610, 1, 4.8, 7.2, 3.7], [1258, 1318, -1, 5.3, 6.6, 2.8],
    [1400, 1480, -1, 2.9, 5.4, 6.9], [1526, 1622, -1, 3.8, 5.1, 6.4],
    [1640, 1710, 1, 6.5, 3.6, 2.2], [1878, 1936, -1, 4.1, 5.6, 3.1],
    [2304, 2376, -1, 5.7, 4.3, 6.2], [2462, 2550, -1, 3.1, 6.9, 4.7]
  ],
  nami: [
    [208, 259, -1, 4.8, 3.5, 2.2], [590, 660, -1, 2.8, 6.3, 3.2],
    [967, 1050, -1, 2.3, 3.4, 5.7], [1242, 1300, 1, 5.1, 3.1, 4.6],
    [1448, 1510, -1, 5.9, 4, 2.1], [2548, 2625, -1, 3.3, 6.6, 4.1]
  ]
}

export function shoulderWidth(span, s) {
  if (s <= span[0] || s >= span[1]) return 0
  const u = 4 * (s - span[0]) / (span[1] - span[0])
  const i = Math.floor(u)
  const t = u - i
  const a = i === 0 ? 0 : span[i + 2]
  const b = i === 3 ? 0 : span[i + 3]
  const width = a + (b - a) * t * t * (3 - 2 * t)
  return width * (1 + 0.018 * Math.sin(s * 0.51) + 0.009 * Math.sin(s * 1.7))
}

export function shoulderInset(track, s, side) {
  for (const span of shoulders[track.id]) {
    if (span[2] === side && s > span[0] && s < span[1]) return shoulderWidth(span, s)
  }
  return 0
}

export function onShoulder(track, s, x) {
  const inset = shoulderInset(track, track.local(s), Math.sign(x))
  return inset > 0 && Math.abs(x) > HALF_WIDTH - inset
}

export function onGravel(track, s, route) {
  if (!track.gravel || route) return false
  const station = track.local(s)
  return station >= track.gravel[0] && station < track.gravel[1]
}
