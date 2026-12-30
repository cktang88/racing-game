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

// The renderer reports 84 at first submit. Count each subsequent draw and
// fence separately, keeping 100 reserved for a fully presented grid.
export function gridStatus(status, software, complete, submitted) {
  if (!complete && !submitted && status[1] < 84) return status
  const count = gridFrames(software)
  const frame = Math.min(complete + 1, count)
  const progress = (complete + (submitted ? 0.6 : 0)) / count
  return [
    (submitted ? 'Finishing grid ' : 'Rendering grid ') + frame + '/' + count,
    Math.min(99, 84 + Math.round(15 * progress))
  ]
}

// Measure from the first milestone seen. A warm grid can skip scenery
// entirely. Repeated frames at the same milestone must not wind a timer
// down to zero while the browser is still compiling the first picture.
export function estimateLoad(firstFrameSeconds = 0) {
  let start, first, previous, estimate, measured
  return (now, percent, graphicsSeconds = firstFrameSeconds) => {
    if (start == null) {
      start = now
      first = previous = percent
    }
    const elapsed = (now - start) / 1000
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
