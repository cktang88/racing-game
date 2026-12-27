import { JUMP } from './surfaces.js'
import { applyImpulse, reportContact } from './contacts.js'
import { onLanding } from './powers.js'

const slope = JUMP.height / JUMP.run
const gravity = 22
const deck = distance => Math.min(JUMP.height, Math.max(0, JUMP.run - distance) * slope)

// The low end is driveable. Further up, the raised edge meets the tyre
// and then the body. Ease the clearance out over the first six metres,
// so a shallow miss doesn't hit a full-height wall at the foot.
function glance(car, ramp, offset, distance, dt, notify) {
  const side = Math.sign(offset) || 1
  const reach = Math.max(0, Math.min(1, (JUMP.run - distance - 1.25) / 6))
  const penetration = JUMP.half + reach * 1.04 - side * (car.x - ramp.x)
  if (penetration <= 0) return
  const closing = Math.max(0, -side * car.vx)
  // Account for this tick's motion, then ease out any existing overlap
  // (e.g. a car pushed against the edge by another driver).
  car.x += side * Math.min(penetration, (closing + 16) * dt)
  if (closing <= 0) return
  const strike = closing > 3 && !car.railTime
  const bounce = closing * (strike ? 1.19 : 1)
  applyImpulse(car, side * bounce, -Math.min(car.v * 0.055, bounce * 0.19), -side, 0.55)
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
  car.railTime = 0.22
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
      if (remaining > JUMP.run || remaining < -2.2) continue
      const before = gap(ramp.s - previous)
      const height = deck(remaining)
      if (flying && car.lift > height) break
      // With up to two metres of travel per tick, a hop may still clear
      // the end of the deck before falling through its plane. Only the
      // part of the trajectory that overlaps the ramp can touch it.
      const crossing = remaining <= 0 && before > 0
      const fraction = crossing ? before / (before - remaining) : 1
      const t = dt * fraction
      if (flying && crossing && oldHeight + (oldSpeed - gravity * t * 0.5) * t > height) break

      const offset = previousX - ramp.x
      const inside = Math.abs(offset + (car.x - previousX) * fraction) <= JUMP.half
      // Test the previous position too. A side impact can push a driver
      // almost 40 cm over the boundary between successive contact solves.
      const missed = !oldHeight && deck(before) > 0.17 && Math.abs(offset) > JUMP.half - 0.55
      const fromAbove = flying && oldHeight >= deck(before) - 0.001
      const supported = flying ? fromAbove : !missed
      if (!(inside && supported && before > 0)) {
        const behindLip = before <= 0 && Math.abs(offset) < JUMP.half
        if ((flying || !oldHeight) && height > 0.17 && !behindLip)
          glance(car, ramp, offset, remaining, dt, notify)
        break
      }

      if (flying) {
        car.vy = car.air = 0
        onLanding(car, notify)
      }
      car.lift = height
      car.tilt = Math.atan(slope)
      if (remaining > 0) return
      car.vy = Math.max(7.2, Math.min(10.5, car.v * slope))
      car.air = (car.vy + Math.sqrt(car.vy ** 2 + 2 * gravity * car.lift)) / gravity
      car.turbo = Math.max(car.turbo, 1.1)
      car.boosting = true
      car.rampFlight = true
      return 'jump'
    }
  if (flying) {
    if (!car.air) onLanding(car, notify)
  } else if (car.lift > 0) {
    // Leaving sideways produces a natural drop without a launch bonus.
    car.air = Math.sqrt((2 * car.lift) / gravity)
  }
}
