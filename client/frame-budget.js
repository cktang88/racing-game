export const MIN_SCENE_PIXELS = 165000

// Keep HUD pixels independent of the scene resolution. Sample complete
// presents, including animation frames missed behind a software GL fence.
export function frameBudget(software, handheld = false) {
  // A hot GPU can fall behind mid-corner. On phones check twice as
  // often, but keep the same long recovery window to avoid pumping.
  const mobile = handheld && !software
  let count = 0,
    seconds = 0,
    waiting = 0,
    good = 0,
    severe = 0,
    scale = 1,
    quality = 'auto'
  function reset(mode = quality) {
    quality = mode
    count = seconds = waiting = good = severe = 0
    scale = quality === 'speed' ? 0.69 : 1
    return scale
  }
  function frame(dt, submitted, countdown = false) {
    if (quality === 'ultra') return 1
    waiting += Math.max(0, Math.min(0.1, dt))
    if (!submitted) return scale
    severe = waiting > 1 / 16 ? severe + 1 : 0
    seconds += Math.min(0.18, waiting)
    waiting = 0
    // Calibrate on the stationary grid before the driver has to steer.
    // Four severely late frames in a row should not cost a full
    // second before Auto sheds work. A single hitch still averages out.
    const sample = countdown ? (software ? 4 : 12) : software ? 8 : mobile ? 22 : 44
    count++
    const average = seconds / count
    const overloaded = severe >= 4 && !software
    if (!overloaded && count < sample) return scale
    const floor = quality === 'speed' ? 0.55 : software ? 0.75 : 0.6
    const ceiling = quality === 'speed' ? 0.69 : 1
    if (overloaded) {
      severe = 0
      scale = Math.max(floor, scale - 0.3125)
    } else if (average > 1 / 42) scale = Math.max(floor, scale - (average > 1 / 27 ? 0.125 : 0.0625))
    good = average < 1 / 54 ? good + 1 : 0
    if (good >= (mobile && !countdown ? 4 : 2)) {
      scale = Math.min(ceiling, scale + 0.0625)
      good = 0
    }
    seconds = count = 0
    return scale
  }
  function pixels(driving) {
    if (software) return quality === 'ultra' ? (driving ? 1000000 : 1500000) : driving ? MIN_SCENE_PIXELS : 420000
    // Leave maximum quality and the parked car editor at full detail.
    if (mobile && driving && quality !== 'ultra') return 660000
    return quality === 'ultra' ? 4300000 : 2450000
  }
  // A 48 m shadow square at 1024 gives 4.7 cm texels. Reserve the
  // larger map for the editor, Ultra and full-size racing buffers.
  function shadowSize(driving) {
    return driving && quality !== 'ultra' && (mobile || scale < 0.9) ? 1024 : 2048
  }
  return { reset, frame, pixels, shadowSize }
}

// Supersample only the HDR geometry pass during an Ultra race. Prefer a
// two-by-two footprint on smaller canvases, where each sample lands on
// a distinct quarter of the output pixel. Leave room for the half-size
// trace targets and respect the adapter's texture limit in either axis.
export function sceneScale(width, height, limit, ultra) {
  if (!ultra || width < 1 || height < 1) return 1
  const fit = Math.min(limit / Math.max(width, height), Math.sqrt(4800000 / (width * height)))
  return fit >= 2 ? 2 : fit >= 1.5 ? 1.5 : fit >= 1.25 ? 1.25 : 1
}
