import { createRace, DT, GRID, stepRace } from '../shared/sim.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS, trackFor } from '../shared/track.js'

// Race indices are stable throughout the championship. A save contains only
// order, timing and rank, never a finish packet, a name or an online ticket.
export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1]
export const SOLO_ID = 'local'
const circuits = Object.keys(TRACKS)

export function nextCircuit(track) {
  return TRACKS[circuits[(circuits.indexOf(track) + 1) % circuits.length]]
}

export function championship(first, difficulty) {
  const i = circuits.indexOf(trackFor(first).id)
  return { order: circuits.slice(i).concat(circuits.slice(0, i)), difficulty, rounds: [] }
}

export function readCup(raw, levels) {
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (!data || typeof data.difficulty !== 'string' || !Object.hasOwn(levels, data.difficulty)) return null
  if (!Array.isArray(data.order) || !Array.isArray(data.rounds)) return null
  const cup = championship(data.order[0], data.difficulty)
  // Keep the recorded round order for a shorter series already in progress.
  if ([3, 5].includes(data.order.length) && circuits.slice(0, data.order.length).includes(data.order[0])) {
    cup.order = cup.order.filter(id => circuits.indexOf(id) < data.order.length)
  }
  if (data.order.length !== cup.order.length || !data.order.every((id, i) => id === cup.order[i])) return null
  if (!data.rounds.length || data.rounds.length >= cup.order.length) return null
  for (const entries of data.rounds) {
    if (
      !Array.isArray(entries) ||
      entries.length !== GRID ||
      new Set(entries.map(s => s?.rank)).size !== GRID
    )
      return null
    const round = []
    for (const row of entries) {
      if (!Number.isInteger(row?.rank) || row.rank < 1 || row.rank > GRID) return null
      if (row.time !== null && (!Number.isFinite(row.time) || row.time <= 0 || row.time > 86400)) return null
      round.push({ rank: row.rank, time: row.time })
    }
    cup.rounds.push(round)
  }
  return cup
}

export function finishRound(cup, race) {
  if (!cup || race.track !== cup.order[cup.rounds.length]) return false
  if (!race.cars[0].finish && race.time < RACE_LIMIT - 1e-7) return false
  cup.rounds.push(race.cars.map(car => ({ rank: car.rank, time: car.finish })))
  return true
}

// Racing countback. Compare wins, then seconds, then thirds before using
// elapsed time. Last race order settles even a tie to the timing precision.
export function championshipOrder(cup) {
  const grid = Array.from({ length: GRID }, (_, slot) => {
    const results = cup.rounds.map(round => round[slot])
    const places = Array(GRID).fill(0)
    let points = 0,
      time = 0
    for (const result of results) {
      places[result.rank - 1]++
      if (result.time !== null) points += POINTS[result.rank - 1]
      time += result.time ?? 86400
    }
    return { slot, results, points, places, time }
  })
  return grid.sort((a, b) => {
    if (a.points !== b.points) return b.points - a.points
    for (let i = 0; i < GRID; i++) if (a.places[i] !== b.places[i]) return b.places[i] - a.places[i]
    return a.time - b.time || (a.results.at(-1)?.rank ?? 0) - (b.results.at(-1)?.rank ?? 0)
  })
}

export function soloRace(entry, difficulty, cup = null, capture, records, oneLap = false) {
  const circuit = cup ? cup.order[cup.rounds.length] : entry.track
  const race = createRace(
    [{ ...entry, id: SOLO_ID }],
    circuit,
    cup?.difficulty ?? difficulty,
    records?.[circuit]?.races
  )
  race.id = 'solo-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  if (oneLap && !cup) {
    race.oneLap = true
    for (const car of race.cars) car.oneLap = true
  }
  const me = race.cars[0]
  let ticks = -180,
    lights = 0,
    elapsed = 0,
    shot = false,
    shift = false,
    paused = false,
    settled = false,
    replayTime = 0,
    finishing
  const controls = { [SOLO_ID]: {} }
  // All cars keep racing in the official replay. Finish in small batches
  // during the camera shot or finish the remaining ticks on an explicit
  // skip or page exit. Neither path simulates past the six-minute limit.
  function resolve(limit, showShot) {
    if (settled || !me.finish) return
    finishing ??= structuredClone(race)
    const pending = () => finishing.time < RACE_LIMIT - 1e-7 && finishing.cars.some(c => !c.finish)
    for (let i = 0; i < limit && pending(); i++) {
      stepRace(finishing)
      capture?.(finishing)
    }
    if (showShot || pending()) return
    capture?.(finishing, true)
    for (let i = 0; i < race.cars.length; i++) Object.assign(race.cars[i], finishing.cars[i])
    finishRound(cup, race)
    settled = true
  }
  return {
    race,
    me,
    cup,
    difficulty: cup?.difficulty ?? difficulty,
    get ticks() {
      return ticks
    },
    // A cold software grid can show the first two lights while the
    // worker prepares the second picture. Never spend the last three
    // seconds or a single racing tick before the grid is ready.
    warmLights(seconds = 0) {
      if (paused || ticks > -180 || !Number.isFinite(seconds)) return
      lights = Math.min(2, lights + Math.min(0.25, Math.max(0, seconds)))
      ticks = -300 + Math.floor(lights / DT + 1e-9)
    },
    get paused() {
      return paused
    },
    get complete() {
      return settled
    },
    skipFinish() {
      resolve(Math.ceil(RACE_LIMIT / DT), false)
    },
    pause(value) {
      if (settled || me.finish) return
      paused = value
      if (value) shot = shift = false
    },
    swap() {
      if (!paused && ticks >= 0 && !me.finish) shift = true
    },
    fire() {
      if (!paused && ticks >= 0 && !me.finish) shot = true
    },
    // No prediction, socket or wall-clock deadline in single player. A tab
    // resuming after suspension cannot skip the start or simulate minutes of
    // unsupervised driving. A short item tap survives until the next tick.
    advance(seconds, input, renderTick, shown = 0) {
      if (paused || settled || !Number.isFinite(seconds) || seconds <= 0) return
      // Timer and paint callbacks both sample controls. Together they
      // may spend at most 200 ms beyond the latest pose sent for drawing.
      // Drop excess wall time. Never repay a stall with an unseen sprint.
      const budget = me.finish || renderTick == null
        ? Infinity
        : (Math.max(0, renderTick) + 12 - ticks) * DT - elapsed
      // The timer can run while the browser is still painting the grid.
      // Stop at the next light until the HUD shows it. In particular,
      // never move a car while the driver still sees a one.
      const next = shown > 0 ? ((1 - shown) * 60 - ticks) * DT - elapsed : Infinity
      const dt = Math.min(0.25, seconds, budget, next)
      if (dt <= 0) return
      elapsed += dt
      const control = controls[SOLO_ID]
      Object.assign(control, { gas: false, brake: false, boost: false, steer: 0, drift: false }, input)
      while (elapsed + 1e-10 >= DT) {
        elapsed -= DT
        if (ticks++ < 0) continue
        if (race.time >= RACE_LIMIT) break
        control.use = shot
        control.swap = shift
        shot = shift = false
        stepRace(race, controls)
        if (!finishing) capture?.(race, race.time >= RACE_LIMIT - 1e-7)
        // An unfinished heat scores zero points. Paused time and the
        // countdown never consume the driver's six minutes of track time.
        if (race.time >= RACE_LIMIT - 1e-7) {
          race.time = RACE_LIMIT
          if (!finishing) {
            // This may be a valid last-tick crossing. Leave any remaining
            // camera motion to the presentation layer at the deadline.
            finishRound(cup, race)
            settled = true
            return
          }
          break
        }
      }
      if (!me.finish) return
      replayTime += dt
      resolve(96, replayTime < 1.45 && race.time < RACE_LIMIT)
    }
  }
}

export function soloProfile(read, write, levels, isolate = () => {}) {
  const preferred = read('turbolido.level')
  let level = Object.hasOwn(levels, preferred) ? preferred : 'tour'
  const series = 'turbolido.series'
  let baseline = read(series)
  let saved = readCup(baseline, levels)
  const honours = {}
  function refreshTitles() {
    let raw
    try {
      raw = JSON.parse(read('turbolido.titles'))
    } catch {}
    for (const name of Object.keys(levels)) {
      const n = raw?.[name]
      honours[name] = Number.isSafeInteger(n) && n > 0 && n < 1e9 ? n : 0
    }
  }
  refreshTitles()
  function store(cup) {
    saved = cup
    baseline = cup ? JSON.stringify(cup) : ''
    write(series, baseline)
  }
  const settled = new WeakSet()
  return {
    get saved() {
      return saved
    },
    get level() {
      return level
    },
    honours,
    // Refresh in the paddock. A race that is already under way owns
    // its copy of the series until its final points have been scored.
    refresh() {
      refreshTitles()
      const current = read(series)
      if (current === baseline) return false
      const before = saved
      baseline = current
      saved = readCup(current, levels)
      return !!(saved || before)
    },
    choose(key) {
      if (!Object.hasOwn(levels, key)) return
      level = key
      write('turbolido.level', key)
    },
    replace(first) {
      store(null)
      return championship(first, level)
    },
    save(session) {
      if (!session.cup || !session.complete || settled.has(session)) return
      settled.add(session)
      const cup = session.cup
      // An older tab must not retire a different series, replace a newer
      // round, or win a second title by replaying the same final heat.
      if (read(series) !== baseline) isolate()
      if (cup.rounds.length < cup.order.length) return store(cup)
      store(null)
      if (championshipOrder(cup)[0].slot === 0) {
        honours[cup.difficulty]++
        write('turbolido.titles', JSON.stringify(honours))
      }
    }
  }
}
