import { lapsFor } from '../shared/tuning.js'
import { levelOf, rivalPace } from '../shared/rivals.js'
import { DT, predictCar, recoveryFactors, updateDeficits } from '../shared/sim.js'
import { trackFor } from '../shared/track.js'
import { advanceAlong, limitsAt, moveGates } from '../shared/course.js'
import { resolveCars, carOverlap, EDGE } from '../shared/contacts.js'
import { predictProjectiles } from '../shared/items.js'
import { applySnapshot } from '../shared/snapshot.js'

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const horizon = 0.18
// Snapshots arrive every 50 ms. Past this a countdown packet is overdue.
const overdue = 0.08
const oneWay = roundTrip => Math.min(0.15, roundTrip * 0.0005)
// A slow link needs room for its own downlink on top of a snapshot interval.
const reach = roundTrip => Math.max(horizon, 0.1 + oneWay(roundTrip))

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
    return clamp(now - offset - sent + oneWay(roundTrip), 0, reach(roundTrip))
  }
}

// The smoothing of a whole pack can keep a shared longitudinal offset.
// A late impact then need not rewind the camera. Stay on the same road
// and never slide a solved pose into the taper of a divider.
function packOffset(cars, past, group, track) {
  let sum = 0,
    count = 0,
    floor = -Infinity
  for (let i = 0; i < cars.length; i++) {
    if (!(group & (1 << i))) continue
    const c = cars[i],
      p = past[i]
    if (c.route || p.fixed) return 0
    sum += c.s - p.s
    floor = Math.max(floor, Math.min(c.s, p.from) - p.s)
    count++
  }
  const offset = Math.max(floor, sum / count)
  for (let i = 0; i < cars.length; i++) {
    if (!(group & (1 << i))) continue
    const p = past[i]
    const s = p.s + offset
    const cut = track.branch(s)
    if (cut !== track.branch(p.s)) return 0
    if (cut) {
      const limits = limitsAt({ s }, track)
      if (p.x < limits.left || p.x > limits.right) return 0
    }
  }
  return offset
}

// Easing each driver independently can put a nose back inside a bumper,
// or undo the sideways clearance after a landing. Restore relative spacing
// without running another impulse or changing speeds, controls or events.
function preserveContacts(cars, past, track) {
  let changed
  do {
    changed = false
    for (let i = 0; i < cars.length; ++i) {
      const a = past[i]
      for (let j = i + 1; j < cars.length; ++j) {
        const b = past[j]
        if (a.group === b.group && a.fixed) continue
        const depth = carOverlap(cars[i], cars[j], track.length)
        if (depth < 0.002 || depth <= carOverlap(a, b, track.length) + 0.002) continue

        // Recheck after each pass for third cars. Every correction either
        // joins two groups or locks one (a bend changed a shifted gap).
        const group = a.group | b.group
        const offset = a.group === b.group ? 0 : packOffset(cars, past, group, track)
        for (let k = 0; k < cars.length; ++k) {
          if (!(group & (1 << k))) continue
          const p = past[k]
          p.group = group
          p.fixed = offset === 0
          cars[k].s = p.s + offset
          cars[k].x = p.x
        }
        changed = true
      }
    }
  } while (changed)
}

// The server sends 20 states/s. Rebuild the pose of the *whole* field
// from each state, keeping jumps, yaw and contact responses on a shared
// clock. Neither predicted impacts nor item use award points or play sounds.
export function racePrediction() {
  const clock = raceClock()
  const factors = [],
    past = [],
    controls = []
  const context = { obstacles: [], removed: 0 }
  // The driver can change direction several times before a snapshot.
  // Keep just the controls needed to replay that short window. Copy the
  // live buttons since callers may reuse the same object on every paint.
  const samples = []
  const capacity = 128 // covers 250 ms plus 150 ms uplink even at 300 Hz
  let count = 0,
    displayed = -Infinity,
    lastFrame,
    lastLead = 0,
    travel,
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
    const limit = reach(roundTrip)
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
    // Show the moment at which a control pressed now reaches the server.
    // Otherwise our own car only answers after the uplink delay, and a high
    // ping sees GO late, then loses the same delay again on the launch.
    // Ease a new ping estimate in so it cannot shift the whole field at once.
    const uplink = oneWay(roundTrip)
    travel = travel == null ? uplink : travel + clamp(uplink - travel, -0.1 * dt, 0.1 * dt)
    const total = lead + travel
    // Cars stand still until the green light, even within a forecast.
    const held = Math.max(0, -frame.ticks * DT)
    // A late packet cannot rewind a countdown or lap clock. Cross zero on
    // schedule for every ping, but not while the server has gone quiet.
    // Reuse the filtered timestamp with no half-RTT forecast. Calling
    // clock again for the same tick does not sample the offset twice.
    const displayAge = clock(frame.ticks, now, age, 0)
    const started = frame.ticks >= 0 || displayed >= 0 || age <= overdue
    const estimate = frame.ticks + (frame.ticks <= 0 ? total : Math.min(0.1, displayAge) + 2 * travel) / DT
    const ticks = started ? estimate : Math.min(-1, estimate)
    displayed = frame.ticks < lastFrame?.ticks ? ticks : Math.max(displayed, ticks)
    const moving = frame.ticks > 0 || (started && total > held)
    race.time = Math.max(0, displayed) * DT
    const same = frame === lastFrame
    // At the limit hold this forecast instead of drifting indefinitely
    // towards, then backwards past, the same old snapshot.
    if (same && lead === limit && lastLead === limit) return displayed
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
      buttons.partial = c.bot
      buttons.steer = c.steer
      buttons.brake = !c.finish && c.braking
      buttons.gas = !c.finish && !c.lifting
      buttons.pace = c.bot && c.finish == null ? rivalPace(levelOf(race, c), i, track.id) : 1
      buttons.boost = !c.finish && c.boostHeld
      buttons.drift = !c.finish && c.drifting && !c.autoDrift
    }

    if (moving) {
      // Clearable props belong to this forecast only.
      // Gate motion is lateral only. Even at 115 m/s and the
      // shortest shortcut rate, a car covers less than 95 stations. Filter
      // once, keeping a margin for overhangs, slope and contact displacement.
      // Include every lane, since a car might cross a fork in the horizon.
      const candidates = context.obstacles
      candidates.length = 0
      for (const prop of obstacles) {
        if (prop.cooldown > 0) continue
        for (const car of cars) {
          if (Math.abs(track.gap(prop.s - car.s)) <= 110) {
            candidates.push(prop.period ? { ...prop } : prop)
            break
          }
        }
      }
      context.removed = 0
      let index = count - 1
      const oldest = Math.max(0, count - capacity)
      while (index > oldest && samples[index % capacity].time > now - total) index--
      for (let t = held; t < total - 1e-7; t += DT) {
        const step = Math.min(total - t, DT)
        // Replay the control that the server will hold on this very step.
        // Half a tick of tolerance keeps fractional steps responsive.
        const when = now - Math.max(0, total - t - step - DT / 2)
        while (index + 1 < count && samples[(index + 1) % capacity].time <= when + 1e-6) index++
        moveGates(candidates, frame.ticks * DT + t + step)
        const local = samples[index % capacity]
        updateDeficits(cars, track.length * lapsFor(track))
        recoveryFactors(cars, factors)
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i]
          context.recovery = factors[i]
          c.previousS = c.s
          predictCar(c, c === me && !c.finish ? local : controls[i], step, context)
        }
        resolveCars(cars, step, null, limitsAt, track.length)
      }
      const blend = 1 - Math.exp(-dt * 24)
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i],
          p = past[i]
        const expectedS = p.s,
          expectedX = p.x
        p.fixed = p.route !== c.route || c.v < 4
        p.s = c.s
        p.x = c.x
        p.yaw = c.yaw
        p.lift = c.lift
        p.phase = c.phase
        p.finish = c.finish
        p.track = c.track
        p.route = c.route
        p.id = c.id
        p.group = 1 << i
        // The local x origin shifts at the fork. Never smooth across the
        // divider, and snap immediately on an unambiguously stale view.
        if (p.fixed) continue
        // For a backwards correction measure from the last visible pose.
        // At high speed the next expected position can be a metre ahead.
        // Snap on large errors or a road change, otherwise briefly coast.
        if (c.s > p.from - 3 && c.s < expectedS + 3 && track.branch(expectedS) === track.branch(c.s)) {
          c.s = Math.max(p.from, expectedS + (c.s - expectedS) * blend)
        }
        if (Math.abs(c.x - expectedX) < 1.3) c.x = expectedX + (c.x - expectedX) * blend
        const limits = limitsAt(c, track)
        c.x = clamp(c.x, limits?.left ?? -EDGE, limits?.right ?? EDGE)
      }
      preserveContacts(cars, past, track)
    }
    race.gateTime = Math.max(0, frame.ticks * DT + (moving ? total : 0))
    race.projectiles = predictProjectiles(frame, cars, moving ? total - held : 0, track)
    return displayed
  }
}
