import { effectBank } from './effect-bank.js'
import { courseKit } from './course-kit.js'
import { looseSurface } from './loose-bed.js'
import { roadProfile, jointVoice, tyreProfiles } from './deck-audio.js'

const unit = x => Math.max(0, Math.min(1, x))

// A slide ploughs through loose soil. Transfer the high tyre note to
// the existing broad noise band and stone loop. Fine ash swishes low,
// sharp scree throws brighter chips. Frequencies are in Hz.
const grains = {
  beach: { squeal: 0.04, hz: 730, spray: 0.31, chips: 0.06 },
  sand: { squeal: 0.08, hz: 1160, spray: 0.25, chips: 0.12 },
  arena: { squeal: 0.12, hz: 970, spray: 0.26, chips: 0.16 },
  mud: { squeal: 0.05, hz: 440, spray: 0.28, chips: 0.08 },
  earth: { squeal: 0.09, hz: 620, spray: 0.28, chips: 0.15 },
  gravel: { squeal: 0.17, hz: 1540, spray: 0.21, chips: 0.31 },
  shale: { squeal: 0.22, hz: 1760, spray: 0.19, chips: 0.29 },
  hardpan: { squeal: 0.39, hz: 1240, spray: 0.2, chips: 0.18 },
  cinder: { squeal: 0.19, hz: 1400, spray: 0.23, chips: 0.27 },
  saltpan: { squeal: 0.3, hz: 2030, spray: 0.19, chips: 0.21 },
  ash: { squeal: 0.06, hz: 650, spray: 0.3, chips: 0.04 },
  scree: { squeal: 0.16, hz: 2180, spray: 0.2, chips: 0.34 }
}

export function roadVoice(ctx, mix, layers, noise, clips = effectBank(ctx, noise)) {
  const left = layers.band(layers.pan(mix, -0.68), 0.58, 0.29)
  const right = layers.band(layers.pan(mix, 0.68), 0.58, 1.33)
  const road = layers.band(mix, 1.15, 0.11)
  const loose = layers.band(mix, 1.05, 0.81)
  const dirt = layers.gain(mix)
  const gravel = clips.loop('gravel', 0.02)
  // Raw chips click like radio static. Keep the knock of a stone under the
  // floor and drop the crackle above it.
  const dull = ctx.createBiquadFilter()
  dull.type = 'lowpass'
  dull.frequency.value = 1100
  dull.Q.value = -3
  gravel.connect(dull).connect(dirt)
  const joints = jointVoice(ctx, mix, layers, noise, clips)
  const slide = layers.pan(mix)
  const scrub = layers.band(slide, 4.5, 0.46)
  const squeal = layers.band(slide, 31, 0.57)
  let looseAt = null,
    gripLost = -1,
    falling = 0,
    descent = 0,
    lastImpact = -1,
    active
  function stop() {
    if (!active) return
    active.level.gain.setTargetAtTime(0, ctx.currentTime, 0.006)
    active.source.stop(ctx.currentTime + 0.03)
    active = null
  }
  function land(me, hover, time) {
    stop()
    const z = unit((descent - 1) / 10)
    const source = ctx.createBufferSource()
    source.buffer = clips.get(hover ? 'hover' : 'landing')
    source.playbackRate.value = 1.13 - 0.19 * z + (me.chassis === 'lift' ? -0.044 : 0)
    const level = layers.gain(mix, (hover ? 0.81 : 0.58) * (0.34 + 0.66 * z))
    source.connect(level)
    active = { source, level }
    source.onended = () => {
      if (active?.source === source) active = null
      level.disconnect()
    }
    source.start(time)
    lastImpact = time
  }
  function update(me, time, fresh, track) {
    if (me.route && !track.cuts[me.route - 1]) me = { ...me, route: 0 }
    const hover = me.chassis === 'hover'
    const tyres = hover ? tyreProfiles.asphalt : roadProfile(track, me)
    const wet = me.track === 'nami',
      sand = courseKit(me.track) === 'caldera'
    const speed = unit(me.v / 62),
      ground = me.air ? 0 : speed
    if (fresh) {
      falling = 0
      lastImpact = -1
      descent = 0
    }
    if (me.air) {
      // With no worker, prepare during takeoff instead of on contact.
      if (!falling && !clips.pending) clips.get(hover ? 'hover' : 'landing')
      falling = Math.max(falling, me.air)
      descent = Math.max(descent, -(me.vy || 0))
    } else if (falling) {
      if (falling > 0.11 && descent > 1.3 && time - lastImpact > 0.32) land(me, hover, time)
      descent = falling = 0
    }
    const slip = Math.abs((me.yaw || 0) - Math.atan2(me.vx || 0, Math.max(me.v, 20)))
    const demand = Math.max(
      me.braking ? 0.73 : 0,
      unit((slip - 0.08) * 3),
      me.drifting ? 0.79 : 0,
      unit((me.crash || 0) * 3)
    )
    // A whole road can be loose without costing speed. Resolve that
    // contact only for a slide or patch, never during flight or hover.
    const soil = !hover && !me.air && !wet && (me.muddy || demand) ? grains[looseSurface(me, track)] : null
    // Bellfort's polished apron slows the car yet leaves no loose soil.
    const patch = me.muddy && !me.air && !hover && (wet || !!soil)
    // A slipstream calms the broad wind. The air opens up over a crest.
    const boost = Number(!!me.boosting)
    if (!patch) looseAt = null
    else if (fresh || looseAt === null) looseAt = fresh ? time - 0.8 : time
    const entry = patch ? Math.exp(-(time - looseAt) * 9) : 0
    const width = (me.drafting ? 0.73 : 1) * (me.air ? 1.26 : 1)
    const wind = speed * width * (0.066 + 0.063 * boost + (wet ? 0.103 * entry : 0))
    const pitch = 470 + speed * (570 + boost * 1040) + (me.air ? 320 : 0)
    const side = (me.vx || 0) * 0.013
    left.set(pitch * 0.9, wind * (1 - side), time, 0.112, fresh)
    right.set(pitch * 1.08, wind * (1 + side), time, 0.112, fresh)
    const shoulder = !hover && !me.route && Math.abs(me.x || 0) > 7.48 && (!me.muddy || patch)
    const tread = hover ? 0.16 : me.chassis === 'six' ? 1.15 : 1
    const bed = wet ? 0.33 : sand ? 0.29 : 0.56
    const roadGain = ground * (patch ? bed + entry * 0.42 : shoulder ? 0.34 : tyres.roll) * tread
    const tone = shoulder ? 105 : patch ? 195 : tyres.hz
    road.set(Math.max(70, tone + speed * 155 - 115 * entry), roadGain, time, 0.022, fresh)
    joints(tyres, me.v, patch || hover || shoulder ? 0 : ground * tread, time, fresh)
    const specks = 0.78 + 0.07 * Math.sin(time * 71) + 0.06 * Math.sin(time * 103)
    const gritLevel = wet ? 0.26 : sand ? 0.18 : 0.135
    const rough = patch ? gritLevel * (specks + entry) : wet ? 0.045 : shoulder ? 0.069 : 0
    const spray = soil ? soil.spray * demand * specks : 0
    const grainHz = soil?.hz ?? (wet ? 2900 : sand ? 1860 : 440)
    loose.set(
      grainHz + speed * (wet ? 1400 : 650) + entry * (wet ? 1350 : 240),
      (rough + spray) * ground * (hover ? 0.54 : 1),
      time,
      0.022,
      fresh
    )
    // Whole circuits run on loose ground. Rolling straight must stay a soft
    // rush there. Stones only speak up in a slide, a patch or on the verge.
    const rattle = wet ? 0.07 : sand ? 0.2 : 0.17
    const rolling = patch ? rattle * (1 + 0.57 * entry) : shoulder ? 0.08 : tyres.grit * 0.15
    const chips = soil ? soil.chips * demand * 0.6 : 0
    dirt.gain.setTargetAtTime(ground * tread * (rolling + chips), time, 0.017)
    const cadence = sand ? 0.75 + 0.54 * speed : wet ? 0.56 + 0.54 * speed : 0.31 + 0.37 * speed
    gravel.playbackRate.setTargetAtTime(cadence, time, 0.07)
    const scrubGain = ground * demand * (patch ? 0.51 : wet ? 0.76 : 1) * (hover ? 0.2 : 1)
    slide.pan?.setTargetAtTime(Math.max(-0.52, Math.min(0.52, -(me.lat || 0) * 0.027)), time, 0.047)
    if (demand > 0.25 && ground) {
      if (gripLost < 0 || fresh) gripLost = time
    } else gripLost = -1
    const onset = gripLost < 0 ? 0 : Math.exp(-(time - gripLost) * 7)
    const profile = me.chassis === 'lift' ? 0.89 : me.chassis === 'trike' ? 1.09 : 1
    const grit = 1 + 0.045 * Math.sin(31 * time) + 0.029 * Math.sin(48 * time)
    scrub.set((775 + 530 * speed) * grit * profile, (soil ? 0.24 : 0.63) * scrubGain, time, 0.031, fresh)
    squeal.set(
      ((1055 + 315 * speed + 135 * demand + 270 * onset) * profile) / grit,
      hover ? 0 : 1.72 * scrubGain * (soil?.squeal ?? 1),
      time,
      0.039,
      fresh
    )
  }
  update.stop = stop
  return update
}
