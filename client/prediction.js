import { rivalPace } from '../shared/rivals.js'
import { DT, predictCar } from '../shared/sim.js'
import { trackFor } from '../shared/track.js'
import { advanceAlong, limitsAt } from '../shared/course.js'
import { resolveCars, EDGE } from '../shared/contacts.js'
import { predictProjectiles } from '../shared/items.js'
import { applySnapshot } from '../shared/snapshot.js'

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const horizon = 0.18
const oneWay = roundTrip => Math.min(0.1, roundTrip * 0.0005)

// Estimate when the server's tick zero would have arrived. Filter jitter
// using only distinct snapshots. Queuing on the UI thread is local delay,
// not a change in server time. Re-seed after sleeping or changing races.
export function raceClock() {
  let stamp, offset
  return (ticks, now, age, roundTrip) => {
    const sent = ticks * DT
    if (ticks !== stamp) {
      const sample = now - age - sent
      // A late server tick can reset the room deadline. Beyond half the
      // forecast window, a slow correction can keep each fresh
      // forecast at the limit for another second.
      if (offset == null || ticks < stamp || Math.abs(sample - offset) > horizon / 2) offset = sample
      else {
        const weight = Math.min(1, (0.12 * (ticks - stamp)) / 3)
        offset += weight * clamp(sample - offset, -0.05, 0.05)
      }
      stamp = ticks
    }
    // Limit the work and the distance we can be wrong during a stall.
    return clamp(now - offset - sent + oneWay(roundTrip), 0, horizon)
  }
}

// The server sends 20 states/s. Rebuild the pose of the *whole* field
// from each state, keeping jumps, yaw and contact responses on a shared
// clock. Neither predicted impacts nor item use award points or play sounds.
export function racePrediction() {
  const clock = raceClock()
  const past = [],
    controls = []
  const context = { obstacles: [], removed: 0 }
  // The driver can change direction several times before a snapshot.
  // Keep just the controls needed to replay that short window. Copy the
  // live buttons since callers may reuse the same object on every paint.
  const samples = []
  const capacity = 96 // covers 180 ms plus 100 ms uplink even at 300 Hz
  let count = 0,
    displayed = -Infinity,
    lastFrame,
    lastLead = 0,
    received = 0,
    recoverUntil = -Infinity
  return function update(race, me, frame, control, dt, now, age, roundTrip) {
    const { cars, obstacles } = race
    const track = trackFor(race.track)
    const prior = count ? samples[(count - 1) % capacity].time : now
    if (frame.ticks < lastFrame?.ticks || now < prior || now - prior > horizon) count = 0
    const sample = (samples[count++ % capacity] ??= {})
    sample.time = now
    sample.steer = control.steer
    sample.gas = control.gas
    sample.brake = control.brake
    sample.boost = control.boost
    sample.drift = control.drift
    const target = clock(frame.ticks, now, age, roundTrip)
    // A worker can release one old packet before its newest one. The
    // forecast must not go backwards just because its time origin moved.
    const gap = lastFrame ? (frame.ticks - lastFrame.ticks) * DT : -1
    const floor = lastLead - gap
    let lead = gap >= 0 ? Math.max(target, floor) : target
    if (frame !== lastFrame) {
      const at = now - age
      if (gap >= 0 && at - received > 0.16) recoverUntil = now + 0.125
      received = at
    }
    // After a late burst, restore the usual forecast over a few paints.
    // Always apply the entire latest packet and give a new input at
    // least one physics step when available. Keep close fights, impacts,
    // grid changes and long sleeps on the normal timeline.
    if (now < recoverUntil) {
      const driver = frame.cars[cars.indexOf(me)]
      if (
        !driver ||
        gap < 0 ||
        gap > 0.2 ||
        now - prior > 0.1 ||
        frame.ticks <= 0 ||
        driver.rank !== me.rank ||
        driver.gateGuard ||
        driver.finish != null ||
        driver.crash ||
        driver.hit ||
        frame.cars.some(c => c !== driver && Math.abs(track.gap(c.s - driver.s)) < 9)
      ) {
        recoverUntil = -Infinity
      } else lead = Math.min(lead, Math.max(DT, floor + 2 * dt))
    }
    // A late packet cannot rewind a countdown or lap clock. Wait for a
    // confirmed green light before allowing the grid to roll or show GO.
    // Reuse the filtered timestamp with no half-RTT forecast. Calling
    // clock again for the same tick does not sample the offset twice.
    const displayAge = clock(frame.ticks, now, age, 0)
    const estimate = frame.ticks + Math.min(0.1, displayAge) / DT
    const ticks = frame.ticks < 0 ? Math.min(-1, estimate) : estimate
    displayed = frame.ticks < lastFrame?.ticks ? ticks : Math.max(displayed, ticks)
    const moving = frame.ticks > 0 || (frame.ticks === 0 && age > 0)
    race.time = Math.max(0, displayed) * DT
    const same = frame === lastFrame
    // At the limit hold this forecast instead of drifting indefinitely
    // towards, then backwards past, the same old snapshot.
    if (same && lead === horizon && lastLead === horizon) return displayed
    const elapsed = same ? clamp(lead - lastLead, 0, dt) : dt
    lastFrame = frame
    lastLead = lead
    for (let i = 0; i < cars.length; i++) {
      const c = cars[i]
      const p = (past[i] ??= {})
      p.route = c.route
      p.s = c.s
      p.from = c.s
      p.x = c.x + c.vx * elapsed
      if (moving) advanceAlong(p, c.v * elapsed, track)
      applySnapshot(c, frame.cars[i])
      const buttons = (controls[i] ??= { gas: true })
      buttons.steer = c.steer
      buttons.brake = c.braking
      buttons.gas = !c.lifting
      buttons.pace = c.bot ? rivalPace(race.difficulty, i) : 1
      buttons.boost = c.boostHeld
      buttons.drift = c.drifting
    }

    if (moving) {
      // Clearable props belong to this forecast only.
      // Across a forecast a prop cannot move. Even at 115 m/s and the
      // shortest shortcut rate, a car covers less than 44 stations. Filter
      // once, keeping a margin for overhangs, slope and contact displacement.
      // Include every lane, since a car might cross a fork in the horizon.
      const candidates = context.obstacles
      candidates.length = 0
      for (const prop of obstacles) {
        if (prop.cooldown > 0) continue
        for (const car of cars) {
          if (Math.abs(track.gap(prop.s - car.s)) <= 64) {
            candidates.push(prop)
            break
          }
        }
      }
      context.removed = 0
      const travel = oneWay(roundTrip)
      let index = count - 1
      const oldest = Math.max(0, count - capacity)
      while (index > oldest && samples[index % capacity].time > now - lead - travel) index--
      for (let t = 0; t < lead - 1e-7; t += DT) {
        const step = Math.min(lead - t, DT)
        // Give a new press the last step immediately. For older steps
        // include progressively more uplink delay, up to half the RTT.
        // Half a tick of tolerance keeps fractional steps responsive.
        const ago = Math.max(0, lead - t - step - DT / 2)
        const when = now - ago - Math.min(ago, travel)
        while (index + 1 < count && samples[(index + 1) % capacity].time <= when + 1e-6) index++
        const local = samples[index % capacity]
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i]
          c.previousS = c.s
          predictCar(c, c === me && !c.finish ? local : controls[i], step, context)
        }
        resolveCars(cars, step, null, limitsAt, track.length)
      }
      const blend = 1 - Math.exp(-dt * 24)
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i],
          p = past[i]
        // The local x origin shifts at the fork. Never smooth across the
        // divider, and snap immediately on an unambiguously stale view.
        if (p.route !== c.route || c.v < 4) continue
        // For a backwards correction measure from the last visible pose.
        // At high speed the next expected position can be a metre ahead.
        // Snap on large errors or a road change, otherwise briefly coast.
        if (c.s > p.from - 3 && c.s < p.s + 3 && track.branch(p.s) === track.branch(c.s)) {
          c.s = Math.max(p.from, p.s + (c.s - p.s) * blend)
        }
        if (Math.abs(c.x - p.x) < 1.3) c.x = p.x + (c.x - p.x) * blend
        const limits = limitsAt(c, track)
        c.x = clamp(c.x, limits?.left ?? -EDGE, limits?.right ?? EDGE)
      }
    }
    race.projectiles = predictProjectiles(frame, cars, moving ? lead : 0, track)
    return displayed
  }
}
