// Reproduce docs/race-pace.md and the Lido item timing study in docs/rivals.md.
// node scripts/final-lap.mjs          384 full rooms
// node scripts/final-lap.mjs --stress 576 repeats with different tactics
// node scripts/final-lap.mjs --tour   192 held-input Tour starts
// Add --json for one record per race. No renderer or live server is required.
import assert from 'node:assert/strict'
import { createRace, stepRace, DT, GRID, MODELS, POWERS } from '../shared/sim.js'
import { lapsFor, RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { gateTarget, GATE, incomingGate } from '../shared/shiftgate.js'
import { closestThreat } from '../client/threat.js'
import { opportunity } from '../client/race-cues.js'
import { driver } from './drive-inputs.mjs'

const stress = process.argv.includes('--stress')
const tour = process.argv.includes('--tour')
const json = process.argv.includes('--json')
assert(!(stress && tour), 'Use either --tour or --stress.')
const round = x => Math.round(1000 * x) / 1000
const clip = (x, b = 1) => Math.min(b, Math.max(-b, x))
const { abs, sign } = Math
const tracks = Object.values(TRACKS),
  powers = Object.keys(POWERS).filter(k => k !== 'vault')
const preferred = ['turbo', 'hop', 'shield', 'pulse', 'bolt', 'mine']

// Pursue a nearby pickup only when it leaves the next jump, strip or shortcut free.
function approach(c, race, t, steer) {
  if (c.route || c.item || c.air) return
  const k = t.sample(c.s + Math.max(11, c.v * 0.24), 0, c.route).curvature
  let best = -Infinity,
    x
  for (const p of race.pickups) {
    const d = t.gap(p.s - c.s),
      move = abs(p.x - c.x)
    if (p.cooldown || d < -1.7 || d > 50 || move > 1.2 + 0.07 * d) continue
    if (abs(k) > 0.004 && sign(k) * p.x < -0.8) continue
    if (
      t.ramps.some(r => {
        const a = t.gap(r.s - c.s)
        return a >= -1.5 && a < Math.max(d + 54, 66)
      })
    )
      continue
    if (
      t.pads.some(r => {
        const a = t.gap(r.s - c.s)
        return a >= -1 && a < Math.max(d + 28, 45) && abs(p.x - r.x) > 2.5
      })
    )
      continue
    if (
      t.cuts.some(r => {
        const a = t.gap(r.start - c.s)
        return a > 0 && a < d + 50
      })
    )
      continue
    const value = -preferred.indexOf(p.type) * 1.5 - move * 0.65
    if (value > best) {
      best = value
      x = p.x
    }
  }
  if (x == null) return
  for (const o of race.cars) {
    if (o === c || o.route || o.finish || o.lift > 1.41) continue
    if (o.s >= c.s && o.s - c.s < 14 && o.v < c.v + 3.5 && abs(o.x - x) < 2.32) return
  }
  for (const p of race.obstacles) {
    const d = t.gap(p.s - c.s)
    if (!p.route && !p.cooldown && d > 0 && d < 30 && abs(x - p.x) < p.radius + 1.24) return
  }
  const aim = Math.round(clip((x - c.x) * 0.328 + k * 29 - c.vx * 0.0185) * 64) / 64
  if (abs(aim - steer) <= 0.56) return aim
}

// Wait for the same prompts that a driver sees, then press the ordinary use button.
function itemDriver(t) {
  let item,
    held = 0,
    seen = '',
    noticed = 0,
    alert = -1,
    urgent = -1,
    steer
  return (i, c, race, input) => {
    if (i % 6 === 0) steer = approach(c, race, t, input.steer)
    if (steer !== undefined) input.steer = steer
    const gate = incomingGate(race, c),
      danger = gate || closestThreat(race, c)
    urgent = danger ? (urgent < 0 ? i : urgent) : -1
    if (gate && i - urgent >= 15 && !c.item && !c.air && !c.route && abs(c.x) < 5.9 && !t.branch(c.s + 20)) {
      input.steer = abs(c.x) > 2.1 ? -sign(c.x) : sign(c.x - gate.x) || 1
    }
    input.use = false
    if (item !== c.item) {
      item = c.item
      held = i
      seen = ''
      noticed = -1
    }
    if (!item || c.using) return
    const hint = opportunity(c, race, t),
      age = i - held
    if (hint !== seen) {
      seen = hint
      noticed = hint ? i : -1
    }
    alert = danger ? (alert < 0 ? i : alert) : -1
    if (age < 15) return
    const alarm = alert >= 0 && i - alert >= 15
    const lock = noticed >= 0 && i - noticed >= 12
    const ramp = t.ramps.some(r => abs(t.gap(r.s - c.s) - 25) < 42 && abs(c.x - r.x) < 5.3)
    const spend =
      lapsFor(t) * t.length - c.s < 210 ||
      age >= 178 ||
      race.pickups.some(p => !p.cooldown && t.gap(p.s - c.s) > 0 && t.gap(p.s - c.s) < 55)
    const mine = race.projectiles.some(
      p =>
        p.type === 'mine' &&
        p.owner !== c.id &&
        p.route === c.route &&
        t.gap(p.s - c.s) > 8 &&
        t.gap(p.s - c.s) < 36 &&
        abs(c.x - p.x) < 3
    )
    if (item === 'pulse') input.use = alarm || lock || spend || mine
    if (item === 'mine') input.use = lock || spend || (!c.air && age >= 30)
    if (item === 'bolt') input.use = lock || spend
    if (item === 'turbo') input.use = spend || (!c.hit && c.turbo < 0.75 && !ramp)
    if (item === 'shield') input.use = alarm || mine || spend || (!c.shield && age >= 21)
    if (item === 'hop') input.use = alarm || mine || (!ramp && !c.air && (age >= 48 || spend)) || age > 240
  }
}

function controls(t, seed, delay, power, tactic) {
  const line = driver('hunter', t, seed * 517 + 31)
  const items = tactic === 'items' ? itemDriver(t) : null
  const queue = []
  let target,
    lockedAt = 0,
    level = 0
  return (i, c, race) => {
    const input = line(i, c, race)
    items?.(i, c, race, input)
    if (c.rampFlight && c.air > 0) {
      if (tactic === 'release' && c.air < 0.23) input.steer = 0
      if (tactic === 'align' && c.air < 0.5) {
        if (i % 6 === 0) {
          const k = t.sample(c.s + c.v * 0.17, 0, c.route).curvature
          const edge = sign(c.x) * Math.max(0, abs(c.x) - 3.5)
          const bend = clip((k * c.v * c.v * 0.125) / t.grip, 5.9)
          level = Math.round(clip((bend + edge - c.vx * 0.54) / 10) * 16) / 16
        }
        input.steer = level
      }
    }
    if (power === 'swap') {
      const ahead = gateTarget(race, c, t),
        rival = ahead || race.cars[c.gate - 1]
      if (ahead?.id !== target) {
        target = ahead?.id
        lockedAt = i
      }
      const gap = ahead && ahead.s - c.s + GATE.cast * (ahead.v - c.v)
      input.swap = !!ahead && i - lockedAt >= 15 && i % 4 === 0 && gap >= 8 && gap <= 28
      if (rival && (input.swap || c.gate)) {
        const dx = rival.x + rival.vx * 0.17 - c.x - c.vx * 0.18
        input.steer = clip(0.42 * dx + t.sample(c.s + 13, 0, c.route).curvature * 27)
        if (rival.s - c.s < 11 && rival.v < c.v) input.boost = false
        if (['pulse', 'bolt', 'hop'].includes(c.item)) input.use = false
      }
    }
    queue.push(input)
    return queue.length > delay ? queue.shift() : {}
  }
}

function run(track, plan, players, commands) {
  const race = createRace(players, track.id, 'sport', plan)
  const input = {}
  for (let i = 0; i < RACE_LIMIT / DT && race.cars.some(c => !c.finish); i++) {
    for (const [j, c] of race.cars.entries()) if (!c.finish) input[c.id] = commands[j](i, c, race)
    stepRace(race, input)
  }
  return race.cars.map(c => {
    assert(c.finish && c.stats.laps.length === lapsFor(track), 'Unfinished race')
    return {
      model: c.model,
      power: c.power,
      rank: c.rank,
      time: round(c.finish),
      laps: c.stats.laps.map(round)
    }
  })
}

// Rotate Skyhook through every grid slot, then move the body and opposing powers.
function room(trackIndex, rotation, grid, offset, mode, firstModel) {
  const track = tracks[trackIndex],
    seed = offset + rotation * GRID + grid
  const main = (grid * 5 + 3 * trackIndex + rotation) % GRID
  const commands = []
  const players = Array.from({ length: GRID }, (_, i) => {
    const slot = (GRID + i - main) % GRID
    // Visit all eight bodies once per grid, including on even rotations.
    const model = MODELS[(firstModel + rotation + 3 * slot + trackIndex) % MODELS.length]
    const power = slot
      ? powers[(7 * (rotation * GRID + grid) + slot + trackIndex * 5 + offset) % powers.length]
      : 'vault'
    let tactic = slot ? 'normal' : mode
    if (mode === 'rivals') tactic = slot ? 'items' : 'normal'
    commands.push(controls(track, seed * 377 + 18 * i, 2 + ((i + seed) % 4), power, tactic))
    return { id: 'A' + i, name: 'Driver' + i, model, power, chassis: 'street' }
  })
  const score = run(track, seed, players, commands)
  const laps = []
  for (let n = 1; n < lapsFor(track); n++) {
    const times = score
      .map((r, i) => ({ i, time: r.laps.slice(0, n).reduce((a, b) => a + b, 0) }))
      .sort((a, b) => a.time - b.time)
    const leader = times[0].i
    laps.push({ leader, gap: round(times[1].time - times[0].time), won: score[leader].rank === 1 })
  }
  return { mode, seed, track: track.id, main, score, laps }
}

function rooms() {
  // Give every body the Skyhook role on each circuit. Stress repeats the
  // second block with the same seats, cars, driver seeds and powers.
  const blocks = stress
    ? ['rivals', 'items', 'align', 'release'].map(mode => [981, 3, mode, 5])
    : [
        [431, 5, 'normal', 0],
        [981, 3, 'normal', 5]
      ]
  const results = []
  for (const [offset, n, mode, firstModel] of blocks)
    for (let j = 0; j < n; j++)
      for (let h = 0; h < GRID; h++)
        for (let k = 0; k < tracks.length; k++) {
          const result = room(k, j, h, offset, mode, firstModel)
          if (json) console.log(JSON.stringify(result))
          results.push(result)
        }
  if (json) return
  const groups = stress ? blocks.map(([, , m]) => m) : tracks.map(t => t.id)
  for (const label of [...groups, 'all']) {
    const selected = label === 'all' ? results : results.filter(r => r[stress ? 'mode' : 'track'] === label)
    const start = selected.map(r => r.laps.at(-1)),
      wide = start.filter(r => r.gap > 1),
      close = start.filter(r => r.gap <= 0.25)
    const leaders = selected[0].laps.map((_, j) => selected.filter(r => r.laps[j].won).length)
    console.log(label, {
      starts: selected.length,
      leadersWhoWon: leaders,
      overOneSecond: [wide.filter(r => r.won).length, wide.length],
      atMostQuarterSecond: [close.filter(r => r.won).length, close.length]
    })
  }
}

// Try fixed use cadences and a cue-based policy. Every case holds the wheel straight.
function visit(track, model, plan, policy) {
  const race = createRace([{ id: 'human', name: 'Alex', model, power: 'pursuit' }], track.id, 'tour', plan)
  const [car, ...bots] = race.cars
  let age = 0,
    noticed = 0
  function use(i) {
    if (policy === 'never') return false
    if (policy === 'hold') return true
    if (policy.startsWith('every')) return i % Number(policy.slice(5)) === 0
    if (policy.startsWith('offset')) return i % 80 === Number(policy.slice(6))
    if (!car.item) {
      age = noticed = 0
      return false
    }
    age++
    if (policy === 'quick') return age >= 20
    const ready = opportunity(car, race, track) || closestThreat(race, car)
    noticed = ready ? noticed + 1 : 0
    if (age < 18) return false
    if (lapsFor(track) * track.length - car.s < 180 || age >= 130) return true
    if (car.item === 'turbo') return !car.hit && car.turbo < 0.2
    if (car.item === 'hop') return !car.air && car.turbo < 0.6
    if (car.item === 'shield') return noticed > 12 || age >= 39
    return noticed > 12
  }
  for (let i = 0; i < RACE_LIMIT / DT && (!car.finish || !bots.some(c => c.finish)); i++)
    stepRace(race, car.finish ? {} : { human: { gas: true, drift: true, boost: true, use: use(i) } })
  const first = bots.filter(c => c.finish).sort((a, b) => a.finish - b.finish)[0]
  assert(car.finish && first, 'Missing finish')
  return {
    model,
    plan,
    policy,
    rank: car.rank,
    winner: car.rank === 1 ? car.name : first.name,
    time: round(car.finish),
    gap: round(car.finish - first.finish)
  }
}

if (tour) {
  const tests = [
    'offset0',
    'offset1',
    'offset79',
    'offset20',
    'every120',
    'every60',
    'every30',
    'every12',
    'cue',
    'quick',
    'never',
    'hold'
  ]
  const all = []
  for (const policy of tests) {
    const results = []
    for (let plan = 0; plan < 8; plan++)
      for (const model of ['estate', 'volt']) {
        const x = visit(TRACKS.lido, model, plan, policy)
        results.push(x)
        if (json) console.log(JSON.stringify(x))
      }
    all.push(...results)
    if (!json)
      console.log(policy, {
        wins: results.filter(x => x.rank === 1).length,
        bestGap: Math.min(...results.map(x => x.gap))
      })
  }
  if (!json)
    console.log('all', {
      starts: all.length,
      wins: all.filter(r => r.rank === 1).length,
      podiums: all.filter(r => r.rank <= 3).length
    })
} else rooms()
