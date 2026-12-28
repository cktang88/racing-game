// Geometry bakes and tools run to completion. Interactive callers can instead
// advance the same deterministic builders between animation frames.
export function finishBuild(steps) {
  let step
  do step = steps.next()
  while (!step.done)
  return step.value
}
