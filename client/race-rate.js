// Count fresh race pictures, never the page's polling rate. A renderer
// might return only once in several refreshes. Use the real elapsed time,
// independent of capped physics and slow-motion training.
export function raceRate() {
  let start, frames, preset, sample
  function reset() {
    start = undefined
    frames = 0
  }
  function frame(now, drawn, quality) {
    if (drawn !== true) return
    if (start === undefined || preset !== quality || now < start) {
      preset = quality
      start = now
      frames = 0
      return
    }
    frames++
    const elapsed = now - start
    if (elapsed < 2000) return
    sample = { fps: (1000 * frames) / elapsed, quality }
    start = now
    frames = 0
  }
  // Keep the last complete interval in memory while Pause is open.
  return {
    frame,
    reset,
    get latest() {
      return sample
    }
  }
}
