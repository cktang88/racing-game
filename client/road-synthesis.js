// A worker and the on-demand fallback produce the same two channels from
// the same white noise. Only the page creates the corresponding AudioBuffer.
export const roadClips = ['gravel', 'joints', 'landing', 'hover']
export const roadRate = (kind, rate) => Math.min(rate, kind === 'joints' ? 24000 : 48000)
export function roadClip(kind, sampleRate, source) {
  const rate = roadRate(kind, sampleRate)
  if (kind === 'gravel') return stones(rate, source)
  if (kind === 'joints') return joints(rate, source)
  return touchdown(rate, source, kind === 'hover')
}

const stereo = frames => [new Float32Array(frames), new Float32Array(frames)]
const unit = x => Math.max(0, Math.min(1, x))

// The road wheels compress in two groups, then the struts rebound. Hover
// cars instead bleed pressure out through the vanes on the way back down.
// Both envelopes have finite tails, independent of the render frame rate.
function touchdown(rate, source, hover) {
  const data = stereo(Math.ceil(0.4 * rate))
  for (let k = 0; k < 2; k++) {
    const out = data[k]
    const delay = k ? 0.007 : 0
    let rumble = 0,
      grit = 0,
      phase = 0,
      thump = 0,
      skin = 0,
      air = 0
    const release = Math.exp(-1 / (rate * 0.057))
    const fade = Math.exp(-1 / (rate * (hover ? 0.064 : 0.018)))
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      if (
        i === Math.floor(delay * rate) ||
        i === Math.floor((0.032 - delay * 0.7) * rate) ||
        i === Math.floor((0.102 + delay) * rate)
      ) {
        const strength = t < 0.018 ? 1 : t < 0.08 ? 0.68 : 0.27
        thump += strength
        skin += strength
      }
      const x = source[i + k * out.length]
      rumble += 0.023 * (x - rumble)
      grit += 0.265 * (x - grit)
      air += 0.091 * (x - air)
      const envelope = unit(t / 0.003) * unit((0.4 - t) / 0.028)
      if (hover) {
        phase += (Math.PI * 2 * (74 + 185 * Math.exp(-t * 21))) / rate
        out[i] =
          envelope *
          unit(t / 0.032) *
          Math.exp(-t * 11) *
          (0.22 * Math.sin(phase) + air * 1.63 + 0.63 * rumble)
      } else {
        phase += (2 * Math.PI * (66 + 82 * thump)) / rate
        out[i] =
          envelope * (thump * (0.39 * Math.sin(phase) + 0.49 * rumble) + skin * (0.84 * grit + 0.13 * x))
      }
      thump *= release
      skin *= fade
    }
  }
  return data
}

// A stream of irregular gravel taps under the floor. A short stereo
// texture plays faster with road speed. This avoids one node per particle.
function stones(rate, source) {
  const data = stereo(rate)
  for (let k = 0; k < 2; k++) {
    const out = data[k]
    const fade = Math.exp(-1 / (rate * 0.0042)),
      bounceFade = Math.exp(-1 / (rate * 0.014))
    let bounce = 0,
      crack = 0,
      body = 0,
      knock = 0
    for (let i = 0; i < rate; i++) {
      const x = source[i + k * rate]
      if (x > 0.996) crack = 0.66
      if (x < -0.9987) knock = 0.91
      bounce += 0.48 * (x - bounce)
      body += 0.093 * (x - body)
      out[i] = (bounce * crack + body * knock) * Math.min(1, i * 0.005, (rate - 1 - i) * 0.005)
      knock *= bounceFade
      crack *= fade
    }
  }
  return data
}

// Five slightly uneven bridge joints per loop.
// A single stereo pulse train drives the resonators at any frame rate.
// The delay between axles scales with the road speed, not the frame time.
function joints(rate, source) {
  const data = stereo(rate)
  for (let c = 0; c < 2; c++) {
    const pcm = data[c]
    for (const [at, strength] of [
      [0.013, 0.86],
      [0.219, 1],
      [0.412, 0.78],
      [0.593, 0.53],
      [0.818, 0.93]
    ]) {
      const start = Math.round((at + c * 0.0032) * rate)
      let low = 0,
        mid = 0
      for (let i = 0; i < rate * 0.069; i++) {
        const x = source[start + i + c * rate]
        low += 0.064 * (x - low)
        mid += 0.42 * (x - mid)
        const t = i / rate
        const env = strength * Math.min(1, t * 660)
        pcm[start + i] = env * (2.3 * low * Math.exp(-t * 72) + 1.38 * mid * Math.exp(-t * 225))
      }
    }
  }
  return data
}
