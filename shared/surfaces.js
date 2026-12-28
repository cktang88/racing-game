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
