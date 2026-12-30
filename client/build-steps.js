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
export function advanceBuild(steps, progress) {
  const until = performance.now() + 6
  const scheduling = globalThis.navigator?.scheduling
  do {
    const step = steps.next()
    if (step.done) return true
    progress?.step()
    if (step.value === endFrame) return false
  } while (performance.now() < until && !scheduling?.isInputPending?.())
  return false
}

// GPU uploads enqueue work much faster than it runs. Let the browser present
// even when command submission alone hasn't exhausted the CPU budget.
export const endFrame = Symbol('endFrame')

// Walk even hidden objects, in Three's traversal order. Builders must not
// reparent children in the visitor.
export function* visitSteps(root, visit) {
  const stack = [root]
  let remaining = 96
  while (stack.length) {
    const object = stack.pop()
    visit(object)
    const children = object.children
    for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
    if (!--remaining) {
      remaining = 96
      yield
    }
  }
}
