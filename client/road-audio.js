import { courseKit } from './course-kit.js'
import { roadProfile, jointVoice, tyreProfiles } from './deck-audio.js'

const unit = x => Math.max(0, Math.min(1, x))

// The road wheels compress in two groups, then the struts rebound. Hover
// cars instead bleed pressure out through the vanes on the way back down.
// Both envelopes have finite tails, independent of the render frame rate.
function touchdown(ctx, noise, hover) {
  const rate = Math.min(ctx.sampleRate, 48000)
  const data = ctx.createBuffer(2, Math.ceil(0.4 * rate), rate)
  const source = noise.getChannelData(0)
  for (let k = 0; k < 2; k++) {
    const out = data.getChannelData(k)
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
function stones(ctx, noise) {
  const rate = Math.min(ctx.sampleRate, 48000)
  const data = ctx.createBuffer(2, rate, rate)
  const source = noise.getChannelData(0)
  for (let k = 0; k < 2; k++) {
    const out = data.getChannelData(k)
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

export function roadVoice(ctx, mix, layers, noise) {
  const left = layers.band(layers.pan(mix, -0.68), 0.58, 0.29)
  const right = layers.band(layers.pan(mix, 0.68), 0.58, 1.33)
  const road = layers.band(mix, 1.15, 0.11)
  const loose = layers.band(mix, 1.05, 0.81)
  const dirt = layers.gain(mix)
  const gravel = layers.source(0.02, stones(ctx, noise))
  gravel.connect(dirt)
  const joints = jointVoice(ctx, mix, layers, noise)
  const slide = layers.pan(mix)
  const scrub = layers.band(slide, 4.5, 0.46)
  const squeal = layers.band(slide, 31, 0.57)
  // Keep the first input fast. Precompute the landing clips between
  // frames, or during takeoff when idle callbacks are unavailable.
  const clips = []
  const clip = hover => (clips[Number(hover)] ??= touchdown(ctx, noise, hover))
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(() => {
      clip(false)
      requestIdleCallback(() => clip(true))
    })
  }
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
    source.buffer = clip(hover)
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
      if (!falling) clip(hover)
      falling = Math.max(falling, me.air)
      descent = Math.max(descent, -(me.vy || 0))
    } else if (falling) {
      if (falling > 0.11 && descent > 1.3 && time - lastImpact > 0.32) land(me, hover, time)
      descent = falling = 0
    }
    // A slipstream calms the broad wind. The air opens up over a crest.
    const boost = Number(!!me.boosting)
    const looseSurface = me.muddy && !me.air
    if (!looseSurface) looseAt = null
    else if (fresh || looseAt === null) looseAt = fresh ? time - 0.8 : time
    const entry = looseSurface ? Math.exp(-(time - looseAt) * 9) : 0
    const width = (me.drafting ? 0.73 : 1) * (me.air ? 1.26 : 1)
    const wind = speed * width * (0.087 + 0.063 * boost + (wet ? 0.103 * entry : 0))
    const pitch = 470 + speed * (570 + boost * 1040) + (me.air ? 320 : 0)
    const side = (me.vx || 0) * 0.013
    left.set(pitch * 0.9, wind * (1 - side), time, 0.112, fresh)
    right.set(pitch * 1.08, wind * (1 + side), time, 0.112, fresh)
    const shoulder = !me.route && Math.abs(me.x || 0) > 7.48
    const tread = hover ? 0.16 : me.chassis === 'six' ? 1.15 : 1
    const bed = wet ? 0.33 : sand ? 0.29 : 0.56
    const roadGain = ground * (looseSurface ? bed + entry * 0.42 : shoulder ? 0.34 : tyres.roll) * tread
    const tone = shoulder ? 105 : looseSurface ? 195 : tyres.hz
    road.set(Math.max(70, tone + speed * 155 - 115 * entry), roadGain, time, 0.022, fresh)
    joints(tyres, me.v, looseSurface || hover || shoulder ? 0 : ground * tread, time, fresh)
    const specks = 0.78 + 0.19 * Math.sin(time * 71) + 0.17 * Math.sin(time * 103)
    const gritLevel = wet ? 0.26 : sand ? 0.18 : 0.135
    const rough = looseSurface ? gritLevel * (specks + entry) : wet ? 0.045 : shoulder ? 0.069 : 0
    loose.set(
      (wet ? 2900 : sand ? 1860 : 440) + speed * (wet ? 1400 : 650) + entry * (wet ? 1350 : 240),
      rough * ground * (hover ? 0.54 : 1),
      time,
      0.022,
      fresh
    )
    const rattle = wet ? 0.09 : sand ? 0.38 : 0.32
    dirt.gain.setTargetAtTime(
      ground * tread * (looseSurface ? rattle * (1 + 0.57 * entry) : shoulder ? 0.115 : tyres.grit),
      time,
      0.017
    )
    const cadence = sand ? 0.75 + 0.54 * speed : wet ? 0.56 + 0.54 * speed : 0.31 + 0.37 * speed
    gravel.playbackRate.setTargetAtTime(cadence, time, 0.07)
    const slip = Math.abs((me.yaw || 0) - Math.atan2(me.vx || 0, Math.max(me.v, 20)))
    const demand = Math.max(
      me.braking ? 0.73 : 0,
      unit((slip - 0.05) * 3),
      me.drifting ? 0.79 : 0,
      unit((me.crash || 0) * 3)
    )
    const scrubGain = ground * demand * (me.muddy ? 0.51 : wet ? 0.76 : 1) * (hover ? 0.2 : 1)
    slide.pan?.setTargetAtTime(Math.max(-0.52, Math.min(0.52, -(me.lat || 0) * 0.027)), time, 0.047)
    if (demand > 0.25 && ground) {
      if (gripLost < 0 || fresh) gripLost = time
    } else gripLost = -1
    const onset = gripLost < 0 ? 0 : Math.exp(-(time - gripLost) * 7)
    const profile = me.chassis === 'lift' ? 0.89 : me.chassis === 'trike' ? 1.09 : 1
    const grit = 1 + 0.045 * Math.sin(31 * time) + 0.029 * Math.sin(48 * time)
    scrub.set((775 + 530 * speed) * grit * profile, 0.63 * scrubGain, time, 0.031, fresh)
    squeal.set(
      ((1055 + 315 * speed + 135 * demand + 270 * onset) * profile) / grit,
      hover ? 0 : 1.72 * scrubGain,
      time,
      0.039,
      fresh
    )
  }
  update.stop = stop
  return update
}
