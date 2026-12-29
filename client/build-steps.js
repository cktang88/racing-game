// Geometry bakes and tools run to completion. Interactive callers can instead
// advance the same deterministic builders between animation frames.
export function finishBuild(steps) {
  let step
  do step = steps.next()
  while (!step.done)
  return step.value
}

// One slice per animation frame. Check pending discrete input between
// chunks as well as the clock. Each call still makes forward progress.
export function advanceBuild(steps) {
  const until = performance.now() + 6
  const scheduling = globalThis.navigator?.scheduling
  do {
    if (steps.next().done) return true
  } while (performance.now() < until && !scheduling?.isInputPending?.())
  return false
}
