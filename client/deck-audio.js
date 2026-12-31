import { effectBank } from './effect-bank.js'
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
  saltpan: { hz: 207, roll: 0.176, gap: 0, hit: 0, ring: 250, grit: 0.201 },
  piazza: { hz: 132, roll: 0.245, gap: 3.6, hit: 0.16, ring: 318, grit: 0.151 },
  quayside: { hz: 99, roll: 0.233, gap: 4.7, hit: 0.19, ring: 225, grit: 0.139 },
  pier: { hz: 123, roll: 0.207, gap: 5.2, hit: 0.297, ring: 445, grit: 0.035 },
  steel: { hz: 353, roll: 0.18, gap: 7.2, hit: 0.272, ring: 1490, grit: 0.013 },
  hardpan: { hz: 180, roll: 0.238, gap: 0, hit: 0, ring: 247, grit: 0.257 },
  gravel: { hz: 152, roll: 0.235, gap: 0, hit: 0, ring: 238, grit: 0.33 },
  shale: { hz: 129, roll: 0.222, gap: 0, hit: 0, ring: 206, grit: 0.29 },
  forest: { hz: 113, roll: 0.253, gap: 0, hit: 0, ring: 205, grit: 0.24 },
  cinder: { hz: 114, roll: 0.251, gap: 0, hit: 0, ring: 187, grit: 0.32 },
  dock: { hz: 161, roll: 0.218, gap: 6.8, hit: 0.17, ring: 288, grit: 0.088 },
  brick: { hz: 182, roll: 0.207, gap: 3.9, hit: 0.11, ring: 393, grit: 0.093 },
  sky: { hz: 316, roll: 0.171, gap: 12, hit: 0.235, ring: 691, grit: 0 }
}

export function roadProfile(track, me) {
  const route = track.cuts[me.route - 1] ? me.route : 0
  return tyreProfiles[surfaceAt(track, me.s, route)]
}

export function jointVoice(ctx, mix, layers, noise, clips = effectBank(ctx, noise)) {
  const loop = clips.loop('joints', 0)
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
    // Close paving would replay the clip up to five times too fast, which
    // turns separate knocks into a scratchy buzz. Level off instead.
    const exact = v / (5 * profile.gap)
    const cadence = Math.max(0.15, exact > 1.5 ? 1.5 + 0.6 * (1 - Math.exp((1.5 - exact) / 1.5)) : exact)
    if (changed || Math.abs(speed - cadence) > 0.002 || fresh) {
      layers.tune(loop.playbackRate, cadence, t, 0.045, fresh)
      layers.tune(rear.delayTime, WHEELBASE / Math.max(8, v), t, 0.051, fresh)
      speed = cadence
    }
  }
}
