import { trackFor } from '../shared/track.js'
import { gearbox, motorType } from './drive-audio.js'
import { onCourse } from './run-out.js'

const clamp = (n, a, b) => Math.max(a, Math.min(n, b))

// A fork can move a car several lanes sideways without changing race
// progress. Project positions and velocities in world space so engines
// follow the road through a bend, a lap seam and the two route merges.
export function localMotion(track, listener, me, other) {
  const point = track.sample(other.s, other.x, other.route)
  const cs = Math.cos(listener.heading),
    sn = Math.sin(listener.heading)
  const dx = point.x - listener.x,
    dz = point.z - listener.z
  const lateral = dx * cs + dz * sn,
    along = dx * sn - dz * cs
  const height = point.y - listener.y + (other.lift || 0) - (me.lift || 0)
  const distance = Math.hypot(lateral, along, height)
  const angle = point.heading - listener.heading
  const forward = other.v * Math.cos(angle) - (other.vx || 0) * Math.sin(angle) - me.v
  const across = other.v * Math.sin(angle) + (other.vx || 0) * Math.cos(angle) - (me.vx || 0)
  const radial = (along * forward + lateral * across) / Math.max(distance, 1)
  return { lateral, along, height, distance, radial, forward }
}

function slot(layers, mix, bank, index) {
  const position = layers.pan(mix)
  const motor = layers.osc(position, bank.pack.wave)
  const wake = layers.band(position, 0.85, 0.73 + index * 0.267)
  const state = { id: null, gear: 0, lastShift: -1 }
  function release(time) {
    if (state.id == null) return
    state.id = null
    state.switchAt = time + 0.043
    motor.level.setTargetAtTime(0, time, 0.009)
    wake.level.setTargetAtTime(0, time, 0.018)
  }
  function update(candidate, time, fresh) {
    const { car, pose, strength } = candidate
    const { along, lateral, radial, distance, height, forward } = pose
    const entering = fresh || state.id !== car.id
    const spec = bank[motorType(car)]
    if (entering) {
      state.id = car.id
      state.lastShift = -1
      state.side = Math.sign(along)
      state.lastPass = -2
      state.burst = 0
      motor.input.setPeriodicWave(spec.wave)
    }
    // A wide, weighty crossing needs a clear change of side plus relative
    // motion. A bumper-to-bumper tow should never retrigger the pass effect.
    const side = Math.abs(along) > 0.26 ? Math.sign(along) : state.side
    const delta = along - state.along
    if (
      !entering &&
      side !== state.side &&
      Math.abs(forward) > 3.4 &&
      forward * delta > 0 &&
      distance < 11.5 &&
      Math.abs(height) < 3.4 &&
      Math.abs(delta) < 7 &&
      time - state.lastPass > 1.15
    ) {
      state.lastPass = time
      state.burst = clamp(Math.abs(forward) / 17, 0.33, 1) * (1 - 0.05 * distance)
    }
    state.side = side
    state.along = along
    const transit = state.burst * Math.exp(-(time - state.lastPass) * 6.8)
    const pan = clamp(lateral / Math.hypot(2, lateral, along * 0.38), -0.94, 0.94)
    if (position.pan) layers.tune(position.pan, pan, time, 0.033, entering)
    const rev = gearbox(car, spec, state, time, entering)
    const rate = spec.idle + (spec.red - spec.idle) * rev
    const doppler = clamp(343 / (343 + 1.28 * radial), 0.88, 1.14)
    const pitch = rate * 0.5 * doppler * (1 + index * 0.006)
    const close = clamp(-radial / 18, 0, 1)
    const pace = clamp((car.v + Math.abs(forward) * 0.62) / 48, 0, 1)
    const crossing = clamp(Math.abs(forward) / 13, 0, 1) * clamp(1 - distance / 17, 0, 1)
    const level =
      (0.036 + 0.167 * pace) * (car.boosting ? 1.15 : 1) * strength * (1 + crossing * 0.94 + transit * 0.34)
    motor.set(pitch, level * (1 + 0.35 * close) * spec.trim, time, 0.055, entering)
    const wash = (0.047 + 0.155 * close) * pace * strength + 0.42 * transit
    wake.set((750 + 1360 * close + 440 * pace) * doppler, wash, time, 0.025, entering)
  }
  return { state, update, release }
}

// Three stable slots are enough to give a moving stereo image in a pack.
// A slight incumbent advantage prevents flicker when drivers are side by side.
export function fieldVoice(mix, layers, bank) {
  const pool = Array.from({ length: 3 }, (_, i) => slot(layers, mix, bank, i))
  const ranking = []
  return (me, race, time, fresh, listener) => {
    if (!race?.cars?.length) {
      for (const voice of pool) voice.release(time)
      return
    }
    const track = trackFor(race.track || me.track)
    listener ??= track.sample(me.s, me.x, me.route)
    ranking.length = 0
    for (const car of race.cars) {
      if (car.id === me.id || !onCourse(car, me, track) || Math.abs(track.gap(car.s - me.s)) > 66) continue
      const pose = localMotion(track, listener, me, car)
      if (pose.distance >= 38 || Math.abs(pose.height) > 8) continue
      const strength = (1 - (pose.distance / 38) ** 2) / (1 + (pose.distance / 8.4) ** 1.8)
      const active = pool.some(v => v.state.id === car.id)
      const score = strength * (active ? 1.23 : 1) * (pose.radial < -4 ? 1.15 : 1)
      ranking.push({ car, pose, strength, score })
    }
    ranking.sort((a, b) => b.score - a.score)
    if (ranking.length > pool.length) ranking.length = pool.length
    for (const voice of pool) {
      const entry = ranking.find(row => row.car.id === voice.state.id)
      if (!entry) voice.release(time)
      else voice.update(entry, time, fresh)
    }
    for (const entry of ranking) {
      if (pool.some(v => v.state.id === entry.car.id)) continue
      const free = pool.find(v => v.state.id === null && (fresh || !(v.state.switchAt > time)))
      if (free) free.update(entry, time, true)
    }
  }
}
