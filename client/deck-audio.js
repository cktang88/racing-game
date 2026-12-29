import { WHEELBASE } from '../shared/vehicle.js'
import { surfaceAt } from './districts.js'

// Roll timbre and gain, joint spacing (metres), strike level and resonance.
// Wood has a short hollow knock. Steel rings well above the engine and the
// more irregular stone and broken surfaces feed the gravel layer too.
export const tyreProfiles = {
  basalt: { hz: 109, roll: 0.23, gap: 2.3, hit: 0.12, ring: 218, grit: 0.113 },
  arena: { hz: 145, roll: 0.21, gap: 0, hit: 0, ring: 256, grit: 0.265 },
  beach: { hz: 91, roll: 0.258, gap: 0, hit: 0, ring: 154, grit: 0.132 },
  asphalt: { hz: 195, roll: 0.171, gap: 0, hit: 0, ring: 320, grit: 0 },
  slab: { hz: 256, roll: 0.176, gap: 8.7, hit: 0.16, ring: 250, grit: 0.017 },
  piazza: { hz: 132, roll: 0.245, gap: 3.6, hit: 0.16, ring: 318, grit: 0.151 },
  quayside: { hz: 99, roll: 0.233, gap: 4.7, hit: 0.19, ring: 225, grit: 0.139 },
  pier: { hz: 123, roll: 0.207, gap: 5.2, hit: 0.297, ring: 445, grit: 0.035 },
  steel: { hz: 353, roll: 0.18, gap: 7.2, hit: 0.272, ring: 1490, grit: 0.013 },
  hardpan: { hz: 180, roll: 0.238, gap: 0, hit: 0, ring: 247, grit: 0.257 },
  gravel: { hz: 152, roll: 0.235, gap: 0, hit: 0, ring: 238, grit: 0.33 },
  forest: { hz: 113, roll: 0.253, gap: 0, hit: 0, ring: 205, grit: 0.24 },
  foundry: { hz: 238, roll: 0.191, gap: 9.1, hit: 0.22, ring: 746, grit: 0.054 },
  dock: { hz: 161, roll: 0.218, gap: 6.8, hit: 0.17, ring: 288, grit: 0.088 },
  brick: { hz: 182, roll: 0.207, gap: 3.9, hit: 0.11, ring: 393, grit: 0.093 },
  sky: { hz: 316, roll: 0.171, gap: 12, hit: 0.235, ring: 691, grit: 0 }
}

export function roadProfile(track, me) {
  const route = track.cuts[me.route - 1] ? me.route : 0
  return tyreProfiles[surfaceAt(track, me.s, route)]
}

// Five slightly uneven bridge joints per loop.
// A single stereo pulse train drives the resonators at any frame rate.
// The delay between axles scales with the road speed, not the frame time.
function joints(ctx, noise) {
  const rate = Math.min(24000, ctx.sampleRate)
  const data = ctx.createBuffer(2, rate, rate)
  const source = noise.getChannelData(0)
  for (let c = 0; c < 2; c++) {
    const pcm = data.getChannelData(c)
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

export function jointVoice(ctx, mix, layers, noise) {
  const loop = layers.source(0, joints(ctx, noise))
  const level = layers.gain(mix)
  const ring = ctx.createBiquadFilter()
  ring.type = 'peaking'
  ring.Q.value = 2.8
  ring.gain.value = 9
  const rear = ctx.createDelay(0.4)
  loop.connect(ring).connect(level)
  ring.connect(rear).connect(layers.gain(level, 0.69))
  let last,
    gain = 0,
    speed = 0
  return (profile, v, contact, t, fresh) => {
    const target = profile.hit * contact
    if (target !== gain || fresh) {
      level.gain.setTargetAtTime(target, t, target ? 0.027 : 0.009)
      gain = target
    }
    if (!target) return
    const changed = profile !== last
    if (changed || fresh) {
      layers.tune(ring.frequency, profile.ring, t, 0.025, fresh)
      last = profile
    }
    const cadence = Math.max(0.15, v / (5 * profile.gap))
    if (changed || Math.abs(speed - cadence) > 0.002 || fresh) {
      layers.tune(loop.playbackRate, cadence, t, 0.045, fresh)
      layers.tune(rear.delayTime, WHEELBASE / Math.max(8, v), t, 0.051, fresh)
      speed = cadence
    }
  }
}
