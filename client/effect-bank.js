import { contactClip, materials } from './impact-synthesis.js'
import { roadClip, roadClips, roadRate } from './road-synthesis.js'

// Shared by the tyre, suspension and collision layers of one audio context.
// Offline rendering keeps the synchronous path so all samples are ready
// when startRendering is called.
export function effectBank(ctx, noise, prewarm = false) {
  const rate = Math.min(ctx.sampleRate, 48000)
  const buffers = new Map()
  const waiting = new Map()
  let worker
  function store(kind, clip) {
    if (buffers.has(kind)) return
    const channels = Array.isArray(clip) ? clip : [clip]
    const buffer = ctx.createBuffer(channels.length, channels[0].length, roadRate(kind, rate))
    channels.forEach((samples, i) => buffer.getChannelData(i).set(samples))
    buffers.set(kind, buffer)
    waiting.get(kind)?.(buffer)
    waiting.delete(kind)
  }
  function get(kind) {
    if (!buffers.has(kind)) {
      const samples = roadClips.includes(kind)
        ? roadClip(kind, rate, noise.getChannelData(0))
        : contactClip(kind, rate)
      store(kind, samples)
    }
    return buffers.get(kind)
  }
  function loop(kind, offset) {
    const input = ctx.createBufferSource()
    input.loop = true
    const start = buffer => {
      input.buffer = buffer
      input.start(0, offset)
    }
    // Frequency and level automation can already follow the driver's speed.
    if (worker && !buffers.has(kind)) waiting.set(kind, start)
    else start(get(kind))
    return input
  }
  function release() {
    worker?.terminate()
    worker = null
    // A blocked or failed worker must not leave silent road loops.
    for (const kind of waiting.keys()) get(kind)
  }
  if (prewarm && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./impact-worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        store(data.kind, data.clip)
        if (buffers.size === materials.length + roadClips.length) release()
      }
      worker.onerror = worker.onmessageerror = release
      // Clone the noise. The live wind and scrape sources also need it.
      worker.postMessage({ rate, noise: noise.getChannelData(0).subarray(0, rate * 2) })
    } catch {
      release()
    }
  }
  return {
    get,
    loop,
    get pending() {
      return !!worker
    }
  }
}
