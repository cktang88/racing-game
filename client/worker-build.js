// A worker needn't wait a whole display interval after each 6 ms CPU
// slice. Use ordinary tasks so new selections and asset completions get
// a turn. Bound the extra work before reporting progress to the page.
export function workerBuild(defer = task => setTimeout(task, 0), now = () => performance.now()) {
  let pending
  function cancel() {
    const job = pending
    pending = null
    job?.reply()
  }
  function resume(world, mode, reply) {
    const deadline = now() + 24
    let remaining = 4
    const job = { reply }
    pending = job
    function next() {
      const task = world.buildTask(mode)
      if (!task || !remaining || now() >= deadline) return cancel()
      remaining--
      defer(() => {
        if (pending !== job) return
        if (now() >= deadline) return cancel()
        task()
        next()
      })
    }
    next()
  }
  return { resume, cancel }
}
