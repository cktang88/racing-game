import { finishSamples, sampleBlock } from './audio-samples.js'
import { finishBuild } from './build-steps.js'
import { asset } from './assets.js'
// The motor asset has a narrow 399 Hz whine. Cut that resonance once in
// the decoded waveform, before the gearbox transposes it. Keep the stereo
// image by equalising the channels independently.
function filterBlock(data, start, end, filter) {
  const { b0, b1, b2, a2 } = filter
  let { z1, z2 } = filter
  for (let i = start; i < end; i++) {
    const x = data[i],
      y = b0 * x + z1
    z1 = b1 * (x - y) + z2
    z2 = b2 * x - a2 * y
    data[i] = y
  }
  filter.z1 = z1
  filter.z2 = z2
}

function* prepareLoop(buffer) {
  const frames = Math.min(Math.round(buffer.sampleRate * 0.0595), Math.floor(buffer.length / 2))
  const tail = buffer.length - frames
  const f = (2 * Math.PI * 399) / buffer.sampleRate
  const a = 10 ** (-10.5 / 40),
    alpha = Math.sin(f) / 10,
    scale = 1 / (1 + alpha / a)
  const b0 = (1 + alpha * a) * scale,
    b1 = -2 * Math.cos(f) * scale
  const b2 = (1 - alpha * a) * scale,
    a2 = (1 - alpha / a) * scale
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel)
    const filter = { b0, b1, b2, a2, z1: 0, z2: 0 }
    for (let start = 0; start < data.length; start += sampleBlock) {
      filterBlock(data, start, Math.min(start + sampleBlock, data.length), filter)
      yield
    }
    // 59.5 ms aligns the exhaust pulses at 44.1 and 48 kHz.
    if (frames >= 2)
      for (let i = 0; i < frames; i++) {
        const mix = 0.5 - 0.5 * Math.cos((Math.PI * i) / (frames - 1))
        data[tail + i] += (data[i] - data[tail + i]) * mix
      }
  }
  return frames / buffer.sampleRate
}

// One cycle covers two revolutions. Different path lengths from the banks
// vary the strength and arrival time of the individual cylinder firings.
// Shift points are in m/s. Idle and redline speeds are revolutions per second.
export const specs = {
  pack: {
    pulses: [1, 0.37, 0.83, 0.49, 0.21, 0.95, 0.38, 0.64],
    shift: [18, 30, 44, 57, 68, 82],
    idle: 16,
    red: 112,
    pipe: 0.89,
    trim: 1.07,
    bass: 2.43,
    bite: 1.71
  },
  pursuit: {
    pulses: [1, 0.55, 0.81, 0.44, 0.73, 0.97, 0.43, 0.68, 0.89, 0.51],
    shift: [20, 33, 48, 62, 74, 86],
    idle: 20,
    red: 139,
    spool: 1.09,
    pipe: 1.1,
    trim: 0.99,
    bass: 2.4,
    bite: 1.48
  },
  flow: {
    pulses: [1, 0.63, 0.33, 0.8, 0.36, 0.83],
    shift: [16, 27, 40, 53, 67, 80],
    idle: 17,
    red: 129,
    spool: 0.94,
    pipe: 1,
    trim: 1.25,
    bass: 1.55,
    bite: 1.01
  },
  // Five cylinders, closer lower ratios and a heavier exhaust note.
  estate: {
    pulses: [1, 0.62, 0.9, 0.55, 0.77],
    shift: [15, 26, 36, 46, 56, 66, 81],
    idle: 14,
    red: 115,
    spool: 0.88,
    pipe: 0.77,
    trim: 1.13,
    bass: 2.27,
    bite: 1.39
  },
  // Cross-plane V8 with a low idle, unequal bank pulses, four long
  // ratios and a belt-driven blower that tracks engine speed.
  drag: {
    pulses: [1, 0.19, 0.34, 0.92, 0.16, 0.86, 0.73, 0.26],
    shift: [24, 41, 61, 84],
    idle: 13,
    red: 105,
    pipe: 0.71,
    trim: 1.04,
    bass: 2.78,
    bite: 1.85
  },
  // Turbocharged straight six with a close-ratio racing gearbox.
  touring: {
    pulses: [1, 0.67, 0.82, 0.53, 0.89, 0.63],
    shift: [17, 27, 36, 45, 55, 65, 79],
    idle: 19,
    red: 137,
    spool: 1.18,
    pipe: 1.07,
    trim: 1.1,
    bass: 1.78,
    bite: 1.38
  },
  // Hybrid endurance V6. Short lower gears and longer top ratios.
  prototype: {
    pulses: [1, 0.85, 0.93, 0.67, 0.87, 0.71],
    shift: [19, 29, 38, 47, 57, 69, 84],
    idle: 22,
    red: 148,
    spool: 1.13,
    pipe: 1.13,
    trim: 1.03,
    bass: 1.91,
    bite: 1.25
  },
  // Direct drive. A weak second group of harmonics helps distinguish
  // the motor from an impeller, even under wind and tyre noise.
  volt: {
    pulses: [1, 0.31, 0.64, 0.44],
    idle: 38,
    red: 209,
    spool: 1.14,
    trim: 0.88,
    bass: 1.34,
    bite: 2.26
  },
  hover: {
    pulses: [0.94, 0.26, 0.19, 0.33, 0.67, 0.54, 0.3],
    idle: 29,
    red: 164,
    pipe: 1,
    trim: 0.89,
    bass: 1,
    bite: 2.2
  }
}
export const motorType = c =>
  c.chassis === 'hover' ? 'hover' : Object.hasOwn(specs, c.model) ? c.model : 'pack'

function cycle(ctx, { pulses, bite, bass }) {
  const real = new Float32Array(81),
    imag = new Float32Array(81)
  const n = pulses.length
  for (let k = 1; k < real.length; k++) {
    // Reinforce the low firing orders of the two exhaust banks.
    const body = k < n ? bass : 1
    const decay = body / (1 + (k / n) ** bite)
    for (let j = 0; j < n; j++) {
      const amplitude = pulses[j] * decay
      const phase = (2 * Math.PI * k * (j + (1 - pulses[j]) * 0.23)) / n
      real[k] += Math.cos(phase) * amplitude
      imag[k] += Math.sin(phase) * amplitude
    }
  }
  return ctx.createPeriodicWave(real, imag)
}

export function engineBank(ctx) {
  return finishBuild(engineBankSteps(ctx))
}

// createPeriodicWave builds a full set of band-limited oscillators in the
// browser. Let the menu take input between those native calls on slow CPUs.
export function* engineBankSteps(ctx) {
  const bank = {}
  for (const [key, spec] of Object.entries(specs)) {
    bank[key] = { ...spec, wave: cycle(ctx, spec) }
    yield
  }
  return bank
}

// Hysteresis prevents an assisted corner from hunting between gears.
// A new snapshot can already be near maximum speed.
export function gearbox(car, spec, state, time, fresh) {
  const v = car.v
  if (!spec.shift) return Math.min(1, v / 78)
  let gear = fresh ? 0 : state.gear
  if (fresh || time - state.lastShift > 0.26) {
    while (gear < spec.shift.length - 1 && v > spec.shift[gear]) gear++
    while (gear > 0 && v < spec.shift[gear - 1] - 3.8) gear--
    if (!fresh && gear !== state.gear) {
      state.lastShift = time
      state.shiftUp = gear > state.gear
    }
    state.gear = gear
  }
  const slip = car.air ? 0.09 : car.drifting ? 0.048 : car.muddy ? 0.025 : 0
  const ratio = v / spec.shift[gear]
  return Math.min(1.065, (gear === 0 ? ratio : 0.56 + Math.max(0, ratio - 0.58) * 1.01) + slip)
}

export function engineVoice(ctx, mix, layers, bank) {
  const pressureGain = layers.gain(mix, 1)
  const growl = layers.osc(pressureGain, bank.pack.wave)
  const exhaust = layers.gain(mix)
  const muffler = ctx.createBiquadFilter()
  muffler.type = 'lowpass'
  muffler.Q.value = -2
  muffler.connect(exhaust)
  let recording,
    rate = 0.43
  // The intake, pulse and gears remain audible while the recording loads.
  // Enter directly at the current speed if decoding finishes in motion.
  fetch(asset('/motor.mp3'))
    .then(response => response.arrayBuffer())
    .then(bytes => ctx.decodeAudioData(bytes))
    .then(async buffer => {
      const start = await finishSamples(prepareLoop(buffer))
      recording = ctx.createBufferSource()
      recording.buffer = buffer
      recording.playbackRate.value = rate
      recording.loop = true
      recording.loopStart = start
      recording.connect(muffler)
      recording.start()
    })
    .catch(() => {})
  const pressure = layers.band(layers.pan(mix, -0.23), 1.26, 0.38)
  const drive = layers.osc(
    layers.pan(mix, 0.25),
    ctx.createPeriodicWave(new Float32Array(8), Float32Array.of(0, 0.74, 0.42, 0.11, 0.23, 0.15, 0.04, 0.03))
  )
  // Small irregularities in combustion. The modulation rate follows the
  // audio clock and stays continuous when a frame misses its deadline.
  const jitter = ctx.createBiquadFilter()
  jitter.type = 'lowpass'
  jitter.frequency.value = 78
  const roughness = ctx.createGain()
  roughness.gain.value = 1350
  const flutter = layers.source(0.18)
  flutter.playbackRate.value = 0.81
  flutter.connect(jitter).connect(roughness)
  jitter.connect(layers.gain(pressureGain.gain, 4.7))
  roughness.connect(growl.input.detune)
  const state = { gear: 0, lastShift: -10 }
  let previous
  return (car, time, fresh, pitch = 0) => {
    const type = motorType(car),
      spec = bank[type],
      hover = type === 'hover',
      electric = type === 'volt'
    if (type !== previous || fresh) {
      previous = type
      state.lastShift = -10
      growl.input.setPeriodicWave(spec.wave)
      fresh = true
    }
    const rev = gearbox(car, spec, state, time, fresh)
    const t = time - state.lastShift
    const throttle = Math.min(1, Math.max(-1, (car.long || 0) / 22))
    const moving = Math.min(1, car.v / 53)
    // Grade changes the effort necessary to hold speed. With the drivetrain
    // engaged, let the intake open on an uphill and chatter on the overrun.
    const grade = car.air ? 0 : Math.min(0.26, Math.max(-0.26, pitch * 1.93))
    const ripple =
      Math.sin(time * 4.12 + 2.4 * Math.sin(time * 1.63)) + 0.66 * Math.sin(time * 14 - Math.cos(time * 3.3))
    const flex = moving * (hover ? 0.45 : 1) * (car.air ? 0.1 : 1)
    const effort = flex * (grade + 0.068 * ripple) + 0.36 * throttle
    const load = car.braking
      ? 0.08
      : car.air
        ? 0.25
        : Math.max(0.08, Math.min(1, 0.3 + 0.25 * moving + effort + (car.boosting ? 0.22 : 0)))
    const interrupter = state.shiftUp && t < 0.125 ? 1 - 0.63 * Math.sin((Math.PI * t) / 0.125) : 1
    const blip = !state.shiftUp && t < 0.115 ? Math.sin((Math.PI * t) / 0.115) * 0.09 : 0
    const spool = hover ? (bank[car.model]?.spool ?? 1) : 1
    const normalized = rev + blip + 0.0064 * flex * ripple + (car.boosting ? 0.035 : 0)
    const rps = (spec.idle + (spec.red - spec.idle) * normalized) * spool
    const release =
      hover || electric
        ? 0
        : Math.min(1, Math.max(0, -effort * 2.5)) * 0.051 * (Math.sin(time * 61) + Math.sin(time * 106))
    const gate = (0.43 + 0.56 * load + release) * interrupter
    const tau = hover ? 0.155 : electric ? 0.09 : 0.048
    const balanced = 0.151 + 0.087 * moving + 0.034 * load
    const punch = balanced * spec.trim * gate * (recording || hover || electric ? 1 : 1.26)
    growl.set(rps * 0.5, punch, time, tau, fresh)
    // A gearless motor whistles more distinctly under regeneration.
    if (electric) {
      const regen = car.braking ? moving : 0
      drive.set(rps * (3.45 + 0.21 * load), 0.018 + 0.056 * load + 0.045 * regen, time, tau, fresh)
      pressure.set(350 + rev * 2170, 0.042 * load + moving * (0.057 + 0.076 * regen), time, tau, fresh)
      exhaust.gain.setTargetAtTime(0, time, 0.03)
      return
    }
    // The blower follows crank speed through the shift. Other gear
    // whine tracks road speed. Reuse the drivetrain voice for both.
    const blower = type === 'drag'
    const hybrid = type === 'prototype'
    const gearHz = hover
      ? rps * 2.97
      : blower
        ? rps * 8.4
        : 295 + car.v * (hybrid ? 20 : type === 'pursuit' ? 17 : 13)
    const whine = hover ? 0.043 + 0.036 * load : blower ? 0.006 + 0.03 * load : 0.002 + 0.018 * moving * load
    drive.set(gearHz, whine + (hybrid && car.braking ? moving * 0.035 : 0), time, tau, fresh)
    const breath = hover ? 0.145 + 0.019 * Math.sin(41 * time) : 0.082 + 0.012 * flex * ripple
    pressure.set(
      (hover ? 440 : 380 + 790 * load) + rev * (hover ? 1720 : 2180),
      breath * (0.18 + load * 0.65 + moving * 0.4) + (1 - interrupter) * 0.058,
      time,
      0.064,
      fresh
    )
    rate = hover ? 0.39 + 0.48 * normalized : (0.43 + 0.83 * normalized) * spec.pipe
    if (recording) {
      layers.tune(recording.playbackRate, rate, time, tau, fresh)
      layers.tune(
        muffler.frequency,
        hover ? 840 + moving * 760 : 570 + moving * 840 + load * 7400,
        time,
        0.052,
        fresh
      )
      exhaust.gain.setTargetAtTime((hover ? 0.185 : 0.23 + moving * 0.52) * gate, time, 0.028)
    }
  }
}
