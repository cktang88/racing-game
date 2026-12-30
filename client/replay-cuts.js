import { ITEMS } from '../shared/items.js'
import { POWERS } from '../shared/powers.js'

// One tap steps back to the approach. Another tap while on approach must
// advance to the next sequence instead of restarting the same incident.
export const approach = 2.6
export function nextCut(cuts, time, step, selected) {
  if (!cuts.length) return null
  const i = cuts.indexOf(selected)
  if (i >= 0 && time >= selected.time - approach - 0.01 && time <= selected.time + 1)
    return cuts[(i + step + cuts.length) % cuts.length]
  if (step > 0) return cuts.find(c => c.time > time + 0.05) ?? cuts[0]
  return cuts.findLast(c => c.time < time - 0.05) ?? cuts.at(-1)
}

// Prefer the highlight explicitly chosen by the viewer for the whole
// run-up, even if another pass happens in those same 2.6 seconds.
export function liveCut(cuts, time, selected) {
  if (selected && time >= selected.time - approach - 0.01 && time <= selected.time + 2.35) return selected
  const previous = cuts.findLast(e => e.time <= time + 0.035)
  if (previous && time - previous.time < 2.35) return previous
  const next = cuts.find(e => e.time > time + 0.035)
  return next && next.time - time <= approach + 0.05 ? next : null
}

export function replayCuts(film, id, pinned, showCourse = true) {
  const cuts = [],
    laps = []
  const cars = film.race.cars
  const car = cars.find(c => c.id === id)
  const driver = who => cars.find(c => c.id === who)?.name ?? 'Rival'
  const item = name => (name === 'swap' ? 'Shiftgate' : (ITEMS[name]?.name ?? 'Hit'))
  let gate
  for (const e of film.events) {
    const mine = e.car === id
    let text,
      weight = 0,
      other
    if (e.type === 'lap' && mine) {
      laps.push(e)
      continue
    }
    if (e.type === 'gateCross' && (mine || e.target === id)) {
      gate = e
      other = mine ? e.target : e.car
      text = 'Shiftgate · ' + driver(other)
      weight = 10
    } else if (e.type === 'pass' && (mine || e.target === id)) {
      if (gate && gate.car === e.car && gate.target === e.target && e.time - gate.time < 0.12) continue
      other = mine ? e.target : e.car
      text = (mine ? (e.rank === 1 ? 'Took the lead · ' : 'Passed ') : 'Passed by ') + driver(other)
      weight = e.rank === 1 ? 9 : 7
    } else if (e.type === 'finish' && mine) {
      text = 'Finish line'
      weight = 11
    } else if (e.type === 'hit' && (mine || e.attacker === id)) {
      other = mine ? e.attacker : e.car
      text = item(e.item) + (mine ? ' from ' : ' hit ') + driver(other)
      weight = 6
    } else if (!mine && e.type === 'block' && e.attacker === id) {
      text = driver(e.car) + ' blocked ' + item(e.item)
      other = e.car
      weight = 6
    } else if (!mine && e.type === 'impact' && e === pinned && e.other === id) {
      text = 'Contact · ' + driver(e.car)
      other = e.car
      weight = 4
    } else if (mine) {
      if (e.type === 'impact' && e.strength >= 0.5) {
        text = e.other ? 'Contact · ' + driver(e.other) : 'Impact'
        other = e.other
        weight = 4
      } else if (e.type === 'block') {
        text = item(e.item) + ' blocked'
        other = e.attacker
        weight = 6
      } else if (e.type === 'power') {
        text = POWERS[car.power].name
        weight = 2
      } else if (e.type === 'jump') {
        text = 'Air boost'
        weight = 3
      } else if (e.type === 'split') {
        text = 'Shortcut'
        weight = 2
      } else if (e.type === 'use') {
        text = item(e.item)
        weight = 1
      }
    }
    if (!text) continue
    const mark = { source: e, type: e.type, time: e.time, text, other, weight }
    const previous = cuts.at(-1)
    // Coalesce an item, hit and pass at one corner, keeping the pass.
    if (
      previous &&
      previous.source !== pinned &&
      e !== pinned &&
      e.time - previous.time < (Math.min(weight, previous.weight) >= 7 ? 0.36 : 2.8)
    ) {
      if (weight > previous.weight) cuts[cuts.length - 1] = mark
    } else cuts.push(mark)
  }
  // Private scenery is separate from the race log. Keep a nearby pass
  // selectable, even when it falls on the same frame as the show.
  if (showCourse && film.course?.marks.length) {
    for (const e of film.course.marks) {
      if (e.car !== id || e.time < film.start || e.time > film.end) continue
      if (film.gaps.some(g => e.time > g.from && e.time < g.to)) continue
      cuts.push({ source: e, type: 'course', time: e.time, text: e.text, weight: 0 })
    }
    cuts.sort((a, b) => a.time - b.time)
  }
  return { cuts, laps }
}

// Leave the finish in shot for the run-out, then watch the first driver
// still racing. The viewer's chosen driver stays pinned when rewinding.
const runOut = 1.75
export function replayDriver(field, choice, time) {
  if (choice.finish == null || time - choice.finish < runOut) return choice
  let leader, last
  for (const car of field) {
    if (car.finish == null) {
      if (!leader || car.rank < leader.rank) leader = car
    } else if (!last || car.finish > last.finish) last = car
  }
  return leader ?? last
}

export function driverStep(field, current, time, step) {
  let i = field.indexOf(current)
  do {
    i = (i + step + field.length) % field.length
    const car = field[i]
    if (car === current || replayDriver(field, car, time) === car) return car
  } while (true)
}

export function drivingState(c) {
  if (c.finish != null) return 'Finished'
  if (c.hit) return 'Hit'
  if (c.crash) return 'Impact'
  if (c.gate) return 'Shiftgate'
  if (c.air) return 'Airborne'
  if (c.braking) return 'Braking'
  if (c.phase) return 'Phase'
  if (c.boosting) return c.manualBurn ? 'Boost' : 'Turbo'
  if (c.drifting) return 'Drift'
  if (c.drafting) return 'Slipstream'
  if (c.muddy) return 'Loose surface'
  if (c.route) return 'Shortcut'
  if (c.shield) return 'Shield'
  return c.lifting ? 'Cruising' : 'Throttle'
}
