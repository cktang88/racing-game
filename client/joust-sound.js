import { redLead, blueLead, release, stride, strikes } from './canter.js'
import { joustStrike } from './course-cues.js'

// The two diagonal hooves land within 14 ms of one another. Sound those
// as one double step, with a softer second edge on the same pan.
const cues = [
  { t: 0, kind: 'strike' },
  { t: release, kind: 'shaft' },
  { t: 0.36, kind: 'gallery' },
  { t: 0.73, kind: 'glove' },
  { t: 0.91, kind: 'landing' }
]
for (const lead of [redLead, blueLead]) {
  for (let cycle = -7; cycle < 8; cycle++) {
    for (const foot of [0, 2, 3]) {
      const t = (cycle + strikes[foot] - lead) * stride
      if (t < -joustStrike || t > 3 || cues.some(hit => Math.abs(t - hit.t) < 0.037)) continue
      cues.push({ t, foot, near: lead === redLead })
    }
  }
}
export const hoofBeats = cues.sort((a, b) => a.t - b.t).map(hit => hit.t + joustStrike)

// Keep one sound from a busy frame. The lance takes precedence over
// the broken shaft, then the latest action takes precedence over hooves.
// A continuous solo frame can cover twelve 60 Hz ticks.
export function joustBeat(previous, age) {
  let chosen = -1
  for (let i = hoofBeats.length - 1; i >= 0 && hoofBeats[i] > previous; i--) {
    const delay = age - hoofBeats[i]
    if (delay < 0) continue
    if (delay > 0.2) break
    if (cues[i].kind === 'strike') return i
    if (chosen < 0 || (cues[i].kind && !cues[chosen].kind)) chosen = i
  }
  return chosen
}

export function joustSound(tone, i, distance, bank) {
  const { t, kind, foot, near } = cues[i]
  const range = Math.hypot(distance, 18)
  const pan = bank * (0.23 + 11 / range)
  const gain = Math.min(1, 64 / range)
  if (kind === 'strike') {
    // The steel shield rings through a short, much louder split in the ash.
    tone('noise', 4270, 283, 0.16, 0.58 * gain, 0, pan, 0.002)
    tone('sine', 212, 69, 0.22, 0.32 * gain, 0, pan)
    tone('noise', 6630, 1210, 0.24, 0.39 * gain, 0.026, pan, 0.004)
    tone('sine', 1470, 1420, 0.44, 0.087 * gain, 0.014, pan)
    tone('sine', 2670, 2630, 0.29, 0.044 * gain, 0.018, pan)
  } else if (kind === 'shaft') {
    tone('noise', 4720, 980, 0.28, 0.25 * gain, 0, pan)
    tone('triangle', 511, 176, 0.14, 0.106 * gain, 0.039, pan)
  } else if (kind === 'gallery') {
    // A wash of voices builds behind the ring, out beyond the near rail.
    tone('noise', 446, 916, 1.55, 0.24 * gain, 0, pan, 0.31)
    tone('noise', 1210, 770, 1.72, 0.18 * gain, 0.07, pan * 0.78, 0.38)
  } else if (kind) {
    const falls = kind === 'landing'
    tone('noise', 880, 96, 0.36, (falls ? 0.39 : 0.21) * gain, 0, pan)
    tone('noise', 3420, 670, 0.41, 0.19 * gain, 0.018, pan)
    tone('sine', falls ? 129 : 621, falls ? 49 : 565, 0.3, (falls ? 0.23 : 0.062) * gain, 0.012, pan)
  } else {
    const hz = (near ? 172 : 149) + 13 * Math.sin(i * 7)
    const fade = Math.min(1, (t + joustStrike) * 1.7, (3.12 - t) * 0.69)
    const step = (foot === 2 ? 1.1 : 0.88) * Math.min(1, 36 / range) * fade
    const side = pan + bank * (near ? -0.086 : 0.086)
    if (step <= 0) return
    tone('sine', hz, hz * 0.48, 0.108, 0.23 * step, 0, side, 0.003)
    tone('noise', hz * 6.6, 173, 0.096, 0.22 * step, 0, side, 0.003)
    if (foot === 2) tone('noise', hz * 4.9, 232, 0.086, 0.14 * step, (strikes[1] - strikes[2]) * stride, side)
  }
}
