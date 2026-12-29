import { cachedBody } from './car.js'
import { unpackBody } from './rival-body.js'

// Make expensive one-off surface and AO builds off the render thread.
// Reuse the garage cache if a player has already inspected this body.
function spawn() {
  return new Worker(new URL('./rival-worker.js', import.meta.url), { type: 'module' })
}

export function rivalQueue(create = spawn) {
  let worker,
    active,
    priority,
    failed = false
  const jobs = new Map()
  function stop() {
    worker?.terminate()
    worker = active = priority = null
  }
  function fail(event) {
    event?.preventDefault()
    failed = true
    stop()
    for (const { listeners } of jobs.values()) for (const notify of listeners) notify(false)
    jobs.clear()
  }
  function complete({ data: { id, trike, detailed, kit } }) {
    const key = id + trike + detailed
    if (active !== key) return
    const { listeners } = jobs.get(key)
    if (!cachedBody(id, trike, detailed)) cachedBody(id, trike, detailed, unpackBody(kit))
    jobs.delete(key)
    active = null
    dispatch()
    for (const notify of listeners) notify(true)
  }
  // Keep only one body in flight. If the player changes cars while the
  // grid is warming, their latest choice gets the next available turn.
  function dispatch() {
    if (active) return
    if (!jobs.size) return stop()
    active = priority ?? jobs.keys().next().value
    priority = null
    try {
      if (!worker) {
        worker = create()
        worker.onmessage = complete
        worker.onerror = worker.onmessageerror = fail
      }
      worker.postMessage(jobs.get(active).params)
    } catch {
      fail()
    }
  }
  return (id, trike, detailed, notify) => {
    if (cachedBody(id, trike, detailed)) return notify?.(true)
    if (failed) return notify?.(false)
    const key = id + trike + detailed
    if (!jobs.has(key)) jobs.set(key, { params: { id, trike, detailed }, listeners: [] })
    if (notify) {
      jobs.get(key).listeners.push(notify)
      if (key !== active) priority = key
    }
    dispatch()
  }
}
