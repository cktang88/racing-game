import { trackFor } from '../shared/track.js'
import { finishBuild } from './build-steps.js'
import { engineBankSteps, engineVoice } from './drive-audio.js'
import { roadVoice } from './road-audio.js'
import { trackVoice } from './track-audio.js'
import { fieldVoice } from './field-audio.js'

// All continuous layers live for one AudioContext. Move the existing gain,
// frequency and stereo parameters rather than spawning sources per frame.
export function buildLayers(ctx, noise) {
  function gain(out, volume = 0) {
    const node = ctx.createGain()
    node.gain.value = volume
    node.connect(out)
    return node
  }
  function source(offset, buffer = noise) {
    const input = ctx.createBufferSource()
    input.buffer = buffer
    input.loop = true
    input.start(0, offset)
    return input
  }
  function tune(param, value, time, tau, fresh) {
    if (fresh) param.setValueAtTime(value, time)
    else param.setTargetAtTime(value, time, tau)
  }
  function pan(out, where = 0) {
    if (!ctx.createStereoPanner) return out
    const node = ctx.createStereoPanner()
    node.pan.value = where
    node.connect(out)
    return node
  }
  function controlled(out, input) {
    let pitch = -1,
      amplitude = -1
    const level = gain(out)
    input.connect(level)
    return {
      input,
      level: level.gain,
      set(hz, value, time, tau, fresh) {
        if (fresh || Math.abs(hz - pitch) > 0.02) {
          tune(input.frequency, hz, time, tau, fresh)
          pitch = hz
        }
        if (fresh || Math.abs(value - amplitude) > 0.0001 || (!value && amplitude)) {
          level.gain.setTargetAtTime(value, time, Math.min(tau, 0.028))
          amplitude = value
        }
      }
    }
  }
  function osc(out, wave) {
    const node = ctx.createOscillator()
    node.setPeriodicWave(wave)
    node.start()
    return controlled(out, node)
  }
  function band(out, q, offset) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.Q.value = q
    source(offset).connect(filter)
    return controlled(out, filter)
  }
  return { gain, source, tune, pan, osc, band }
}

// Goal of each brief dip is to free up the engine and tire band for an
// actionable signal. The music and material-specific impacts stay untouched.
const dips = {
  warning: [0.53, 0.18],
  lap: [0.6, 0.21],
  finish: [0.38, 0.45],
  go: [0.74, 0.22],
  impact: [0.71, 0.11],
  jump: [0.66, 0.14],
  drift: [0.7, 0.105],
  hop: [0.7, 0.16],
  pickup: [0.64, 0.114],
  passive: [0.79, 0.094],
  trait: [0.72, 0.12],
  parry: [0.66, 0.13],
  blocked: [0.81, 0.093],
  shield: [0.68, 0.13],
  confirm: [0.72, 0.084]
}

// A truck-width shaft at 308–392 m on the Red Vein route. The first
// reflections travel shorter distances than the roof and opposite wall.
// Keep these returns separate from the score, warning and collision paths.
function wallReturns(ctx, source, out, layers) {
  const send = ctx.createGain()
  send.gain.value = 0
  const stone = ctx.createBiquadFilter()
  stone.type = 'lowpass'
  stone.frequency.value = 3650
  stone.Q.value = -2
  source.connect(send).connect(stone)
  for (const [t, pan, amount] of [
    [0.029, -0.76, 0.32],
    [0.054, 0.82, 0.24],
    [0.087, -0.11, 0.13]
  ]) {
    const delay = ctx.createDelay(0.12)
    delay.delayTime.value = t
    stone.connect(delay).connect(layers.gain(layers.pan(out, pan), amount))
  }
  let previous = 0
  return (me, time, fresh) => {
    let wet = 0
    if (me.route === 1) {
      if (me.track === 'caldera') {
        const s = trackFor(me.track).local(me.s)
        wet = Math.max(0, Math.min(1, (s - 297) / 17, (403 - s) / 17))
      } else if (me.track === 'nami') wet = 0.34
    }
    if (previous !== wet || fresh) layers.tune(send.gain, wet, time, 0.071, fresh)
    previous = wet
  }
}
export function createSoundstage(ctx, master, noise) {
  return finishBuild(soundstageSteps(ctx, master, noise))
}

export function* soundstageSteps(ctx, master, noise, clips) {
  const layers = buildLayers(ctx, noise)
  const output = ctx.createGain()
  output.gain.value = 0
  const dip = ctx.createGain()
  dip.connect(output)
  const bank = yield* engineBankSteps(ctx)
  const engine = engineVoice(ctx, dip, layers, bank)
  yield
  const road = roadVoice(ctx, dip, layers, noise, clips)
  yield
  const field = fieldVoice(dip, layers, bank)
  yield
  const location = trackVoice(ctx, dip, layers)
  const reflections = wallReturns(ctx, dip, output, layers)
  let raceRef,
    previous = -Infinity,
    driving = false,
    connected = false
  let boosted = false,
    boostAt = -Infinity,
    release = 0,
    depth = 1,
    pending

  function duck(event) {
    const spec = dips[event]
    if (!Array.isArray(spec) || !driving) return
    const t = ctx.currentTime
    if (t >= release) depth = 1
    depth = Math.min(depth, spec[0])
    release = Math.max(release, t + spec[1])
    const g = dip.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(depth, t, 0.007)
    g.setTargetAtTime(1, release, 0.105)
  }
  function update(me, race, now = performance.now(), calm = false, ages) {
    const t = ctx.currentTime
    const gap = now - previous
    const reset = !driving || race !== raceRef
    const fresh = reset || gap > 400 || gap < 0
    if (!connected) {
      output.connect(master)
      connected = true
    }
    if (!driving) clearTimeout(pending)
    if (reset) {
      boostAt = -Infinity
      boosted = false
    }
    output.gain.setTargetAtTime(me.finish ? 0.44 : 1, t, me.finish ? 0.18 : 0.028)
    driving = true
    raceRef = race
    previous = now
    const track = trackFor(race?.track || me.track)
    const point = track.sample(me.s, me.x, me.route)
    engine(me, t, fresh, point.pitch)
    road(me, t, fresh, track)
    field(me, race, t, fresh, point)
    // Keep the normal engine, road and field mix in the finish camera.
    // Drop the previous driver's pass-by sound before following a rival.
    location(me, ages === null ? null : race, t, fresh, track, point, calm, ages)
    reflections(me, t, fresh)
    const fire =
      me.boosting && !boosted && !me.air && !me.rampFlight && !me.finish && t - boostAt > 0.36 && !fresh
    boosted = !!me.boosting
    if (fire) boostAt = t
    return Boolean(fire)
  }
  function stop() {
    if (!driving) return
    driving = false
    raceRef = null
    release = 0
    const t = ctx.currentTime
    output.gain.setTargetAtTime(0, t, 0.016)
    dip.gain.cancelScheduledValues(t)
    dip.gain.setTargetAtTime(1, t, 0.045)
    road.stop()
    location.stop()
    // Disconnect the silent graph on menus. A quick resume reuses the nodes.
    pending = setTimeout(() => {
      if (driving) return
      output.disconnect()
      connected = false
    }, 160)
  }
  return { update, duck, stop }
}
