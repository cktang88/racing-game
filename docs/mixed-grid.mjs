// A full-throttle newcomer against an inside-line keyboard driver, then
// the same steering policy in a full grid. All drivers have factory builds.
// Run with node docs/mixed-grid.mjs. Set GRID=8 to run the full field.
import { createRace, DT, MODELS, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'

const trace = process.argv.includes('--trace')
const full = !trace && process.env.GRID === '8'
const profiles = full
  ? ['first', 'panic', 'mobile', 'novice', 'timid', 'drift', 'keys', 'pad']
  : ['mobile', 'keys']
const seeds = full ? [4] : [4, 7]
const policies = full
  ? ['timed', 'both', 'bursts', 'push']
  : ['timed', 'launch', 'boost', 'drift', 'both', 'bursts', 'alternate']
const expert = name => name === 'keys' || name === 'pad'
const percent = (count, ticks) => (Math.round(100 * (count / ticks) * 100) / 100).toFixed(2)

function driver(name, seed, policy, track) {
  const panic = name === 'panic'
  const regular = name === 'drift' || name === 'novice'
  let state = (seed * 35353) >>> 0
  function random() {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
  let steer = 0,
    next = 0,
    stop = 0,
    recover = 0
  return (tick, car) => {
    const k = track.sample(car.s + 14, 0, car.route).curvature
    if (expert(name)) {
      if (tick % 10 === 0) {
        const line = Math.max(-4, Math.min(4, 315 * k))
        const aim = k * 32 + 0.3 * (line - car.x)
        steer = name === 'keys' ? (Math.abs(aim) > 0.28 ? Math.sign(aim) : 0) : aim
      }
      return { steer, gas: true, boost: true, drift: true, use: tick % 50 === 0 }
    }
    if (regular && tick % 24 === 0) {
      steer = Math.abs(car.x) > 3 ? -Math.sign(car.x) : Math.abs(k) > 0.011 ? Math.sign(k) : 0
    }
    if (!regular && tick >= next) {
      next = tick + (panic ? 35 : 26) + Math.floor((panic ? 20 : 15) * random())
      const correct = Math.abs(car.x) > (panic ? 5.8 : 4.8)
      steer = correct ? -Math.sign(car.x) : Math.abs(k) > 0.006 ? Math.sign(k) : 0
      const error = random()
      if (error < (panic ? 0.17 : 0.085)) steer = random() < 0.5 ? 1 : -1
      if (error > 0.92) steer = 0
      if (name === 'timid' && Math.abs(k) > 0.016 && tick >= recover) {
        stop = tick + Math.round(18 + 9 * random())
        recover = tick + 180
      }
    }
    let boost = regular ? tick % 330 < 60 : tick > 90 && (tick - 90) % 380 < 48
    if (policy === 'launch' && tick < 110) boost = true
    if (policy === 'boost' || policy === 'both' || policy === 'push') boost = true
    if (policy === 'bursts') boost = tick % 210 < 165
    if (policy === 'alternate') boost = !steer
    const drift =
      policy === 'alternate'
        ? !!steer
        : name === 'drift' || ['drift', 'both', 'bursts', 'push'].includes(policy)
    const gas = name === 'mobile' || name === 'drift' || policy === 'push'
    return { steer, gas, brake: tick < stop, boost, drift, use: tick % (regular ? 90 : 145) === 0 }
  }
}

function run(track, model, seed, rotation, policy) {
  const pilots = profiles.map((name, i) => ({ id: 'player' + i, name, model, power: model }))
  const race = createRace(pilots, track.id, 'sport')
  const people = race.cars.slice(0, pilots.length)
  const slots = people.map(({ x, s, rank }) => ({ x, s, rank }))
  const sessions = people.map((car, i) => {
    const slot = (i + people.length - rotation) % people.length
    Object.assign(car, slots[slot])
    return {
      car,
      slot,
      drive: driver(car.name, seed, policy, track),
      ticks: 0,
      near: 0,
      close: 0,
      side: 0,
      lap1: null,
      hits: 0,
      walls: 0,
      hard: 0,
      done: false
    }
  })
  const commands = {}
  for (let tick = 0; people.some(car => !car.finish); tick++) {
    if (tick >= 140 / DT) throw Error('No finish')
    for (const { drive, car } of sessions) {
      if (!car.finish) commands[car.id] = drive(tick, car)
    }
    stepRace(race, commands)
    if (trace) {
      printTrace(policy, tick, race, people)
      continue
    }
    for (const row of sessions) {
      const { car } = row
      if (row.done) continue
      row.done = car.finish !== null
      row.ticks++
      if (car.stats.laps.length) row.lap1 ??= car.stats.passes
      const close = other =>
        other !== car && !other.finish && other.route === car.route && Math.abs(other.s - car.s) <= 25
      if (race.cars.some(close)) row.near++
      const rivals = people.filter(other => expert(other.name) && close(other))
      if (rivals.length) row.close++
      // Give the grid three seconds to disperse. Count only overlapping
      // lengths on the same road while the cars can actually interact.
      if (
        tick >= 180 &&
        !row.done &&
        !car.phase &&
        car.v >= 15 &&
        rivals.some(
          other =>
            !other.phase &&
            other.v >= 15 &&
            Math.abs(other.s - car.s) < 2.225 &&
            Math.abs(other.x - car.x) <= 5.2 &&
            Math.abs(other.lift - car.lift) < 1.17
        )
      ) {
        row.side++
      }
      for (let i = race.events.length - 1; i >= 0; i--) {
        const e = race.events[i]
        if (e.time !== race.time) break
        if (e.car !== car.id || e.type !== 'impact') continue
        if (e.strength >= 0.6) row.hard++
        if (e.source === 'car') row.hits++
        if (e.source === 'rail') row.walls++
      }
    }
  }
  if (trace) return
  const first = Math.min(...race.cars.map(car => car.finish ?? Infinity))
  for (const row of sessions) {
    const { car, ticks, slot } = row
    const result = [
      policy,
      track.id,
      model,
      seed,
      rotation,
      slot,
      car.name,
      car.rank,
      car.finish.toFixed(4),
      (car.finish - first).toFixed(4),
      percent(row.near, ticks),
      percent(row.close, ticks),
      car.stats.passes - row.lap1,
      row.hits,
      row.walls,
      row.hard,
      (row.side * DT).toFixed(3)
    ]
    if (summary) {
      if (!expert(car.name)) {
        const pair = people[1]
        const margin = full ? car.finish - first : Math.abs(car.finish - pair.finish)
        totals.push({
          gap: margin,
          close: (100 * row.close) / ticks,
          side: row.side * DT,
          lap2: Number(car.stats.passes > row.lap1),
          win: Number(car.rank === 1)
        })
      }
    } else console.log(result.join('\t'))
  }
}

// Emit the two exact Caldera runs in the chart. Finish stamps use
// the interpolated line crossing. Events are tagged with the tick end.
function printTrace(policy, tick, race, [a, b]) {
  const events = race.events
    .filter(e => e.time === race.time && (e.car === a.id || e.car === b.id))
    .map(e => e.car.slice(-1) + '-' + e.type + '-' + [e.item, e.source, e.attacker].filter(Boolean).join('-'))
  console.log(
    [
      policy,
      tick + 1,
      race.time,
      a.s,
      b.s,
      a.x,
      b.x,
      a.lift,
      b.lift,
      a.route,
      b.route,
      a.phase,
      b.phase,
      a.rank,
      b.rank,
      a.finish ?? '',
      b.finish ?? '',
      a.boost,
      a.driftTime,
      a.v,
      b.v,
      events.join(',')
    ].join('\t')
  )
}

const summary = process.argv.includes('--summary')
const totals = []
if (trace) {
  console.log(
    'policy\ttick\tsec\ts1\ts2\tx1\tx2\ty1\ty2\troute1\troute2\tphase1\tphase2\trank1\trank2\tfinish1\tfinish2\tboost\tdrift\tv1\tv2\tevents'
  )
  for (const policy of ['timed', 'both']) run(TRACKS.caldera, 'pack', 4, 0, policy)
} else if (summary) {
  const title = full ? 'to winner' : 'between pair'
  const columns = ['policy', 'starts', 'gap (s) ' + title, 'near expert %', 'side (s)']
  columns.push('starts with lap 2 pass', 'wins')
  console.log(columns.join('\t'))
} else {
  console.log(
    'policy\ttrack\tmodel\tseed\trotation\tslot\tstyle\trank\tsec\tloss\tnear%\texpert%\tlap2\tcars\twalls\thard\tsideSeconds'
  )
}
for (const policy of trace ? [] : policies) {
  totals.length = 0
  for (const track of Object.values(TRACKS)) {
    for (const model of MODELS) {
      for (const seed of seeds) {
        for (let r = 0; r < profiles.length; r++) run(track, model, seed, r, policy)
      }
    }
  }
  if (summary) {
    const sum = key => totals.reduce((s, r) => s + r[key], 0)
    const mean = (key, n = 2) => (sum(key) / totals.length).toFixed(n)
    const values = [policy, totals.length, mean('gap', full ? 2 : 3), mean('close'), mean('side')]
    console.log([...values, sum('lap2'), sum('win')].join('\t'))
  }
}
