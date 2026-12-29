// Collision coordinates in metres. +x points right, +s points forward and
// +yaw turns the nose to the right. All cosmetic shells share this footprint.
import { HALF_WIDTH, LENGTH, angleDelta, trackFor } from './track.js'

export const RAIL_HEIGHT = 0.85
export const CAR_WIDTH = 2.3
export const EDGE = HALF_WIDTH - CAR_WIDTH / 2
export const CAR_LENGTH = 4.86
const RADIUS = 0.31
const WIDTH = CAR_WIDTH / 2 - RADIUS
const NOSE = CAR_LENGTH / 2 - RADIUS
const DIAMETER = 2 * (Math.hypot(WIDTH, NOSE) + RADIUS)
// Physical roof height plus clearance for an unloaded tyre and nose-down
// pitch. Wings, large wheels and raised body kits never change the rules.
export const HEIGHT = 1.72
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
  if (hard) car.crash = Math.max(car.crash || 0, (0.15 + 0.3 * contact.strength) * (1 - (car.relief || 0)))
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
  if (car.lift > RAIL_HEIGHT) {
    car.vx = clamp(car.v * slope, -24, 24)
    return
  }

  const angle = car.yaw - Math.atan(slope)
  const lever = clamp(side * angle * 7, -1.55, 1.55)
  const striking = closing >= 2.3 && !car.railTime
  // Always cancel motion through the wall. Only the rebound is a penalty.
  const penalty = 1 - (car.relief || 0)
  const normal = closing * (striking ? 1.23 : 1)
  const tangent = (car.vx * slope + car.v) * inv
  // Coulomb drag grows with pressure against the barrier. After the first
  // bounce the contact becomes inelastic to avoid repeated impacts.
  // At racing speed the shell catches and crushes against the barrier.
  // Preserve a light brush and charge this loss just once per strike.
  const severity = clamp((closing - 2.3) / 10, 0, 1)
  const crush = striking ? Math.max(0, tangent - 18) * 0.28 * severity : 0
  const friction =
    clamp(tangent, -normal * 0.32, normal * (striking ? 0.32 : 0.16) + crush) * penalty
  const rebound = closing + (normal - closing) * penalty
  applyImpulse(car, -nx * rebound - slope * inv * friction, -ns * rebound - inv * friction, side, lever)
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

// A car can straddle a fork before its centre changes coordinates. Keep the
// two carriageways isolated once both centres have passed the split.
function sharedRoad(a, b, track) {
  if ((a.route || 0) === (b.route || 0)) return true
  if (!track || (a.route && b.route)) return false
  const cut = track.cuts[(a.route || b.route) - 1]
  if (!cut) return false
  const side = track.local((a.route ? a : b).s)
  const main = track.local((a.route ? b : a).s)
  return side >= cut.start && side <= cut.end && (main < cut.start || main >= cut.end)
}

// Metres of actual body travel for a station along this lane. advanceAlong
// limits the *race progress* advantage of cutting inside. That limit must
// never stretch an inner hairpin or shrink an outer one for contact.
function wheelPath(p, x) {
  return (p.rate ?? 1) * Math.hypot(Math.cos(p.pitch) - p.curvature * x, Math.sin(p.pitch))
}

function axes(car, turn) {
  return { car, cos: Math.cos(car.yaw + turn), sin: Math.sin(car.yaw + turn) }
}

// Use the same centre points as alignToRoad. Resolve in the mean road frame
// so neither car is privileged and the heading wraps cleanly at ±pi. No
// track is needed to run the contact equations on a straight test bench.
function patch(a, b, ds, track) {
  let dx = b.x - a.x,
    half = 0,
    scaleA = 1,
    scaleB = 1
  if (track) {
    const p = track.sample(a.s, a.x, a.route)
    const q = track.sample(b.s, b.x, b.route)
    half = angleDelta(p.heading, q.heading) * 0.5
    const heading = p.heading + half
    const sin = Math.sin(heading),
      cos = Math.cos(heading)
    const x = q.x - p.x,
      z = q.z - p.z
    dx = x * cos + z * sin
    const forward = x * sin - z * cos
    ds = Math.sign(forward) * Math.hypot(forward, q.y - p.y)
    if (dx * dx + ds * ds >= DIAMETER * DIAMETER) return null
    scaleA = wheelPath(p, a.x)
    scaleB = wheelPath(q, b.x)
  }
  const hit = overlap(axes(a, -half), axes(b, half), dx, ds)
  if (!hit) return null
  hit.dx = dx
  hit.ds = ds
  hit.scaleA = scaleA
  hit.scaleB = scaleB
  return hit
}

// Forward offset of the upper car from the lower one. A rear tyre
// traverses the bonnet earlier than a front tyre clears the boot.
function roofHeight(forward) {
  if (forward > 1.7) return HEIGHT - Math.min(0.82, (forward - 1.7) * 0.28)
  if (forward < -3.15) return HEIGHT - Math.min(0.58, (-forward - 3.15) * 0.35)
  return HEIGHT
}

// All circuits have at least 0.62 metres per station on the main road and
// 0.49 in cuts. Keep a margin for curvature at split and merge points.
export function carContact(a, b, length = LENGTH) {
  if (a.phase || b.phase || (a.finish != null) !== (b.finish != null)) return null
  const delta = b.s - a.s
  const ds = a.finish != null ? delta : delta - length * Math.round(delta / length)
  if (Math.abs(ds) > (a.route || b.route ? 13 : 10)) return null
  if (Math.abs(b.lift - a.lift) >= HEIGHT) return null
  const track = a.track || b.track ? trackFor(a.track || b.track) : null
  if (!sharedRoad(a, b, track)) return null
  if ((a.route || 0) === (b.route || 0) && Math.abs(a.x - b.x) > DIAMETER + 0.45) return null
  const hit = patch(a, b, ds, track)
  if (!hit) return null
  hit.height = roofHeight(a.lift > b.lift ? -hit.ds : hit.ds)
  return Math.abs(b.lift - a.lift) < hit.height ? hit : null
}

export function carOverlap(a, b, length = LENGTH) {
  return carContact(a, b, length)?.depth ?? 0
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
  // Soften the recoil without pushing the other driver harder or letting
  // the trailing car close through its bumper on the next solver pass.
  const slower = longitudinal > 0 ? a : b
  if (slower.relief) {
    const other = slower === a ? b : a
    slower.v += Math.min(Math.abs(longitudinal) * slower.relief, Math.max(0, other.v - slower.v))
  }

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

// Stop a wheel coming down onto a roof, even if the lower car is climbing
// a launcher or using a hop. Match vertical speeds on a moving support.
// Two airborne cars share vertical momentum. Do not turn the lower driver's
// hop into a second free launch for the car already above them.
function support(car, height, speed) {
  car.lift = height
  car.vy = speed
  car.air = (speed + Math.sqrt(speed * speed + 44 * height)) / 22
  car.tilt = 0
}

// Locate the nearest edge of the roofs under the tyres. At a barrier
// measure the free space from the lower car, so the sliding direction
// cannot flip back and forth as the upper one approaches that barrier.
function slideOff(high, low, dx, cars, length, dt) {
  const top = high.car
  const bottom = low.car
  let left = dx - CAR_WIDTH
  let right = dx + CAR_WIDTH
  for (const other of cars) {
    if (other === top || other === bottom || Math.abs(other.lift - bottom.lift) > 0.35) continue
    const hit = carContact(top, other, length)
    if (!hit) continue
    left = Math.min(left, hit.dx - CAR_WIDTH)
    right = Math.max(right, hit.dx + CAR_WIDTH)
  }
  const spareLeft = top.x + left - high.left
  const spareRight = high.right - top.x - right
  // In a two-wide jam a third car cannot fit against either wall. Hold
  // its weight above the other two until they separate longitudinally.
  if (high.right - high.left < CAR_WIDTH * 2 && right - left > CAR_WIDTH * 2.5) {
    top.vx = 0
    return
  }
  const away = Math.sign(-left - right) || Math.sign(top.vx) || (top.id < bottom.id ? 1 : -1)
  // A small shortage can be shared when neither side is wide enough.
  // Keep sliding the same way through small changes of road heading.
  const margin = spareRight - spareLeft
  const pinned = Math.min(spareLeft, spareRight) < 0
  const side = pinned && Math.abs(margin) > 0.42 ? Math.sign(margin) : away
  top.vx = side * Math.max(5, side * top.vx)
  const before = top.x
  top.x = clamp(before + side * 6 * dt, high.minX, high.maxX)
  // Two cars fit the shortcut, but neither can fit between a centred
  // rival and the wall. Transfer only the missing travel to the lower car.
  const residue = 6 * dt - side * (top.x - before)
  if (residue > 1e-6) bottom.x = clamp(bottom.x - side * residue, low.minX, low.maxX)
}

function roof(aa, bb, hit, cars, length, dt, notify) {
  const { dx, ds, height } = hit
  const a = aa.car
  const b = bb.car
  const high = a.lift > b.lift ? aa : bb
  const low = high === aa ? bb : aa
  const top = high.car
  const bottom = low.car
  const rise = bottom.air ? bottom.vy || 0 : bottom.lift ? bottom.v * Math.tan(bottom.tilt || 0) : 0
  const speed = rise - (top.vy || 0)
  const gap = top.lift - bottom.lift
  const forward = top === a ? -ds : ds
  // The next part of the roof may be higher. Test the previous height
  // at the previous relative station so a fast pass can climb the ramp.
  const previous = roofHeight(forward - (top.v - bottom.v) * dt)
  if (!top.air || speed < -0.001 || gap + speed * dt < previous - 0.035) return false
  let vertical = rise
  if (bottom.air) {
    vertical = rise - speed * 0.5
    support(bottom, bottom.lift, vertical)
  }
  // A sideways move changes the station of contact on the bonnet in a
  // bend. Resample after the move and do not slide a second time when a
  // neighbouring pair moves the support during another solver pass.
  if (!high.supported) slideOff(high, low, top === a ? dx : -dx, cars, length, dt)
  high.supported = true
  const clearance = carContact(top, bottom, length)?.height ?? height
  support(top, bottom.lift + Math.max(height, clearance) + 1e-5, vertical)
  if (speed >= 3) {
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
  return true
}

// Position correction is independent of the velocity impulse. Never push
// the front car over a checkpoint or the finish. The trailing car may give
// up at most one step of travel. Transfer a pinned car's share inward.
function separate(a, b, nx, ns, depth, scaleA, scaleB, pass) {
  const rear = ns > 0 ? a : b
  const scale = ns > 0 ? scaleA : scaleB
  const setback = Math.min(depth * Math.abs(ns), (rear.car.s - rear.minS) * scale)
  rear.car.s -= setback / scale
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
  // A barrier can move a whole flank farther than the normal limit when
  // a lane narrows. Redistribute that extra displacement into clear road
  // after resolving ordinary contacts and only while the cars still touch.
  const trapped = pass >= 2 && (a.car.previousS != null || b.car.previousS != null)
  if (trapped && Math.abs(nx) < 0.45 && left > 0.0001 && rear.car.s <= rear.minS + 0.0001) {
    const direction =
      Math.abs(nx) > 0.02 ? Math.sign(nx) : Math.sign(b.car.x - a.car.x) || (a.car.id < b.car.id ? 1 : -1)
    dx = direction * Math.min(0.19, left / Math.max(0.05, Math.abs(nx)))
  }
  const loA = trapped ? a.left : a.minX,
    hiA = trapped ? a.right : a.maxX
  const loB = trapped ? b.left : b.minX,
    hiB = trapped ? b.right : b.maxX
  const moveA = clamp(-dx * 0.5, loA - a.car.x, hiA - a.car.x)
  const moveB = clamp(dx + moveA, loB - b.car.x, hiB - b.car.x)
  a.car.x = clamp(a.car.x + moveB - dx, loA, hiA)
  b.car.x += moveB
}

function constrain(body, notify) {
  if (body.car.x >= body.right - 1e-8) wall(body, 1, notify)
  else if (body.car.x <= body.left + 1e-8) wall(body, -1, notify)
}

// A metre on a shortcut can represent several metres of race progress.
function metresPerUnit(car) {
  return car.route ? (trackFor(car.track).sample(car.s, 0, car.route).rate ?? 1) : 1
}

function travelFloor(car, dt, rate) {
  const track = trackFor(car.track)
  const at = track.local(car.s)
  // previousS includes the actual inside-line and shortcut adjustments.
  let floor = car.previousS ?? car.s - (car.v * dt) / rate
  // The coordinates on either side of a split or merge differ. Never undo
  // that transition by pushing a driver back into the previous segment.
  for (const cut of track.cuts) {
    const boundary = at >= cut.end ? cut.end : cut.start
    if (at >= boundary) floor = Math.max(floor, car.s - (at - boundary))
  }
  return Math.min(car.s, floor)
}

function bodyState(car, dt, limitsAt, line) {
  const state = bounds(car, limitsAt?.(car))
  state.supported = false
  const step = 23 * dt
  state.minX = Math.max(state.left, car.x - step)
  state.maxX = Math.min(state.right, car.x + step)
  state.minS = Math.max(line, travelFloor(car, dt, metresPerUnit(car)))
  return state
}

// Sequential passes let an impulse travel down a pile-up and resolve a car
// pinned against a wall. Do not cache state between rooms or between steps.
export function resolveCars(cars, dt, notify, limitsAt, length = LENGTH, line = -Infinity) {
  if (line === -Infinity)
    for (const car of cars)
      if (car.impactCooldown > 0) car.impactCooldown = Math.max(0, car.impactCooldown - dt)
  const states = []
  for (let pass = 0; pass < 16; pass++) {
    let touching = false
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i]
      if (a.phase) continue
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j]
        const contact = carContact(a, b, length)
        if (!contact || contact.depth < 1e-5) continue
        const { dx, ds, nx, ns, depth, scaleA, scaleB } = contact
        const report = a.finish != null ? null : notify
        const aa = (states[i] ||= bodyState(a, dt, limitsAt, line))
        const bb = (states[j] ||= bodyState(b, dt, limitsAt, line))
        if ((a.air || b.air) && roof(aa, bb, contact, cars, length, dt, report)) {
          constrain(aa, report)
          constrain(bb, report)
          touching = true
          continue
        }
        respond(a, b, dx, ds, nx, ns, report)
        const ax = a.x,
          as = a.s,
          bx = b.x,
          bs = b.s
        separate(aa, bb, nx, ns, depth, scaleA, scaleB, pass)
        constrain(aa, report)
        constrain(bb, report)
        if (pass < 2 || a.x !== ax || a.s !== as || b.x !== bx || b.s !== bs) touching = true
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
  const scale = 1 - (car.relief || 0)
  const kick = strike ? Math.min(12, 0.26 * closing) * scale : 0
  const lateral = -side * Math.max(0, car.vx * side + kick)
  const loss = strike ? Math.min(car.v * 0.48, closing * (0.2 + 0.28 * approach)) * scale : 0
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
  // A centre strike breaks the full panel. Catching the last slat with
  // a wing mirror sheds less momentum and should not spin the car.
  const overlap = clamp(1 - Math.abs(x) / (RADIUS + obstacle.radius), 0, 1)
  const scale = obstacle.type === 'cone' ? 0.055 : obstacle.type === 'barrel' ? 0.24 : 0.36
  const penalty = 1 - (car.relief || 0)
  const loss = car.v * scale * (0.24 + 0.76 * overlap) * penalty
  const kick = Math.min(4, speed * scale * 0.24) * penalty
  applyImpulse(car, -side * kick, -loss, clamp(dx, -1, 1), clamp(ds, -2, 2))
  if (loss >= 10) {
    car.driftTime = 0
    car.drifting = false
  }
  reportContact(car, notify, {
    type: 'impact',
    source: obstacle.type,
    other: obstacle.id,
    side,
    end: contactSign(ahead),
    speed,
    strength: Math.min(1, loss / 18 + 0.08)
  })
  return true
}
