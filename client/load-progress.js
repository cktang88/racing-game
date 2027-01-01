// Approximate number of generator steps in the landscape on each circuit.
// These are workload weights, not timers. Crossing a stage boundary always
// takes precedence over the estimate (compact builds skip some work).
const scenery = { lido: 1100, caldera: 1800, nami: 370, spire: 1150, delta: 2700, vale: 1440 }
export function buildProgress(id) {
  let done = 0,
    phase = 'road'
  const count = { road: 275, scenery: scenery[id] ?? 1100, cast: 180 }
  const range = { road: [4, 18], scenery: [18, 46], cast: [46, 54] }
  return {
    start(name) {
      phase = name
      done = 0
    },
    step() {
      done++
    },
    get value() {
      const [low, high] = range[phase]
      return Math.min(high - 1, low + Math.floor(((high - low) * done) / count[phase]))
    },
    get label() {
      return phase === 'road'
        ? 'Building road'
        : phase === 'scenery'
          ? 'Building scenery'
          : 'Preparing crowds'
    }
  }
}

export const gridFrames = software => (software ? 2 : 3)

// WebGL can link before drawing the grid. Software GL and WebGPU need
// one real picture first. The overall bar weights the phases, while the
// label always reports completed work in the active phase.
const shaderPhases = {
  'Compiling shaders': [0, 0.68],
  'Preparing shaders': [0.68, 0.95],
  'Preparing effects': [1, 1],
  'Preparing shadows': [0.68, 0.8],
  'Preparing upscaling': [0.68, 0.92],
  'Preparing adaptive shaders': [0.8, 0.92],
  'Finishing GPU work': [0.93, 1],
  'Updating textures': [1, 1]
}

export function shaderStatus(afterGrid, label, done, total) {
  const [low, high] = shaderPhases[label] ?? [0, 1]
  const measured = Number.isFinite(done) && Number.isFinite(total) && total > 0
  const count = measured ? Math.max(0, Math.min(done, total)) : 0
  const fraction = measured ? low + (high - low) * count / total : low
  const percent = afterGrid ? 80 + Math.floor(13 * fraction) : 75 + Math.floor(8 * fraction)
  return [measured ? label + ' ' + count + '/' + total : label, percent, 'shaders']
}

export function gridStatus(status, software, complete, submitted) {
  const [, value, phase] = status
  if (phase === 'shaders' || phase === 'held' || value < 84) return status
  // The second software pass may only check a fence on the existing grid.
  // Never announce a second draw until the renderer actually requests one.
  if (phase === 'first' && complete) return ['Preparing shaders', 80, 'shaders']
  const count = gridFrames(software)
  const frame = Math.min(complete + 1, count)
  const title = (submitted ? 'Finishing grid ' : 'Rendering grid ') + frame + '/' + count
  if (phase === 'first') return [title, submitted ? 79 : 76]
  if (!complete) return [title, submitted ? 89 : 84]
  const progress = (complete - 1 + (submitted ? 0.8 : 0)) / (count - 1)
  return [title, Math.min(99, 94 + Math.round(5 * progress))]
}

// Measure from the first milestone seen. A warm grid can skip scenery
// entirely. Repeated frames at the same milestone must not wind a timer
// down to zero while the browser is still compiling the first picture.
export function estimateLoad(firstFrameSeconds = 0, garage = false) {
  let start, first, previous, estimate, measured
  return (now, percent, graphicsSeconds = firstFrameSeconds, compiling = false) => {
    if (start == null) {
      start = now
      first = previous = percent
    }
    const elapsed = (now - start) / 1000
    // A scenery estimate cannot predict driver compilation or queue drains.
    // Keep elapsed time alongside the driver's real completion counts.
    // The garage fits a body and builds the room concurrently. The 12%
    // body milestone includes renderer startup, so extrapolating from it
    // greatly overstates the wait. Only estimate the actual first draw.
    if (compiling || (garage && percent < 84)) {
      estimate = undefined
      previous = percent
      return elapsed >= 1 ? Math.floor(elapsed) + ' s elapsed' : ''
    }
    if (percent > previous) {
      previous = percent
      if (elapsed >= 0.55 && percent - first >= 9 && percent < 93) {
        // Geometry and texture throughput predict the work *until* the
        // first submit. Shaders and the GPU fence then cost additional
        // time. The actual adapter may only become known after startup.
        const end = graphicsSeconds ? 84 : 100
        const build = elapsed * Math.max(0, end - percent) / (percent - first)
        const remaining = build + graphicsSeconds * (percent >= 87 ? 0.22 : 1)
        const next = elapsed + remaining
        estimate = estimate == null || percent >= 84 ? next : 0.74 * next + 0.26 * estimate
        measured = elapsed
      }
    }
    // Use elapsed time during network or GPU stalls, and whenever there
    // is too little work left to make a meaningful prediction.
    if (estimate && estimate - elapsed > 0.6 && elapsed - measured < 2.5)
      return 'About ' + Math.ceil(estimate - elapsed) + ' s left'
    return elapsed >= 1 ? Math.floor(elapsed) + ' s elapsed' : ''
  }
}
