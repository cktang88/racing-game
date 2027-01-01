// No tier draws fewer pixels than 1280 × 720 unless the window itself has
// fewer. Smaller pictures are unreadable at speed, even upscaled.
export const MIN_SCENE_PIXELS = 1280 * 720
const FULL_PIXELS = 2450000
const LEAN_DETAIL = 0.45

// Hints can be withheld for privacy. Unreported values leave Adaptive on
// its normal path. Maximum always overrides a conservative first guess.
export function modestDevice({ hardwareConcurrency: cores, deviceMemory: memory }) {
  return (cores > 0 && cores <= 4) || (memory > 0 && memory <= 4)
}

// Keep HUD pixels independent of the scene resolution. Sample complete
// presents, including animation frames missed behind a software GL fence.
export function frameBudget(software, handheld = false, limited = false) {
  // A hot GPU can fall behind mid-corner. On phones check twice as
  // often, but keep the same long recovery window to avoid pumping.
  const mobile = handheld && !software
  const modest = limited && !software
  let count = 0,
    seconds = 0,
    waiting = 0,
    good = 0,
    severe = 0,
    slow = 0,
    lightPass = false,
    lean = false,
    stuck = 0,
    patience = 1,
    raised = Infinity,
    pinned = null,
    scale = 1,
    quality = 'auto'
  function reset(mode = quality) {
    quality = mode
    count = seconds = waiting = good = severe = slow = stuck = 0
    lightPass = lean = false
    patience = 1
    raised = Infinity
    // Start Performance at half size and earn pixels back on a fast
    // countdown. Leave the parked car and the Adaptive preview untouched.
    if (pinned && quality !== 'ultra') {
      lean = lightPass = !!pinned.lean
      scale = pinned.scale
      if (scale <= 0.69) lightPass = true
    } else if (quality === 'speed') scale = software ? 0.69 : 0.5
    else scale = modest && quality === 'auto' ? 0.75 : 1
    return scale
  }
  function frame(dt, submitted, countdown = false) {
    if (quality === 'ultra') return 1
    if (pinned) return scale
    waiting += Math.max(0, Math.min(0.1, dt))
    if (!submitted) return scale
    severe = waiting > 1 / 16 ? severe + 1 : 0
    slow = waiting > 1 / 22 ? slow + 1 : 0
    seconds += Math.min(0.18, waiting)
    waiting = 0
    // Calibrate on the stationary grid before the driver has to steer.
    // Four severely late frames in a row should not cost a full
    // second before Auto sheds work. A single hitch still averages out.
    const sample = countdown ? (software ? 4 : 12) : software ? 8 : mobile ? 22 : 44
    count++
    const average = seconds / count
    // A steady 20 fps can otherwise keep a heavy post-processing pass
    // alive for several seconds while we wait for a 44-frame sample.
    const overloaded = !software && (severe >= 4 || slow >= 8)
    if (!overloaded && count < sample) return scale
    let floor = modest || quality === 'speed' ? 0.5 : 0.6
    if (software) floor = quality === 'speed' ? 0.55 : 0.75
    // Core counts say little about integrated graphics. When the usual
    // floor still cannot hold 34 fps, shorten the scenery ranges and hand
    // the enlargement to the browser instead of the edge-aware upscaler.
    if (!software && !lean) {
      stuck = scale <= floor && (overloaded || average > 1 / 34) ? stuck + 1 : 0
      if (stuck >= 2) {
        if (raised <= 3) patience = Math.min(16, patience * 2)
        lean = lightPass = true
        stuck = 0
      }
    }
    const ceiling = quality === 'speed' ? 0.69 : 1
    // Pixels that were just restored did not fit. Wait twice as long before
    // trying again. Every trip reallocates the buffers and shows as a hitch.
    raised++
    const previous = scale
    if (overloaded) {
      severe = slow = 0
      scale = Math.max(floor, scale - 0.3125)
    } else if (average > 1 / 42) scale = Math.max(floor, scale - (average > 1 / 27 ? 0.125 : 0.0625))
    if (scale < previous && raised <= 2) patience = Math.min(16, patience * 2)
    good = average < 1 / 54 ? good + 1 : 0
    if (good >= (mobile && !countdown ? 4 : 2) * patience) {
      if (lean || scale < ceiling) raised = 0
      if (lean) lean = false
      else scale = Math.min(ceiling, scale + 0.0625)
      good = 0
    }
    // Recover pixels before bringing back shadow maps and indirect light.
    // Flipping the heavy passes on every trip across 0.7 also reallocates
    // render targets and switches shader programs in the middle of a turn.
    if (scale <= 0.69) lightPass = true
    if (scale >= 0.9375) lightPass = false
    seconds = count = 0
    return scale
  }
  function pixels(driving) {
    if (software) {
      if (quality === 'ultra') return driving ? 1000000 : 1500000
      return MIN_SCENE_PIXELS
    }
    // Leave maximum quality and the parked car editor at full detail.
    // A dense laptop panel shouldn't quietly double the racing workload.
    if (quality === 'ultra') return 4300000
    if (driving && (mobile || modest || quality === 'speed')) return MIN_SCENE_PIXELS
    return FULL_PIXELS
  }
  // Only the 3D surface is scaled. All instruments and nameplates keep
  // their CSS size.
  function ratio({ width, height, ratio }, driving) {
    const area = Math.max(1, width * height)
    const ideal = Math.min(ratio, quality === 'ultra' ? 2 : 1.65, Math.sqrt(pixels(driving) / area))
    if (software || quality === 'ultra' || (!driving && quality !== 'speed')) return ideal
    const floor = Math.min(1, Math.sqrt(MIN_SCENE_PIXELS / area) / ideal)
    return ideal * Math.max(driving ? scale : 0.69, floor)
  }
  // Lean mode can be temporary. Prepare both output paths on the grid
  // even when the countdown has already turned the upscaler off.
  function canUpscale() {
    return !software && !mobile && quality !== 'ultra' && pinned?.upscale !== false
  }
  // The canvas keeps the full racing size while the scene shrinks inside it.
  // The upscaler fills the difference. Phones pack their pixels too tightly
  // to show it, and the rescue tier cannot afford the extra pass.
  function output(screen, driving) {
    const inner = ratio(screen, driving)
    if (!driving || lean || !canUpscale()) return inner
    return Math.max(inner, Math.min(screen.ratio, 1.65, Math.sqrt(FULL_PIXELS / Math.max(1, screen.width * screen.height))))
  }
  // Hold one tier for a benchmark. Null returns to frame pacing.
  function pin(tier) {
    pinned = tier
    return reset()
  }
  // The light pass and scene detail follow a separate budget. Keep the
  // inexpensive path stable as the racing buffer recovers, avoiding shader
  // recompilation and shadow reallocations in the middle of a bend.
  function detail(driving) {
    if (!driving) return quality === 'speed' ? 0.69 : 1
    if (lean) return Math.min(LEAN_DETAIL, scale)
    if ((software || modest || lightPass) && quality !== 'ultra') return Math.min(0.69, scale)
    return scale
  }
  function shadows(driving) {
    return (!software || quality === 'ultra') && detail(driving) > 0.7
  }
  // A 48 m shadow square at 1024 gives 4.7 cm texels. Reserve the
  // larger map for the editor, Ultra and full-size racing buffers.
  function shadowSize(driving) {
    return driving && quality !== 'ultra' && (mobile || scale < 0.9) ? 1024 : 2048
  }
  return {
    reset,
    frame,
    pin,
    pixels,
    shadowSize,
    ratio,
    output,
    canUpscale,
    detail,
    shadows,
    get lean() {
      return lean
    }
  }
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
