// Keep HUD pixels independent of the scene resolution. Sample complete
// presents, including animation frames missed behind a software GL fence.
export function frameBudget(software) {
  let count = 0,
    seconds = 0,
    waiting = 0,
    good = 0,
    scale = 1,
    quality = 'auto'
  function reset(mode = quality) {
    quality = mode
    count = seconds = waiting = good = 0
    scale = quality === 'speed' ? 0.69 : 1
    return scale
  }
  function frame(dt, submitted) {
    if (quality === 'ultra') return 1
    waiting += Math.max(0, Math.min(0.1, dt))
    if (!submitted) return scale
    seconds += Math.min(0.18, waiting)
    waiting = 0
    if (++count < (software ? 8 : 44)) return scale
    const average = seconds / count
    const floor = quality === 'speed' ? 0.55 : software ? 0.75 : 0.6
    const ceiling = quality === 'speed' ? 0.69 : 1
    if (average > 1 / 42) scale = Math.max(floor, scale - (average > 1 / 27 ? 0.125 : 0.0625))
    good = average < 1 / 54 ? good + 1 : 0
    if (good >= 2) {
      scale = Math.min(ceiling, scale + 0.0625)
      good = 0
    }
    seconds = count = 0
    return scale
  }
  function pixels(driving) {
    if (software) return quality === 'ultra' ? (driving ? 1000000 : 1500000) : driving ? 260000 : 910000
    return quality === 'ultra' ? 4300000 : 2450000
  }
  return { reset, frame, pixels }
}
