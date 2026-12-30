import { finishSamples, sampleBlock } from './audio-samples.js'
import { TUNE } from '../shared/tuning.js'
import { asset } from './assets.js'
// A single decoded stereo buffer. Every cut includes a short decay and
// silence before the next cut so fractional playback rates stay isolated.
export const samples = {
  pin: [0, 0.284],
  combustion: [0.354, 1.328],
  flutter: [1.752, 1.009],
  reverse: [2.831, 1.204],
  catch: [4.105, 1.236],
  halo: [5.411, 0.92],
  spit: [6.401, 0.463],
  arc: [6.934, 1.149],
  air: [8.153, 1.726],
  pass: [9.949, 1.03],
  leap: [11.049, 1.195],
  stands: [12.314, 6.058]
}

// Cut, gain, playback speed, delay in seconds, and optional stereo bias.
// An event's first layer provides its attack. Changes in the following
// layers should stay recognizable over nearby motors and the score.
export const layers = {
  click: [['pin', 0.23, 1.57]],
  countdown: [['pin', 0.24, 0.94]],
  go: [
    ['combustion', 0.36, 1.1],
    ['air', 0.31, 1.52]
  ],
  boost: [
    ['combustion', 0.35, 1.35],
    ['pass', 0.39, 1.16]
  ],
  pad: [
    ['pin', 0.27, 1.17],
    ['pass', 0.43, 1.45]
  ],
  jump: [
    ['leap', 0.48, 0.96],
    ['air', 0.41, 0.94, 0.034]
  ],
  drift: [
    ['pin', 0.32, 0.85],
    ['flutter', 0.49, 1.3]
  ],
  confirm: [
    ['pin', 0.55, 1.22],
    ['arc', 0.31, 1.69]
  ],
  blocked: [
    ['pin', 0.4, 0.76],
    ['arc', 0.27, 0.9, 0.022]
  ],
  parry: [
    ['arc', 0.37, 1.46],
    ['halo', 0.51, 1.09, 0.032]
  ],
  pickup: [['catch', 0.54, 1.18]],
  shield: [
    ['halo', 0.56, 0.88],
    ['arc', 0.24, 1.3, 0.031]
  ],
  hop: [
    ['leap', 0.42, 1.42],
    ['halo', 0.28, 1.18]
  ],
  pulse: [
    ['combustion', 0.44, 0.82],
    ['halo', 0.29, 0.69]
  ],
  phase: [
    ['spit', 0.29, 0.83],
    ['reverse', 0.51, 1.33]
  ],
  mine: [
    ['pin', 0.34, 0.72],
    ['combustion', 0.26, 1.8, 0.034],
    ['pin', 0.28, 1.2, 0.112]
  ],
  siphon: [
    ['reverse', 0.51, 1.87],
    ['arc', 0.33, 1.24, 0.266]
  ],
  slick: [
    ['flutter', 0.41, 0.84],
    ['spit', 0.22, 0.65, 0.082]
  ],
  volley: [
    ['spit', 0.35, 1.33, 0, -0.71],
    ['spit', 0.34, 1.17, 0.069],
    ['spit', 0.35, 0.94, 0.136, 0.71]
  ],
  wave: [
    ['combustion', 0.31, 1.56],
    ['pass', 0.43, 0.89, 0.012]
  ],
  cell: [
    ['catch', 0.34, 0.89],
    ['arc', 0.28, 1.38, 0.074]
  ],
  turbo: [
    ['combustion', 0.43, 1.08],
    ['reverse', 0.46, 1.01]
  ],
  trait: [['halo', 0.4, 1.66]],
  passive: [
    ['pin', 0.32, 1.34],
    ['halo', 0.37, 1.92, 0.024]
  ],
  bolt: [
    ['arc', 0.43, 1.08],
    ['spit', 0.39, 1.15, 0.015]
  ],
  throw: [
    ['pin', 0.29, 1.18],
    ['spit', 0.43, 0.93]
  ],
  impact: [
    ['arc', 0.29, 0.82],
    ['combustion', 0.39, 0.93]
  ],
  lap: [
    ['air', 0.39, 1.67],
    ['halo', 0.31, 1.59, 0.093]
  ],
  finish: [
    ['combustion', 0.45, 0.88],
    ['air', 0.32, 1.24],
    ['stands', 0.64, 1, 0.054]
  ]
}

// Trim quiet lead-ins only for actions with a precise timing requirement.
// Each pair is the offset in seconds and the gain multiplier on the attack.
// Other actions can use the same recording with its full lead-in intact.
const transients = {
  jump: { leap: [0.049, 1] },
  hop: { leap: [0.028, 1] },
  drift: { flutter: [0.032, 1.16] },
  shield: { halo: [0.118, 1.36] },
  lap: { air: [0.105, 1.12], halo: [0.11, 1] },
  pickup: { catch: [0.014, 1.36] },
  trait: { halo: [0.112, 1.29] },
  passive: { halo: [0.112, 1.2] },
  parry: { halo: [0.107, 1.28] },
  finish: { stands: [0.074, 1] }
}

function foreground(gain, event, name, time, volume) {
  const splice = transients[event]?.[name]
  gain.value = volume
  if (!splice) return 0
  const [skip, lift] = splice
  gain.setValueAtTime(0, time)
  gain.linearRampToValueAtTime(volume * lift, time + 0.004)
  if (lift > 1) {
    gain.setValueAtTime(volume * lift, time + 0.043)
    gain.linearRampToValueAtTime(volume, time + 0.135)
  }
  if (name === 'stands') {
    // The solo results board can arrive less than two seconds after the flag.
    gain.setValueAtTime(volume, time + 1.4)
    gain.linearRampToValueAtTime(volume * 0.54, time + 2.85)
  }
  return skip
}

// A small release has a quick valve chirp. More actual thrust lifts
// the pin and stretches the exhaust. A near-simultaneous ramp takes
// priority over a drift, particularly on the short bends at Nami.
function release(detail, t, played) {
  if (!Number.isFinite(detail?.burst)) return layers.drift
  const seconds = Math.max(0, detail.burst)
  const force = Math.min(1, seconds / TUNE.driftMax)
  const last = name => t - (played.get(name) ?? -Infinity)
  const launch = Math.min(last('hop'), last('jump')) < 0.075
  const scale = launch ? 0.58 : last('drift') < 1.4 ? 0.78 : 1
  const pan = Math.sign(detail.side || 0) * 0.18
  if (!seconds) return [['flutter', 0.13 * scale, 1.71, 0, pan]]
  const parts = [
    ['pin', (0.19 + force * 0.15) * scale, 0.73 + 0.29 * force, 0, -pan],
    ['flutter', (0.35 + force * 0.18) * scale, 1.57 - 0.45 * force, 0, pan]
  ]
  if (seconds >= 1 && !launch) {
    parts.push(['combustion', Math.min(0.32, 0.19 * seconds) * scale, 1.15, 0.055])
  }
  return parts
}

// Some field recordings arrive strongly biased toward one microphone.
// Pull just those cuts inward once, before any voices share the buffer.
// The mid channel (and therefore a mono fold-down) stays untouched.
function narrow(left, right, start, end, width) {
  for (let i = start; i < end; i++) {
    const cross = (left[i] - right[i]) * 0.5 * (1 - width)
    left[i] -= cross
    right[i] += cross
  }
}
function* centre(decoded) {
  if (decoded.numberOfChannels !== 2) return
  const left = decoded.getChannelData(0)
  const right = decoded.getChannelData(1)
  for (const [name, width] of Object.entries({ catch: 0.22, reverse: 0.22, arc: 0.35, combustion: 0.55 })) {
    const [start, length] = samples[name]
    const end = Math.min(left.length, Math.round((start + length) * decoded.sampleRate))
    for (let block = Math.round(start * decoded.sampleRate); block < end; block += sampleBlock) {
      narrow(left, right, block, Math.min(end, block + sampleBlock), width)
      yield
    }
  }
}

export function cueBank(ctx, master, load = () => fetch(asset('/Paddock.mp3'))) {
  let buffer
  const active = new Set()
  const played = new Map()
  let skipBoostUntil = 0,
    variant = 0
  const inflection = [1, 1.028, 0.961, 1.016, 0.982]
  const ready = load()
    .then(r => r.arrayBuffer())
    .then(raw => ctx.decodeAudioData(raw))
    .then(async decoded => {
      await finishSamples(centre(decoded))
      buffer = decoded
    })
    .catch(() => {})
  function trigger(event, detail) {
    const t = ctx.currentTime
    if (
      event === 'jump' ||
      event === 'hop' ||
      event === 'turbo' ||
      event === 'pad' ||
      event === 'go' ||
      event === 'drift'
    )
      skipBoostUntil = t + 0.26
    if (event === 'boost' && t < skipBoostUntil) return 'skip'
    const parts = event === 'drift' ? release(detail, t, played) : layers[event]
    if (!Array.isArray(parts)) return 'synth'
    if (t - (played.get(event) ?? -Infinity) < (event === 'boost' ? 0.65 : 0.048)) return 'skip'
    played.set(event, t)
    if (!buffer) return 'synth'
    // Keep one of the fourteen voices free for the finish crowd. On a
    // packed finish line the synthesized sweep can carry the impact.
    const finish = event === 'finish'
    const crowded = active.size + parts.length > (finish ? 14 : 13)
    if (crowded && (!finish || active.size >= 14)) return 'synth'
    const cuts = crowded ? parts.slice(-1) : parts
    // Slight pressure changes keep successive turbo flares distinct.
    const pitch = ['boost', 'jump', 'drift', 'pickup', 'pad', 'impact'].includes(event)
      ? inflection[variant++ % inflection.length]
      : 1
    for (const [name, volume, rate, delay = 0, pan = 0] of cuts) {
      const [start, length] = samples[name]
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate * pitch
      const gain = ctx.createGain()
      const skip = foreground(gain.gain, event, name, t + delay, volume)
      source.connect(gain)
      let output = gain
      if (pan && ctx.createStereoPanner) {
        output = ctx.createStereoPanner()
        output.pan.value = pan
        gain.connect(output)
      }
      output.connect(master)
      source.onended = () => {
        active.delete(source)
        source.disconnect()
        gain.disconnect()
        if (output !== gain) output.disconnect()
      }
      active.add(source)
      source.start(t + delay, start + skip, length - skip)
    }
    return 'layered'
  }
  return { ready, trigger }
}
