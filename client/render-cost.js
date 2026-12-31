// Time the drawing itself, from the first command to the finished picture.
// The gap between frames also grows when the page is busy with network
// packets, when the browser halves its refresh rate to save power or when
// another tab takes over. Fewer pixels cannot fix any of those.
export function renderCost({ gl, device }, now = () => performance.now(), later = setTimeout) {
  const running = []
  let cost, start
  function done(job) {
    const index = running.indexOf(job)
    if (index < 0) return
    running.splice(index, 1)
    cost = now() - job.start
  }
  return {
    begin() {
      start = now()
    },
    end() {
      // A long queue already shows in the age of its first picture.
      if (running.length >= 3) return
      const job = { start }
      running.push(job)
      const finish = () => done(job)
      if (device) return void device.queue.onSubmittedWorkDone().then(finish, finish)
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!fence) return finish()
      gl.flush()
      const poll = () => {
        if (gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return later(poll, 4)
        gl.deleteSync(fence)
        finish()
      }
      later(poll, 4)
    },
    // The part of a frame interval (in seconds) that drawing accounts for.
    share(interval) {
      if (cost === undefined && !running.length) return interval
      const age = running.length ? now() - running[0].start : 0
      return Math.min(interval, Math.max(cost ?? 0, age, 1000 / 60) / 1000)
    }
  }
}
