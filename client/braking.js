import { CARS } from '../shared/models.js'
import { FORK_X } from '../shared/track.js'
import { cornerLimit } from '../shared/vehicle.js'

// Main-road apex stations selected for an unobstructed outside rail. The
// light can also cue the second half of an S or a bend on a narrow bridge.
const approaches = {
  vale: [638, 740, 1110.5, 1204, 1309.5, 1400, 1581, 1674.5, 1776, 2313.5, 2700.5, 2874.5, 2945.5, 3210.5, 3276.5, 3706],
  spire: [1816, 1896, 2289, 2773.5, 2914.5, 2989, 3071.5, 3152, 3433.5, 3505.5, 3860.5, 3950.5],
  delta: [381, 641.5, 751, 872, 1647.5, 1825.5, 2410.5, 3026, 3267.5, 3901, 4014, 4251.5, 4378, 4696, 4816.5, 4956, 5933.5],
  lido: [714.5, 1032.5, 1681, 1901.5, 2262.5, 2345.5, 2413.5, 2640],
  caldera: [864.5, 1144, 2027.5, 2322, 2407],
  nami: [460.5, 577.5, 988, 1041, 1391, 1656.5, 2393, 2608, 2677]
}
const cache = new WeakMap()
function plan(track) {
  if (cache.has(track)) return cache.get(track)
  const zone = (s, k) => ({ s, side: Math.sign(k), bend: Math.abs(k) })
  const boards = (approaches[track.id] || []).map(s => zone(s, track.bend(s)))
  const cuts = []
  let primary = boards
  // Keep physical boards off forks and sightlines across the viaduct.
  // The dashboard still warns at the exposed sweepers on a fast run.
  const extra = track.id === 'delta'
    ? [515.5, 804, 1005.5, 1138, 1263.5, 1505, 1743, 2352, 2526, 2656.5, 2783.5, 2905, 3152.5, 3528.5,
       3652.5, 3771.5, 4126.5, 4517.5, 5084, 5207.5, 5307.5, 5425.5, 5798, 6029.5]
    : track.id === 'nami' ? [517.5, 628] : []
  if (extra.length) primary = boards.concat(extra.map(s => zone(s, track.bend(s)))).sort((a, b) => a.s - b.s)
  for (const cut of track.cuts) {
    const turns = []
    let distance = 0
    const path = new Float32Array((cut.end - cut.start) * 2 + 1)
    for (let i = 1; i < path.length; i++) {
      const s = cut.start + i / 2
      const p = cut.point(s)
      distance += p.rate * 0.5
      path[i] = distance
      const k = Math.abs(p.curvature)
      if (k < (track.cornerGrip ? 0.014 : 0.025) || s > cut.end - 4 || s < cut.start + 4) continue
      if (k > Math.abs(cut.point(s - 0.5).curvature) && k >= Math.abs(cut.point(s + 0.5).curvature))
        turns.push({ ...zone(s, p.curvature), distance })
    }
    cuts[cut.route - 1] = { turns, path }
  }
  const result = { boards, primary, cuts }
  cache.set(track, result)
  return result
}
export const brakingZones = track => plan(track).boards

// The sign of the result indicates the direction of the turn. Magnitude 1
// is an amber approach, 2 a red braking point. Measure the available road
// in actual metres, even on shortcuts where stations advance more quickly.
function forecast(track, car, memory) {
  if (car.finish != null || car.air || car.lift || car.v < 30) return 0
  const setup = CARS[car.model] ?? CARS.pack
  const here = track.local(car.s)
  const { primary, cuts } = plan(track)
  let at = here,
    turns = primary,
    route = 0,
    merge = 0
  if (!car.route && Math.abs(car.x) > FORK_X) {
    // A bridge apex can arrive within one reaction time of the split.
    // Only follow its markings if the driver has chosen the outer lane.
    for (const cut of track.cuts) {
      const approach = cut.start - here
      if (approach <= 0 || approach > 46) continue
      const projected = car.x + (car.vx || 0) * Math.min(0.35, approach / car.v)
      if (Math.min(cut.side * car.x, cut.side * projected) < FORK_X + 1.05) break
      const bends = cuts[cut.route - 1].turns
      if (!bends.length || bends[0].distance > 44) return 0
      turns = bends
      route = cut.route
      at = -approach
      break
    }
  } else if (car.route) {
    const cut = track.cuts[car.route - 1]
    if (!cut || here < cut.start || here >= cut.end) return 0
    const { turns: bends, path } = cuts[car.route - 1],
      i = (here - cut.start) * 2
    const prev = Math.floor(i)
    const offset = path[prev] + (path[prev + 1] - path[prev]) * (i - prev)
    if (bends.length && bends.at(-1).distance - offset > 1.5) {
      at = offset
      turns = bends
      route = car.route
    } else {
      merge = cut.end
      at = merge - (path.at(-1) - offset)
    }
  }
  for (const zone of turns) {
    if (zone.s < merge) continue
    const d = (zone.distance ?? zone.s) - at
    if (d < 1.5) continue
    if (d > 92) return 0
    const settled = car.drifting && zone.side * car.steer > 0 ? Math.min(1, car.driftTime * 5) : 0
    const limit = (cornerLimit(track, setup, route) * (1 + 0.19 * settled)) / zone.bend
    const margin = car.v * car.v - limit
    // A driver just inside the window can modulate the throttle. Do not
    // toggle the light on alternating frames at a grip threshold.
    const seen = memory.zone === zone && memory.level
    if (!seen && d < car.v * 0.17) return 0
    if (margin < Math.max(420, limit * 0.22) * (seen ? 0.7 : 1)) return 0
    // Subtract v² - u² over twice the braking deceleration, leaving
    // 0.27 seconds of reaction time after the amber preview.
    const distance = margin / (2 * setup.brake)
    const time = (d - distance) / car.v
    const urgent = seen && Math.abs(memory.level) === 2
    memory.zone = zone
    return time < (urgent ? 0.32 : 0.27) ? zone.side * 2 : time < (seen ? 0.7 : 0.65) ? zone.side : 0
  }
  return 0
}

// One state per instrument. Never carry hysteresis into a different
// spectator, a replay seek or the start of a fresh race.
export function brakeIndicator() {
  const memory = {}
  function reset() {
    memory.zone = null
    memory.level = 0
  }
  function update(track, car, time) {
    if (memory.id !== car.id || time < memory.time || time - memory.time > 0.25) reset()
    memory.id = car.id
    memory.time = time
    memory.level = forecast(track, car, memory)
    return memory.level
  }
  return { update, reset }
}
