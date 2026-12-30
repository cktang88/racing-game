import { valePickups, valeProps } from './vale.js'
import { spirePickups, spireProps } from './spire.js'
import { deltaPickups, deltaProps } from './delta.js'
// Shared layout for the renderer, driver prediction, AI and the authority.
import { CUT_CENTER, CUT_WIDTH, FORK_X, trackFor } from './track.js'
import { CAR_WIDTH, EDGE, resolveObstacle, resolveRail } from './contacts.js'
import { inCooldown } from './cooldowns.js'

// Each approach offers three visible choices before a racing decision.
// Keep rows clear of landings and the narrow part of either fork.
export const pickupRows = {
  vale: valePickups, spire: spirePickups, delta: deltaPickups,
  lido: [108, 439, 787, 1037, 1336, 1710, 2168, 2596],
  caldera: [94, 476, 859, 1258, 1687, 1923, 2306, 2669],
  nami: [55, 274, 650, 996, 1272, 1844, 2112, 2650]
}

const sizes = { cone: [0.35, 0.84], barrel: [0.53, 1.1], tire: [1.12, 1.45], break: [1.21, 1.1] }
const props = {
  vale: valeProps, spire: spireProps, delta: deltaProps,
  lido: [
    ['cone', 146, -7.45],
    ['cone', 151, -6.7],
    ['cone', 156, -5.95],
    ['tire', 177, 7.45],
    ['break', 330, -1.48, 1],
    ['barrel', 481, 6.2],
    ['barrel', 488, 6.85],
    ['tire', 621, 7.45],
    ['cone', 732, 7.1],
    ['cone', 737, 6.1],
    ['cone', 742, 5.1],
    ['break', 919, 6.15],
    ['tire', 984, -7.45],
    ['cone', 1135, 1.8, 2],
    ['cone', 1143, 1.2, 2],
    ['barrel', 1375, 6.42],
    ['tire', 1390, -7.45],
    ['cone', 1558, -7.6],
    ['cone', 1564, -7.1],
    ['tire', 1674, 7.4],
    ['barrel', 1794, 6.7],
    ['barrel', 1801, 6.15],
    ['break', 2050, 1.9, 3],
    ['cone', 2248, -7.1],
    ['cone', 2254, -6.2],
    ['tire', 2390, 7.45],
    ['barrel', 2465, 7.55],
    ['break', 2625, 5.4],
    ['cone', 2750, -6.7]
  ],
  caldera: [
    ['cone', 45, 7.3],
    ['cone', 51, 6.8],
    ['barrel', 206, -7.55],
    ['tire', 272, -7.45],
    ['break', 345, 1.6, 1],
    ['barrel', 411, -6.7],
    ['tire', 581, -7.45],
    ['barrel', 701, -7.4],
    ['cone', 787, 7.3],
    ['cone', 794, 6.8],
    ['cone', 801, 6.3],
    ['break', 922, 5.2],
    ['tire', 1010, 7.45],
    ['cone', 1116, -1.9, 2],
    ['cone', 1122, -1.45, 2],
    ['barrel', 1194, 7.75],
    ['tire', 1362, 7.45],
    ['break', 1482, 5.4],
    ['barrel', 1510, 6.9],
    ['barrel', 1668, -7.6],
    ['tire', 1731, 7.45],
    ['cone', 1891, 7.9],
    ['cone', 1899, 7.55],
    ['break', 2026, 1.75, 3],
    ['barrel', 2108, -6.4],
    ['cone', 2257, 7.7],
    ['tire', 2377, -7.45],
    ['break', 2423, -4.6],
    ['barrel', 2572, 6.5],
    ['cone', 2698, -8.15],
    ['cone', 2705, -7.9]
  ],
  nami: [
    ['barrel', 100, 6.85],
    ['tire', 133, -7.45],
    ['cone', 235, 7],
    ['cone', 240, 6.35],
    ['cone', 245, 5.7],
    ['tire', 304, 7.45],
    ['break', 396, 1.66, 1],
    // Leave room to recover grip after the Container Row boost strip.
    ['barrel', 456, -7.45],
    ['tire', 527, 7.45],
    ['break', 676, 5.7],
    ['cone', 748, -7.1],
    ['cone', 754, -6.4],
    ['cone', 760, -5.7],
    ['barrel', 846, 7.45],
    ['tire', 944, -7.45],
    ['cone', 1146, 1.85, 2],
    ['cone', 1153, 1.3, 2],
    ['barrel', 1162, 7.75],
    ['tire', 1152, -7.45],
    ['break', 1362, 6.75],
    ['barrel', 1450, 6.6],
    ['break', 1722, -1.86, 3],
    ['tire', 1706, -7.45],
    ['cone', 1983, -7.6],
    ['cone', 1990, -7.35],
    ['cone', 1997, -7.1],
    ['break', 2208, -6.4],
    ['barrel', 2387, -6.6],
    ['barrel', 2394, -6.1],
    ['tire', 2586, 7.45],
    ['cone', 2730, 6.8]
  ]
}

// Retractable work gates. Local race time, including after a replay seek,
// determines their position. Even fully extended one half stays open.
const gates = {
  vale: [[2580, 1, 7.8], [3898, -1, 7.8]],
  nami: [[2280, -1, 5.8]],
  delta: [[2070, 1, 7.2], [4970, -1, 6.4]]
}
export function gateLane(p, time) {
  return p.side * (3.95 + 3.35 * Math.cos(2 * Math.PI * time / p.period))
}

export function moveGates(obstacles, time) {
  for (const p of obstacles) {
    if (p.period) p.x = gateLane(p, time)
  }
}

export function makeObstacles(track) {
  const obstacles = props[track.id].map(([type, s, x, route = 0], id) => {
    const [radius, height] = sizes[type]
    return { id, type, s, x, route, radius, height, cooldown: 0 }
  })
  for (const [s, side, period] of gates[track.id] || []) {
    const [radius, height] = sizes.break
    obstacles.push({ id: obstacles.length, type: 'break', s, x: side * 7.3, route: 0, radius, height: track.id !== 'nami' ? 1.65 : height, wagon: track.id !== 'nami', cooldown: 0, side, period })
  }
  return obstacles
}

const cutLimits = { left: CAR_WIDTH / 2 - CUT_WIDTH, right: CUT_WIDTH - CAR_WIDTH / 2 }
export function limitsAt(car, track = trackFor(car.track)) {
  if (car.route) return cutLimits
  const cut = track.branch(car.s)
  if (!cut) return
  const { side } = cut
  const bound = side * (track.edge(car.s, side, cut) - CAR_WIDTH / 2)
  const slope = side * (track.edge(car.s + 0.5, side, cut) - track.edge(car.s - 0.5, side, cut))
  return side > 0 ? { right: bound, rightSlope: slope } : { left: bound, leftSlope: slope }
}

// Route coordinates change at the painted gore. Aiming a metre to either
// side commits to that road. The transition itself preserves world x.
export function advanceAlong(body, distance, track, curvature, rate) {
  const route = body.route || 0,
    previous = body.s
  if (curvature == null) {
    if (route) {
      const p = track.sample(body.s, 0, route)
      curvature = p.curvature
      rate = p.rate
    } else curvature = track.bend(body.s)
  }
  const turn = Math.max(0.94, Math.min(1.06, 1 - curvature * body.x))
  body.s += distance / ((rate ?? 1) * turn)
  if (route) {
    const cut = track.cuts[route - 1]
    if (track.gap(cut.end - body.s) <= 0) {
      body.x += cut.side * CUT_CENTER
      body.route = 0
      return 'merge'
    }
    return
  }
  const cut = track.branch(body.s)
  if (cut && track.gap(cut.start - previous) > 0 && cut.side * body.x >= FORK_X) {
    body.x -= cut.side * CUT_CENTER
    body.route = cut.route
    return 'split'
  }
}

// Guide drivers away from the divider as they commit to a side. Neutral
// steering follows curvature more closely on the narrow split road.
export function routeGuide(car, track) {
  if (car.route) return -car.x * 1.4
  const cut = track.branch(car.s + 16)
  if (!cut) return 0
  const near = track.gap(cut.start - car.s)
  if (near < 0 || near > 16) return 0
  // A drifting car can cross the divider before reaching the fork. Nudge
  // toward its projected lane, leaving the choice at the line to advanceAlong.
  const approachTime = Math.min(0.4, near / Math.max(15, car.v))
  const side = car.x * cut.side - FORK_X + 0.9 * car.vx * cut.side * approachTime
  return cut.side * (side >= 0 ? 1 : -1) * Math.max(0, 1.95 - Math.abs(side)) * 3.6
}

export function onBoundary(car, track) {
  const limits = limitsAt(car, track)
  return car.x < (limits?.left ?? -EDGE) + 0.1 || car.x > (limits?.right ?? EDGE) - 0.1
}

export function contactCourse(car, track, dt, context) {
  const notify = context?.notify
  const rampScrape = car.scrape
  resolveRail(car, dt, notify, limitsAt(car, track))
  if (!car.scrape) car.scrape = rampScrape
  if (!context || car.phase || car.finish !== null) return
  for (const prop of context.obstacles) {
    if (prop.route !== car.route || prop.cooldown > 0) continue
    const ds = track.gap(prop.s - car.s)
    if (Math.abs(ds) > (car.route ? 8 : 4)) continue
    if (context.removed && inCooldown(context.removed, prop.id)) continue
    if (
      resolveObstacle(car, prop, ds * (car.route ? track.sample(car.s, 0, car.route).rate : 1), notify, dt) &&
      prop.type !== 'tire'
    ) {
      if (context.removed === undefined) prop.cooldown = 9
      else context.removed += 2 ** prop.id
    }
  }
}
