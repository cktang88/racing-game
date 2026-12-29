// Any driver can swap their factory trait for a different one.
// The server computes proximity and verifies passes.
import { TUNE, burst } from './tuning.js'
import { CARS, MODELS } from './models.js'
export { MODELS }
export const POWERS = {
  pack: { name: 'Pack Leader', description: 'Gain speed within 12 m of a rival.', group: 'Pack' },
  pursuit: { name: 'Pursuit', description: 'Recharge faster when 8 m off the lead.', group: 'Pack' },
  flow: { name: 'Flow', description: 'Drift for longer boosts and more charge.', group: 'Line' },
  vault: { name: 'Skyhook', description: 'Land a ramp jump. Touch down straight for a longer burst.', group: 'Line' },
  trail: { name: 'Mudlark', description: 'Keep grip on rough shoulders and patches. Boost out.', group: 'Line' },
  relay: { name: 'Live Wire', description: 'Get closer to boosting rivals for more charge.', group: 'Pack' },
  apex: { name: 'Apex', description: 'Hold the inside line for speed and charge.', group: 'Line' },
  pass: { name: 'Leapfrog', description: 'Boost after passing a new rival each lap.', group: 'Pack' },
  rebound: { name: 'Ricochet', description: 'Spring back after a hit or a hard crash.', group: 'Contact' },
  magnet: { name: 'Lodestone', description: 'Attract pickups and gain charge from them.', group: 'Contact' },
  mimic: { name: 'Copycat', description: 'Copy nearby items into a free slot and charge.', group: 'Contact' },
  clean: { name: 'Tempo', description: 'Gain speed after four clean seconds.', group: 'Line' },
  sling: { name: 'Slingshot', description: 'Draft for a second, then pull out to boost.', group: 'Pack' },
  aegis: { name: 'Sentinel', description: 'Gain a shield and charge every second pickup.', group: 'Contact' },
  swap: {
    name: 'Shiftgate',
    description: 'Swap with the next car 7–28 m ahead. Stay aligned.',
    group: 'Contact'
  },
  sting: { name: 'Bullseye', description: 'Land an attack for a boost and charge.', group: 'Contact' }
}

export function modelFor(player) {
  return MODELS.includes(player.model) ? player.model : MODELS.includes(player.power) ? player.power : 'pack'
}
export function factoryPower(model) {
  return CARS[model]?.factory ?? model
}
export function powerFor(player) {
  return typeof player.power === 'string' && Object.hasOwn(POWERS, player.power)
    ? player.power
    : factoryPower(modelFor(player))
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

// Reward each timed trigger once, including when several targets are hit.
// Show the amount that fits after accounting for existing charge and thrust.
const lodestone = { seconds: 0.68, cooldown: 0.6, charge: TUNE.magnet }
function trigger(car, notify, reward = TUNE[car.power]) {
  if (car.powerCooldown > 0 || car.finish !== null) return false
  car.powerTimer = reward.seconds
  car.powerCooldown = reward.cooldown
  car.active = true
  const before = car.turbo
  if (reward.burst) burst(car, reward.seconds)
  const actual = gain(car, reward.charge)
  if (notify) {
    const event = { type: 'power', item: car.power, gain: actual }
    if (reward.burst) event.burst = car.turbo - before
    if (reward === straightLanding) event.source = 'straight'
    notify(car, event)
  }
  return true
}

export function surroundings(car, rivals, leader, track, dt, notify) {
  const scale = car.route ? track.sample(car.s, 0, car.route).rate : 1
  let near = false,
    live = 0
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
        // The scorecard and replay must agree, even if the viewer misses
        // the instant the two noses cross between network frames.
        notify?.(car, { type: 'pass', target: other.id, rank: car.rank })
        if (car.power === 'pass' && !(car.passed & flag) && car.v > 28) {
          car.passed |= flag
          trigger(car, notify)
        }
      }
    }
    if (car.route !== other.route) continue
    const ds = track.gap(delta) * scale,
      dx = Math.abs(other.x - car.x)
    const d2 = ds * ds + dx * dx
    if (d2 < 12 * 12) near = true
    if (d2 < 19 * 19 && other.boosting) live = Math.max(live, 1 - d2 / (19 * 19))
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
  if (car.power === 'relay') {
    // Only the closest boosting rival counts. A closer line means more charge.
    car.active = live > 0
    car.meter = live
  }
  if (car.power === 'sling') {
    if (car.drafting && !car.hit && !car.braking) car.meter = Math.min(1, car.meter + dt)
    else {
      if (car.meter >= 1 && car.v > 32 && !car.hit) trigger(car, notify)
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
      return 0
    case 'apex':
      car.active = clean && !car.air && car.v > 24 && car.x * k > 0.024
      if (car.active) gain(car, TUNE.apexCharge * dt)
      return car.active ? TUNE.apex : 0
    case 'clean':
      // The banking can carry an unattended car through a corner. Tempo
      // needs the driver to turn with it or keep a line inside the apex.
      if (
        clean &&
        !car.muddy &&
        car.v > 32 &&
        (car.route || Math.abs(k) < 0.008 || k * car.x > 0.008 || k * car.steer > 0.0008)
      )
        car.meter = Math.min(4, car.meter + dt)
      else if (car.braking || car.railTime || car.crash || car.v <= 32) car.meter = 0
      else car.meter = Math.max(0, car.meter - dt * 3)
      car.active = car.meter === 4
      return car.active ? TUNE.clean : 0
    case 'rebound':
      if (car.crash || car.hit) car.meter = 1
      else if (car.meter) {
        trigger(car, notify)
        car.meter = 0
      }
      break
    case 'trail':
      if (car.muddy) car.meter = clean && car.v > 28 ? car.meter + dt : 0
      else {
        if (clean && !car.air && car.meter > 0.11) trigger(car, notify)
        car.meter = 0
      }
      car.active = car.muddy || car.powerTimer > 0
      return 0
  }
  car.active = car.powerTimer > 0 || (car.power === 'sling' && car.meter >= 1)
  return 0
}

// Road-relative yaw is in radians. Both heading and travel have to line
// up at touchdown. Releasing the wheel while sliding sideways is too late.
const straightLanding = { ...TUNE.vault, seconds: TUNE.vault.straight }
export function linedUp(car) {
  return (
    !car.hit &&
    !car.crash &&
    !car.railTime &&
    !car.braking &&
    Math.abs(car.vx) < 2.8 &&
    Math.abs(car.yaw) < 0.07
  )
}

export function onLanding(car, notify) {
  if (car.power === 'vault' && car.rampFlight) {
    trigger(car, notify, linedUp(car) ? straightLanding : TUNE.vault)
  }
  if (car.hopFlight) burst(car, TUNE.hop)
  car.rampFlight = false
  car.hopFlight = false
}
export function onPickup(car, notify) {
  car.stats.pickups++
  if (car.power === 'magnet') trigger(car, notify, lodestone)
  if (car.power === 'aegis') {
    car.meter = 1 - car.meter
    if (!car.meter && trigger(car, notify)) car.shield = Math.max(car.shield, TUNE.aegis.seconds)
  }
}

export function onAttack(attacker, notify) {
  if (!attacker || attacker.finish !== null) return
  attacker.stats.hits++
  if (attacker.power === 'sting') trigger(attacker, notify)
}

export function onUse(race, originals, notify, track) {
  for (const rival of race.cars) {
    if (rival.power !== 'mimic' || rival.item || rival.finish !== null || rival.powerCooldown > 0) continue
    // One copy per driver, from the nearest source. Break exact ties by
    // immutable driver ID so a rematch or lobby order cannot pick the item.
    let best = null
    let nearest = 20 ** 2
    for (const request of originals) {
      const { car } = request
      if (car === rival || car.route !== rival.route) continue
      const ds = track.gap(rival.s - car.s) * (car.route ? track.sample(car.s, 0, car.route).rate : 1)
      const distance = ds * ds + (rival.x - car.x) ** 2
      if (distance < nearest || (distance === nearest && (!best || car.id < best.car.id))) {
        best = request
        nearest = distance
      }
    }
    if (best && trigger(rival, notify)) {
      rival.item = best.item
      rival.borrowed = true
      recordEvent(race, 'pickup', rival, best.item)
    }
  }
}
