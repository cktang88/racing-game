import { RAMP_RUB_TIME } from '../shared/launch.js'
import { burstTime, driftBurst, TUNE } from '../shared/tuning.js'

// Match the amount that a clean release would add right now. Another
// free burst can absorb part or all of the reward. Do not promise a gain
// while sliding outside the usable racing line.
export function driftReward(car) {
  if (!car.drifting || car.driftTime < TUNE.driftReady) return 'Keep sliding'
  if (!car.route && Math.abs(car.x) >= TUNE.driftWidth) return 'Move inside'
  const duration = driftBurst(car.driftTime) * (car.power === 'flow' ? TUNE.flow : 1)
  const gain = burstTime(car.turbo, duration) - car.turbo
  return gain >= 0.01 ? 'Release +' + gain.toFixed(2) + ' s boost' : 'Boost active'
}

function curvature(track, car, offset) {
  if (car.route) {
    const cut = track.cuts[car.route - 1]
    if (cut && track.local(car.s) + offset < cut.end)
      return track.sample(car.s + offset, 0, car.route).curvature
  }
  return track.bend(car.s + offset)
}

// Use side and distance, rather than the over-speed warning. A novice
// can miss the line while driving below the braking threshold. A short
// dip in curvature during one long corner is still the same turn.
export function driftCoach() {
  let driver, lapTrack, last, position, side, exit, touched, slid, pending, until, contact
  function reset() {
    driver = lapTrack = undefined
    side = 0
    touched = slid = pending = contact = false
    until = -Infinity
  }
  reset()
  function update(track, car, time) {
    if (car.finish != null) {
      reset()
      return false
    }
    if (
      driver !== car.id ||
      track !== lapTrack ||
      time < last ||
      time - last > 0.6 ||
      Math.abs(car.s - position) > 16 + 100 * (time - last)
    )
      reset()
    last = time
    position = car.s
    driver = car.id
    lapTrack = track
    const k = curvature(track, car, 0)
    const turn = Math.abs(k) >= TUNE.driftCurve ? Math.sign(k) : 0
    if (side && (turn ? side !== turn : car.s - exit > 14)) {
      pending = touched && !slid
      touched = slid = false
      side = 0
      until = -Infinity
    }
    if (turn) {
      if (!side && pending) {
        until = time + 1
        pending = false
      }
      side = turn
      exit = car.s
    }
    // A ramp rub uses a shorter timer. Count the leading edge only, so
    // holding the barrier does not tag the following bend as another hit.
    const rail = car.railTime > RAMP_RUB_TIME
    if (side && rail && !contact) touched = true
    contact = !!car.railTime
    if (car.drifting) {
      if (side) slid = true
      pending = false
      until = -Infinity
    }
    if (car.v < 16 || car.air || car.hit || car.braking || car.crash || contact) return false
    if (time < until) return true
    if (!pending) return false
    // Look ahead only after a failed corner, never on a clean lap.
    const distance = Math.min(80, car.v * 1.1)
    for (let d = 3; d <= distance; d += 3) {
      const bend = curvature(track, car, d)
      if (
        Math.abs(bend) >= TUNE.driftCurve &&
        Math.sign(bend) * curvature(track, car, d + 6) >= TUNE.driftCurve
      )
        return true
    }
    return false
  }
  return { update, reset }
}
