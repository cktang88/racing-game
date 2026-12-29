import { TUNE, burst } from './tuning.js'
import { JUMP } from './surfaces.js'
import { applyImpulse, reportContact } from './contacts.js'
import { onLanding } from './powers.js'

export const RAMP_RUB_TIME = 0.22
const slope = JUMP.height / JUMP.run
const gravity = 22
const deck = distance => Math.min(JUMP.height, Math.max(0, JUMP.run - distance) * slope)

// Ease the tyres around the painted taper. A car already on a good
// approach keeps its line. Project about a wheelbase into the deck so
// that the end of the guide cannot steer a late correction back out.
function approach(car, ramp, remaining, dt) {
  const offset = car.x - ramp.x
  const edge = Math.abs(offset) - (ramp.width ?? JUMP.half)
  if (edge < -0.25 || edge > 2.05) return
  const side = Math.sign(offset)
  const outward = side * car.vx
  const aim = edge + ((remaining - JUMP.run + 2.4) * outward) / Math.max(car.v, 13)
  if (
    (side * car.steer > 0.38 && edge > -0.04 && aim > -0.15) ||
    aim > 0.29 ||
    (aim > 0.146 && outward > 0.65)
  )
    glance(car, ramp, offset, remaining, dt)
  else if (side * car.steer < 0.35 && aim > -0.53 && ((edge < 0.128 && outward < 0.28) || outward < -0.3)) {
    const overlap = Math.max(0, edge + 0.22)
    car.x -= side * Math.min(overlap, Math.min(7.8, car.v * 0.1) * dt)
  }
}

// The low end is driveable. The rising edge meets the front tyre first.
// A rotated car needs clearance for the protruding corner of the shell.
function glance(car, ramp, offset, distance, dt, notify) {
  const side = Math.sign(offset) || 1
  const reach = Math.max(0, Math.min(1, (JUMP.run - distance + JUMP.guide) / (JUMP.guide - 1.1)))
  const width = 1.16 + 1.52 * Math.abs(Math.sin(car.yaw || 0))
  const penetration = (ramp.width ?? JUMP.half) + reach * width - side * (car.x - ramp.x)
  if (penetration <= 0) return
  if (distance >= JUMP.run - 1.3) {
    car.x += side * Math.min(penetration, Math.min(12.8, car.v * 0.217) * dt)
    return
  }
  const closing = Math.max(0, -side * car.vx)
  // Account for this tick's motion, then ease out any existing overlap
  // (e.g. a car pushed against the edge by another driver).
  car.x += side * Math.min(penetration, (closing + (car.air && !car.hopFlight ? 13 : 16)) * dt)
  if (closing <= 0) return
  // The low rub strip absorbs a glancing slide. Only rebound from
  // a substantial lateral hit after the full-height edge begins.
  const strike = closing > 5.2 && !car.railTime && distance < JUMP.run - 3.3 && car.lift < 0.33
  const bounce = closing * (strike ? 1.19 : 1)
  const penalty = 1 - (car.relief || 0)
  const rebound = closing + (bounce - closing) * penalty
  applyImpulse(car, side * rebound, -Math.min(car.v * 0.055, bounce * 0.19) * penalty, -side, 0.55)
  car.driftTime = 0
  car.drifting = false
  const rub = Math.min(1, car.v / 48) * Math.min(1, 0.2 + closing * 0.64)
  if (!car.railTime && rub > 0.04)
    reportContact(car, notify, {
      type: strike ? 'impact' : 'scrape',
      source: 'rail',
      speed: closing,
      strength: strike ? Math.min(1, closing / 11) : 0.32 * rub,
      side: -side,
      end: 1
    })
  car.railTime = RAMP_RUB_TIME
  car.scrape = -side * rub
}

// Height is measured above the road grade. Resolve the trajectory against
// the inclined deck as well as the road, including hops fired over a ramp.
export function stepHeight(car, previous, previousX, dt, track, notify) {
  const { gap } = track
  const flying = car.air > 0
  const oldHeight = car.lift
  const oldSpeed = car.vy
  if (flying) {
    car.air = Math.max(0, car.air - dt)
    car.lift = car.air ? Math.max(0, car.lift + (car.vy - (gravity * dt) / 2) * dt) : 0
    car.vy = car.air ? car.vy - gravity * dt : 0
    car.tilt = Math.atan2(car.vy, Math.max(30, car.v)) * Math.min(1, car.air * 7)
  }

  if (!car.route)
    for (const ramp of track.ramps) {
      const remaining = gap(ramp.s - car.s)
      if (remaining > JUMP.run + JUMP.guide || remaining < -2.2) continue
      if (remaining > JUMP.run) {
        if (!flying && !oldHeight) approach(car, ramp, remaining, dt)
        break
      }
      const before = gap(ramp.s - previous)
      const height = deck(remaining)
      if (flying && car.lift > height) {
        // Deflect the tyre on the outer lip only while descending, once
        // within the height of the 17 cm raised rub strip.
        const edge = Math.abs(car.x - ramp.x) - (ramp.width ?? JUMP.half)
        if (edge > 0 && remaining > 0 && !car.rampFlight && car.vy < 0 && car.lift - height < 0.19) {
          car.x += Math.sign(car.x - ramp.x) * Math.min(Math.max(0, 1.18 - edge), 10 * dt)
        }
        break
      }
      // With up to two metres of travel per tick, a hop may still clear
      // the end of the deck before falling through its plane. Only the
      // part of the trajectory that overlaps the ramp can touch it.
      const crossing = remaining <= 0 && before > 0
      const fraction = crossing ? before / (before - remaining) : 1
      const t = dt * fraction
      if (flying && crossing && oldHeight + (oldSpeed - gravity * t * 0.5) * t > height) break

      const offset = previousX - ramp.x
      const inside = Math.abs(offset + (car.x - previousX) * fraction) <= (ramp.width ?? JUMP.half)
      // Test the previous position too. A side impact can push a driver
      // almost 40 cm over the boundary between successive contact solves.
      const missed = !oldHeight && deck(before) > 0.17 && Math.abs(offset) > (ramp.width ?? JUMP.half) - 0.55
      // A car sliding off carries its upward speed. Do not mistake
      // that tangential flight for a second approach from above.
      const fromAbove =
        flying && oldHeight >= deck(before) - 0.001 && (oldSpeed <= 0 || car.hopFlight || before >= JUMP.run)
      const supported = flying ? fromAbove : !missed
      if (!(inside && supported && before > 0)) {
        const behindLip = before <= 0 && Math.abs(offset) < (ramp.width ?? JUMP.half)
        if ((flying || !oldHeight) && !behindLip) glance(car, ramp, offset, remaining, dt, notify)
        else if (!flying && oldHeight && before > 0 && oldHeight >= deck(before) - 0.035) {
          // Preserve velocity along the deck including the shorter line
          // on the inside of a turn. No minimum launch speed on a miss.
          car.vy = dt > 0 ? Math.max(0, Math.min(10.5, ((before - remaining) * slope) / dt)) : 0
          car.lift = oldHeight + car.vy * dt
        }
        break
      }

      if (flying) {
        car.vy = car.air = 0
        onLanding(car, notify)
      }
      car.lift = height
      car.tilt = Math.atan(slope)
      if (remaining > 0) return
      // The high aqueduct has a sprung lip and a lower, slatted catch deck.
      // Its launch spans the whole road. Keep stopped drivers in control.
      car.vy = ramp.width ? Math.min(15, 10 + car.v * 0.07) : Math.max(7.2, Math.min(10.5, car.v * slope))
      car.air = (car.vy + Math.sqrt(car.vy ** 2 + 2 * gravity * car.lift)) / gravity
      burst(car, TUNE.ramp)
      car.boosting = true
      car.rampFlight = true
      return 'jump'
    }
  if (flying) {
    if (!car.air) onLanding(car, notify)
  } else if (car.lift > 0) {
    // Leaving sideways produces a natural drop without a launch bonus.
    car.air = (car.vy + Math.sqrt(car.vy ** 2 + 2 * gravity * car.lift)) / gravity
  }
}
