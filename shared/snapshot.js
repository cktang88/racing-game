// Versioned, independent snapshots. No delta depends on a packet that a slow
// socket might have skipped. Use full named properties for grid and results.
export const WIRE_VERSION = 3
export const carFlags = [
  'bot',
  'boosting',
  'drifting',
  'braking',
  'drafting',
  'active',
  'onPad',
  'muddy',
  'rampFlight',
  'hopFlight',
  'manualBurn',
  'boostHeld',
  'lifting'
]
export const carValues = [
  's',
  'x',
  'v',
  'vx',
  'yaw',
  'yawRate',
  'lat',
  'long',
  'steer',
  'boost',
  'rank',
  'route',
  'scrape',
  'crash',
  'immunity',
  'hit',
  'turbo',
  'shield',
  'driftTime',
  'railTime',
  'phase',
  'oil',
  'meter',
  'powerTimer',
  'powerCooldown',
  'vy',
  'lift',
  'tilt',
  'air',
  'wake',
  'gate',
  'gateGuard',
  'understeer',
  'brakeLoad'
]
// The first ten numbers are always in motion. Fold rank (1–8) and
// road (0–3) into the flags and omit idle timers and empty inventory.
// All values retain the server's full precision, including the finish.
const hasItem = 1 << (carValues.length - 12)
const hasTime = hasItem << 1
const hasTire = hasTime << 1
// Boolean only. Leave packed rank, route and the sparse payload offsets unchanged.
const assistedSlide = hasTire << 1
const grindLeft = assistedSlide << 1
const grindRight = grindLeft << 1
const loosePenalty = grindRight << 1
// Append the optional charge after tireS so earlier v3 readers can
// ignore it without shifting any existing bits or payload offsets.
const hasPadCharge = loosePenalty << 1
const rankShift = carFlags.length
const roadShift = rankShift + 4

// Named reads avoid probing the car object by 33 different strings per
// row. The encoder and decoder use the same bit order as the field lists.
function pack(c) {
  let bits = (c.rank << rankShift) | (c.route << roadShift)
  if (c.bot) bits |= 1 << 0
  if (c.boosting) bits |= 1 << 1
  if (c.drifting) bits |= 1 << 2
  if (c.braking) bits |= 1 << 3
  if (c.drafting) bits |= 1 << 4
  if (c.active) bits |= 1 << 5
  if (c.onPad) bits |= 1 << 6
  if (c.muddy) bits |= 1 << 7
  if (c.rampFlight) bits |= 1 << 8
  if (c.hopFlight) bits |= 1 << 9
  if (c.manualBurn) bits |= 1 << 10
  if (c.boostHeld) bits |= 1 << 11
  if (c.lifting) bits |= 1 << 12
  const out = [bits, 0, c.s, c.x, c.v, c.vx, c.yaw, c.yawRate, c.lat, c.long, c.steer, c.boost]
  let mask = c.autoDrift ? assistedSlide : 0
  if (c.rough) mask |= loosePenalty
  if (c.grind) mask |= c.grind < 0 ? grindLeft : grindRight
  function effect(bit, value) {
    if (value) {
      mask |= 1 << bit
      out.push(value)
    }
  }
  effect(0, c.scrape)
  effect(1, c.crash)
  effect(2, c.immunity)
  effect(3, c.hit)
  effect(4, c.turbo)
  effect(5, c.shield)
  effect(6, c.driftTime)
  effect(7, c.railTime)
  effect(8, c.phase)
  effect(9, c.oil)
  effect(10, c.meter)
  effect(11, c.powerTimer)
  effect(12, c.powerCooldown)
  effect(13, c.vy)
  effect(14, c.lift)
  effect(15, c.tilt)
  effect(16, c.air)
  effect(17, c.wake)
  effect(18, c.gate)
  effect(19, c.gateGuard)
  effect(20, c.understeer)
  effect(21, c.brakeLoad)
  if (c.item != null) {
    mask |= hasItem
    out.push(c.item)
  }
  if (c.finish != null) {
    mask |= hasTime
    out.push(c.finish)
  }
  if (c.tireS != null) {
    mask |= hasTire
    out.push(c.tireS)
  }
  if (c.padCharge) {
    mask |= hasPadCharge
    out.push(c.padCharge)
  }
  out[1] = mask
  return out
}

function unpack(row) {
  const bits = row[0],
    mask = row[1]
  const car = {
    s: row[2],
    x: row[3],
    v: row[4],
    vx: row[5],
    yaw: row[6],
    yawRate: row[7],
    lat: row[8],
    long: row[9],
    steer: row[10],
    boost: row[11],
    rank: (bits >>> rankShift) & 15,
    route: bits >>> roadShift
  }
  // Keep named stores on the packet reader. Check every bit against
  // the encoder in test/snapshot.test.js.
  car.bot = !!(bits & (1 << 0))
  car.boosting = !!(bits & (1 << 1))
  car.drifting = !!(bits & (1 << 2))
  car.autoDrift = !!(mask & assistedSlide)
  car.rough = !!(mask & loosePenalty)
  car.grind = mask & grindLeft ? -1 : mask & grindRight ? 1 : 0
  car.braking = !!(bits & (1 << 3))
  car.drafting = !!(bits & (1 << 4))
  car.active = !!(bits & (1 << 5))
  car.onPad = !!(bits & (1 << 6))
  car.muddy = !!(bits & (1 << 7))
  car.rampFlight = !!(bits & (1 << 8))
  car.hopFlight = !!(bits & (1 << 9))
  car.manualBurn = !!(bits & (1 << 10))
  car.boostHeld = !!(bits & (1 << 11))
  car.lifting = !!(bits & (1 << 12))
  let index = 12
  car.scrape = mask & (1 << 0) ? row[index++] : 0
  car.crash = mask & (1 << 1) ? row[index++] : 0
  car.immunity = mask & (1 << 2) ? row[index++] : 0
  car.hit = mask & (1 << 3) ? row[index++] : 0
  car.turbo = mask & (1 << 4) ? row[index++] : 0
  car.shield = mask & (1 << 5) ? row[index++] : 0
  car.driftTime = mask & (1 << 6) ? row[index++] : 0
  car.railTime = mask & (1 << 7) ? row[index++] : 0
  car.phase = mask & (1 << 8) ? row[index++] : 0
  car.oil = mask & (1 << 9) ? row[index++] : 0
  car.meter = mask & (1 << 10) ? row[index++] : 0
  car.powerTimer = mask & (1 << 11) ? row[index++] : 0
  car.powerCooldown = mask & (1 << 12) ? row[index++] : 0
  car.vy = mask & (1 << 13) ? row[index++] : 0
  car.lift = mask & (1 << 14) ? row[index++] : 0
  car.tilt = mask & (1 << 15) ? row[index++] : 0
  car.air = mask & (1 << 16) ? row[index++] : 0
  car.wake = mask & (1 << 17) ? row[index++] : 0
  car.gate = mask & (1 << 18) ? row[index++] : 0
  car.gateGuard = mask & (1 << 19) ? row[index++] : 0
  car.understeer = mask & (1 << 20) ? row[index++] : 0
  car.brakeLoad = mask & (1 << 21) ? row[index++] : 0
  car.item = mask & hasItem ? row[index++] : null
  car.finish = mask & hasTime ? row[index++] : null
  car.tireS = mask & hasTire ? row[index++] : null
  car.padCharge = mask & hasPadCharge ? row[index] : 0
  return car
}

// Repeated events keep their IDs and exact timestamps, even in a fresh
// frame after a missed update. Leave unfamiliar shapes in named form.
function fields(keys) {
  const flags = new Map(keys.map((key, i) => [key, 1 << i]))
  const index = bits => 31 - Math.clz32(bits & -bits)
  return {
    encode(record) {
      let mask = 0
      for (const key in record) {
        const bit = flags.get(key)
        if (!bit) return record
        if (record[key] !== undefined) mask |= bit
      }
      const row = [mask]
      for (let bits = mask; bits; bits &= bits - 1) row.push(record[keys[index(bits)]])
      return row
    },
    decode(row) {
      if (!Array.isArray(row)) return row
      const record = {}
      let at = 1
      for (let bits = row[0]; bits; bits &= bits - 1) record[keys[index(bits)]] = row[at++]
      return record
    }
  }
}
const shots = fields(['id', 'type', 'owner', 's', 'x', 'route', 'v', 'vx', 'life'])
const events = fields([
  'id',
  'time',
  'type',
  'car',
  'item',
  'attacker',
  's',
  'x',
  'route',
  'lift',
  'source',
  'other',
  'speed',
  'strength',
  'side',
  'end',
  'target',
  'rank',
  'gain',
  'cost',
  'cleared',
  'burst',
  'lap',
  'split',
  'reason',
  'from',
  'fromX'
])

export function compactFrame(frame) {
  if (frame.type !== 'frame') return frame
  const out = { ...frame, wire: WIRE_VERSION, cars: frame.cars.map(pack) }
  if (frame.projectiles?.length) out.projectiles = frame.projectiles.map(shots.encode)
  if (frame.events?.length) out.events = frame.events.map(events.encode)
  return out
}
export function readFrame(frame) {
  if (frame.wire !== WIRE_VERSION || frame.type !== 'frame') return frame
  const { wire, ...plain } = frame
  plain.cars = frame.cars.map(unpack)
  if (frame.projectiles?.length) plain.projectiles = frame.projectiles.map(shots.decode)
  if (frame.events?.length) plain.events = frame.events.map(events.decode)
  return plain
}

// The browser restores these fields for *every* rendered frame, including
// frames between packets. Named stores avoid enumerating and probing the keys
// for each car. test/prediction.test.js checks this list against unpack().
export function applySnapshot(car, state) {
  car.item = state.item
  car.finish = state.finish
  car.tireS = state.tireS
  car.bot = state.bot
  car.boosting = state.boosting
  car.drifting = state.drifting
  car.autoDrift = state.autoDrift ?? false
  car.braking = state.braking
  car.drafting = state.drafting
  car.active = state.active
  car.onPad = state.onPad
  car.padCharge = state.padCharge ?? 0
  car.muddy = state.muddy
  car.rampFlight = state.rampFlight
  car.hopFlight = state.hopFlight
  car.manualBurn = state.manualBurn
  car.boostHeld = state.boostHeld
  car.lifting = state.lifting
  car.s = state.s
  car.x = state.x
  car.v = state.v
  car.vx = state.vx
  car.yaw = state.yaw
  car.yawRate = state.yawRate
  car.lat = state.lat
  car.long = state.long
  car.steer = state.steer
  car.boost = state.boost
  car.rank = state.rank
  car.route = state.route
  car.scrape = state.scrape
  car.grind = state.grind ?? 0
  car.rough = state.rough ?? false
  car.crash = state.crash
  car.immunity = state.immunity
  car.hit = state.hit
  car.turbo = state.turbo
  car.shield = state.shield
  car.driftTime = state.driftTime
  car.railTime = state.railTime
  car.phase = state.phase
  car.oil = state.oil
  car.meter = state.meter
  car.powerTimer = state.powerTimer
  car.powerCooldown = state.powerCooldown
  car.vy = state.vy
  car.lift = state.lift
  car.tilt = state.tilt
  car.air = state.air
  car.wake = state.wake
  car.gate = state.gate
  car.gateGuard = state.gateGuard
  car.understeer = state.understeer ?? 0
  car.brakeLoad = state.brakeLoad ?? 0
}
