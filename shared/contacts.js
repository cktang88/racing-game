// Collision coordinates in metres. +x points right, +s points forward and
// +yaw turns the nose to the right. All cosmetic shells share this footprint.
import { HALF_WIDTH, LENGTH, trackFor } from './track.js'

export const EDGE = HALF_WIDTH - 1.05
const RADIUS = 0.34
const WIDTH = 1.04 - RADIUS
const NOSE = 2.225 - RADIUS
const DIAMETER = 2 * (Math.hypot(WIDTH, NOSE) + RADIUS)
const HEIGHT = 1.17
// Equal masses cancel from the impulse equations. The yaw term is the
// inverse moment per unit mass, reduced for tyre scrub and steering assist.
const INVERSE_MOMENT = 0.31
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const contactSign = value => (Math.abs(value) > 0.35 ? Math.sign(value) : 0)

// Off-centre velocity changes feed the same yaw dynamics and sprung loads
// as tyre forces. A crash never locks the controls or starts a full spin.
export function applyImpulse(car, dvx, dv, x = 0, forward = 0) {
  car.vx = clamp(car.vx + dvx, -24, 24)
  car.v = clamp(car.v + dv, 0, 115)
  car.yawRate = clamp(car.yawRate + (forward * dvx - x * dv) * INVERSE_MOMENT, -4.8, 4.8)
  car.lat = clamp(car.lat + dvx * 5, -32, 32)
  car.long = clamp(car.long + dv * 5, -48, 48)
}

// Suppress repeated audio and visual bursts during a sustained rub. A hard
// impact can still interrupt a quieter scrape. Never gate physics on audio.
export function reportContact(car, notify, contact) {
  const hard = contact.type === 'impact' && contact.strength >= 0.6
  const firstCrash = hard && !car.crash
  if (hard) car.crash = Math.max(car.crash || 0, 0.15 + 0.3 * contact.strength)
  if (!notify || (car.impactCooldown > 0 && !firstCrash)) return
  car.impactCooldown = contact.type === 'scrape' ? 0.34 : 0.19
  notify(car, contact)
}

// Project the rotated, rounded shell onto a sloping boundary. Optional
// limits are bounds on the centre of a straight car. Slopes are dx/ds.
function clearance(cos, sin, slope) {
  return Math.max(
    0,
    WIDTH * Math.abs(cos + slope * sin) +
      NOSE * Math.abs(sin - slope * cos) +
      RADIUS * Math.hypot(1, slope) -
      (WIDTH + RADIUS)
  )
}

function bounds(car, limits) {
  const cos = Math.cos(car.yaw)
  const sin = Math.sin(car.yaw)
  const leftSlope = limits?.leftSlope || 0
  const rightSlope = limits?.rightSlope || 0
  const left = (limits?.left ?? -EDGE) + clearance(cos, sin, leftSlope)
  const right = (limits?.right ?? EDGE) - clearance(cos, sin, rightSlope)
  return { car, cos, sin, left, right, leftSlope, rightSlope }
}

function wall(body, side, notify) {
  const { car } = body
  const slope = side > 0 ? body.rightSlope : body.leftSlope
  car.x = side > 0 ? body.right : body.left
  const inv = 1 / Math.hypot(1, slope)
  const nx = side * inv,
    ns = -slope * nx
  const closing = car.vx * nx + car.v * ns
  if (closing <= 0) return
  // The rail is low enough to clear during a jump. Keep the car inside the
  // course envelope without scraping the barrier through empty air.
  if (car.lift > 0.85) {
    car.vx = clamp(car.v * slope, -24, 24)
    return
  }

  const angle = car.yaw - Math.atan(slope)
  const lever = clamp(side * angle * 7, -1.55, 1.55)
  const striking = closing >= 2.3 && !car.railTime
  const normal = closing * (striking ? 1.23 : 1)
  const tangent = (car.vx * slope + car.v) * inv
  // Coulomb drag grows with pressure against the barrier. After the first
  // bounce the contact becomes inelastic to avoid repeated impacts.
  const friction = clamp(tangent, -normal * 0.32, normal * (striking ? 0.32 : 0.125))
  applyImpulse(car, -nx * normal - slope * inv * friction, -ns * normal - inv * friction, side, lever)
  const sliding = Math.min(1, Math.abs(tangent) / 48)
  car.scrape = side * sliding * Math.min(1, 0.2 + closing * 0.64)
  if (striking || (!car.railTime && sliding > 0.1)) {
    reportContact(car, notify, {
      type: striking ? 'impact' : 'scrape',
      source: 'rail',
      speed: closing,
      strength: striking ? Math.min(1, closing / 11) : 0.32 * Math.abs(car.scrape),
      side,
      end: contactSign(lever)
    })
  }
  car.railTime = 0.32
  car.driftTime = 0
  car.drifting = false
}

export function resolveRail(car, dt, notify, limits) {
  car.scrape = 0
  if (car.tireS != null && Math.abs(car.s - car.tireS) > 5) car.tireS = null
  // Even at maximum chassis yaw the rotated corners cannot reach this far.
  if (!limits && Math.abs(car.x) < EDGE - (DIAMETER / 2 - WIDTH - RADIUS)) return
  const body = bounds(car, limits)
  if (car.x >= body.right) wall(body, 1, notify)
  else if (car.x <= body.left) wall(body, -1, notify)
}

// Minkowski sum of the two rectangular cores. The closest face normal is
// one of the four local axes. Beyond the end of that face, use the radial
// normal of the rounded corner to make oblique bumper contacts glance off.
function overlap(a, b, dx, ds) {
  const c = Math.abs(a.cos * b.cos + a.sin * b.sin)
  const s = Math.abs(a.cos * b.sin - a.sin * b.cos)
  const width = WIDTH * (1 + c) + NOSE * s
  const length = NOSE * (1 + c) + WIDTH * s
  const ax = dx * a.cos - ds * a.sin,
    af = dx * a.sin + ds * a.cos
  const bx = dx * b.cos - ds * b.sin,
    bf = dx * b.sin + ds * b.cos
  const gapAX = Math.abs(ax) - width,
    gapAF = Math.abs(af) - length
  const gapBX = Math.abs(bx) - width,
    gapBF = Math.abs(bf) - length
  let distance = Math.max(gapAX, gapAF, gapBX, gapBF)
  if (distance >= 2 * RADIUS) return

  const faceA = distance === gapAX || distance === gapAF
  const face = faceA ? a : b
  const other = faceA ? b : a
  const lateral = distance === (faceA ? gapAX : gapBX)
  const along = face === a ? (lateral ? ax : af) : lateral ? bx : bf
  const sign = Math.sign(along) || (a.car.id < b.car.id ? 1 : -1)
  let nx = sign * (lateral ? face.cos : face.sin)
  let ns = sign * (lateral ? -face.sin : face.cos)
  if (distance > 0) {
    // (-ns, nx) is the tangent to the chosen face. Add the support point
    // of the second core, extending the face for parallel edges.
    const right = nx * other.cos - ns * other.sin
    const ahead = nx * other.sin + ns * other.cos
    let span = lateral ? NOSE : WIDTH
    let offset = nx * ds - ns * dx
    if (Math.abs(right) < 1e-8) span += WIDTH
    else offset += WIDTH * Math.sign(right) * ahead
    if (Math.abs(ahead) < 1e-8) span += NOSE
    else offset -= NOSE * Math.sign(ahead) * right
    const outside = offset - clamp(offset, -span, span)
    if (outside) {
      const radius = Math.hypot(distance, outside)
      if (radius >= 2 * RADIUS) return
      const x = (distance * nx - outside * ns) / radius
      ns = (distance * ns + outside * nx) / radius
      nx = x
      distance = radius
    }
  }
  return { nx, ns, depth: 2 * RADIUS - distance }
}

// The midpoint of the contact patch is a good approximation for the two
// equal-size cars. Relative velocity includes the movement of the corners.
function respond(a, b, dx, ds, nx, ns, notify) {
  const x = dx * 0.5,
    forward = ds * 0.5
  const spin = a.yawRate + b.yawRate
  const vx = a.vx - b.vx + forward * spin
  const v = a.v - b.v - x * spin
  const closing = vx * nx + v * ns
  if (closing < 0.01) return
  const sliding = v * nx - vx * ns
  const armN = forward * nx - x * ns
  const armT = -forward * ns - x * nx
  const restitution = closing > 1.6 ? 0.17 : 0
  const normal = ((1 + restitution) * closing) / (2 + 2 * armN * armN * INVERSE_MOMENT)
  const slip = sliding - 2 * armN * armT * INVERSE_MOMENT * normal
  const friction = clamp(slip / (2 + 2 * armT * armT * INVERSE_MOMENT), -normal * 0.22, normal * 0.22)
  const lateral = nx * normal - ns * friction
  const longitudinal = ns * normal + nx * friction
  applyImpulse(a, -lateral, -longitudinal, x, forward)
  applyImpulse(b, lateral, longitudinal, -x, -forward)

  if (closing < 1.6 && (Math.abs(sliding) < 4 || closing < 0.25)) return
  const striking = closing >= 1.6
  const type = striking ? 'impact' : 'scrape'
  const strength = striking ? Math.min(1, closing / 16) : Math.min(0.32, Math.abs(sliding) / 60)
  const side = contactSign(x)
  const end = contactSign(forward)
  reportContact(a, notify, { type, source: 'car', other: b.id, speed: closing, strength, side, end })
  reportContact(b, notify, {
    type,
    source: 'car',
    other: a.id,
    speed: closing,
    strength,
    side: contactSign(-x),
    end: contactSign(-forward)
  })
}

// A wheel landing on a roof loses its downward velocity. Restart the
// remaining drop from that height, giving the horizontal solver time to
// separate both cars before the upper one reaches the road.
function roof(a, b, dx, ds, dt, notify) {
  const top = a.lift > b.lift ? a : b
  const bottom = top === a ? b : a
  const speed = -top.vy
  if (!top.air || bottom.air || bottom.lift > 0 || !(speed > 0)) return
  if (top.lift + speed * dt < HEIGHT - 0.001) return
  top.lift = HEIGHT - 1e-4
  top.vy = 0
  top.air = Math.sqrt((2 * top.lift) / 22)
  top.tilt = 0
  if (speed < 3) return
  const strength = Math.min(0.8, speed / 16)
  const type = 'impact',
    source = 'car'
  reportContact(a, notify, {
    type,
    source,
    other: b.id,
    speed,
    strength,
    side: contactSign(dx / 2),
    end: contactSign(ds / 2)
  })
  reportContact(b, notify, {
    type,
    source,
    other: a.id,
    speed,
    strength,
    side: contactSign(-dx / 2),
    end: contactSign(-ds / 2)
  })
}

// Position correction is independent of the velocity impulse. Never push
// the front car over a checkpoint or the finish. The trailing car may give
// up at most one step of travel. Transfer a pinned car's share inward.
function separate(a, b, nx, ns, depth) {
  const rear = ns > 0 ? a : b
  const setback = Math.min(depth * Math.abs(ns), (rear.car.s - rear.minS) * rear.rate)
  rear.car.s -= setback / rear.rate
  let dx = nx * depth
  const left = depth - setback * Math.abs(ns)
  if (Math.abs(nx) > 0.45) {
    dx = left / nx
  } else if (rear.car.v < 1 && left > 0.02) {
    // Both drivers can brake while already overlapping (e.g. a landing).
    // With no forward travel to give back, ease them into adjacent lanes.
    const direction = Math.sign(b.car.x - a.car.x) || (a.car.id < b.car.id ? 1 : -1)
    dx = direction * Math.min(0.07, left)
  }
  const moveA = clamp(-dx * 0.5, a.minX - a.car.x, a.maxX - a.car.x)
  const moveB = clamp(dx + moveA, b.minX - b.car.x, b.maxX - b.car.x)
  a.car.x = clamp(a.car.x + moveB - dx, a.minX, a.maxX)
  b.car.x += moveB
}

function constrain(body, notify) {
  if (body.car.x >= body.right - 1e-8) wall(body, 1, notify)
  else if (body.car.x <= body.left + 1e-8) wall(body, -1, notify)
}

// A metre on a shortcut can represent several metres of race progress.
// Keep the scale fixed for this solve so each pass measures the same gap.
function metresPerUnit(car) {
  return car.route ? (trackFor(car.track).sample(car.s, 0, car.route).rate ?? 1) : 1
}

function travelFloor(car, dt, rate) {
  const track = trackFor(car.track)
  const at = track.local(car.s)
  let floor = Math.max(car.s - (car.v * dt * 0.94) / rate, car.previousS ?? -Infinity)
  // The coordinates on either side of a split or merge differ. Never undo
  // that transition by pushing a driver back into the previous segment.
  for (const cut of track.cuts) {
    const boundary = at >= cut.end ? cut.end : cut.start
    if (at >= boundary) floor = Math.max(floor, car.s - (at - boundary))
  }
  return Math.min(car.s, floor)
}

function bodyState(car, dt, limitsAt) {
  const state = bounds(car, limitsAt?.(car))
  const step = 23 * dt
  state.minX = Math.max(state.left, car.x - step)
  state.maxX = Math.min(state.right, car.x + step)
  state.rate = metresPerUnit(car)
  state.minS = travelFloor(car, dt, state.rate)
  return state
}

// Sequential passes let an impulse travel down a pile-up and resolve a car
// pinned against a wall. Do not cache state between rooms or between steps.
export function resolveCars(cars, dt, notify, limitsAt, length = LENGTH) {
  for (const car of cars)
    if (car.impactCooldown > 0) car.impactCooldown = Math.max(0, car.impactCooldown - dt)
  const states = []
  for (let pass = 0; pass < 6; pass++) {
    let touching = false
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i]
      if (a.phase) continue
      const finished = a.finish != null
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j]
        // Finishers still have solid bodies for the camera. Keep them
        // isolated from live racers, including anyone a lap behind.
        if (b.phase || (b.finish != null) !== finished || (a.route || 0) !== (b.route || 0)) continue
        const longitudinal = b.s - a.s
        let ds = finished ? longitudinal : longitudinal - length * Math.round(longitudinal / length)
        if (a.route) {
          // Sample the trailing driver for symmetry under entry reordering.
          const rear = ds > 0 ? i : j
          const state = (states[rear] ||= bodyState(cars[rear], dt, limitsAt))
          ds *= state.rate
        }
        if (Math.abs(ds) >= DIAMETER || Math.abs(b.lift - a.lift) >= HEIGHT) continue
        const dx = b.x - a.x
        if (dx * dx + ds * ds >= DIAMETER * DIAMETER) continue
        const aa = (states[i] ||= bodyState(a, dt, limitsAt))
        const bb = (states[j] ||= bodyState(b, dt, limitsAt))
        const contact = overlap(aa, bb, dx, ds)
        if (!contact || contact.depth < 1e-6) continue
        touching = true
        const { nx, ns, depth } = contact
        const report = finished ? null : notify
        if ((a.air || b.air) && depth > 0.03) roof(a, b, dx, ds, dt, report)
        respond(a, b, dx, ds, nx, ns, report)
        separate(aa, bb, nx, ns, depth)
        constrain(aa, report)
        constrain(bb, report)
      }
    }
    if (!touching) break
  }
}

// A tire stack fills the space between its centre and the outside rail.
// The exposed half of its collision envelope forms a soft curved fender.
// A head-on approach compresses the stack and redirects the car inward.
function stack(car, obstacle, ds, notify, dt) {
  const side = Math.sign(obstacle.x) || 1
  const length = NOSE + RADIUS + obstacle.radius
  if (Math.abs(ds) >= length) return false
  const width = WIDTH + RADIUS + obstacle.radius + clearance(Math.cos(car.yaw), Math.sin(car.yaw), 0)
  const span = Math.sqrt(1 - (ds / length) ** 2)
  const distance = side * (obstacle.x - car.x)
  if (distance >= width * span) return false
  const approach = Math.max(0, ds / length)
  const closing = Math.max(0, car.v * approach + car.vx * side * span)
  const rate = metresPerUnit(car)
  const tireS = car.s + ds / rate
  const first = car.tireS == null || Math.abs(car.tireS - tireS) > 0.01
  const delta = width * span - distance
  // Give up a fraction of this step's travel to avoid a single-frame
  // sideways jump when driving straight at the centre of an anchored stack.
  if (delta > 0.52 && ds > 0) {
    const projected = clamp((distance + 0.52) / width, 0, 1)
    const setback = Math.sqrt(1 - projected * projected) * length - ds
    car.s = Math.max(travelFloor(car, dt, rate), car.s - Math.max(0, setback) / rate)
    car.x -= side * 0.52
  } else car.x -= side * delta

  const strike = first && closing > 0.5
  const kick = strike ? Math.min(12, 0.26 * closing) : 0
  const lateral = -side * Math.max(0, car.vx * side + kick)
  const loss = strike ? Math.min(car.v * 0.32, closing * (0.13 + 0.19 * approach)) : 0
  applyImpulse(car, lateral, -loss, side, Math.min(1.7, ds))
  if (!strike) return false
  car.tireS = tireS
  car.driftTime = 0
  car.drifting = false
  reportContact(car, notify, {
    type: 'impact',
    source: 'tire',
    other: obstacle.id,
    side,
    end: contactSign(ds),
    speed: closing,
    strength: Math.min(1, closing / 26)
  })
  return true
}

// ds is the signed, wrapped longitudinal distance to the obstacle. Loose
// objects use an exact circle vs rounded body test and a one-time impulse.
// The caller removes broken objects from the shared course on a true result.
export function resolveObstacle(car, obstacle, ds, notify, dt = 1 / 60) {
  if (car.finish != null || (car.route || 0) !== (obstacle.route || 0) || car.lift >= obstacle.height)
    return false
  if (obstacle.type === 'tire') return stack(car, obstacle, ds, notify, dt)
  if (Math.abs(ds) > DIAMETER / 2 + obstacle.radius) return false
  const dx = obstacle.x - car.x
  const cos = Math.cos(car.yaw),
    sin = Math.sin(car.yaw)
  const across = dx * cos - ds * sin,
    ahead = dx * sin + ds * cos
  const x = across - clamp(across, -WIDTH, WIDTH)
  const s = ahead - clamp(ahead, -NOSE, NOSE)
  if (x * x + s * s > (RADIUS + obstacle.radius) ** 2) return false
  const speed = Math.hypot(car.v, car.vx)
  if (speed < 0.3) return false
  const side = contactSign(across)
  const scale = obstacle.type === 'cone' ? 0.018 : obstacle.type === 'barrel' ? 0.074 : 0.114
  const loss = speed * scale
  applyImpulse(car, -side * loss * 0.3, -loss, clamp(dx, -1, 1), clamp(ds, -2, 2))
  reportContact(car, notify, {
    type: 'impact',
    source: obstacle.type,
    other: obstacle.id,
    side,
    end: contactSign(ahead),
    speed,
    strength: Math.min(0.55, loss / 12 + 0.08)
  })
  return true
}
