import { contactAudio } from './impact-audio.js'

// Overlap the recording's tail with its head, then resume just after that head.
// 59.5 ms aligns the exhaust pulses in motor.mp3 at both 44.1 and 48 kHz.
function joinMotorLoop(buffer) {
  const frames = Math.min(Math.round(buffer.sampleRate * 0.0595), Math.floor(buffer.length / 2))
  if (frames < 2) return 0
  const tail = buffer.length - frames
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < frames; i++) {
      const mix = 0.5 - 0.5 * Math.cos((Math.PI * i) / (frames - 1))
      data[tail + i] += (data[i] - data[tail + i]) * mix
    }
  }
  return frames / buffer.sampleRate
}

// Leave ordinary levels alone. Soften stacked hits above 0.4 and reserve
// headroom for the separate music element, which peaks at about 0.30.
function effectsCurve() {
  return Float32Array.from({ length: 2049 }, (_, i) => {
    const x = i / 1024 - 1
    const excess = Math.abs(x) - 0.4
    return excess <= 0 ? x : Math.sign(x) * (0.4 + 0.2 * Math.tanh(excess / 0.2))
  })
}

// All effects use the Web Audio clock. Only unlock() needs a user gesture.
export function createAudio() {
  let ctx, master, noise, motor, wind, tires, exhaust, exhaustGain, contacts
  let level = 0.88,
    muted = false,
    turbo = false,
    gear = 0
  const shiftAt = [13, 23, 34, 46, 60, 78]

  function volume() {
    if (ctx) master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.7 * level, ctx.currentTime, 0.02)
    if (muted || document.hidden) contacts?.stop()
  }

  function source(type) {
    if (type === 'noise') {
      const buffer = ctx.createBufferSource()
      buffer.buffer = noise
      buffer.loop = true
      const band = ctx.createBiquadFilter()
      band.type = 'bandpass'
      buffer.connect(band)
      return { input: buffer, output: band }
    }
    const osc = ctx.createOscillator()
    osc.type = type
    return { input: osc, output: osc }
  }

  function voice(type) {
    const { input, output } = source(type)
    const gain = ctx.createGain()
    gain.gain.value = 0
    output.connect(gain).connect(master)
    return { input, output, level: gain.gain, pitch: output.frequency }
  }

  function unlock() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      ctx = new Context()
      master = ctx.createGain()
      master.gain.value = 0
      const ceiling = ctx.createWaveShaper()
      ceiling.curve = effectsCurve()
      master.connect(ceiling).connect(ctx.destination)
      volume()
      document.addEventListener('visibilitychange', volume)

      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      contacts = contactAudio(ctx, master, noise)

      // Uneven exhaust pulses with a strong fourth harmonic for the engine whine.
      // The recording carries the exhaust texture. Keep a synthesized
      // harmonic bed while the loop decodes or if the network is slow.
      exhaustGain = ctx.createGain()
      exhaustGain.gain.value = 0
      exhaustGain.connect(master)
      fetch('/motor.mp3')
        .then(r => r.arrayBuffer())
        .then(b => ctx.decodeAudioData(b))
        .then(buffer => {
          const loopStart = joinMotorLoop(buffer)
          exhaust = ctx.createBufferSource()
          exhaust.buffer = buffer
          exhaust.loop = true
          exhaust.loopStart = loopStart
          exhaust.connect(exhaustGain)
          exhaust.start()
        })
        .catch(() => {})
      motor = voice('sine')
      const spectrum = Float32Array.of(0, 0.76, 0.51, 0.25, 0.93, 0.21, 0.18, 0.07, 0.39, 0.1, 0.09, 0, 0.17)
      motor.input.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(spectrum.length), spectrum))
      wind = voice('noise')
      tires = voice('noise')
      wind.output.Q.value = 0.6
      tires.output.Q.value = 5
      for (const layer of [motor, wind, tires]) layer.input.start()
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    return ctx
  }

  function sweep(type, from, to, duration, level) {
    const { input, pitch, level: gain } = voice(type)
    const now = ctx.currentTime
    pitch.setValueAtTime(from, now)
    pitch.exponentialRampToValueAtTime(to, now + duration)
    gain.setValueAtTime(0, now)
    gain.linearRampToValueAtTime(level, now + 0.008)
    gain.exponentialRampToValueAtTime(0.0001, now + duration)
    input.start(now)
    input.stop(now + duration)
  }

  function play(event) {
    if (muted || !ctx || ctx.state !== 'running' || document.hidden) return
    switch (event) {
      case 'click':
        sweep('triangle', 820, 460, 0.06, 0.16)
        break
      case 'countdown':
        sweep('triangle', 520, 510, 0.24, 0.33)
        break
      case 'go':
        sweep('triangle', 1050, 1100, 0.55, 0.35)
        break
      case 'pad':
        sweep('sine', 310, 1120, 0.3, 0.23)
        break
      case 'jump':
        sweep('noise', 420, 2350, 0.47, 0.38)
        break
      case 'drift':
        sweep('triangle', 290, 910, 0.23, 0.18)
        break
      case 'confirm':
        sweep('noise', 3000, 1500, 0.14, 0.38)
        sweep('sine', 1040, 650, 0.12, 0.23)
        break
      case 'pickup':
        sweep('sine', 620, 2350, 0.24, 0.32)
        break
      case 'shield':
        sweep('triangle', 220, 1250, 0.6, 0.29)
        break
      case 'throw':
        sweep('noise', 4800, 550, 0.35, 0.45)
        sweep('triangle', 440, 55, 0.29, 0.33)
        break
      case 'impact':
        sweep('noise', 1800, 125, 0.44, 0.72)
        sweep('sine', 150, 38, 0.44, 0.56)
        break
      case 'finish':
        sweep('triangle', 335, 1500, 0.92, 0.36)
        sweep('noise', 680, 3600, 1.35, 0.25)
        break
    }
  }

  function impact(event, pan, gain) {
    if (muted || !ctx || ctx.state !== 'running' || document.hidden) return
    contacts.impact(event, pan, gain)
  }

  function update(speed, boosting, drifting, scrape = 0, crash = 0) {
    if (!ctx || muted || document.hidden) return
    const now = ctx.currentTime
    contacts.update(speed, scrape)
    // Shift down later to prevent rapid oscillation near a gear boundary.
    while (gear < shiftAt.length - 1 && speed > shiftAt[gear]) gear++
    while (gear > 0 && speed < shiftAt[gear - 1] - 3) gear--
    const load = Math.min(1, speed / 58)
    const revs = Math.max(0, Math.min(1.12, speed / shiftAt[gear]))
    motor.pitch.setTargetAtTime(32 + revs * 91 + (boosting ? 12 : 0), now, 0.075)
    if (exhaust) {
      const rpm = gear === 0 ? revs : 0.52 + Math.max(0, revs - 0.58) * 1.05
      exhaust.playbackRate.setTargetAtTime(0.44 + rpm * 0.85 + (boosting ? 0.09 : 0), now, 0.07)
      exhaustGain.gain.setTargetAtTime(0.21 + load * 0.34, now, 0.1)
    }
    motor.level.setTargetAtTime((0.095 + load * 0.09) * (exhaust ? 0.46 : 1), now, 0.09)
    wind.pitch.setTargetAtTime(370 + load * 450 + (boosting ? 1150 : 0), now, 0.14)
    wind.level.setTargetAtTime(load * (boosting ? 0.26 : 0.095), now, 0.12)
    tires.pitch.setTargetAtTime(960 + load * 670 + Math.sin(now * 27) * 130, now, 0.025)
    const skid = Math.max(drifting ? 0.46 : 0, Math.min(0.68, crash * 2.1))
    tires.level.setTargetAtTime(load * skid, now, 0.05)
    if (boosting && !turbo) sweep('noise', 380, 3300, 0.63, 0.68)
    turbo = boosting
  }

  function stop() {
    if (!ctx) return
    contacts.stop()
    for (const layer of [motor, wind, tires]) layer.level.setTargetAtTime(0, ctx.currentTime, 0.08)
    exhaustGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06)
    gear = 0
    turbo = false
  }

  return {
    unlock,
    play,
    impact,
    update,
    stop,
    mute(value, effectsLevel = 0.88) {
      level = effectsLevel
      muted = value
      volume()
    }
  }
}
