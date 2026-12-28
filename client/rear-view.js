const { abs, min, max, round } = Math

// A rival on a shorter road covers more race distance per second. Match
// advanceAlong's station rate, including the inside line through a bend.
function progress(track, car) {
  const p = track.sample(car.s, 0, car.route)
  return car.v / ((p.rate ?? 1) * max(0.94, min(1.06, 1 - p.curvature * car.x)))
}

function direction(me, car, track) {
  if (me.route !== car.route) {
    const cut = track.cuts[(car.route || me.route) - 1]
    return car.route ? cut.side : -cut.side
  }
  const dx = car.x - me.x
  return abs(dx) < 1.25 ? 0 : Math.sign(dx)
}

function action(me, car) {
  if (me.route !== car.route) return car.route ? 'Cut' : 'Main'
  if (car.phase) return 'Phase'
  if (car.air) return 'Jump'
  if (car.boosting) return 'Boost'
  if (car.drafting) return 'Draft'
  return ''
}

// Race gaps are measured in metres of progress, including on split roads.
// Never wrap a lapped driver's position onto the lead lap. Actual bumper
// proximity is independent and is evaluated every display frame.
export function rearView(cars, me, track, incumbent, hold = false, linger = false) {
  if (me.finish != null || me.v < 8) return null
  const lead = me.rank === 1
  let ahead,
    chaser,
    best = Infinity,
    rate,
    urgent = false,
    sides = 0
  for (const car of cars) {
    if (car.id === me.id || car.finish != null) continue
    if (car.rank < me.rank) {
      if (car.rank === me.rank - 1) ahead = car
      continue
    }
    const ds = me.s - car.s
    if (ds > 42 && (!lead || car.rank !== 2)) continue
    const gain = ds > 42 ? 0 : progress(track, car) - (rate ??= progress(track, me))
    const same = car.id === incumbent
    // Give a fast closing car about 1.75 seconds on the approach.
    // A car already alongside still gets a side marker as it drops back.
    const close = ds <= 6 || (gain > 1.4 && ds <= min(42, 8 + gain * 1.75))
    if (close) {
      const side = direction(me, car, track)
      if (side) sides |= side < 0 ? 1 : 2
    }
    // First place always measures the gap to second. In traffic, give
    // the earliest approaching rival priority. Keep the previous reading
    // through a brief change of lane or burst of boost.
    if (lead && car.rank !== 2) continue
    const keep = same && linger && ds < 32
    if (!lead && !close && !keep && (!same || gain < -3 || ds > 12 + max(0, gain) * 2.5)) continue
    const priority = (ds + 4) / max(4, gain) - (keep ? 5 : same ? 0.78 : 0)
    if (priority >= best) continue
    chaser = car
    best = priority
    urgent = close
  }
  const front = !!ahead && (hold || !chaser)
  const driver = front ? ahead : chaser
  if (!driver) return null
  const gap = round((me.s - driver.s) * (front ? -1 : 1))
  return {
    driver,
    kind: front ? 'Ahead' : lead ? 'Lead' : 'Rear',
    // A forecast can cross one or two frames before the official order.
    gap: max(0, gap),
    urgent: !front && urgent,
    sides,
    side: gap > 42 ? 0 : direction(me, driver, track),
    reason: gap <= 42 && (front || urgent) ? action(me, driver) : ''
  }
}

// Briefly identify the car that took the place even if it is hidden at
// the merge. Side cues for another chaser remain live during the handoff.
export function rearTracker() {
  let last, current, rank, lastPlace, passed, changed
  function reset() {
    current = null
    lastPlace = rank = undefined
    last = passed = changed = -Infinity
  }
  reset()
  function update(race, me, track) {
    const now = race.time
    if (me.finish != null || me.v < 8) {
      reset()
      return null
    }
    // A new network frame may arrive a few ms behind the previous forecast.
    if (now < last - 0.1) reset()
    // The cars on either side of us may trade places while our own rank
    // stays put. Never keep the previous leader or a finished driver.
    if (
      me.rank === rank &&
      now - last < 0.08 &&
      current?.driver.rank === lastPlace &&
      current?.driver.finish == null
    )
      return current
    if (me.rank > rank) passed = now
    if (me.rank < rank) passed = -Infinity
    rank = me.rank
    last = now
    // Hold a newly selected name for a third of a second while two
    // challengers trade speed. A confirmed rank change always wins.
    const next = rearView(race.cars, me, track, current?.driver.id, now - passed < 0.58, now - changed < 0.34)
    if (next?.driver.id !== current?.driver.id) changed = now
    lastPlace = next?.driver.rank
    current = next
    return current
  }
  return { update, reset }
}
