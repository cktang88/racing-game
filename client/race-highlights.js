import { LAPS } from '../shared/tuning.js'
import { raceTime } from './records.js'

// Report one concrete moment, including for drivers outside the top three.
// Use official times with the same millisecond precision as the results.
const gap = (a, b) => {
  const ms = Math.round(a * 1000) - Math.round(b * 1000)
  return ms > 0 ? (ms / 1000).toFixed(3) + ' s' : null
}

export function winningMargin(me, cars) {
  if (me.rank !== 1 || me.finish == null) return null
  const runner = cars.find(c => c.rank === 2)
  // Photo finishes and very close calls already own the highlight.
  return runner?.finish != null && runner.finish - me.finish > 1 ? gap(runner.finish, me.finish) : null
}

export function raceHighlight(me, cars, record, length, laps = LAPS) {
  if (me.assisted) return 'AI relay · No personal record'
  const { finish, rank, stats } = me
  if (finish == null) {
    const left = Math.ceil(Math.max(0, laps * length - me.s))
    return left ? left + ' m to the finish' : 'Race time expired'
  }
  const runner = cars.find(c => c.rank === 2)
  const next = cars.find(c => c.rank === rank - 1)
  if (rank === 1 && runner?.finish != null) {
    const margin = gap(runner.finish, finish)
    if (!margin) return 'Photo finish'
    if (runner.finish - finish <= 1) return 'Won by ' + margin
  }
  if (next?.finish != null && finish - next.finish <= 1) {
    const margin = gap(finish, next.finish)
    if (!margin) return 'Photo finish'
    return margin + (rank === 2 ? ' off the win' : rank === 4 ? ' off the podium' : ' from P' + next.rank)
  }

  const others = cars.filter(c => c !== me)
  const lap = Math.min(...stats.laps)
  const field = others.flatMap(c => c.stats.laps)
  if (field.length && gap(Math.min(...field), lap)) return 'Fastest lap · ' + raceTime(lap)
  if (record.improved && record.races > 1) return 'New personal best'
  for (const key of ['passes', 'drifts', 'hits', 'cuts', 'jumps', 'blocks']) {
    const n = stats[key]
    if (n > 0 && others.length && others.every(c => c.stats[key] < n))
      return 'Most ' + (key === 'cuts' ? 'shortcuts' : key) + ' · ' + n
  }
  const first = stats.laps[0]
  if (first - lap >= 0.1) return 'Lap ' + (stats.laps.indexOf(lap) + 1) + ' · ' + gap(first, lap) + ' quicker'
  // If the next finisher was well clear, highlight the driver's own run.
  // Count real events without implying a record or an outright win.
  const actions = [
    ['passes', stats.passes],
    ['blocks', stats.blocks],
    ['drifts', stats.drifts],
    ['hits', stats.hits],
    ['shortcuts', stats.cuts],
    ['jumps', stats.jumps]
  ]
    .filter(([, count]) => count >= 2)
    .slice(0, 2)
    .map(([label, count]) => count + ' ' + label)
  if (actions.length) return actions.join(' · ')
  return Number.isFinite(lap) ? 'Best lap · ' + raceTime(lap) : 'Race complete'
}
