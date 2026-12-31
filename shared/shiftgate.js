import { JUMP, LOOSE } from './surfaces.js'
import { CUT_WIDTH } from './track.js'
import { CAR_WIDTH, EDGE, carContact } from './contacts.js'
import { lapsFor, TUNE, burst } from './tuning.js'

// The player sends a press, never a target or destination. The lock stays
// on the same grid slot. If that driver escapes, a third car cannot inherit it.
export const GATE = {
  min: 7,
  range: 30,
  lane: 3.25,
  evade: 4.15,
  cast: 0.8,
  cooldown: 12,
  retry: 1.8,
  guard: 2.5,
  speed: 80 / 3.6,
  exit: 1,
  charge: 20,
  graze: 15,
  finishBuffer: 60
}

function viable(c) {
  return (
    c.finish == null &&
    c.s > 0 &&
    c.v > GATE.speed &&
    !c.air &&
    !c.lift &&
    !c.hit &&
    !c.crash &&
    !c.railTime &&
    !c.phase &&
    !c.immunity &&
    !c.gateGuard
  )
}

function rateAt(car, track) {
  return car.route ? track.sample(car.s, 0, car.route).rate : 1
}

// Check both the static footprint and the first few metres of the exit.
// The spot is still occupied by the other driver until both checks pass.
function clearSpot(race, c, other, track) {
  const { x, s, route } = c
  const ds = rateAt(c, track)
  const at = track.local(s)
  const limit = route ? CUT_WIDTH - CAR_WIDTH / 2 : EDGE
  if (Math.abs(x) > limit - 0.3 || Math.abs(x + other.vx * 0.13) > limit) return false
  const fork = track.branch(s)
  if (fork) {
    if (fork.end - at < 16 || at - fork.start < 7) return false
    if (!route && (x * fork.side > 1 || (x + other.vx * 0.13) * fork.side > 1.1)) return false
  } else if (track.branch(s + 14) || track.branch(s - 5)) return false
  if (!route) {
    for (const p of track.ramps) {
      const z = track.gap(p.s - s)
      if (z > -4 && z < JUMP.run + 14 && Math.abs(p.x - x) < (p.width ?? JUMP.half) + 1.6) return false
    }
    for (const p of track.dirt) {
      if (Math.abs(track.gap(p.s - s)) < LOOSE.span + 4 && Math.abs(p.x - x) < LOOSE.half + 0.6) return false
    }
  }
  for (const p of race.obstacles) {
    if (p.cooldown || p.route !== route) continue
    const z = track.gap(p.s - s) * ds
    if (z > -4 && z < 13 && Math.abs(p.x - x) < p.radius + 1.6) return false
  }
  for (const p of race.projectiles) {
    if ((p.route ?? 0) !== route || p.owner === other.id) continue
    const z = track.gap(p.s - s) * ds
    if (z > -15 && z < 18 && Math.abs(p.x - x) < 3.2) return false
  }
  const arriving = { ...other, x, s, route }
  for (const p of race.cars) {
    if (p === c || p === other || p.finish != null) continue
    if (carContact(arriving, p, track.length)) return false
    if (p.route !== route) continue
    if (Math.abs(track.gap(p.s - s) * ds) < 5.6 && Math.abs(p.x - x) < 2.8) return false
  }
  return true
}

function eligible(c, target, track, casting) {
  if (!viable(target) || target.route !== c.route) return false
  if (Math.floor(c.s / track.length) !== Math.floor(target.s / track.length)) return false
  if (Math.abs(target.x - c.x) > (casting ? GATE.evade : GATE.lane)) return false
  const gap = (target.s - c.s) * rateAt(c, track)
  return casting ? gap >= 5.6 && gap <= 32 : gap >= GATE.min && gap <= GATE.range
}

export function gateTarget(race, c, track) {
  if (c.power !== 'swap' || c.powerCooldown || c.gate || !viable(c)) return null
  let target
  for (const r of race.cars) {
    // The next car in the standings screens all others, including at a
    // split. A car one lap ahead cannot be targeted across the line.
    if (r.finish == null && r.s > c.s && (!target || r.s < target.s)) target = r
  }
  if (!target || target.shield || !eligible(c, target, track, false)) return null
  // Leave time to see the warning and complete the pass before timing.
  if (
    track.length - track.local(target.s) <
    target.v * GATE.cast + (target.s >= (lapsFor(track, race) - 1) * track.length ? GATE.finishBuffer + 9 : 18)
  )
    return null
  if (!clearSpot(race, c, target, track) || !clearSpot(race, target, c, track)) return null
  for (const r of race.cars)
    if (r.gate && (r === target || race.cars[r.gate - 1] === c || race.cars[r.gate - 1] === target))
      return null
  return target
}

export function incomingGate(race, car) {
  for (const c of race.cars) if (c.gate && race.cars[c.gate - 1] === car) return c
}

function cancel(c, target, reason, notify) {
  // Keep the launch lane in the perk's existing snapshot meter. Breaking
  // alignment by steering away from a straight-running defender must not
  // be a repeatable way to fill the tank.
  const held = Math.max(0, GATE.cast - c.powerTimer)
  const clearedLane = Math.abs(target.x - c.meter) > GATE.evade
  const interrupted = reason === 'blocked' || reason === 'screen'
  const escaped = c.route === target.route && (clearedLane || target.air || target.lift)
  const gain =
    viable(c) && !c.braking && held >= 0.2 - 1e-7 && reason !== 'shield' && (interrupted || escaped)
      ? Math.min(100 - c.boost, GATE.graze)
      : 0
  c.boost += gain
  c.gate = 0
  c.meter = 0
  c.powerTimer = 0
  c.powerCooldown = GATE.retry
  notify(c, { type: 'gateMiss', target: target.id, reason, gain })
}

function resolve(race, c, track, notify) {
  const target = race.cars[c.gate - 1]
  if (target.shield && viable(c)) {
    target.shield = 0
    target.immunity = 0.7
    target.stats.blocks++
    burst(target, TUNE.parry)
    notify(target, { type: 'block', item: 'swap', attacker: c.id })
    return cancel(c, target, 'shield', notify)
  }
  if (!viable(c) || !eligible(c, target, track, true)) return cancel(c, target, 'evade', notify)
  for (const r of race.cars) {
    if (r.finish == null && r.s > c.s && r.s < target.s) return cancel(c, target, 'screen', notify)
  }
  if (c.powerTimer > 1e-7) return
  if (
    track.length - track.local(target.s) <
      (target.s >= (lapsFor(track, race) - 1) * track.length ? GATE.finishBuffer : 12) ||
    !clearSpot(race, c, target, track) ||
    !clearSpot(race, target, c, track)
  )
    return cancel(c, target, 'blocked', notify)
  const from = c.s,
    fromX = c.x
  c.s = target.s
  c.x = target.x
  target.s = from
  target.x = fromX
  // Keep speed, inventory and handling with the driver. Strip progress
  // follows the position so a swap can't award the same stretch twice.
  const pad = c.onPad
  c.onPad = target.onPad
  target.onPad = pad
  const charge = c.padCharge
  c.padCharge = target.padCharge
  target.padCharge = charge
  const kick = c.padGain
  c.padGain = target.padGain
  target.padGain = kick
  c.intent = target.intent = null
  c.gate = 0
  c.meter = 0
  c.powerTimer = 0
  c.powerCooldown = GATE.cooldown
  c.gateGuard = target.gateGuard = GATE.guard
  const gain = Math.min(100 - c.boost, GATE.charge)
  const timer = c.turbo
  c.boost += gain
  burst(c, GATE.exit)
  notify(c, { type: 'gateCross', target: target.id, from, fromX, gain, burst: c.turbo - timer })
}

export function stepGates(race, controls, track, notify) {
  for (let i = 0; i < race.cars.length; i++) {
    const c = race.cars[i]
    if (c.power !== 'swap') continue
    if (c.gate) resolve(race, c, track, notify)
    else if (controls[i].swap && !c.swapping) {
      const target = gateTarget(race, c, track)
      if (target) {
        c.gate = race.cars.indexOf(target) + 1
        c.meter = c.x
        c.powerTimer = GATE.cast
        notify(c, { type: 'gateLock', target: target.id })
      }
    }
    c.swapping = !!controls[i].swap
  }
}
