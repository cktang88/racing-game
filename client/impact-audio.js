import { effectBank } from './effect-bank.js'
import { materials } from './impact-synthesis.js'

// Reuse the bank's brittle chips, hollow knock and suspension thud.
// Wider, less resonant noise bands let soil and sand slide without ringing.
const steel = { low: 1, high: 1, q: 2.5, level: 1 }
const edges = {
  stone: { hit: 'break', pitch: 0.78, low: 0.9, high: 0.71, q: 1.55, level: 1 },
  timber: { hit: 'barrel', pitch: 1.22, low: 0.79, high: 0.42, q: 1.8, level: 0.93 },
  gravel: { hit: 'break', pitch: 1.34, low: 1.1, high: 1.25, q: 1.35, level: 0.67 },
  earth: { hit: 'landing', pitch: 0.86, low: 0.65, high: 0.28, q: 0.85, level: 0.75 },
  sand: { hit: 'landing', pitch: 1.25, low: 0.54, high: 0.62, q: 0.63, level: 0.45 }
}

const cargo = {
  straw: { hit: 'landing', pitch: 1.48, level: 0.64 },
  clay: { hit: 'break', pitch: 1.53, level: 0.97 },
  cask: { hit: 'barrel', pitch: 0.87, level: 1 },
  wicker: { hit: 'cone', pitch: 0.77, level: 0.82 },
  hurdle: { hit: 'break', pitch: 0.91, level: 0.93 }
}

export function contactAudio(ctx, master, noise) {
  const clips = effectBank(ctx, noise, true)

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
    return filter
  }
  const rumble = band(330, 1.2, 0.63)
  const edge = band(1570, 2.5, 0.93)
  grind.start(0, 0.31)
  let rubbing = false
  let previous = steel
  function update(speed, scrape, material) {
    const now = ctx.currentTime
    const force = Math.min(1, Math.abs(scrape || 0))
    if (!force || speed <= 4) {
      if (rubbing) volume.gain.setTargetAtTime(0, now, 0.029)
      rubbing = false
      return
    }
    const load = Math.min(1, speed / 65)
    const vibration = 0.84 + 0.11 * Math.sin(now * 67) + 0.08 * Math.sin(now * 97)
    const surface = edges[material] ?? steel
    if (surface !== previous) edge.Q.setTargetAtTime(surface.q, now, 0.018)
    previous = surface
    position?.pan.setTargetAtTime(Math.sign(scrape) * 0.69, now, 0.017)
    rumble.frequency.setTargetAtTime((190 + 267 * load) * surface.low, now, 0.025)
    edge.frequency.setTargetAtTime((1220 + 1740 * load) * vibration * surface.high, now, 0.018)
    volume.gain.setTargetAtTime((0.17 + force * 0.6) * load * vibration * surface.level, now, 0.012)
    rubbing = true
  }

  const active = new Set()
  function impact(event, pan = (event.side || 0) * 0.61, gain = 1, material) {
    const force = Math.min(1, Math.max(0, event.strength || 0))
    if (force === 0 || gain <= 0) return
    const kind = event.type === 'scrape' ? 'scrape' : event.source
    const surface = event.source === 'rail' ? edges[material] : cargo[material]
    const weight = kind === 'cone' ? 0.62 : kind === 'scrape' ? 0.48 : 1
    // The stereo suspension thud sums at the near speaker under hard pan.
    const balance = surface?.hit === 'landing' ? 0.6 : 1
    const level = Math.min(1, gain) * (0.16 + 0.68 * force) * weight * (surface?.level ?? 1) * balance
    const now = ctx.currentTime
    // Reserve space for nearby hits in a crowded pack.
    if (active.size >= 8) {
      let quietest
      for (const voice of active) if (!quietest || voice.level < quietest.level) quietest = voice
      if (level <= quietest.level) return
      fade(quietest, now)
    }
    const input = ctx.createBufferSource()
    input.buffer = clips.get(surface?.hit ?? (materials.includes(kind) ? kind : 'car'))
    const speed = Math.min(1, (event.speed || 0) / 62)
    const pitch = 1.15 - force * 0.28 + 0.07 * speed + Math.random() * 0.12
    input.playbackRate.value = pitch * (surface?.pitch ?? 1)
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

  return { impact, update, stop, clips }
}
