// The factory settings match the three original cars. Drivers can equip
// one trait on any build. The server computes every proximity and pass.
import { TUNE, burst } from './tuning.js'
import { MODELS } from './models.js'
export { MODELS }
export const POWERS = {
  pack: { name: 'Pack Leader', description: 'Gain speed within 12 m of a rival.', group: 'Pack' },
  pursuit: { name: 'Pursuit', description: 'Recharge faster when 8 m off the lead.', group: 'Pack' },
  flow: { name: 'Flow', description: 'Get longer boosts from drifting.', group: 'Line' },
  vault: { name: 'Skyhook', description: 'Land a ramp jump for an extra burst.', group: 'Line' },
  trail: { name: 'Mudlark', description: 'Keep grip on rough patches and boost out.', group: 'Line' },
  relay: { name: 'Live Wire', description: 'Recharge near rivals using boost.', group: 'Pack' },
  apex: { name: 'Apex', description: 'Gain speed on the inside of bends.', group: 'Line' },
  pass: { name: 'Leapfrog', description: 'Boost after passing a new rival each lap.', group: 'Pack' },
  rebound: { name: 'Ricochet', description: 'Spring back after a hit or a hard crash.', group: 'Contact' },
  magnet: { name: 'Lodestone', description: 'Attract pickups and gain charge from them.', group: 'Contact' },
  mimic: { name: 'Copycat', description: 'Copy a nearby item use into an empty slot.', group: 'Contact' },
  clean: { name: 'Tempo', description: 'Gain speed after four clean seconds.', group: 'Line' },
  sling: { name: 'Slingshot', description: 'Draft for a second, then pull out to boost.', group: 'Pack' },
  aegis: { name: 'Sentinel', description: 'Raise a shield every second pickup.', group: 'Contact' },
  sting: { name: 'Bullseye', description: 'Land an attack for a boost and charge.', group: 'Contact' }
}

export function modelFor(player) {
  return MODELS.includes(player.model) ? player.model : MODELS.includes(player.power) ? player.power : 'pack'
}
export function powerFor(player) {
  return typeof player.power === 'string' && Object.hasOwn(POWERS, player.power)
    ? player.power
    : modelFor(player)
}

export function recordEvent(race, type, car, item, attacker) {
  const event = { id: ++race.sequence, time: race.time, type, car: car.id, item, attacker }
  if (type === 'use' || type === 'hit' || type === 'split' || type === 'block' || type === 'power') {
    event.s = car.s
    event.x = car.x
    event.route = car.route
  }
  race.events.push(event)
  return event
}

function gain(car, n) {
  const actual = Math.min(n, 100 - car.boost)
  car.boost += actual
  return actual
}

function trigger(car, seconds, lockout, notify, gain) {
  if (car.powerCooldown > 0 || car.finish !== null) return false
  car.powerTimer = seconds
  car.powerCooldown = lockout
  car.active = true
  if (notify) {
    const event = { type: 'power', item: car.power }
    if (gain !== undefined) event.gain = gain
    notify(car, event)
  }
  return true
}
function thrust(car, seconds, charge = 0) {
  burst(car, seconds)
  gain(car, charge)
}

export function surroundings(car, rivals, leader, track, dt, notify) {
  const scale = car.route ? track.sample(car.s, 0, car.route).rate : 1
  let near = false,
    live = false
  car.drafting = false
  car.wake = 0
  const lap = Math.max(0, Math.floor(car.s / track.length))
  if (lap !== car.passLap) {
    car.passed = 0
    car.passLap = lap
  }
  for (let i = 0; i < rivals.length; i++) {
    const other = rivals[i]
    if (other === car || other.finish !== null) continue
    const delta = other.s - car.s
    // Count a pass only from a clear car length swing in race distance,
    // never merely from two tied cars swapping ranks on consecutive ticks.
    const flag = 1 << i
    if (delta > 2.35) car.ahead |= flag
    if (delta < -2.35 && car.ahead & flag) {
      car.ahead &= ~flag
      if (car.s > 12 && car.finish === null) {
        car.stats.passes++
        if (car.power === 'pass' && !(car.passed & flag) && car.v > 28) {
          car.passed |= flag
          if (trigger(car, 1.68, 2.6, notify)) thrust(car, 1.68, 11)
        }
      }
    }
    if (car.route !== other.route) continue
    const ds = track.gap(delta) * scale,
      dx = Math.abs(other.x - car.x)
    const d2 = ds * ds + dx * dx
    if (d2 < 12 * 12) near = true
    if (d2 < 19 * 19 && other.boosting) live = true
    // Tuck in behind a moving car to recharge. There is no
    // tow from an empty lane or a car passing on a jump.
    if (car.v > 14 && other.v > 16 && ds > 4 && ds < 66 && Math.abs(car.lift - other.lift) < 1.1) {
      const width = 1.36 + 0.009 * ds
      const aligned = Math.min(1, Math.max(0, (width - dx) / 0.62))
      if (aligned) {
        const effect = Math.min(1, (ds - 4) / 4, (66 - ds) / 35) * aligned
        car.wake = Math.max(car.wake, 10 * effect)
        if (ds < 32 && aligned > 0.52) car.drafting = true
      }
    }
  }
  if (car.power === 'pack') car.active = near
  if (car.power === 'pursuit') car.active = leader - car.s > 8
  if (car.power === 'relay') car.active = live
  if (car.power === 'sling') {
    if (car.drafting && !car.hit && !car.braking) car.meter = Math.min(1, car.meter + dt)
    else {
      if (car.meter >= 1 && car.v > 32 && !car.hit && trigger(car, 2.1, 3.4, notify)) thrust(car, 2.1)
      car.meter = 0
    }
  }
}
// Timers are sent with the car state so the predicted and authoritative
// versions of the same driver do not apply a burst on different frames.
export function drivingTrait(car, k, dt, notify) {
  car.powerTimer = Math.max(0, car.powerTimer - dt)
  car.powerCooldown = Math.max(0, car.powerCooldown - dt)
  const clean = !car.hit && !car.crash && !car.braking && !car.railTime
  switch (car.power) {
    case 'pack':
      return car.active ? TUNE.pack : 0
    case 'pursuit':
      return 0
    case 'flow':
      car.active = car.drifting
      return 0
    case 'relay':
      return car.active ? 0.9 : 0
    case 'apex':
      car.active = clean && !car.air && car.v > 24 && car.x * k > 0.024
      return car.active ? TUNE.apex : 0
    case 'clean':
      car.meter = clean && !car.muddy && car.v > 32 ? Math.min(4, car.meter + dt) : 0
      car.active = car.meter === 4
      return car.active ? TUNE.clean : 0
    case 'rebound':
      if (car.crash || car.hit) car.meter = 1
      else if (car.meter) {
        if (trigger(car, 1.72, 5.8, notify)) thrust(car, 1.72, 12)
        car.meter = 0
      }
      break
    case 'trail':
      if (car.muddy && car.v > 28) car.meter += dt
      else {
        if (car.meter > 0.11 && trigger(car, 1.65, 2.2, notify)) thrust(car, 1.65, 9)
        car.meter = 0
      }
      car.active = car.muddy || car.powerTimer > 0
      return 0
  }
  car.active = car.powerTimer > 0 || (car.power === 'sling' && car.meter >= 1)
  return 0
}

export function onLanding(car, notify) {
  if (car.power === 'vault' && car.rampFlight && trigger(car, 1.95, 2, notify)) thrust(car, 1.95, 12)
  if (car.hopFlight) thrust(car, TUNE.hop)
  car.rampFlight = false
  car.hopFlight = false
}
export function onPickup(car, notify) {
  car.stats.pickups++
  if (car.power === 'magnet') {
    const actual = gain(car, TUNE.magnet)
    trigger(car, 0.68, 0.6, notify, actual)
  }
  if (car.power === 'aegis') {
    car.meter = 1 - car.meter
    if (!car.meter && trigger(car, 4, 1, notify)) car.shield = Math.max(car.shield, 4)
  }
}

export function onAttack(attacker, notify) {
  if (!attacker || attacker.finish !== null) return
  attacker.stats.hits++
  if (attacker.power === 'sting' && trigger(attacker, 1.95, 2.25, notify)) thrust(attacker, 1.95, 12)
}

export function onUse(race, car, item, notify, track) {
  if (car.borrowed) {
    car.borrowed = false
    return
  }
  // A copied item cannot be copied again by the original driver or a third car.
  for (const rival of race.cars) {
    if (
      rival.power !== 'mimic' ||
      rival === car ||
      rival.item ||
      rival.route !== car.route ||
      rival.finish !== null
    )
      continue
    const ds = track.gap(rival.s - car.s) * (car.route ? track.sample(car.s, 0, car.route).rate : 1)
    if (ds * ds + (rival.x - car.x) ** 2 <= 20 ** 2 && trigger(rival, 1.7, 4.5, notify)) {
      rival.item = item
      rival.borrowed = true
      recordEvent(race, 'pickup', rival, item)
    }
  }
}
