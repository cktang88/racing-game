// Versioned, independent snapshots. No delta depends on a packet that a slow
// socket might have skipped. Use full named properties for grid and results.
export const WIRE_VERSION = 1
const flags = [
  'bot',
  'boosting',
  'drifting',
  'braking',
  'drafting',
  'active',
  'onPad',
  'muddy',
  'rampFlight',
  'hopFlight'
]
const values = [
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
  'wake'
]
function pack(c) {
  let bits = 0
  for (let i = 0; i < flags.length; i++) if (c[flags[i]]) bits |= 1 << i
  const out = [bits, c.item, c.finish, c.tireS]
  let count = values.length
  while (count > 0 && c[values[count - 1]] === 0) count--
  for (let i = 0; i < count; i++) out.push(c[values[i]])
  return out
}

function unpack(row) {
  const [bits, item, finish, tireS] = row
  const car = { item, finish, tireS }
  for (let i = 0; i < flags.length; i++) car[flags[i]] = !!(bits & (1 << i))
  for (let i = 0; i < values.length; i++) car[values[i]] = row[i + 4] ?? 0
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
