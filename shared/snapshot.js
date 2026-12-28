// Versioned, independent snapshots. No delta depends on a packet that a slow
// socket might have skipped. Use full named properties for grid and results.
export const WIRE_VERSION = 1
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
  'gateGuard'
]
function pack(c) {
  let bits = 0
  for (let i = 0; i < carFlags.length; i++) if (c[carFlags[i]]) bits |= 1 << i
  const out = [bits, c.item, c.finish, c.tireS]
  let count = carValues.length
  while (count > 0 && c[carValues[count - 1]] === 0) count--
  for (let i = 0; i < count; i++) out.push(c[carValues[i]])
  return out
}

function unpack(row) {
  const [bits, item, finish, tireS] = row
  const car = { item, finish, tireS }
  for (let i = 0; i < carFlags.length; i++) car[carFlags[i]] = !!(bits & (1 << i))
  for (let i = 0; i < carValues.length; i++) car[carValues[i]] = row[i + 4] ?? 0
  return car
}

export function compactFrame(frame) {
  if (frame.type !== 'frame') return frame
  return { ...frame, wire: WIRE_VERSION, cars: frame.cars.map(pack) }
}
export function readFrame(frame) {
  if (frame.wire !== WIRE_VERSION || frame.type !== 'frame') return frame
  const { wire, ...plain } = frame
  plain.cars = frame.cars.map(unpack)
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
  car.braking = state.braking
  car.drafting = state.drafting
  car.active = state.active
  car.onPad = state.onPad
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
}
