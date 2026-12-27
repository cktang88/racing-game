import { contactClip, materials } from './impact-synthesis.js'

// Preparing the full bank on the unlock gesture could hold up the first
// frame. Use a short-lived worker and keep individual clips available on
// demand for browsers that disallow workers or races joined in progress.
function contactBank(ctx) {
  const rate = Math.min(ctx.sampleRate, 48000)
  const buffers = new Map()
  function store(kind, clip) {
    if (buffers.has(kind)) return
    const buffer = ctx.createBuffer(1, clip.length, rate)
    buffer.getChannelData(0).set(clip)
    buffers.set(kind, buffer)
  }
  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('./impact-worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        store(data.kind, data.clip)
        if (buffers.size === materials.length) worker.terminate()
      }
      worker.onerror = () => worker.terminate()
      worker.postMessage(rate)
    } catch {
      // A restrictive worker-src policy can block construction.
    }
  }
  return source => {
    const kind = materials.includes(source) ? source : 'car'
    if (!buffers.has(kind)) store(kind, contactClip(kind, rate))
    return buffers.get(kind)
  }
}

export function contactAudio(ctx, master, noise) {
  const bufferFor = contactBank(ctx)

  function place(source, pan) {
    if (!ctx.createStereoPanner) {
      source.connect(master)
      return
    }
    const node = ctx.createStereoPanner()
    node.pan.value = pan
    source.connect(node).connect(master)
    return node
  }

  // A continuous scrape has a low hollow resonance under a fast skitter.
  // Modulate one shared source instead of firing sounds every render frame.
  const grind = ctx.createBufferSource()
  grind.buffer = noise
  grind.loop = true
  const volume = ctx.createGain()
  volume.gain.value = 0
  const position = place(volume, 0)
  function band(hz, q, gain) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = q
    const trim = ctx.createGain()
    trim.gain.value = gain
    grind.connect(filter).connect(trim).connect(volume)
    return filter.frequency
  }
  const rumble = band(330, 1.2, 0.63)
  const edge = band(1570, 2.5, 0.93)
  grind.start(0, 0.31)
  let rubbing = false
  function update(speed, scrape) {
    const now = ctx.currentTime
    const force = Math.min(1, Math.abs(scrape || 0))
    if (!force || speed <= 4) {
      if (rubbing) volume.gain.setTargetAtTime(0, now, 0.029)
      rubbing = false
      return
    }
    const load = Math.min(1, speed / 65)
    const vibration = 0.84 + 0.11 * Math.sin(now * 67) + 0.08 * Math.sin(now * 97)
    position?.pan.setTargetAtTime(Math.sign(scrape) * 0.69, now, 0.017)
    rumble.setTargetAtTime(190 + 267 * load, now, 0.025)
    edge.setTargetAtTime((1220 + 1740 * load) * vibration, now, 0.018)
    volume.gain.setTargetAtTime((0.17 + force * 0.6) * load * vibration, now, 0.012)
    rubbing = true
  }

  const active = new Set()
  function impact(event, pan = (event.side || 0) * 0.61, gain = 1) {
    const force = Math.min(1, Math.max(0, event.strength || 0))
    if (force === 0 || gain <= 0) return
    const kind = event.type === 'scrape' ? 'scrape' : event.source
    const weight = kind === 'cone' ? 0.62 : kind === 'scrape' ? 0.48 : 1
    const level = Math.min(1, gain) * (0.16 + 0.68 * force) * weight
    const now = ctx.currentTime
    // Reserve space for nearby hits in a crowded pack.
    if (active.size >= 8) {
      let quietest
      for (const voice of active) if (!quietest || voice.level < quietest.level) quietest = voice
      if (level <= quietest.level) return
      fade(quietest, now)
    }
    const input = ctx.createBufferSource()
    input.buffer = bufferFor(kind)
    const speed = Math.min(1, (event.speed || 0) / 62)
    input.playbackRate.value = 1.15 - force * 0.28 + 0.07 * speed + Math.random() * 0.12
    const trim = ctx.createGain()
    trim.gain.value = level
    const speaker = place(trim, Math.max(-1, Math.min(1, pan)))
    input.connect(trim)
    const voice = { input, trim, level }
    active.add(voice)
    input.onended = () => {
      active.delete(voice)
      input.disconnect()
      trim.disconnect()
      speaker?.disconnect()
    }
    input.start(now)
  }

  function fade(voice, now) {
    active.delete(voice)
    voice.trim.gain.setTargetAtTime(0, now, 0.006)
    voice.input.stop(now + 0.03)
  }

  function stop() {
    update(0, 0)
    for (const voice of active) fade(voice, ctx.currentTime)
  }

  return { impact, update, stop }
}
