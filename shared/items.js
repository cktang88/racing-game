import { CAR_WIDTH, EDGE } from './contacts.js'
import { TUNE, burst } from './tuning.js'
import { advanceAlong, limitsAt, pickupRows } from './course.js'
import { CUT_CENTER, trackFor } from './track.js'
import { onAttack, onPickup, onUse, recordEvent as emit } from './powers.js'

export const ITEMS = {
  bolt: {
    name: 'Bolt',
    color: '#ff4b47',
    description: `Track a rival up to ${TUNE.boltRange} m ahead. Dodge with a late sidestep.`
  },
  mine: { name: 'Mine', color: '#c083ff', description: `Drop a trap that lasts ${TUNE.mine} seconds.` },
  shield: {
    name: 'Shield',
    color: '#19dcff',
    description: `Block a hit for ${TUNE.shield} s. A block gives ${TUNE.parry} s of boost.`
  },
  turbo: { name: 'Turbo', color: '#ddff39', description: `Get ${TUNE.turbo} seconds of free boost.` },
  volley: { name: 'Volley', color: '#ff8540', description: 'Fire three shots in a fan.' },
  pulse: {
    name: 'Pulse',
    color: '#fc61b3',
    description: `Slow rivals for 1.2 s and clear shots within ${TUNE.pulse} m. Boost for ${TUNE.pulseBurst} s.`
  },
  slick: {
    name: 'Oil slick',
    color: '#a992ff',
    description: 'Lay a wide patch of oil to make pursuers slide.'
  },
  hop: {
    name: 'High jump',
    color: '#ffc642',
    description: `Clear cars and traps. Land for ${TUNE.hop} s of boost.`
  },
  siphon: {
    name: 'Siphon',
    color: '#59efad',
    description: `Steal up to 24 boost from a rival within ${TUNE.siphonRange} m ahead.`
  },
  phase: {
    name: 'Phase',
    color: '#68afff',
    description: 'Pass through cars, obstacles and shots for 2.7 s.'
  },
  wave: { name: 'Backfire', color: '#ff6893', description: 'Launch a wide disc backward at your pursuers.' },
  cell: {
    name: 'Battery',
    color: '#6aff6c',
    description: `Bank ${TUNE.cell} boost to spend when you choose.`
  }
}

// Only these six can be acquired on the track. Keep the older action
// handlers for existing playback fixtures and the model inspection tools.
export const RACE_ITEMS = ['bolt', 'mine', 'shield', 'turbo', 'pulse', 'hop']
// Each row offers a line for attack and a way to escape. No roll or
// position-based odds. Every item has the same frequency, with Turbo on alternate rows.
const choices = [
  ['bolt', 'shield', 'mine'],
  ['turbo', 'pulse', 'shield'],
  ['mine', 'bolt', 'hop'],
  ['pulse', 'shield', 'turbo'],
  ['hop', 'mine', 'bolt'],
  ['pulse', 'turbo', 'hop'],
  ['shield', 'bolt', 'mine'],
  ['turbo', 'hop', 'pulse']
]
export const PICKUP_COOLDOWN = 0.38
export const LANES = [-5.25, 0, 5.25]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
export function makePickups(track) {
  const pickups = []
  const offset = { lido: 0, caldera: 2, nami: 3, spire: 1, delta: 4, vale: 5 }[track.id]
  for (const [row, s] of pickupRows[track.id].entries()) {
    LANES.forEach((x, lane) => {
      const type = choices[(row + offset) % choices.length][(lane + offset) % 3]
      pickups.push({ id: pickups.length, s, x, type, cooldown: 0 })
    })
  }
  return pickups
}

// Driving into a pickup always leaves you holding that pickup. A driver with
// a different one swaps it. Traits only reward filling an empty slot.
export function collect(race, sorted, notify) {
  const { gap } = trackFor(race.track)
  for (let first = 0; first < sorted.length; ) {
    let end = first + 1
    while (end < sorted.length && sorted[end].s === sorted[first].s) end++
    // Progress has priority. Among drivers exactly abreast, award the
    // closest line first. A magnet can still reach an unclaimed lane.
    do {
      let winner = null,
        pickup,
        best = Infinity
      for (let i = first; i < end; i++) {
        const car = sorted[i]
        if (car.route || car.air || car.finish !== null) continue
        // A magnet reaches for an empty slot, never past the car for a swap.
        const reach = car.power === 'magnet' && !car.item ? TUNE.reach : 1.85
        for (const p of race.pickups) {
          if (p.cooldown || p.type === car.item || Math.abs(gap(p.s - car.s)) >= 2.1) continue
          const d = Math.abs(p.x - car.x)
          if (d < reach && (d < best || (d === best && car.id < winner.id))) {
            winner = car
            pickup = p
            best = d
          }
        }
      }
      if (!winner) break
      pickup.cooldown = PICKUP_COOLDOWN
      const held = winner.item
      winner.item = pickup.type
      winner.borrowed = false
      const event = emit(race, 'pickup', winner, pickup.type)
      if (held) event.from = held
      else onPickup(winner, notify)
    } while (end > first + 1)
    first = end
  }
}

function strike(race, car, owner, type, side) {
  if (car.immunity || car.phase || car.finish !== null) return
  const attacker = race.cars.find(c => c.id === owner)
  if (car.shield) {
    car.shield = 0
    car.immunity = 0.7
    burst(car, TUNE.parry)
    car.stats.blocks++
    emit(race, 'block', car, type, owner)
    return
  }
  const slick = type === 'slick',
    siphon = type === 'siphon',
    pulse = type === 'pulse'
  const relief = car.relief || 0
  const penalty = 1 - relief
  const cost = siphon ? Math.min(24, car.boost) * penalty : 0
  const gain = siphon && attacker ? Math.min(100 - attacker.boost, cost) : 0
  if (siphon) {
    car.boost -= cost
    if (attacker) attacker.boost += gain
  }
  const heavy = type === 'bolt' || type === 'mine'
  const retained = heavy ? 0.6 : pulse ? 0.55 : siphon ? 0.93 : slick ? 0.86 : 0.8
  car.v *= retained + (1 - retained) * relief
  car.long = -36
  car.hit = (heavy ? 1 : pulse ? 1.2 : siphon ? 0.2 : slick ? 0.34 : 0.55) * penalty
  car.immunity = 1.55
  // Protect earned time too, while interrupting a held tank burn.
  car.turbo = (car.turbo || 0) * relief
  car.manualBurn = false
  car.boosting = false
  car.stats.struck++
  if (pulse || slick) {
    const d = Math.sign(side) || (car.x > 0 ? -1 : 1)
    car.vx = clamp(car.vx + d * (slick ? 6 : 12) * penalty, -15, 15)
    car.yawRate += d * (slick ? 3.1 : 1.8) * penalty
    if (slick) car.oil = 1.05 * penalty
  }
  const hit = emit(race, 'hit', car, type, owner)
  if (siphon) {
    hit.cost = cost
    hit.gain = gain
  }
  return attacker
}
const attacks = {
  mine: { speed: 0, life: TUNE.mine },
  slick: { speed: 0, life: 5.5 },
  bolt: { speed: 105, life: 2.5, tracking: 9.5, coast: 13.6, launchTurn: 20, launchTime: 0.08 },
  siphon: { speed: 120, life: 1.9, tracking: 7.2, coast: 21 },
  volley: { speed: 102, life: 1.7 },
  wave: { speed: -40, life: 1.65 }
}
function launch(race, car, track, type, vx = 0) {
  const { speed: v, life } = attacks[type]
  const p = { id: ++race.sequence, type, owner: car.id, s: car.s, x: car.x, route: car.route, v, vx, life }
  if (v > 0) advanceAlong(p, 2.8, track)
  else back(p, 3.5, track)
  race.projectiles.push(p)
}
function back(p, distance, track) {
  p.s -= distance / (p.route ? track.sample(p.s, 0, p.route).rate : 1)
  if (p.route) {
    const cut = track.cuts[p.route - 1]
    if (track.local(p.s) < cut.start) {
      p.x += cut.side * CUT_CENTER
      p.route = 0
    }
  }
}

function use(race, car, type, track, pulses) {
  car.item = null
  const used = emit(race, 'use', car, type)
  switch (type) {
    case 'turbo':
      car.turbo = Math.max(car.turbo, Math.min(TUNE.bank, car.turbo + TUNE.turbo))
      break
    case 'shield':
      car.shield = TUNE.shield
      break
    case 'cell':
      used.gain = Math.min(100 - car.boost, TUNE.cell)
      car.boost += used.gain
      break
    case 'phase':
      car.phase = 2.7
      break
    case 'hop': {
      // Re-launch from the current height if the button is hit just before
      // a landing. Never let a chain of hops invalidate track clearance.
      car.vy = Math.sqrt(Math.max(0, 2 * 22 * (3.25 - car.lift)))
      car.air = (car.vy + Math.sqrt(car.vy ** 2 + 44 * car.lift)) / 22
      car.hopFlight = true
      break
    }
    case 'pulse': {
      const scale = car.route ? track.sample(car.s, 0, car.route).rate : 1
      burst(car, TUNE.pulseBurst)
      used.cleared = 0
      pulses.push({ car, used, scale })
      break
    }
    case 'volley':
      launch(race, car, track, type, -5.5)
      launch(race, car, track, type, 5.5)
      launch(race, car, track, type)
      break
    default:
      launch(race, car, track, type)
  }
}

// Overlapping Pulses strike a driver or clear a shot only once. The
// nearest opposing caster owns that contact, including the shove direction.
function resolvePulses(race, pulses, track, notify) {
  function source(target, owner) {
    let nearest = null
    let distance = TUNE.pulse ** 2
    for (const pulse of pulses) {
      const { car, scale } = pulse
      if (owner === car.id || target.route !== car.route) continue
      const d = (track.gap(target.s - car.s) * scale) ** 2 + (target.x - car.x) ** 2
      if (d < distance || (nearest && d === distance && car.id < nearest.car.id)) {
        nearest = pulse
        distance = d
      }
    }
    return nearest
  }

  race.projectiles = race.projectiles.filter(shot => {
    const pulse = source(shot, shot.owner)
    if (pulse) pulse.used.cleared++
    return !pulse
  })
  const hits = []
  for (const rival of race.cars) {
    const pulse = source(rival, rival.id)
    if (!pulse) continue
    const { car } = pulse
    const attacker = strike(race, rival, car.id, 'pulse', rival.x - car.x)
    if (attacker) hits.push(attacker)
  }
  // Apply earned Bullseye thrust after every return hit has cancelled
  // old thrust. Multiple hits still count toward the scorecard.
  for (const attacker of hits) onAttack(attacker, notify)
}

// Resolve defensive choices on the same tick ahead of area attacks,
// regardless of the player's grid slot.
export function useItems(race, requests, notify, track) {
  const originals = []
  const pulses = []
  for (const use of requests) if (use.item !== 'pulse') useItem(use)
  for (const use of requests) if (use.item === 'pulse') useItem(use)
  if (pulses.length) resolvePulses(race, pulses, track, notify)
  // All spenders now have an empty slot. A borrowed item still takes
  // effect, but cannot be copied again by anyone in the field.
  if (originals.length) onUse(race, originals, notify, track)
  function useItem(request) {
    const { car, item } = request
    if (!car.borrowed) originals.push(request)
    car.borrowed = false
    use(race, car, item, track, pulses)
  }
}

// Find the closest valid rival first. Even inside the final straight part of
// flight they screen the cars ahead from guidance.
export function lockOn(p, cars, track, rate = 1) {
  const bolt = p.type === 'bolt'
  let closest = bolt ? TUNE.boltRange : TUNE.siphonRange,
    target = null
  for (const car of cars) {
    if (car.id === p.owner || car.route !== (p.route ?? 0) || car.air || car.phase || car.finish != null)
      continue
    const ds = track.gap(car.s - p.s) * rate
    if (ds <= 0 || ds > closest) continue
    const dx = Math.abs(car.x - p.x)
    if (dx >= (bolt ? 9 : 5.5)) continue
    if (ds === closest) {
      if (!target) continue
      const other = Math.abs(target.x - p.x)
      if (dx > other || (dx === other && car.id >= target.id)) continue
    }
    closest = ds
    target = car
  }
  return target
}

// A short launch correction lets a good aim take hold. Brake the fins
// after that initial flick, then coast through the final stretch. Integrate
// the same two rates for the warning, partial network steps and race ticks.
function steeringReach(p, seconds) {
  const { tracking, life, launchTurn, launchTime } = attacks[p.type]
  const initial = launchTime ? clamp(p.life - life + launchTime, 0, seconds) : 0
  return (launchTurn || 0) * initial + tracking * (seconds - initial)
}

// Estimate how long two bodies have overlapped on one axis. This
// orders existing contacts only, without widening the hit box or pulling
// an impact forward into a tick when a sidestep could still avoid it.
function overlapTime(offset, speed, radius) {
  if (!speed) return Infinity
  return speed > 0 ? (radius + offset) / speed : (radius - offset) / -speed
}

function earlier(a, b) {
  if (!b) return true
  if (a.age !== b.age) return a.age > b.age
  if (a.distance !== b.distance) return a.distance < b.distance
  if (a.car !== b.car) return a.car.id < b.car.id
  if (a.shot.owner !== b.shot.owner) return a.shot.owner < b.shot.owner
  return a.shot.id < b.shot.id
}

function firstContact(p, cars, track, rate, dt) {
  const radius = p.type === 'slick' ? 2.45 : p.type === 'wave' ? 2.7 : p.type === 'mine' ? 2.35 : 1.65
  const length = p.type === 'slick' ? 4.15 : 2.5
  const moving = p.life < attacks[p.type].life
  let first
  for (const car of cars) {
    if (car.id === p.owner || car.route !== (p.route ?? 0) || car.air || car.phase || car.finish != null)
      continue
    const ds = track.gap(car.s - p.s) * rate
    if (Math.abs(ds) >= length) continue
    const dx = car.x - p.x
    if (Math.abs(dx) >= radius) continue
    // A newly launched shot has not moved yet. An older shot has
    // travelled one step since the previous overlap check.
    const speed = car.previousS == null ? car.v : ((car.s - car.previousS) * rate) / dt
    const age = Math.min(
      dt,
      overlapTime(ds, speed - (moving ? p.v : 0), length),
      overlapTime(dx, car.vx - (moving ? p.vx || 0 : 0), radius)
    )
    const hit = { car, shot: p, dx, age, distance: ds * ds + dx * dx }
    if (earlier(hit, first)) first = hit
  }
  return first
}

function shotStep(p, cars, track, dt, contacts) {
  if (p.life <= dt) return false
  const rate = p.route ? track.sample(p.s, 0, p.route).rate : 1
  if (contacts) {
    const hit = firstContact(p, cars, track, rate, dt)
    if (hit) {
      // A shield or a first hit absorbs any later shot on this tick.
      const index = contacts.findIndex(other => other.car === hit.car)
      if (index < 0) contacts.push(hit)
      else if (earlier(hit, contacts[index])) contacts[index] = hit
      return false
    }
  }
  if (!p.v) {
    p.life -= dt
    return true
  }
  const { tracking, coast } = attacks[p.type]
  if (tracking) {
    const target = lockOn(p, cars, track, rate)
    if (target && track.gap(target.s - p.s) * rate > coast) {
      const reach = steeringReach(p, dt)
      p.x += clamp(target.x - p.x, -reach, reach)
    }
  }
  p.life -= dt
  if (p.vx) p.x += p.vx * dt
  if (p.v < 0) back(p, -p.v * dt, track)
  else advanceAlong(p, p.v * dt, track)
  const limits = limitsAt(p, track)
  return (
    p.x >= (limits?.left ?? -EDGE) - (CAR_WIDTH / 2 - 0.39) &&
    p.x <= (limits?.right ?? EDGE) + (CAR_WIDTH / 2 - 0.39)
  )
}

export function advanceItems(race, dt, notify) {
  if (!race.projectiles.length) return
  const track = trackFor(race.track)
  const contacts = []
  race.projectiles = race.projectiles.filter(p => shotStep(p, race.cars, track, dt, contacts))
  if (!contacts.length) return
  const hits = []
  for (const { car, shot, dx } of contacts) {
    const attacker = strike(race, car, shot.owner, shot.type, dx)
    if (attacker) hits.push(attacker)
  }
  // Resolve trades before paying either Bullseye, just as for Pulses.
  for (const attacker of hits) onAttack(attacker, notify)
}

// Extrapolate the same shot paths between authoritative frames. Guidance
// sees moving cars at each physics step. Damage and blocks remain server-only.
export function predictProjectiles(frame, cars, lead, track) {
  const shots = frame.projectiles.map(p => ({ ...p }))
  if (!shots.length || !(lead > 0)) return shots
  const targets = shots.some(p => attacks[p.type].tracking)
    ? frame.cars.map((c, i) => ({
        id: cars[i].id,
        route: c.route,
        air: c.air,
        phase: c.phase,
        finish: c.finish
      }))
    : []
  for (let t = 0; t < lead && shots.length; ) {
    const dt = Math.min(1 / 60, lead - t)
    t += dt
    for (let i = 0; i < targets.length; i++) {
      const start = frame.cars[i],
        end = cars[i],
        target = targets[i]
      // Interpolating across a branch seam would drag the target across the
      // barrier. Let the car switch roads at its projected fork crossing.
      if (start.route !== end.route) {
        target.s = start.s
        target.x = start.x + start.vx * t
        target.route = start.route
        advanceAlong(target, start.v * t, track)
      } else {
        target.s = start.s + (end.s - start.s) * (t / lead)
        target.x = start.x + (end.x - start.x) * (t / lead)
      }
      target.air = start.air > t
      target.phase = start.phase > t
    }
    let kept = 0
    for (const p of shots) if (shotStep(p, targets, track, dt)) shots[kept++] = p
    shots.length = kept
  }
  return shots
}

export const THREAT_WINDOW = 1.25

// Estimate time to the first contact plane in the same local road frame as
// the simulation. A warning is conditional on holding the current line.
export function rearThreatTime(p, me, cars, track) {
  const closing = p.v - me.v
  if (closing <= 0 || p.owner === me.id || (p.route ?? 0) !== me.route || me.finish != null) return Infinity
  const rate = p.route ? track.sample(p.s, 0, p.route).rate : 1
  const gap = track.gap(me.s - p.s) * rate
  const eta = (gap - 2.5) / closing
  if (
    eta <= 0 ||
    eta > THREAT_WINDOW ||
    eta >= p.life ||
    me.shield > eta ||
    me.immunity > eta ||
    me.phase > eta ||
    me.air > eta
  )
    return Infinity
  const { tracking, coast } = attacks[p.type]
  let reach = 1.65
  if (tracking) {
    if (lockOn(p, cars, track, rate) !== me) return Infinity
    reach += steeringReach(p, Math.max(0, gap - coast) / closing)
  }
  return Math.abs(me.x - p.x - (p.vx || 0) * eta) < reach ? eta : Infinity
}
