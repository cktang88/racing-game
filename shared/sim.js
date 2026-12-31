import { LAPS, lapsFor, TUNE, burst, driftBurst, topSpeed } from './tuning.js'
import { PAD, padSpan, LOOSE, gridSlots, onShoulder, onGravel } from './surfaces.js'
import { RIVALS, isLevel, rivalInput } from './rivals.js'
import { wheelOptions } from './styles.js'
import { CARS } from './models.js'
import { stepGates } from './shiftgate.js'
import { RAMP_RUB_TIME, stepHeight } from './launch.js'
import { cornerLimit, steeringDemand, steeringRate, traction } from './vehicle.js'
import { TRACKS, trackFor } from './track.js'
import { RAIL_HEIGHT, resolveCars } from './contacts.js'
import { limitsAt, onBoundary, moveGates, makeObstacles, contactCourse, advanceAlong, routeGuide } from './course.js'
import { modelFor, powerFor, recordEvent as emit, surroundings, drivingTrait } from './powers.js'
import { makePickups, collect, advanceItems, useItems } from './items.js'

export const GRID = 8
export { LAPS }
export const DT = 1 / 60
export const COLORS = RIVALS.map(r => r.color)
export { MODELS, POWERS } from './powers.js'
export { ITEMS } from './items.js'
export const { pads: PADS, ramps: RAMPS, dirt: MUD } = TRACKS.lido
const clamp = (n, low, high) => Math.max(low, Math.min(high, n))
const decay = (n, dt) => Math.max(0, n - dt)
function standings(cars) {
  const sorted = [...cars].sort((a, b) => {
    if (a.finish === null && b.finish === null) return b.s - a.s
    // Keep the order entering the line on an exact timing tie. The cars
    // continue rolling for the camera after their finishing times freeze.
    return (a.finish ?? Infinity) - (b.finish ?? Infinity) || a.rank - b.rank
  })
  sorted.forEach((car, index) => {
    car.rank = index + 1
  })
  return sorted
}

export function createRace(players = [], trackId = 'lido', difficulty = 'sport', plan = 0, fillBots = true, botLevels = []) {
  const track = trackFor(trackId)
  const pilots = players.slice(0, GRID).map((player, i) => ({
    id: player.id,
    chassis: player.chassis,
    aero: player.aero,
    finishStyle: player.finishStyle,
    livery: player.livery,
    decal: player.decal,
    ...wheelOptions(player),
    name: player.name,
    color: player.color || COLORS[i],
    model: modelFor(player),
    power: powerFor(player),
    bot: false
  }))
  // Redirect only a paint already taken by a human. Avoid cascading
  // through the rest of the grid when their colours shift by one slot.
  const taken = new Set(pilots.map(p => String(p.color).toLowerCase()))
  const spare = COLORS.slice(0, pilots.length).filter(c => !taken.has(c))
  const grid = gridSlots(track)
  if (!fillBots) grid.length = pilots.length
  const cars = grid.map(([x, distance], i) => {
    const { name, color, model, power, chassis, aero, finishStyle, livery, decal } = RIVALS[i]
    const pilot = pilots[i] ?? {
      id: 'bot' + i,
      name,
      color: taken.has(color) ? spare.shift() : color,
      model,
      power,
      chassis,
      aero,
      finishStyle,
      livery,
      decal,
      bot: true
    }
    // Keep one object layout for every driver. The same physics loop
    // visits local, remote and bot cars 60 times per second.
    return {
      id: pilot.id,
      name: pilot.name,
      color: pilot.color,
      model: pilot.model,
      power: pilot.power,
      chassis: pilot.chassis,
      aero: pilot.aero,
      livery: pilot.livery,
      decal: pilot.decal,
      finishStyle: pilot.finishStyle,
      accent: pilot.accent,
      rims: pilot.rims,
      wheelStyle: pilot.wheelStyle,
      bot: pilot.bot,
      // A bot's own level. Null follows the race, as do stand-ins for people.
      level: pilot.bot && isLevel(botLevels[i]) ? botLevels[i] : null,
      track: track.id,
      rank: 0,
      route: 0,
      stats: { passes: 0, pickups: 0, hits: 0, struck: 0, blocks: 0, jumps: 0, drifts: 0, cuts: 0, laps: [] },
      gate: 0,
      gateGuard: 0,
      understeer: 0,
      brakeLoad: 0,
      swapping: false,
      powerTimer: 0,
      powerCooldown: 0,
      meter: 0,
      passLap: 0,
      ahead: 0,
      passed: 0,
      borrowed: false,
      phase: 0,
      oil: 0,
      rampFlight: false,
      hopFlight: false,
      crash: 0,
      scrape: 0,
      grind: 0,
      impactCooldown: 0,
      tireS: null,
      s: -distance,
      x,
      v: 0,
      vx: 0,
      yaw: 0,
      yawRate: 0,
      lat: 0,
      long: 0,
      steer: 0,
      boost: 60,
      boosting: false,
      manualBurn: false,
      boostHeld: false,
      lifting: false,
      braking: false,
      drifting: false,
      autoDrift: false,
      deficit: 0,
      relief: 0,
      drafting: false,
      wake: 0,
      active: false,
      item: null,
      shield: 0,
      hit: 0,
      turbo: 0,
      driftTime: 0,
      immunity: 0,
      railTime: 0,
      using: false,
      onPad: false,
      padCharge: 0,
      padGain: 0,
      finish: null,
      air: 0,
      lift: 0,
      tilt: 0,
      vy: 0,
      rough: false,
      muddy: false
    }
  })
  standings(cars)
  return {
    track: track.id,
    // Eight repeatable opponent strategies. A restart repeats the same
    // race. A new heat can change when rivals boost and which fork they take.
    plan: Number.isSafeInteger(plan) ? plan & 7 : 0,
    difficulty: isLevel(difficulty) ? difficulty : 'sport',
    time: 0,
    cars,
    pickups: makePickups(track),
    obstacles: makeObstacles(track),
    projectiles: [],
    events: [],
    sequence: 0
  }
}

// Hold a side-by-side finish instead of steering both cars to the same
// spot. Near the rail, ease the steering inwards during the run-out.
export function coastSteer(x) {
  return -Math.sign(x) * Math.max(0, Math.abs(x) - 3.8) * 0.18
}

function gapWeight(distance, full, start = 12) {
  const t = clamp((distance - start) / (full - start), 0, 1)
  return t * t * (3 - 2 * t)
}

// Freeze the field before handling any hits or moving any car. Prediction
// derives these same values from positions, including across the lap seam.
// Catch-up belongs to people. A bot, or a stand-in for an absent driver, gets
// no deficit, so it never earns penalty relief, extra line trim or auto-drift.
export function updateDeficits(cars, end) {
  let front = -Infinity
  for (const car of cars) front = Math.max(front, car.finish != null ? end : Math.min(car.s, end))
  for (const car of cars) {
    car.deficit = car.bot || car.finish != null ? 0 : Math.max(0, front - car.s)
    car.relief = 0.8 * gapWeight(car.deficit, 1000, 400)
  }
  return front
}

// Sample unwrapped race progress before moving anyone. Bots count towards the
// gaps but never receive a speed bonus themselves. A finished leader's camera run-out cannot widen gaps.
export function recoveryFactors(cars, factors) {
  const leader = cars.find(c => c.rank === 1)
  const front = leader?.finish != null
    ? trackFor(leader.track).length * lapsFor(leader.track, leader)
    : leader?.s
  for (let i = 0; i < cars.length; i++) {
    const car = cars[i]
    factors[i] = 0
    if (car.bot || car.finish != null || car.rank <= 1 || front < 80 || cars.length < 2) continue
    let ahead
    for (const other of cars) if (other.rank === car.rank - 1) ahead = other
    if (!leader || !ahead) continue
    // A close fight at the back should not strand both drivers.
    const field = gapWeight(front - car.s, 350)
    // Restore the local share smoothly for a distant pack, even side by side.
    const tail = clamp((front - car.s - 350) / 150, 0, 1)
    const local = Math.max(
      gapWeight((ahead.finish != null ? front : ahead.s) - car.s, 140),
      tail * tail * (3 - 2 * tail)
    )
    // Fade the rank component near the leader so trading places at
    // the front never switches a speed bonus on and off mid-pass.
    const position = ((car.rank - 1) / (cars.length - 1)) * gapWeight(front - car.s, 50)
    const weighted = (80 * field + 15 * position + 5 * local) / 100
    // Ease distant groups to full recovery regardless of their internal order.
    const t = clamp((front - car.s - 500) / 1000, 0, 1)
    factors[i] = weighted + (1 - weighted) * t * t * (3 - 2 * t)
  }
  return factors
}

// Approximate an outside–apex–outside line from curvature around the
// lookahead point. Compare the line to where this steering input is
// already taking the car. Trim the driver's turn without reversing it.
function lineTrim(car, track, k, steer, setup, recovery) {
  if (!recovery || steer * k <= 0 || car.steer * steer <= 0 || car.route || car.air || car.hit || car.oil)
    return 0
  const look = clamp(car.v * 0.38, 8, 30)
  const at = car.s + look
  if (track.branch(car.s) || track.branch(at) || track.branch(at + 16)) return 0
  const bend = track.bend(at)
  if (bend * steer <= 0) return 0
  const side = Math.sign(steer)
  const before = Math.max(0, side * track.bend(at - 32))
  const after = Math.max(0, side * track.bend(at + 32))
  const target = clamp(520 * Math.abs(bend) - 155 * (before + after), -2.5, 4)
  const turn = steeringDemand(car, k, setup)
  const projected = side * (car.x + 0.16 * car.vx + 0.22 * turn)
  const error = target - projected
  const correction = Math.sign(error) * clamp((Math.abs(error) - 0.3) / 2, 0, 1)
  const strength = clamp((Math.abs(k) - 0.0015) / 0.004, 0, 1)
  const normal = 0.2 * recovery
  const extra = gapWeight(car.deficit || 0, 1000, 500)
  return (normal + (0.5 - normal) * extra) * strength * correction
}

// Reserve the extra speed for sections where the tyres have room for it.
// Work back from the bend with v² = u² + 2ad, allowing for the normal
// 20 m/s² coast-down and one short reaction interval. Never lower the
// driver's own target, spend their brake input or touch the steering.
export function recoveryRoom(track, car, base, limit, curvature, rate = 1) {
  if (base <= 0) return 0
  const full = base * 1.2
  let ceiling = full * full
  const margin = limit * 0.89
  const look = Math.min(90, Math.max(18, full * 0.93))
  for (let i = 0; i <= 8; i++) {
    const distance = i * look / 8
    const s = car.s + distance / rate
    const bend = Math.abs(i === 0 ? curvature : car.route ? track.sample(s, 0, car.route).curvature : track.bend(s))
    if (bend * ceiling <= margin) continue
    ceiling = Math.min(ceiling, margin / bend + 36 * Math.max(0, distance - full * 0.16))
    if (ceiling <= base * base) return 0
  }
  return clamp((Math.sqrt(ceiling) / base - 1) * 5, 0, 1)
}

// Clip this step against both edges of the deck. A diagonal skim, a late
// lane change and a fast pass earn only the fraction actually driven on blue.
function padOverlap(start, ds, span, x, dx) {
  let from = Math.max(0, (-span - start) / ds)
  let to = Math.min(1, (span - start) / ds)
  if (dx) {
    const edge = Math.sign(dx) * PAD.half
    from = Math.max(from, (-edge - x) / dx)
    to = Math.min(to, (edge - x) / dx)
  } else if (Math.abs(x) >= PAD.half) return 0
  return Math.max(0, to - from)
}

function stepPad(car, track, previous, previousX, dt, powered, ceiling, notify) {
  const ds = car.s - previous
  let entry = false
  car.onPad = false
  if (!car.route && car.finish === null) {
    for (const pad of track.pads) {
      const span = padSpan(pad)
      const end = track.gap(car.s - pad.s)
      const start = end - ds
      if (end < -span || start >= span) continue
      const contact = powered && !car.air && ds > 0
        ? padOverlap(start, ds, span, previousX - pad.x, car.x - previousX)
        : 0
      if (contact > 0) {
        const bank = car.padCharge ?? 0
        const earned = contact * Math.min(ds / TUNE.padRun, dt / TUNE.padTime)
        const charge = Math.min(1, bank + earned)
        // The last part of a kick can run into the car's top speed.
        const kick = Math.max(0, Math.min((charge - bank) * TUNE.padKick, ceiling - car.v))
        car.v += kick
        car.padGain = (car.padGain || 0) + kick
        car.turbo = Math.max(car.turbo, charge * TUNE.pad)
        car.padCharge = charge
        car.boosting = true
        car.onPad = Math.abs(car.x - pad.x) < PAD.half
        entry = !bank
      }
      // Keep the same bank across a lift or a brief excursion over an
      // edge. Never play the entry sound twice during a single pass.
      if (end < span) return entry
      break
    }
  }
  if (car.padCharge) {
    notify?.(car, {
      type: 'padEnd',
      gain: Math.round((car.padGain || 0) * 1000) / 1000,
      burst: Math.round(car.padCharge * TUNE.pad * 1000) / 1000
    })
    car.padCharge = car.padGain = 0
    car.onPad = false
  }
  return entry
}

// Shared with client-side prediction. All car-specific timers use seconds.
export function predictCar(car, input = {}, dt = DT, context) {
  const track = trackFor(car.track)
  const { gap } = track
  const setup = CARS[car.model] || CARS.pack
  const point = car.route ? track.sample(car.s, 0, car.route) : null
  const k = point ? point.curvature : track.bend(car.s)
  const steer = car.finish == null ? clamp(Number(input.steer) || 0, -1, 1) : coastSteer(car.x)
  car.steer += (steer - car.steer) * (1 - Math.exp(-steeringRate(car.steer, steer, setup.response) * dt))
  car.braking = !!input.brake
  if (car.gateGuard) car.gateGuard = decay(car.gateGuard, dt)
  car.hit = decay(car.hit || 0, dt)
  car.shield = decay(car.shield || 0, dt)
  // Only a held manual burn can finish a tank below ignition level.
  // A pad, landing or drift must not count as that button being held.
  const burning = car.manualBurn
  car.lifting = !input.gas
  car.boostHeld = !!input.boost
  car.immunity = decay(car.immunity || 0, dt)
  car.railTime = decay(car.railTime || 0, dt)
  car.crash = decay(car.crash || 0, dt)
  car.phase = decay(car.phase || 0, dt)
  car.oil = decay(car.oil || 0, dt)
  // A rotated corner can grind while the centre is clear. Use the last
  // rail contact as well as proximity. Ramp rub strips use a shorter timer.
  const onRail = car.lift <= RAIL_HEIGHT && onBoundary(car, track)
  const railSide = car.scrape || (onRail ? car.x : 0)
  const grinding =
    car.lift <= RAIL_HEIGHT && car.railTime > RAMP_RUB_TIME && railSide !== 0 && steer * railSide >= 0
  car.grind = grinding && car.finish == null ? Math.sign(railSide) : 0
  // Hysteresis lets a driver ease the stick mid-slide. Straightening or
  // releasing Drift still cashes out immediately, including on keyboard.
  const intoBend = Math.sign(k) * steer
  const sliding = car.drifting
  // A manual press takes ownership of an assisted slide. Releasing it
  // always pays out, even while steering into the same bend.
  const automatic = !input.drift && car.deficit >= 1000 && (!sliding || car.autoDrift)
  car.drifting =
    !!(input.drift || automatic) &&
    !onRail &&
    !car.air &&
    !car.hit &&
    !car.braking &&
    car.v >= (sliding ? 14 : 16) &&
    Math.abs(k) >= (sliding ? 0.0015 : TUNE.driftCurve) &&
    (intoBend >= (sliding ? 0.10 : 0.24) || k * steer > 0.004)
  car.autoDrift = car.drifting && automatic
  const flow = car.power === 'flow'
  if (flow) car.active = car.drifting
  const release =
    !car.drifting &&
    car.driftTime >= TUNE.driftReady &&
    !onRail &&
    !car.railTime &&
    !car.crash &&
    !car.hit &&
    !car.braking &&
    (car.route || Math.abs(car.x) < TUNE.driftWidth)
  if (release) {
    const before = car.turbo
    burst(car, driftBurst(car.driftTime) * (flow ? TUNE.flow : 1))
    // Capture this reward before a power, landing or timer can change it.
    if (context?.notify) context.driftGain = car.turbo - before
  }
  // A slide charges best from the inside half of a bend. Drifting
  // against an outer barrier never earns more boost than a clean exit.
  const quality = car.route ? 1 : clamp(0.88 + car.x * Math.sign(k) * 0.14, 0.35, 1)
  car.driftTime = car.drifting && !car.railTime && !car.crash ? car.driftTime + quality * dt : 0

  car.muddy =
    !car.air &&
    !car.route &&
    (onShoulder(track, car.s, car.x) ||
      track.dirt.some(p => Math.abs(gap(p.s - car.s)) < LOOSE.span && Math.abs(p.x - car.x) < LOOSE.half))
  const gravel = !car.air && car.power !== 'trail' && onGravel(track, car.s, car.route)
  const bog = car.muddy && car.power !== 'trail'
  car.rough = bog || gravel
  const bonus = drivingTrait(car, k, dt, context?.notify)
  const useBoost =
    !car.turbo && !car.hit && !car.braking && input.boost && car.boost >= (burning ? 0.01 : TUNE.ignite)
  // Rivals can request part throttle (their cruise command). A released
  // player pedal coasts to rest, even when a timed burst is still available.
  const coast = car.finish == null && !input.gas && !useBoost && !(input.boost && car.turbo) && !(car.bot && input.partial)
  car.manualBurn = !!useBoost
  car.boosting = !!((useBoost || car.turbo) && !car.braking && !coast)
  const recharge = car.active
    ? car.power === 'pursuit'
      ? TUNE.pursuit
      : car.power === 'relay'
        ? car.meter * TUNE.relay
        : 0
    : 0
  const wake = car.wake || 0
  const charge = car.driftTime
    ? ((flow ? TUNE.flowCharge : TUNE.driftCharge) + setup.driftCharge) * quality
    : 0
  // Harvest a partial charge during free thrust. With the button down,
  // a well-aimed draft extends a burn without creating an endless loop.
  const rate = useBoost
    ? -100 / setup.tank + Math.min(10, recharge + wake * 0.35)
    : car.turbo
      ? recharge + charge * 0.3
      : TUNE.baseRecharge + recharge + wake + charge
  car.boost = clamp(car.boost + rate * dt, 0, 100)

  // Demand grows with speed squared. A brake tap loads the front tyres
  // before turn-in, while a committed drift trades lateral control for grip.
  const settled = clamp(car.driftTime * 5, 0, 1)
  const gripLimit = cornerLimit(track, setup, car.route)
  const braking = car.braking && !car.air
  const easing = !input.gas && !car.boosting
  const bias = (car.brakeLoad = clamp((car.brakeLoad || 0) + dt * (braking ? 6.5 : -2.9), 0, 1))
  const limit = gripLimit * (1 + 0.19 * settled + 0.28 * bias + (easing ? 0.06 : 0))
  const load = car.air ? 0 : (car.v * car.v * Math.abs(k)) / limit
  // Saturated tyres run wide and scrub speed. Releasing the throttle
  // frees grip sooner. Braking lets the driver recover fastest.
  const slip = clamp((load - 1.03) * 1.76, 0, 1)
  const understeer = (car.understeer = Math.max(
    slip,
    (car.understeer || 0) - dt * (braking ? 5.8 : easing ? 3 : 1.24)
  ))
  const spare = clamp((1.19 - load) * 3.1, 0, 1)
  const overload = clamp((load - 1.54) / 0.72, 0, 1)
  // Top speed matters most on straights. The inside line is shorter
  // and avoids running wide on the outer part of a tight turn.
  const bend = clamp((Math.abs(k) - 0.006) / 0.013, 0, 1)
  const wide = car.route ? 0 : clamp((-Math.sign(k) * car.x - 0.35) / 4.85, 0, 1)
  // On slick pavement high-speed cars scrub more speed near full lock.
  const cornerCost = setup.corner + (track.slickScrub?.[car.model] || 0)
  const scrub = car.air ? 0 : bend * (cornerCost * (car.driftTime > 0.24 ? 0.86 : 1) + wide * 5.2)
  const recovery = context?.recovery || 0
  const cruise = setup.cruise + (input.gas ? TUNE.push : 0) + bonus - scrub
  const pace = car.bot ? clamp(input.pace ?? 1, 0, 1) : 1
  const grip = bog ? (track.surface === 'sand' ? 0.78 : track.id === 'nami' ? 0.83 : 0.75) : gravel ? 0.91 : 1
  const throttle = car.boosting ? setup.pull + (car.turbo > 0 ? (setup.overdrive ?? TUNE.overdrive) : 0) : 0
  // Grinding sheds momentum faster than a brush. Only part of boost
  // reaches the road until the driver steers clear of the rail.
  const railScale = grinding ? 0.49 : onRail ? 0.67 : car.railTime ? 0.88 : 1
  const relief = car.relief || 0
  const penalized = (cruise * pace * grip + throttle * (grinding ? 0.5 : 1)) * railScale * (car.hit ? 0.78 : 1)
  const base = penalized + relief * (cruise * pace + throttle - penalized)
  const room = recovery && !braking && !coast ? recoveryRoom(track, car, base, gripLimit, k, point?.rate) : 0
  // The strip supplies the push above cruise. Save the free burn for
  // the exit so Turbo acceleration doesn't stack on top of each metre.
  const charging = car.onPad && !car.hit && !onRail && !bog && !car.air
  // One ceiling for every source of speed. Anything above it, such as a
  // Shiftgate trade with a faster model, bleeds off instead of stopping dead.
  const ceiling = topSpeed(setup)
  const target = Math.min(ceiling, charging ? Math.max(car.v, cruise * pace * grip) : base * (1 + 0.2 * recovery * room))
  // Keep the initial pull out of a slow corner, then blend away only
  // the extra thrust as the car approaches its unaided speed.
  const launch = clamp((base * 0.85 - car.v) / Math.max(1, base * 0.2), 0, 1)
  const accelerationScale = 1 + 0.15 * recovery * Math.max(launch, room)
  // Spend the final frame of a free burn before charging the tank again.
  // Drop sub-nanosecond residue from non-integral timer subtraction.
  car.turbo = car.turbo > dt + 1e-9 ? car.turbo - dt : 0
  const acceleration =
    (car.boosting ? setup.boostAcceleration : setup.acceleration) * accelerationScale * (1 - understeer) * spare
  const oldSpeed = car.v
  const drag = grinding ? 62 - 42 * relief : bog || onRail ? 42 - 22 * relief : coast ? 6 + car.v * 0.14 : 20
  car.v = car.braking
    ? decay(car.v, setup.brake * dt)
    : Math.max(
        0,
        car.v +
          clamp((coast ? 0 : target) - car.v, -drag * dt, acceleration * dt) -
          understeer * dt * (46 + 24 * overload)
      )

  // Shorten the line on the inside edge, bounded on tight corners.
  traction(
    car, k, (car.v - oldSpeed) / dt, dt, track.grip * setup.grip * (gravel ? 0.84 + 0.16 * relief : 1),
    steer ? routeGuide(car, track) : 0, setup, lineTrim(car, track, k, steer, setup, recovery)
  )
  const previousX = car.x
  car.x += car.vx * dt
  const previous = car.s
  const crossing = advanceAlong(car, car.v * dt, track, k, point?.rate)
  car.scrape = 0
  const launched = stepHeight(car, previous, previousX, dt, track, context?.notify)
  contactCourse(car, track, dt, context)
  const powered = !coast && !car.braking && !crossing && !launched
  const strip = stepPad(car, track, previous, previousX, dt, powered, ceiling, context?.notify)
  if (crossing) return crossing
  if (launched) return launched
  if (strip) return 'pad'
  if (release) return 'drift'
}

export function stepRace(race, inputs = {}, dt = DT) {
  race.time += dt
  race.events = race.events.filter(event => race.time - event.time < 2)
  for (const p of race.pickups) p.cooldown = decay(p.cooldown, dt)
  const { cars, obstacles } = race
  for (const p of obstacles) p.cooldown = decay(p.cooldown, dt)
  moveGates(obstacles, race.time)
  const track = trackFor(race.track)
  const END = track.length * lapsFor(track, race)
  const notify = (car, event) => {
    if (car.finish !== null) return
    race.events.push({
      ...event,
      car: car.id,
      id: ++race.sequence,
      time: race.time,
      s: car.s,
      x: car.x,
      lift: car.lift,
      route: car.route
    })
  }
  const context = { obstacles, notify }
  const leader = updateDeficits(cars, END)
  for (const car of cars) surroundings(car, cars, leader, track, dt, notify)
  const requests = []
  let gates = false
  const controls = cars.map((car, i) => {
    const finished = car.finish !== null
    if (!car.bot && car.intent) car.intent = null
    const input = finished ? {} : car.bot ? rivalInput(race, car, i, track, END) : inputs[car.id] || {}
    if (car.power === 'swap') gates = true
    if (input.use && !car.using && car.item) requests.push({ car, item: car.item })
    car.using = !!input.use
    return input
  })
  if (requests.length) useItems(race, requests, notify, track)
  if (gates) stepGates(race, controls, track, notify)
  const factors = recoveryFactors(cars, [])
  for (let i = 0; i < cars.length; i++) {
    context.recovery = factors[i]
    const car = cars[i],
      input = controls[i]
    const finished = car.finish !== null
    const previous = car.s
    car.previousS = previous
    const turn = car.steer
    const reward = predictCar(car, input, dt, context)
    if (!finished && reward) {
      const event = emit(race, reward, car)
      if (reward === 'jump') car.stats.jumps++
      if (reward === 'drift') {
        car.stats.drifts++
        event.burst = Math.round(context.driftGain * 1000) / 1000
        event.side = Math.sign(turn)
      }
      if (reward === 'merge') car.stats.cuts++
    }
  }
  let crossing = false
  // Settle bumper setbacks before interpolating a split or a photo finish.
  // A driver who falls short of the line must still be in the race.
  resolveCars(cars, dt, notify, limitsAt, track.length)
  for (const car of cars) {
    if (car.finish != null) continue
    const previous = car.previousS
    const next = (car.stats.laps.length + 1) * track.length
    if (car.s >= next) {
      const time = race.time - (dt * (car.s - next)) / Math.max(0.0001, car.s - previous)
      const preceding = car.stats.laps.reduce((acc, n) => acc + n, 0)
      car.stats.laps.push(time - preceding)
      if (next < END) {
        const split = emit(race, 'lap', car)
        split.lap = car.stats.laps.length + 1
        split.split = time - preceding
      }
    }
    if (car.s >= END) {
      // Preserve sub-tick margins in close finishes.
      car.finish = race.time - (dt * (car.s - END)) / (car.s - previous)
      emit(race, 'finish', car)
      crossing = true
    }
  }
  // A newly scored driver now shares the run-out with earlier finishers.
  // Resolve that group immediately, after freezing the sub-tick results.
  if (crossing) {
    const scored = cars.filter(c => c.finish != null)
    if (scored.length > 1) resolveCars(scored, dt, null, limitsAt, track.length, END)
  }
  collect(race, standings(cars), notify)
  advanceItems(race, dt, notify)
}
