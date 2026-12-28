// Material resonances in Hz and the delay / relative amplitude of each
// mechanical impulse. A panel buckles in stages. A rubber barrier rebounds.
const surfaces = {
  car: {
    length: 0.7,
    body: 66,
    ring: 316,
    grit: 0.58,
    hits: [
      [0, 1],
      [0.011, 0.64],
      [0.032, 0.61],
      [0.062, 0.39],
      [0.104, 0.31],
      [0.17, 0.22],
      [0.235, 0.16]
    ]
  },
  rail: {
    length: 0.56,
    body: 92,
    ring: 546,
    grit: 0.66,
    hits: [
      [0, 1],
      [0.018, 0.41],
      [0.042, 0.51],
      [0.077, 0.37],
      [0.125, 0.22]
    ]
  },
  scrape: {
    length: 0.24,
    body: 128,
    ring: 947,
    grit: 0.65,
    hits: [
      [0, 0.76],
      [0.012, 0.86],
      [0.046, 0.33]
    ]
  },
  tire: {
    length: 0.34,
    body: 57,
    ring: 156,
    grit: 0.31,
    hits: [
      [0, 1],
      [0.096, 0.39]
    ]
  },
  cone: {
    length: 0.27,
    body: 168,
    ring: 405,
    grit: 0.41,
    hits: [
      [0, 1],
      [0.074, 0.46],
      [0.158, 0.24]
    ]
  },
  barrel: {
    length: 0.53,
    body: 98,
    ring: 221,
    grit: 0.37,
    hits: [
      [0, 1],
      [0.028, 0.52],
      [0.164, 0.61],
      [0.267, 0.39]
    ]
  },
  break: {
    length: 0.53,
    body: 119,
    ring: 794,
    grit: 0.9,
    hits: [
      [0, 1],
      [0.007, 0.51],
      [0.031, 0.35],
      [0.065, 0.58],
      [0.114, 0.29],
      [0.173, 0.23]
    ]
  }
}

// Synthesize short mono buffers once per context. Every hit excites three
// damped modes alongside a filtered, rapidly decaying broadband crack.
export function contactClip(kind, rate) {
  const { length, body, ring, grit, hits } = surfaces[kind]
  const samples = new Float32Array(Math.ceil(rate * length))
  const mode = (freq, decay) => {
    const angle = (Math.PI * 2 * freq) / rate
    const r = Math.exp(-1 / (rate * decay))
    const a = 2 * r * Math.cos(angle)
    const b = r * r
    const excitation = Math.sin(angle)
    let x = 0,
      y = 0
    return force => {
      const value = a * x - b * y + force * excitation
      y = x
      x = value
      return value
    }
  }
  const rubber = kind === 'tire'
  const thump = mode(body, rubber ? 0.075 : kind === 'barrel' ? 0.09 : 0.048)
  const clang = mode(ring, kind === 'rail' ? 0.095 : 0.031)
  // Carry the rubber slap and hollow barrel through small speakers.
  // Keep the low thump and the timing of each rebound.
  const rattle = mode(ring * 2.73, rubber ? 0.023 : 0.018)
  const rattleGain = rubber ? 0.31 : kind === 'barrel' ? 0.34 : grit * 0.15
  const dry = Math.exp(-1 / (rate * 0.009))
  const press = Math.exp(-1 / (rate * 0.037))
  const soften = 1 - Math.exp((-2 * Math.PI * (rubber ? 1520 : 3800)) / rate)
  const bass = 1 - Math.exp((-2 * Math.PI * 315) / rate)
  let index = 0,
    punch = 0,
    crack = 0,
    outer = 0,
    core = 0,
    seed = 7289
  for (let i = 0; i < samples.length; i++) {
    let force = 0
    if (index < hits.length && i >= hits[index][0] * rate) {
      force = hits[index++][1]
      punch += force
      crack += force
    }
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const noise = seed / 2147483648 - 1
    outer += soften * (noise - outer)
    core += bass * (outer - core)
    const gritLevel = grit * (crack * 1.35 + punch * 0.57)
    const rasp = (outer - core) * gritLevel + core * punch * 1.42
    const response =
      thump(force) * (0.66 - 0.46 * grit) + clang(force) * (0.09 + 0.13 * grit) + rattle(force) * rattleGain
    const signal = rasp + response
    const envelope = Math.min(1, i / (rate * 0.0006), (samples.length - 1 - i) / (rate * 0.009))
    samples[i] = (envelope * signal) / (0.72 + Math.abs(signal))
    punch *= press
    crack *= dry
  }
  // Friction flexes the panel, then higher modes ring as it tears free.
  if (kind === 'rail' || kind === 'scrape' || kind === 'car') {
    const freq = kind === 'car' ? 500 : kind === 'rail' ? 1028 : 1480
    const gain = kind === 'car' ? 0.082 : 0.116
    let phase = 0
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate,
        u = t / length
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const load = 1 - u * 0.17 + Math.sin(t * 82) * 0.036 + (seed / 2147483648 - 1) * 0.23
      phase += (2 * Math.PI * freq * load) / rate
      const wave = Math.sin(phase) + 0.46 * Math.sin(phase * 1.87) + 0.28 * Math.sin(phase * 4.05)
      samples[i] += gain * Math.min(1, t * 37) * (1 - u) ** 3 * wave
    }
  }
  // Flecks hitting the body after the initial crush get progressively
  // quieter. Inharmonic modes keep individual impacts short and brittle.
  if (kind === 'car' || kind === 'break') {
    const total = kind === 'car' ? 43 : 21
    const metallic = kind === 'car'
    for (let n = 0; n < total; n++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const jitter = seed / 4294967296
      const freq = (metallic ? 2100 : 890) * (0.72 + jitter)
      const progress = ((n + jitter) / total) ** 1.7
      const start = Math.round(samples.length * (0.07 + 0.69 * progress))
      const volume = 0.052 * (1.2 - n / total) * (0.55 + jitter)
      const decay = Math.exp(-1 / (rate * (metallic ? 0.009 : 0.005)))
      const a = (2 * Math.PI * freq) / rate
      let level = volume
      for (let j = 1; level > 0.0002 && j + start < samples.length - 1; j++) {
        samples[j + start] += level * (Math.sin(a * j) + 0.52 * Math.sin(1.89 * a * j))
        level *= decay
      }
    }
  }
  return samples
}

export const materials = Object.keys(surfaces)
