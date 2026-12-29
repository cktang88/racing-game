import { RACE_LIMIT } from '../shared/tuning.js'

// Main-road timing lines, clear of forks. Each comparison covers the
// same section on consecutive laps, even if the driver changed routes.
const lines = {
  vale: [1370, 2690], spire: [1430, 2810], delta: [1840, 3680],
  lido: [930, 1680],
  caldera: [860, 1665],
  nami: [795, 1970]
}

// A leader knows when they passed second place's current station. Store
// one sample per 50 ms of race time, bounded at 58 KB for a six-minute
// race. Looking up the same progress avoids guessing from either speed.
export function leaderClock() {
  const times = new Float32Array(20 * RACE_LIMIT + 1)
  const progress = new Float32Array(times.length)
  let count, track, last, previous, guard, split, far, refreshed, interval, rival

  function reset() {
    count = 0
    last = previous = guard = split = track = undefined
    far = false
    interval = rival = undefined
  }
  reset()

  function crossed(s) {
    if (!count || s < progress[0] || s > progress[count - 1]) return
    let a = 0,
      b = count - 1
    while (a + 1 < b) {
      const mid = (a + b) >> 1
      if (progress[mid] < s) a = mid
      else b = mid
    }
    if (progress[a] === s) return times[a]
    return times[a] + ((times[b] - times[a]) * (s - progress[a])) / (progress[b] - progress[a])
  }

  function sample(time, s, course, gate = 0) {
    const dt = time - last
    // Restart on a seek, a lost stretch of road or a Shiftgate transfer.
    // A held or repeated packet cannot move the local clock.
    if (time === last && track === course) return
    if (
      count === times.length ||
      course !== track ||
      dt < 0 ||
      dt > 0.3 ||
      gate > guard ||
      s < previous ||
      s - previous > 170 * dt + 3
    )
      reset()
    track = course
    guard = gate
    const lap = Math.floor(s / track.length)
    const marks = lines[track.id]
    const start = lap * track.length
    if (count && marks && lap >= 1) {
      const second = s >= start + marks[1]
      const end = start + marks[second ? 1 : 0]
      // Lap one includes the launch. Only its second sector is comparable.
      if ((lap > 1 || second) && s >= end && previous < end) {
        const from = start + (second ? marks[0] : 0)
        const then = crossed(from - track.length)
        if (then != null) {
          const at = last + ((end - previous) * dt) / (s - previous)
          const delta = at - crossed(from) - (crossed(end - track.length) - then)
          split = { at, lap, sector: second ? 2 : 1, delta }
        }
      }
    }
    if (!count || Math.floor(time * 20) !== Math.floor(last * 20)) {
      times[count] = time
      progress[count++] = s
    }
    last = time
    previous = s
  }

  function lead(s, id) {
    far = previous - s > (far && rival === id ? 100 : 150)
    if (!far) {
      interval = undefined
      return
    }
    // Let the eye settle between updates. A new P2 gets its own reading.
    if (id !== rival || interval == null || last - refreshed >= 0.24) {
      const at = crossed(s)
      interval = at == null ? undefined : last - at
      refreshed = last
      rival = id
    }
    return interval
  }

  function sector(race, me, clear) {
    if (
      split &&
      (!clear ||
        last - split.at >= 2.2 ||
        race.cars.some(c => c !== me && c.finish == null && Math.abs(track.gap(c.s - me.s)) < 42))
    )
      split = undefined
    return split
  }

  return { reset, sample, lead, sector }
}
