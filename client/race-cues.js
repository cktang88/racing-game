import { GATE, gateTarget } from '../shared/shiftgate.js'
import { advanceAlong } from '../shared/course.js'
import { ITEMS, lockOn } from '../shared/items.js'
import { linedUp, POWERS } from '../shared/powers.js'
import { TUNE } from '../shared/tuning.js'

// The held item tells you what the button will do. The response names
// what actually happened, including capped energy and shield interactions.
export const instructions = {
  bolt: 'Track · ' + TUNE.boltRange + ' m',
  mine: 'Trap · ' + TUNE.mine + ' s',
  shield: 'Block · ' + TUNE.shield + ' s',
  turbo: 'Boost · ' + TUNE.turbo + ' s',
  volley: 'Triple shot',
  pulse: 'Slow · ' + TUNE.pulse + ' m',
  slick: 'Spill behind',
  hop: 'Land +' + TUNE.hop + ' s',
  siphon: 'Steal · ' + TUNE.siphonRange + ' m',
  phase: 'Ghost · 2.7 s',
  wave: 'Fire back',
  cell: '+' + TUNE.cell + ' boost'
}
// Recheck the actual launch lane at most ten times a second. This is
// guidance, never a hit prediction. A shield or lane change can intervene.
export function opportunity(me, race, track) {
  const { item, s, x, route, id } = me
  if (item === 'bolt' || item === 'siphon') {
    const shot = { type: item, s, x, route, owner: id }
    advanceAlong(shot, 2.8, track)
    const rate = shot.route ? track.sample(shot.s, 0, shot.route).rate : 1
    const target = lockOn(shot, race.cars, track, rate)
    return target ? 'Aim · ' + target.name : ''
  }
  if (item !== 'mine' && item !== 'pulse' && item !== 'wave' && item !== 'slick') return ''
  const pulse = item === 'pulse'
  const rate = route ? track.sample(s, 0, route).rate : 1
  let count = 0
  for (const other of race.cars) {
    if (other.id === id || other.route !== route || other.finish != null || other.phase || other.immunity)
      continue
    const ds = track.gap(s - other.s) * rate,
      dx = x - other.x
    if (pulse) {
      if (ds * ds + dx * dx < TUNE.pulse * TUNE.pulse) count++
    } else if (!other.air && ds > 3 && ds < 38 && Math.abs(dx) < 1.65) return 'Rival behind'
  }
  return count ? count + ' in range' : ''
}

const uses = {
  bolt: 'Fired',
  mine: 'Trap set',
  shield: 'Block to boost',
  turbo: 'Free boost',
  volley: 'Fired',
  pulse: 'Burst · ' + TUNE.pulseBurst + ' s',
  slick: 'Deployed',
  hop: 'Boost on landing',
  siphon: 'Fired',
  phase: 'Ghosting',
  wave: 'Fired',
  cell: 'Charged'
}

const tips = {
  pack: 'Get within 12 m',
  pursuit: '8 m off the lead',
  relay: 'Near rival boost',
  flow: 'Drift into turns',
  vault: 'Land a ramp jump',
  trail: 'Exit rough ground',
  apex: 'Cut inside a bend',
  pass: 'Pass a new rival',
  rebound: 'Recover from a hit',
  magnet: '+' + TUNE.magnet + ' per pickup',
  mimic: 'Keep a slot free',
  clean: '4 s clean driving',
  sling: 'Draft for 1 s',
  aegis: 'Collect two items',
  swap: 'Follow at 7–28 m',
  sting: 'Hit a rival'
}
const speed = n => '+' + Math.round(3.6 * n) + ' km/h max'
const continuous = {
  pack: speed(TUNE.pack),
  pursuit: '+' + TUNE.pursuit + ' boost/s',
  relay: '+' + TUNE.relay + ' boost/s',
  flow: '×' + TUNE.flow + ' drift boost',
  apex: speed(TUNE.apex),
  clean: speed(TUNE.clean)
}

export function shiftCue(race, me, track, key) {
  if (me.gate)
    return {
      active: true,
      fraction: Math.min(1, me.powerTimer / GATE.cast),
      label: 'Hold line · ' + seconds(me.powerTimer)
    }
  if (me.powerCooldown > 0)
    return {
      active: false,
      fraction: 1 - Math.min(1, me.powerCooldown / GATE.cooldown),
      label: 'Ready in ' + seconds(me.powerCooldown)
    }
  const target = gateTarget(race, me, track)
  return { active: !!target, fraction: target ? 1 : 0, label: target ? key + ' · ' + target.name : tips.swap }
}

export const ignition = TUNE.ignite
export const seconds = value => (Math.ceil(value * 10 - 1e-7) / 10).toFixed(1) + ' s'

// Show the strip's own reward even while an earlier Turbo is still running.
export function stripReadout(gain, burst) {
  const speed = Math.round(gain * 3.6)
  if (speed) return `+${speed} km/h · ${Math.max(0.1, burst).toFixed(1)} s`
  return burst >= 0.1 ? 'Top speed · ' + burst.toFixed(1) + ' s' : ''
}
const reward = (value, fallback) => {
  if (value == null) return fallback
  if (value <= 0) return 'Tank full'
  return '+' + Math.max(1, Math.round(value)) + ' boost'
}
function benefit(car, gain) {
  const { power, meter, turbo, shield, muddy } = car
  if (power === 'flow' && !car.driftTime) return ''
  if (power === 'relay' || power === 'pursuit') {
    if (car.boost >= 100) return 'Tank full'
    if (car.manualBurn) return 'Slower drain'
    if (power === 'relay')
      return (meter * TUNE.relay < 0.5 ? '<1' : '+' + Math.round(meter * TUNE.relay)) + ' boost/s'
  }
  if (continuous[power]) return continuous[power]
  if (power === 'magnet') return reward(gain, 'Pickup charged')
  if (power === 'mimic') return 'Item copied'
  if (power === 'aegis') return shield ? 'Shield ' + seconds(shield) : ''
  if (power === 'sling' && meter >= 1 && !car.powerCooldown)
    return car.v > 32 ? 'Pull out now' : 'Keep drafting'
  if (power === 'trail' && muddy) return 'Full grip'
  // A hit can cancel free thrust before the trait timer expires.
  if (!tips[power]) return 'Active'
  return turbo ? 'Free boost' + (gain > 0 ? ' · +' + Math.max(1, Math.round(gain)) + '%' : '') : ''
}

function hint(car) {
  if (car.powerCooldown > 0.05) return 'Ready in ' + seconds(car.powerCooldown)
  if (car.power === 'aegis' && car.meter) return 'One more item'
  if (car.power === 'sling' && car.meter) return 'Keep drafting'
  if (car.power === 'clean' && car.meter) return 'Keep clean ' + seconds(4 - car.meter)
  if (car.power === 'vault' && car.rampFlight) return linedUp(car) ? 'Hold the line' : 'Straighten up'
  if (car.power === 'rebound' && car.meter) return 'Boost on recovery'
  if (car.power === 'mimic' && !car.item) return 'Stay near rivals'
  return tips[car.power] || 'Ready'
}

// Proximity and driving powers are held states, never discrete events.
// Debounce a short crossing at the edge of range before sounding it.
// Race time freezes when paused. Slow frames cannot repeatedly fire.
export function powerCue() {
  let previous, gain, entered, heard, seen, played
  function reset(power) {
    previous = power
    entered = gain = undefined
    heard = seen = -Infinity
    played = false
  }
  function award(event) {
    if (event.item !== previous) reset(event.item)
    gain = event.gain
  }
  function update(car, time, running = true) {
    const { power, meter } = car
    if (power !== previous || time < seen - 0.5) reset(power)
    const effect = car.active && car.finish == null && benefit(car, gain)
    const active = !!effect
    const ready = power === 'sling' && meter >= 1 && !car.powerCooldown && car.v > 32
    const sustained = continuous[power] || ready || (power === 'trail' && car.muddy)
    let cue = false
    if (active && running && sustained && car.v > 12) {
      if (entered === undefined) {
        entered = time
        if (time - seen >= 0.42) played = false
      }
      if (!played && time - entered >= (ready ? 0 : 0.12)) {
        played = true
        if (time - heard >= 4) {
          cue = true
          heard = time
        }
      }
      seen = time
    } else entered = undefined
    const partial =
      power === 'clean' ? meter / 4 : power === 'sling' ? meter : power === 'aegis' ? meter * 0.5 : 0
    const fraction = active ? (power === 'relay' ? meter : 1) : partial
    const notice =
      cue && power === 'apex' && car.boost < 100 && TUNE.apexCharge
        ? effect + ' · +' + TUNE.apexCharge + '/s'
        : effect
    return { active, cue, label: effect || hint(car), notice, fraction }
  }
  reset()
  return { reset, award, update }
}

const feedback = {
  flow: 'Drift charged',
  vault: 'Landing boost',
  trail: 'Grip boost',
  pass: 'Pass boost',
  rebound: 'Recovery boost',
  magnet: 'Pickup charged',
  mimic: 'Item copied',
  sling: 'Draft boost',
  aegis: 'Shield raised',
  sting: 'Hit boost'
}
function perkText({ item, gain, burst }) {
  const label = feedback[item] ?? 'Active'
  if (item === 'magnet') return reward(gain, label)
  const extra = gain > 0 ? ' · +' + Math.max(1, Math.round(gain)) + '%' : ''
  if (burst > 0) return Math.max(0.01, Math.round(burst * 100) / 100) + ' s boost' + extra
  if (burst === 0) return gain > 0 ? reward(gain) : 'Boost capped'
  return label + extra
}

export function itemCue(event, rival, hits = 1, attacker) {
  const { type, item, gain, cost, cleared } = event
  const info = item === 'swap' ? { name: 'Shiftgate', color: '#bd9bff' } : ITEMS[item]
  if (type === 'power') {
    const source =
      item === 'vault' && event.source === 'straight' ? 'Clean landing' : (POWERS[item]?.name ?? 'Power')
    return { source, text: perkText(event), priority: 2 }
  }
  if (!info) return
  const { name: source, color } = info
  if (type === 'pickup')
    return event.from && ITEMS[event.from] ? { source, color, text: 'Swapped ' + ITEMS[event.from].name, priority: 2 } : undefined
  if (type === 'use') {
    const text = item === 'cell' ? reward(gain, uses[item]) : cleared ? 'Cleared ' + cleared : uses[item]
    return { source, color, text, priority: 3 }
  }
  if (type === 'hit' || type === 'block') {
    if (rival) {
      if (type === 'block') return { source, color, text: 'Blocked by ' + rival, priority: 4 }
      if (item === 'siphon' && gain != null)
        return { source, color, text: gain > 0 ? reward(gain) : 'Hit ' + rival, priority: 5 }
      return { source, color, text: hits > 1 ? 'Hit ' + hits + ' rivals' : 'Hit ' + rival, priority: 5 }
    }
    if (type === 'block') return { source, color: ITEMS.shield.color, text: 'Parry boost', priority: 4 }
    const text =
      item === 'siphon' && cost > 0
        ? '−' + Math.max(1, Math.round(cost)) + ' boost'
        : attacker
          ? 'Hit by ' + attacker
          : 'Took a hit'
    return { source, color: '#ff8163', text, priority: 5 }
  }
}
