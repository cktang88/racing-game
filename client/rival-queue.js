import { cachedBody } from './car.js'
import { unpackBody } from './rival-body.js'

// Make expensive one-off surface and AO builds off the render thread.
// Reuse the garage cache if a player has already inspected this body.
function spawn() {
  return new Worker(new URL('./rival-worker.js', import.meta.url), { type: 'module' })
}

export function rivalQueue(create = spawn) {
  let worker,
    failed = false
  const jobs = new Map()
  function stop() {
    worker?.terminate()
    worker = null
  }
  function fail(event) {
    event?.preventDefault()
    failed = true
    stop()
    for (const waiting of jobs.values()) for (const notify of waiting) notify(false)
    jobs.clear()
  }
  function complete({ data: { id, trike, detailed, kit } }) {
    const key = id + trike + detailed
    const listeners = jobs.get(key)
    if (!listeners) return
    if (!cachedBody(id, trike, detailed)) cachedBody(id, trike, detailed, unpackBody(kit))
    jobs.delete(key)
    if (!jobs.size) stop()
    for (const notify of listeners) notify(true)
  }
  return (id, trike, detailed, notify) => {
    if (cachedBody(id, trike, detailed)) return notify?.(true)
    if (failed) return notify?.(false)
    const key = id + trike + detailed
    if (jobs.has(key)) {
      if (notify) jobs.get(key).push(notify)
      return
    }
    jobs.set(key, notify ? [notify] : [])
    try {
      if (!worker) {
        worker = create()
        worker.onmessage = complete
        worker.onerror = worker.onmessageerror = fail
      }
      worker.postMessage({ id, trike, detailed })
    } catch {
      fail()
    }
  }
}
