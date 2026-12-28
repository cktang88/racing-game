import { carFlags, carValues } from '../shared/snapshot.js'
import { ITEMS } from '../shared/items.js'
import { CUT_CENTER, trackFor } from '../shared/track.js'
import { RACE_LIMIT } from '../shared/tuning.js'

// The client keeps just this heat, in memory. Use the same channels as
// network snapshots. A two-minute head start after reconnect needs no
// dummy frames, and an eight-car, six-minute race uses <9 MiB of car data.
const pageSize = 128
const stride = 3 + carValues.length
const items = [null, ...Object.keys(ITEMS)]
const period = 1 / 20
const eps = 1e-7
const interpolate = (a, b, u) => a + (b - a) * u
const smooth = new Set([
  'v',
  'vx',
  'yaw',
  'yawRate',
  'lat',
  'long',
  'steer',
  'boost',
  'vy',
  'lift',
  'tilt',
  'air',
  'wake',
  'driftTime',
  'meter'
])
const tween = carValues.map(key => smooth.has(key))
const slot = key => 3 + carValues.indexOf(key)
const station = slot('s')
const lane = slot('x')
const route = slot('route')
const rank = slot('rank')

function store(target, i, c) {
  let bits = 0
  for (let j = 0; j < carFlags.length; ++j) if (c[carFlags[j]]) bits |= 1 << j
  target[i] = bits
  target[i + 1] = items.indexOf(c.item)
  target[i + 2] = c.tireS ?? NaN
  for (let j = 0; j < carValues.length; ++j) target[i + 3 + j] = c[carValues[j]]
}

// The side road and the through lane use different lateral origins.
// Interpolate across their common seam before choosing a local frame.
function position(out, track, s, x, r, nextS, nextX, nextR, u) {
  out.s = interpolate(s, nextS, u)
  if (r === nextR) {
    out.route = r
    out.x = interpolate(x, nextX, u)
    return
  }
  const cut = track.cuts[(r || nextR) - 1]
  const origin = cut.side * CUT_CENTER
  const mainX = interpolate(x + (r ? origin : 0), nextX + (nextR ? origin : 0), u)
  out.route = track.branch(out.s) === cut ? cut.route : 0
  out.x = mainX - (out.route ? origin : 0)
}

function restore(c, track, a, i, b, j, u) {
  for (let k = 0; k < carFlags.length; ++k) c[carFlags[k]] = !!(a[i] & (1 << k))
  c.item = items[a[i + 1]] ?? null
  c.tireS = Number.isNaN(a[i + 2]) ? null : a[i + 2]
  for (let k = 0; k < carValues.length; ++k) {
    const v = a[i + 3 + k]
    c[carValues[k]] = tween[k] ? interpolate(v, b[j + 3 + k], u) : v
  }
  position(c, track, a[i + station], a[i + lane], a[i + route], b[j + station], b[j + lane], b[j + route], u)
}

function mask(list) {
  let bits = 0
  for (const p of list) if (p.cooldown) bits |= 1 << p.id
  return bits
}

function after(list, time) {
  let low = 0,
    high = list.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (list[mid].time <= time + eps) low = mid + 1
    else high = mid
  }
  return low
}

export function raceFilm(grid) {
  const race = structuredClone(grid)
  race.replay = true
  race.events = []
  race.projectiles = []
  const track = trackFor(grid.track)
  const width = stride * grid.cars.length
  const finishes = []
  const frames = [],
    events = [],
    gaps = []
  const start = grid.time
  const carIndex = id => race.cars.findIndex(c => c.id === id)
  let page,
    lastId = 0,
    end = -Infinity
  function record(frame, force = false) {
    const time = Math.min(RACE_LIMIT, frame.time)
    if (time <= end + eps || (!force && time < end + period - eps)) return
    const offset = (frames.length % pageSize) * width
    if (!offset) page = new Float32Array(width * pageSize)
    for (let i = 0; i < frame.cars.length; ++i) {
      store(page, offset + i * stride, frame.cars[i])
      if (frame.cars[i].finish != null) finishes[i] = frame.cars[i].finish
    }
    if (frames.length && time - end > 0.32) gaps.push({ from: end, to: time })
    const gap = gaps.at(-1)
    let swaps = 0
    for (const event of frame.events) {
      if (event.id <= lastId || event.time < start - eps) continue
      lastId = event.id
      if (gap && event.time > gap.from + eps && event.time < gap.to - eps) continue
      events.push({ ...event })
      if (event.type === 'gateCross') swaps |= (1 << carIndex(event.car)) | (1 << carIndex(event.target))
    }
    frames.push({
      time,
      page,
      offset,
      swaps,
      hidden: frame.hidden ?? mask(frame.pickups),
      cleared: frame.cleared ?? mask(frame.obstacles),
      shots: frame.projectiles.length ? frame.projectiles.map(p => ({ ...p })) : null
    })
    end = time
  }
  record(grid)
  function eachEvent(from, to, callback) {
    for (let i = after(events, from); i < events.length && events[i].time <= to + eps; i++)
      callback(events[i])
  }
  function read(seconds, backward = false) {
    let time = Math.max(start, Math.min(end, seconds))
    // Range controls round their string value to fewer decimal places.
    // End and Home must land on the actual endpoints, even while paused.
    if (time >= end - eps) time = end
    else if (time <= start + eps) time = start
    const index = after(frames, time)
    let left = frames[index - 1]
    let right = frames[index] ?? left
    if (right.time - left.time > 0.32 && time > left.time + eps) {
      // A socket interruption is a cut. No car is shown traversing a
      // guessed path through a divider or through another driver.
      if (backward) right = left
      else left = right
      time = right.time
    }
    const u = left === right ? 0 : Math.max(0, (time - left.time) / (right.time - left.time))
    const a = left.page,
      b = right.page
    race.time = time
    race.gridTicks = Math.round(time * 60)
    // Switch the classification as a unit as soon as a car crosses. Two
    // drivers can finish a few milliseconds apart inside one 50 ms sample.
    const crossing = finishes.some(t => t > left.time + eps && t <= time + eps)
    for (let n = 0; n < race.cars.length; ++n) {
      const i = left.offset + n * stride,
        j = right.offset + n * stride
      const swap = right.swaps & (1 << n)
      const c = race.cars[n]
      restore(c, track, a, i, b, j, swap ? 0 : u)
      // Keep the official sub-tick result precise enough for photo finishes.
      c.finish = finishes[n] <= time + eps ? finishes[n] : null
      if (crossing) c.rank = b[j + rank]
    }
    for (const p of race.pickups) p.cooldown = left.hidden & (1 << p.id) ? 1 : 0
    for (const p of race.obstacles) p.cooldown = left.cleared & (1 << p.id) ? 1 : 0
    const shots = race.projectiles
    let count = 0
    if (left.shots)
      for (const p of left.shots) {
        const dst = (shots[count++] ??= {})
        Object.assign(dst, p)
        const next = right.shots?.find(q => q.id === p.id)
        if (next) position(dst, track, p.s, p.x, p.route, next.s, next.x, next.route, u)
      }
    shots.length = count
    return race
  }
  return {
    race,
    record,
    read,
    events,
    gaps,
    eachEvent,
    start,
    get end() {
      return end
    },
    get samples() {
      return frames.length
    },
    get carBytes() {
      return Math.ceil(frames.length / pageSize) * page.byteLength
    }
  }
}
