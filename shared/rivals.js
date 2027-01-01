import { incomingGate, gateTarget, GATE } from './shiftgate.js'
import { CARS } from './models.js'
import { cornerLimit } from './vehicle.js'
import { TUNE } from './tuning.js'
import { EDGE } from './contacts.js'
import { limitsAt } from './course.js'
import { CUT_CENTER } from './track.js'
import { padSpan } from './surfaces.js'

export const LEVELS = {
  tour: { name: 'Tour', description: 'Room to learn. Aim for ramps and steer into turns.' },
  sport: { name: 'Sport', description: 'Hold a clean line. Save boost for the exits.' },
  pro: { name: 'Pro', description: 'Sharper lines, quicker reactions and well-timed attacks.' },
  legend: { name: 'Legend', description: 'Veterans fight for the apex and pounce on every gap.' }
}

export const isLevel = key => typeof key === 'string' && Object.hasOwn(LEVELS, key)
export const levelOf = (race, car) => car.level ?? race.difficulty

// Each grid slot has a regular driver. A substitute uses this slot's
// strategy while keeping the absent player's own power and car.
export const RIVALS = [
  {
    name: 'Luca',
    title: 'Pacesetter',
    description: 'Hugs the pack, then dives inside.',
    model: 'pack',
    power: 'pack',
    color: '#ffad05',
    chassis: 'street',
    aero: 'sport',
    finishStyle: 'gloss',
    livery: 'stripes',
    decal: 'seven',
    offset: 0,
    holdsGas: true,
    preferred: ['pulse', 'shield']
  },
  {
    name: 'Nova',
    title: 'Shadow',
    description: 'Sits in your draft, then boosts past.',
    model: 'pursuit',
    power: 'pursuit',
    color: '#f33936',
    chassis: 'street',
    aero: 'wing',
    finishStyle: 'pearl',
    livery: 'sponsor',
    decal: 'gt12',
    offset: 0,
    holdsGas: false,
    preferred: ['turbo', 'bolt']
  },
  {
    name: 'Jett',
    title: 'Test Pilot',
    description: 'Goes for big air and boosts on landing.',
    model: 'flow',
    power: 'vault',
    color: '#00b9f2',
    chassis: 'hover',
    aero: 'fin',
    finishStyle: 'chrome',
    livery: 'wave',
    decal: 'lm51',
    offset: 2,
    holdsGas: true,
    preferred: ['hop', 'turbo']
  },
  {
    name: 'Remi',
    title: 'Ambusher',
    description: 'Drops traps on the racing line.',
    model: 'volt',
    power: 'relay',
    color: '#ab62ff',
    chassis: 'trike',
    aero: 'sport',
    finishStyle: 'gloss',
    livery: 'orbit',
    decal: 'sixtythree',
    offset: -0.9,
    holdsGas: false,
    preferred: ['mine', 'shield']
  },
  {
    name: 'Sol',
    title: 'Ace',
    description: 'Drifts through the apex and fires out of turns.',
    model: 'touring',
    power: 'flow',
    color: '#e9eeef',
    chassis: 'street',
    aero: 'rally',
    finishStyle: 'pearl',
    livery: 'groupa',
    decal: 'twentyfour',
    offset: 0,
    holdsGas: true,
    preferred: ['turbo', 'shield']
  },
  {
    name: 'Kira',
    title: 'Firebrand',
    description: 'Charges into traffic with a loaded weapon.',
    model: 'prototype',
    power: 'rebound',
    color: '#8fd520',
    chassis: 'street',
    aero: 'sport',
    finishStyle: 'gloss',
    livery: 'endurance',
    decal: 'panel',
    offset: 1,
    holdsGas: false,
    preferred: ['pulse', 'bolt']
  },
  {
    name: 'Enzo',
    title: 'Collector',
    description: 'Sweeps up pickups and spends boost early.',
    model: 'drag',
    power: 'magnet',
    color: '#fe4185',
    chassis: 'street',
    aero: 'drag',
    finishStyle: 'gloss',
    livery: 'strip',
    decal: 'roundel',
    offset: -2.3,
    holdsGas: true,
    preferred: ['turbo', 'hop']
  },
  {
    name: 'Aya',
    title: 'Wayfinder',
    description: 'Cuts across rough ground and takes the side roads.',
    model: 'estate',
    power: 'trail',
    color: '#1c283b',
    chassis: 'lift',
    aero: 'fin',
    finishStyle: 'gloss',
    livery: 'rally',
    decal: 'rally38',
    offset: 1.6,
    holdsGas: false,
    preferred: ['shield', 'hop']
  }
]

const [luca, nova, jett, remi, sol, kira, enzo, aya] = RIVALS

// Drivers reconsider each line after a reaction delay in seconds. Pace
// caps apply to cruising speed in grid order. All are at or below 100%.
// No limit ever depends on position, elapsed race progress or human speed.
const groups = {
  // Remi, Kira and Enzo stay within reach while newcomers learn the
  // controls. Nova, Jett, Sol and Aya still contest the front of the grid.
  tour: { skill: 0, interval: 0.22, pace: [0.87, 0.934, 0.819, 0.833, 0.855, 0.79, 0.73, 0.857] },
  sport: { skill: 1, interval: 0.155, pace: [0.966, 0.976, 0.862, 0.942, 0.895, 0.887, 0.934, 0.898] },
  pro: { skill: 2, interval: 0.105, pace: [0.984, 0.99, 0.911, 0.98, 0.941, 0.969, 0.957, 0.939] },
  legend: { skill: 3, interval: 0.073, pace: [1, 1, 0.948, 1, 0.976, 1, 0.986, 0.976] }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

// Test the same shortcut and the signed distance around the loop.
// A defensive Pulse must reach the shot immediately. Shield and Phase
// have a wider time window and can be armed as the shot approaches.
function traffic(race, car, gap) {
  let lead = null,
    front = 120,
    back = 120,
    threat = false,
    pulse = false
  for (const other of race.cars) {
    if (other === car || car.route !== other.route || other.finish !== null || other.phase) continue
    const ds = gap(other.s - car.s)
    if (ds * ds + (other.x - car.x) ** 2 < TUNE.pulse ** 2) pulse = true
    if (ds > 0 && ds < front) {
      front = ds
      lead = other
    }
    if (ds < 0 && -ds < back && Math.abs(other.x - car.x) < 4) back = -ds
  }
  for (const p of race.projectiles) {
    if (p.owner === car.id || p.route !== car.route || Math.abs(p.x - car.x) > 3.5) continue
    const closing = car.v - p.v
    const ds = gap(p.s - car.s)
    if (ds * closing > 0 && Math.abs(ds) < Math.abs(closing) * 0.68) {
      threat = true
      if (ds * ds + (p.x - car.x) ** 2 < TUNE.pulse ** 2) pulse = true
    }
  }
  return { front, lead, back, threat, pulse }
}

// Keep a useful weapon until a target is in reach. A patient driver will
// wait for a better line, but a new row can be worth clearing the slot.
function deploy(car, driver, skill, seen, wait, sight) {
  if (!car.item || car.hit || car.using || wait < 0.36 - 0.067 * skill) return false
  const { front, back, threat } = seen
  const aggressive = driver === kira
  const patience = driver === remi || driver === kira ? 2.65 : 1.84
  if (wait >= patience) return true
  switch (car.item) {
    case 'siphon':
    case 'bolt':
    case 'volley':
      return !!(
        sight && sight.distance < (aggressive ? 76 : 60) && Math.abs(sight.offset) < (aggressive ? 4.5 : 3.3)
      )
    case 'wave':
      return back < (driver === remi ? 69 : 42)
    case 'mine':
    case 'slick':
      return back < (driver === remi ? 25 : 41)
    case 'pulse':
      return seen.pulse
    case 'shield':
      return threat || back < 30 || front < 17
    case 'hop':
      return !car.air && (threat || front < 18 || wait > 0.63)
    case 'phase':
      return threat || front < 17 || car.route !== 0
    case 'cell':
      return car.boost <= 60
    default:
      return !car.turbo
  }
}

// Score the visible lanes in metres of lateral travel. Avoid chasing a
// better reward across two lanes when it is already too late to reach it.
function chooseLane(race, track, car, driver, skill, aim, { front, lead }) {
  const { gap } = track
  let best = 0,
    lane = aim
  // Tour's test pilot picks a runway early on a slippery course. A
  // late cut to the launch lane can scrub speed across standing water.
  const wetRun = driver === jett && skill === 0 && track.grip < 1
  const look = wetRun ? 62 : 43 + skill * 6
  const consider = (p, ds, value) => {
    const distance = Math.abs(p.x - car.x)
    const effort = distance * 0.42 + Math.abs(p.x - aim) * 0.26 + Math.max(0, distance - ds * 0.15 - 1.1)
    const score = value - effort - (2 * ds) / look
    if (score > best) {
      best = score
      lane = p.x
    }
  }
  if (!car.item) {
    for (const p of race.pickups) {
      const ds = gap(p.s - car.s)
      if (p.cooldown || ds < 0 || ds > look) continue
      const priority = driver === enzo ? 8 : driver === sol ? 2.5 : 4.9
      consider(p, ds, priority + (driver.preferred.includes(p.type) ? 3.6 : 0))
    }
  }
  for (const p of track.pads) {
    const ds = gap(p.s - car.s)
    const span = padSpan(p)
    // Line up for the leading arrows and hold the lane past halfway.
    if (car.air || ds >= look + span || ds <= (car.onPad ? -span : 0)) continue
    const value = wetRun ? 6 : driver === nova || driver === remi ? 2.25 : 3.88
    // A driver who misses the first arrow can still reach the middle.
    consider(p, Math.max(0, ds), value + 0.68 * skill)
  }
  for (const p of track.ramps) {
    if (p.width) continue
    const ds = gap(p.s - car.s)
    if (ds > 0 && ds < (driver === jett ? 82 : look))
      consider(p, ds, driver === jett ? 15 : (driver === sol || driver === kira ? 2.1 : 3.12) + 0.55 * skill)
  }
  for (const p of track.dirt) {
    const ds = gap(p.s - car.s)
    if (ds <= 0 || ds > look) continue
    if (driver === aya) consider(p, ds, 10)
    else if (best === 0 && !car.air && Math.abs(p.x - lane) < 2.7)
      lane = p.x - Math.sign(p.x || lane || 1) * 3.3
  }
  // Pick up a wake, then pull out before the bumper ahead closes
  // the gap. Kira will take a tighter gap, subject to contact avoidance.
  if (
    (driver === nova || driver === luca || driver === remi) &&
    front < 79 &&
    front > 13 &&
    best < (driver === remi ? 3.5 : 5.2)
  )
    lane = lead.x
  if (lead && front < 15 && Math.abs(lead.x - lane) < 2.3 && car.v > lead.v - 1 && driver !== kira) {
    const side = Math.abs(lead.x) > 4 ? -Math.sign(lead.x) : Math.sign(car.x - lead.x) || 1
    lane = lead.x + side * 3
  }
  for (const cut of track.cuts) {
    const ds = gap(cut.start - car.s)
    if (ds <= 0 || ds > 65) continue
    const lap = Math.floor(car.s / track.length)
    // Aya commits at every fork. Remi and Kira split their bets, then
    // switch to the other approach on alternate laps.
    const alternate = (lap + cut.route + (race.plan ?? 0)) % 2
    const shortcut =
      driver === aya ||
      (driver === remi && alternate === 0) ||
      (driver === kira && front < 44 && alternate === 1)
    if (shortcut) lane = CUT_CENTER * cut.side
  }
  return lane
}

function avoid(race, car, track, driver, skill, lane, gap) {
  let brake = false
  if (!car.phase && !car.air) {
    // Forecast overlap at the next pass. Keep cars already alongside
    // clear and lift off the boost before a large closing impact.
    const margin = driver === kira ? 2.16 : skill === 0 ? 3.25 : 2.71
    for (const other of race.cars) {
      if (
        other === car ||
        other.route !== car.route ||
        other.finish !== null ||
        other.phase ||
        other.lift > 1.45
      )
        continue
      const ds = gap(other.s - car.s)
      if (ds < -16 || ds > 26) continue
      const closing = car.v - other.v
      const hit = (ds - 4.8) / Math.max(closing, 1)
      const predict = closing > 6 && ds > 5 ? Math.min(0.58, hit) : 0.31
      if (Math.abs(ds - predict * closing) > 5.8) continue
      if (closing > 8 && car.v > 28 && ds > 3.5 && hit < (driver === kira ? 0.19 : 0.33)) {
        const dx = car.x - other.x + clamp(hit, 0, 0.29) * (car.vx - other.vx)
        if (Math.abs(dx) < 2.45) brake = true
      }
      const x = other.x + clamp(0.22 * other.vx, -1.25, 1.25)
      const side =
        ds > 6 && Math.abs(other.x) > 4.35
          ? -Math.sign(other.x)
          : Math.sign(car.x - other.x) || Math.sign(lane - other.x) || 1
      if (side > 0) lane = Math.max(lane, x + margin)
      else lane = Math.min(lane, x - margin)
    }
    for (const shot of race.projectiles) {
      if (shot.owner === car.id || shot.route !== car.route || shot.v) continue
      const ds = gap(shot.s - car.s)
      if (ds > 0 && ds < 18 + skill * 7 && Math.abs(shot.x - lane) < 2.6)
        lane = shot.x - Math.sign(shot.x || 1) * 3.3
    }
    for (const prop of race.obstacles) {
      if (prop.cooldown || prop.route !== car.route) continue
      const ds = gap(prop.s - car.s)
      if (ds > 0 && ds < 30 + skill * 4 && Math.abs(prop.x - lane) < prop.radius + 1.35)
        lane = prop.x - Math.sign(prop.x) * (prop.radius + 1.8)
    }
  }
  const limits = limitsAt(car, track)
  return { target: clamp(lane, (limits?.left ?? -EDGE) + 0.74, (limits?.right ?? EDGE) - 0.74), brake }
}

// Jett spends the last approach under boost once the jump is lined up.
// The same landing reward is available to any driver with Skyhook.
const shortRun = track => track.length < 300 * track.ramps.length
function rampAhead(car, track) {
  if (car.route || car.air) return false
  // Save charge for the next jump on routes averaging less than
  // 300 metres between ramps, such as Caldera's ten-jump lap.
  const runUp = shortRun(track) ? 40 : 52
  return track.ramps.some(ramp => {
    const distance = track.gap(ramp.s - car.s)
    return distance > 0 && distance < runUp && Math.abs(ramp.x - car.x) < (ramp.width ?? 3.5)
  })
}

function jettBoost(car, track, skill) {
  // Link strips in the wet. On longer dry approaches, spend only a
  // nearly full tank. Save a smaller reserve for tightly spaced jumps.
  if (skill === 0) {
    if (track.grip < 1 && car.boost > 35) return true
    if (!shortRun(track)) return car.boost > 90
    if (car.boost <= 45) return false
  }
  return (!car.drafting && car.wake > 0.5) || rampAhead(car, track)
}

// Via Imperia’s long acceleration zones magnify the difference between the
// two Falco specialists and the rest of the roster. Fixed throttle targets
// by pilot and tier, independent of player performance and running order.
const deltaTrim = [
  [0.03, -0.06, 0.045, 0.025, -0.13, 0.03, 0.02, 0.03],
  [0.003, -0.06, 0.045, 0.025, -0.13, 0.03, -0.025, 0.03],
  [-0.012, -0.03, 0.04, 0.015, -0.025, 0.025, -0.045, 0.02],
  [-0.014, -0.035, 0.04, 0.01, -0.03, 0.015, -0.045, 0.01]
]

export function rivalPace(difficulty, index, circuit) {
  const { skill, pace } = groups[difficulty] ?? groups.sport
  return circuit === 'delta' ? Math.min(1, pace[index] + deltaTrim[skill][index]) : pace[index]
}

// One misread per stretch of driving, staggered across the field. Keep
// the error in the same direction for several decisions so a driver runs
// wide or turns in early, then corrects. No rank, player or global RNG.
function misread(time, slot, plan, skill) {
  if (time < 4) return 0
  const period = 6.5 + skill * 1.3
  const clock = time - 4 + slot * 1.77
  let seed = Math.imul(Math.floor(clock / period) + 1, 0x45d9f3b) ^ Math.imul(slot + 8 * plan, 0x9e3779b1)
  seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
  const elapsed = clock % period - ((seed >>> 0) / 4294967296) * (period - 1.1)
  if (elapsed < 0 || elapsed > 1.05 - skill * 0.14) return 0
  return (seed & 1 ? 1 : -1) * (2.2 - skill * 0.29)
}

// Cached commands deliberately survive between readings, including a
// late steering error. Entering a fork changes the coordinate frame, so
// recalculate the steering target at that instant. A serialized race can
// reproduce the same future decisions with no private timer or randomness.
export function rivalInput(race, car, i, track, end) {
  const { time } = race
  const prior = car.intent
  if (prior && time < prior.until && car.route === prior.route) return prior
  const { skill, interval } = groups[levelOf(race, car)]
  // Shortcut progress follows the main spline. Convert it to road
  // metres for closing speeds, passing distances and weapon ranges.
  const rate = car.route ? track.sample(car.s, 0, car.route).rate : 1
  const gap = car.route ? ds => track.gap(ds) * rate : track.gap
  const error = misread(time, i, race.plan ?? 0, skill)
  const seen = traffic(race, car, gap)
  // Decide on the last sighting, even if the opponent has since dodged.
  // A shot still launches from the real car under the shared weapon rules.
  const sight = seen.lead && !seen.lead.air
    ? { distance: seen.front, offset: seen.lead.x - car.x + error }
    : null
  const { front } = seen
  const lock = incomingGate(race, car)
  const warned = lock && lock.powerTimer < GATE.cast - (0.45 - skill * 0.08)
  if (warned) seen.threat = true
  const driver = RIVALS[i]
  const aimAt = car.s + 12 + skill
  const turn = car.route ? track.sample(aimAt, 0, car.route).curvature : track.bend(aimAt)
  const bend = Math.abs(turn)
  const ace = driver === sol
  const attacking = skill >= 2
  // A rematch lets drivers try different lines and reserve their boost
  // for a different section. Keep the grid launch stable. The offsets
  // are fixed before the lights and never depend on running order.
  // Tour opens with the two early rear-group boost windows staggered,
  // so a first drive sees more passing while the controls are unfamiliar.
  const heat = (race.plan ?? 0) + (skill === 0 ? 2 : 0)
  const plan = car.s > 90 ? (heat * (2 * i + 1)) % 8 : 0
  const clock = time * 0.8 + i + (plan * Math.PI) / 4
  // A slow lane correction leaves natural openings. Better drivers
  // hold a tighter line through the same bend.
  const offset = driver.offset + Math.sin(clock) * 1.7
  const line = clamp(turn * (ace ? 320 : 198 + skill * 38), -4.1, 4.1)
  let lane
  if (car.route) lane = clamp(turn * 20, -0.9, 0.9)
  else {
    const aim = line + offset * (ace ? 0.07 : 0.94 - 0.27 * skill)
    lane = chooseLane(race, track, car, driver, skill, aim, seen)
  }
  // React to the same warning a player sees. Experienced rivals
  // sacrifice the ideal line for a dodge if there's room to do so.
  if (warned && skill >= 2 && !car.route && !car.shield && !track.branch(car.s + 20)) {
    let side = Math.sign(car.x - lock.x) || (car.x > 0 ? -1 : 1)
    if (car.x * side > 3.2) side = -side
    lane = clamp(car.x + side * 4.8, -5.5, 5.5)
  }
  if (!car.route && !warned) lane += error
  const { target, brake: trafficBrake } = avoid(race, car, track, driver, skill, lane, gap)
  // Pro and Legend drivers read the road ahead. Use the same grip and
  // braking distance as a player, even when nobody else is in sight.
  let brake = trafficBrake
  if (attacking && !car.air && car.v > 38) {
    const setup = CARS[car.model]
    const budget = cornerLimit(track, setup, car.route) * (car.drifting ? 1.18 : 1.04)
    for (let d = 8; d <= 68 && !brake; d += 10) {
      const at = car.s + (d + error * 3) / rate
      const ahead = Math.abs(car.route ? track.sample(at, 0, car.route).curvature : track.bend(at))
      const entrySq = car.v * car.v - 2 * setup.brake * Math.max(0, d - car.v * interval * 0.5)
      if (entrySq <= 0) break
      brake = ahead * entrySq > budget
    }
  }
  lane = target
  // Leave a lane through the grid while the front row gets up to speed.
  if (car.s < 15 && driver === aya) lane = track.id === 'nami' ? 3.3 : 2.8
  if (car.s < 32 && driver === kira && track.id === 'nami') lane = 5.3
  if (car.s < 18) lane += 0.54 * (1 - Math.max(0, car.s / 18)) * (car.x - lane)
  // Stay in the starting slot until the staggered rows have cleared a stalled car.
  if (car.s < -6 && i >= 3 && i <= 4 && race.cars.some(c => c !== car && c.s === -12 && !c.v))
    lane = i === 3 ? 3.25 : -3.25
  const steer = clamp(
    (lane - car.x) * (0.275 + 0.025 * skill) + turn * (car.route ? 6 : ace ? 32 : 21 + 3 * skill),
    -1,
    1
  )
  // Stagger attempts so rivals do not all dump the same boost at once.
  const cycle = (time + i * 1.7 + plan * 0.625) % 5
  const slingshot = driver === nova && front < 16 && front > 2
  const sprint = car.s > end - 130
  const pushHard = attacking && driver !== remi && driver !== jett
  const launch = driver === enzo || driver === aya || (ace && skill > 0) || pushHard
  // Kira attacks traffic and runs out a Ricochet recovery. Aya uses the
  // grip of a dirt line and carries that speed into a split. Remi uses
  // Live Wire at close range to set traps directly in front of a rival.
  // On Tour, Aya keeps about half a tank for the rough road, then
  // spends the surplus on the long approach instead of letting it fill.
  const spend =
    (attacking && driver !== remi) ||
    (ace && skill > 0) ||
    slingshot ||
    (driver === kira && (car.powerTimer > 0 || front < 60)) ||
    (driver === aya &&
      (car.route !== 0 || car.muddy || car.powerTimer > 0 || car.boost > (skill > 0 ? 47 : 55))) ||
    (driver === remi && (car.active || seen.back < (attacking ? 62 : 28) || (attacking && car.boost > 52))) ||
    (driver === nova &&
      ((skill >= 1 && car.boost > 45) || (skill === 0 && front > 32 && car.boost > 50 && bend < 0.005))) ||
    (driver === enzo && car.power === 'magnet' && (car.powerTimer > 0.2 || car.boost > 76)) ||
    (driver === jett && jettBoost(car, track, skill)) ||
    sprint ||
    cycle < 0.88 + skill * 0.12
  const drift =
    ace ||
    (driver === nova && (car.drafting || cycle < 2.8)) ||
    (driver === kira && ((skill > 0 && front < 50) || cycle > 1.3)) ||
    (driver === aya && (car.route !== 0 || cycle < (skill >= 1 ? 2.2 : 1.5))) ||
    (driver === remi && (attacking || (skill > 0 && car.active) || cycle > 3)) ||
    pushHard ||
    (driver.holdsGas && cycle > 2)
  // A newly collected copy of the same item needs its own reaction time.
  const acquired = prior && !prior.use && prior.item === car.item ? prior.acquired : time
  const command = {
    until: time + interval * (0.91 + 0.028 * i) + Math.abs(error) * 0.055,
    sight,
    route: car.route,
    item: car.item,
    acquired,
    steer,
    brake,
    partial: true,
    pace: rivalPace(levelOf(race, car), i, track.id),
    gas:
      attacking ||
      driver.holdsGas ||
      driver === kira ||
      driver === aya ||
      (skill > 0 && driver === nova && bend < 0.01),
    boost: !brake && ((time < 1.55 && launch) || (car.v > 31 && spend)),
    drift: drift && (bend > 0.011 - skill * 0.002 || ace),
    use: deploy(car, driver, skill, seen, time - acquired, prior?.route === car.route ? prior.sight : null),
    swap: car.power === 'swap' && !car.swapping && !!gateTarget(race, car, track)
  }
  car.intent = command
  return command
}
