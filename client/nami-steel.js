// Tap holes in the three middle bays of the elevated blast mains.
// The ironwork, incandescent lips and falling fragments share one origin.
export const taps = [0.09, 0.47, 0.25].map((start, i) => ({
  x: 189.855 + (i - 1) * 7.71,
  y: 38.16,
  z: 525.71,
  start
}))
