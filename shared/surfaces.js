import { HALF_WIDTH } from './track.js'

// All sizes are metres. Height is relative to the grade under the feature.
export const JUMP = { run: 12, half: 2.1, height: 1.7, guide: 6.5 }
export const PAD = { half: 1.6, span: 4 }
export const LOOSE = { half: 2.5, span: 9 }

// Lateral coordinate and distance behind the timing line for each grid slot.
export function gridSlots(track) {
  // On Nami the front row starts closer to its preferred lanes, leaving
  // room for a launch through the centre from the middle row.
  const nami = track.id === 'nami'
  return [
    [0, 12],
    [-5, 12],
    [5, 12],
    [2.5, 19],
    [-2.5, 19],
    [nami ? 5.75 : -5, 5],
    [nami ? -5 : 5, 5],
    [nami ? 3.25 : 0, 5]
  ]
}

// Main road only. Distances in metres, side -1 left / +1 right.
// Leave room outside the usual pickup lanes to use as a passing line.
export const shoulders = {
  lido: [
    [498, 554, 1, 3.3], [673, 765, -1, 3.5], [1290, 1358, 1, 3.2],
    [1692, 1742, 1, 3.3], [2270, 2368, 1, 3.4], [2552, 2630, -1, 3.2]
  ],
  caldera: [
    [478, 610, 1, 3.5], [1258, 1318, -1, 3.2], [1400, 1480, -1, 3.3],
    [1526, 1622, -1, 3.5], [1640, 1710, 1, 3.4], [1878, 1936, -1, 3.3],
    [2304, 2376, -1, 3.2], [2462, 2550, -1, 3.5]
  ],
  nami: [
    [208, 259, -1, 3.4], [590, 660, -1, 3.2], [967, 1050, -1, 3.3],
    [1242, 1300, 1, 3.5], [1448, 1510, -1, 3.4], [2548, 2625, -1, 3.3]
  ]
}

// The same taper and windblown edge drive tyre contact and the deck mesh.
export function shoulderWidth([start, end, , width], s) {
  const t = Math.max(0, Math.min(1, (s - start) / 13, (end - s) / 13))
  return t * t * (3 - 2 * t) * (width + 0.12 * Math.sin(s * 0.51) + 0.055 * Math.sin(s * 1.7))
}

export function onShoulder(track, s, x) {
  if (Math.abs(x) < HALF_WIDTH - 3.75) return false
  const at = track.local(s)
  for (const span of shoulders[track.id]) {
    if (at > span[0] && at < span[1] && x * span[2] > HALF_WIDTH - shoulderWidth(span, at)) return true
  }
  return false
}
