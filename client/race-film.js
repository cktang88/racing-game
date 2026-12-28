import { carFlags, carValues } from '../shared/snapshot.js'
import { ITEMS } from '../shared/items.js'
import { CUT_CENTER, trackFor } from '../shared/track.js'
import { RACE_LIMIT } from '../shared/tuning.js'

// One heat in memory. Each frame is independently seekable, even after
// a connection interruption. Pages contain whole frames, so a six-minute
// grid never needs a large contiguous allocation or a growing buffer copy.
const pageSize = 8192 // 32 KiB
const items = [null, ...Object.keys(ITEMS)]
const period = 1 / 20
const eps = 1e-7
const interpolate = (a, b, u) => a + (b - a) * u
// A typical car has 10 continuous values and just two active effects.
// A 23-bit tag (13 flags, 4 item, 4 rank, 2 route) fits exactly in a
// float. A second mask describes which optional values follow the pose.
// Keep all original float precision and store finish times separately.
const itemShift = carFlags.length
const rankShift = itemShift + 4
const routeShift = rankShift + 4
// rank + route move from the dense prefix into the tag. Header words
// take their place, keeping the prefix length unchanged.
const dense = 12
const optional = carValues.slice(dense)
const tire = 1 << optional.length
const maxWords = dense + optional.length + 1
const tween = optional.map(key => ['vy', 'lift', 'tilt', 'air', 'wake', 'driftTime', 'meter'].includes(key))

function store(a, i, c) {
  let bits = (items.indexOf(c.item) << itemShift) | (c.rank << rankShift) | (c.route << routeShift)
  for (let j = 0; j < carFlags.length; ++j) if (c[carFlags[j]]) bits |= 1 << j
  a[i] = bits
  a[i + 2] = c.s
  a[i + 3] = c.x
  a[i + 4] = c.v
  a[i + 5] = c.vx
  a[i + 6] = c.yaw
  a[i + 7] = c.yawRate
  a[i + 8] = c.lat
  a[i + 9] = c.long
  a[i + 10] = c.steer
  a[i + 11] = c.boost
  let mask = 0,
    at = i + dense
  for (let k = 0; k < optional.length; k++) {
    const v = c[optional[k]]
    if (v !== 0) {
      mask |= 1 << k
      a[at++] = v
    }
  }
  if (c.tireS != null) {
    mask |= tire
    a[at++] = c.tireS
  }
  a[i + 1] = mask
  return at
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

function restore(c, track, a, i, b, j, u, crossing) {
  const bits = a[i],
    next = b[j]
  for (let k = 0; k < carFlags.length; ++k) c[carFlags[k]] = !!(bits & (1 << k))
  c.item = items[(bits >> itemShift) & 15] ?? null
  c.rank = ((crossing ? next : bits) >> rankShift) & 15
  position(c, track, a[i + 2], a[i + 3], bits >> routeShift, b[j + 2], b[j + 3], next >> routeShift, u)
  c.v = interpolate(a[i + 4], b[j + 4], u)
  c.vx = interpolate(a[i + 5], b[j + 5], u)
  c.yaw = interpolate(a[i + 6], b[j + 6], u)
  c.yawRate = interpolate(a[i + 7], b[j + 7], u)
  c.lat = interpolate(a[i + 8], b[j + 8], u)
  c.long = interpolate(a[i + 9], b[j + 9], u)
  c.steer = interpolate(a[i + 10], b[j + 10], u)
  c.boost = interpolate(a[i + 11], b[j + 11], u)
  const before = a[i + 1],
    after = b[j + 1]
  i += dense
  j += dense
  for (let k = 0; k < optional.length; k++) {
    const flag = 1 << k
    const v = before & flag ? a[i++] : 0
    const w = after & flag ? b[j++] : 0
    c[optional[k]] = tween[k] ? interpolate(v, w, u) : v
  }
  c.tireS = before & tire ? a[i] : null
}

// Count payload words without searching for a terminator. Each bit in
// the mask denotes one stored float, including a possible zero tireS.
function following(page, i) {
  let mask = page[i + 1]
  i += dense
  while (mask) {
    mask &= mask - 1
    i++
  }
  return i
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
  const width = maxWords * grid.cars.length
  const finishes = []
  const frames = [],
    events = [],
    gaps = []
  const start = grid.time
  const carIndex = id => race.cars.findIndex(c => c.id === id)
  let page,
    cursor = pageSize,
    bytes = 0,
    lastId = 0,
    end = -Infinity
  function record(frame, force = false) {
    const time = Math.min(RACE_LIMIT, frame.time)
    if (time <= end + eps || (!force && time < end + period - eps)) return
    if (cursor + width > pageSize) {
      page = new Float32Array(pageSize)
      bytes += page.byteLength
      cursor = 0
    }
    const offset = cursor
    for (let i = 0; i < frame.cars.length; ++i) {
      cursor = store(page, cursor, frame.cars[i])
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
    let i = left.offset,
      j = right.offset
    for (let n = 0; n < race.cars.length; ++n) {
      const swap = right.swaps & (1 << n)
      const c = race.cars[n]
      restore(c, track, a, i, b, j, swap ? 0 : u, crossing)
      // Keep the official sub-tick result precise enough for photo finishes.
      c.finish = finishes[n] <= time + eps ? finishes[n] : null
      i = following(a, i)
      j = following(b, j)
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
      return bytes
    }
  }
}
