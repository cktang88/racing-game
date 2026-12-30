import { lapsFor } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'

export function raceTime(seconds, precision = 3) {
  if (!Number.isFinite(seconds) || seconds < 0) return 'DNF'
  const unit = 10 ** precision
  const ticks = Math.round(seconds * unit)
  const minutes = Math.floor(ticks / (60 * unit))
  const rest = ticks % (60 * unit)
  return minutes + ':' + (rest / unit).toFixed(precision).padStart(precision + 3, '0')
}

const count = n => (Number.isSafeInteger(n) && n > 0 ? Math.min(n, 1e8) : 0)
const clock = n => (Number.isFinite(n) && n > 0 && n <= 86400 ? n : null)
const faster = (a, b) => (a && b ? Math.min(a, b) : a || b)

// Local records have no influence on the network simulation. Validate
// stored data so a corrupt or older save never prevents startup.
export function readRecords(raw) {
  let entries
  try {
    entries = JSON.parse(raw)
  } catch {}
  const records = {}
  for (const track of Object.keys(TRACKS)) {
    const r = entries?.[track]
    // A new route or distance invalidates time trials. Preserve wins,
    // podiums and passes won on earlier configurations of this circuit.
    const layout = TRACKS[track].length + 'x' + lapsFor(track)
    const current = r?.layout === layout
    records[track] = {
      layout,
      best: current ? clock(r.best) : null,
      lap: current ? clock(r.lap) : null,
      races: count(r?.races),
      wins: count(r?.wins),
      podiums: count(r?.podiums),
      passes: count(r?.passes),
      last: typeof r?.last === 'string' ? r.last.slice(0, 64) : null,
      improved: current && r.improved === true
    }
    if (current && clock(r.sprintBest)) records[track].sprintBest = r.sprintBest
  }
  return records
}

// Preserve full precision for scoring. Award the displayed improvement
// only when the new clock is visibly faster at millisecond precision.
export function beatsClock(finish, best) {
  return finish > 0 && best > 0 && Math.round(finish * 1000) < Math.round(best * 1000)
}

export function raceBest(record, event) {
  return event.oneLap ? record.sprintBest ?? null : record.best
}

// A closing packet may be replayed after a connection handoff.
export function recordResult(records, race, driver) {
  const record = records[race.track]
  if (!race.id || !record || driver.assisted || record.last === race.id) return false
  record.last = race.id
  record.races++
  record.passes += count(driver.stats?.passes)
  const finish = clock(driver.finish)
  const best = raceBest(record, race)
  record.improved = !!(finish && (!best || beatsClock(finish, best)))
  if (finish) {
    if (race.oneLap) record.sprintBest = faster(best, finish)
    else record.best = faster(best, finish)
    if (driver.rank === 1) record.wins++
    if (driver.rank <= 3) record.podiums++
  }
  if (!race.oneLap) {
    for (const lap of driver.stats?.laps ?? []) record.lap = faster(record.lap, clock(lap))
  }
  return true
}

// The server can repeat a receipt on seat recovery, even after the host
// moved on. A second tab may have written a different race between the
// receipt and the results. Reread all three circuits before scoring and
// remember recent IDs in this session as well as the latest ID on disk.
export function timingLog(read, write) {
  const key = 'turbolido.records'
  const recent = new Set()
  const load = () => readRecords(read(key))
  return {
    read: load,
    score(heat, car) {
      if (!heat.id || !Object.hasOwn(TRACKS, heat.track) || recent.has(heat.id)) return
      if (recent.size >= 32) recent.delete(recent.values().next().value)
      recent.add(heat.id)
      const records = load()
      const row = records[heat.track]
      const previous = raceBest(row, heat)
      if (recordResult(records, heat, car)) write(key, JSON.stringify(records))
      else if (car.assisted) row.improved = false
      return { records, previous }
    }
  }
}
