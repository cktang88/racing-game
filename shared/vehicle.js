import { CARS } from './models.js'
// Road-frame handling model. The road tangent supplies the base rotation.
// Tyres handle *relative* movement and yaw, keeping keyboard steering stable
// even on a 35 m hairpin at speeds above 50 m/s.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
const relax = (x, target, rate, dt) => x + (target - x) * (1 - Math.exp(-rate * dt))
export const WHEELBASE = 2.815
const track = 1.84

// Lateral acceleration budget in game units, shared with the braking cues.
export function cornerLimit(track, setup, route) {
  // Corner demand scales with speed squared. Preserve the braking challenge at 90% pace.
  // Grip has to pay for the straight-line speed a car gives up. Scale around
  // the Vespro so that a typical car keeps its braking points.
  const tyres = 1.007 * (setup.grip / 1.03) ** 0.45
  return 55 * 0.9 ** 2 * (track.cornerGrip ?? track.grip ** 0.4) * tyres * (route ? 1.24 : 1)
}

// Front and rear lateral force per kg, as a function of slip speed.
// Build force linearly, then saturate and slide past peak grip.
function axle(slip, limit) {
  const u = (Math.abs(slip) * 11) / limit
  return u < 1 ? slip * 11 : Math.sign(slip) * limit * (0.89 + 0.11 / u)
}

// A key or button can only ask for full lock. Start that lock gently, then
// catch up, and let go of it fast. A tap makes a small correction while
// holding the key still turns as hard as ever. Quick racks need the most
// softening. An analog stick already has fine control.
export function steeringRate(current, wanted, response) {
  if (!wanted || current * wanted < 0) return response * 3
  if (Math.abs(wanted) < 1) return response
  return response * (0.7 * Math.sqrt(17 / response) + Math.abs(current))
}

// A loaded front axle runs wide at speed. Keep straight-line evasive
// steering intact and restore authority as the driver slows for the apex.
export function steeringDemand(c, k, setup) {
  if (c.drifting) return c.steer * setup.driftTurn
  const loss = setup.cornerSteeringLoss && !c.braking && !c.air
    ? setup.cornerSteeringLoss * clamp((Math.abs(k) * c.v * c.v - 45) / 15, 0, 1)
    : 0
  return c.steer * setup.turn * (1 - loss)
}

export function traction(c, k, accel, dt, surfaceGrip = 1, divider = 0, setup = CARS[c.model] || CARS.pack, trim = 0) {
  const speed = Math.min(1, c.v / 15)
  const curve = k * c.v * c.v
  const outward =
    (c.understeer || 0) * (c.braking ? 6 : c.drifting ? 16.5 : 26) * (c.route ? 0.35 : 1) * Math.sign(k) +
    clamp((curve * (c.route ? 0.035 : 0.125)) / surfaceGrip, c.route ? -2 : -5.9, c.route ? 2 : 5.9)
  // With hands off the wheel the road rotates away from the car at
  // k*v². Carry that lateral momentum instead of following the lane.
  const free = (1 - Math.min(1, Math.abs(c.steer) * 10)) * Math.min(speed, Math.abs(k) * 450)
  // A progressive steering ratio near the shoulder cushions a long
  // key press. Preserve some outward command even when cornering and
  // guidance leave little room, and never damp a correction inward.
  const turn = steeringDemand(c, k, setup) * (1 + trim)
  const split = divider * (1 - Math.abs(c.steer) * 0.65)
  let demand = turn - outward + split
  if (!c.route && Math.abs(c.x) > 5.1 && c.x * turn > 0 && c.x * demand > 0) {
    const edge = Math.min(1, (Math.abs(c.x) - 5.1) / 2.45)
    const taper = Math.min(edge * 0.6, 0.85 * (demand / turn))
    demand = turn * (1 - taper) - outward + split
  }
  const slip = (demand * speed - c.vx) * (1 - free) - free * curve / 11
  const frontWeight = clamp(0.5 - accel * 0.003, 0.4, 0.6)
  const dry = 1.25 * surfaceGrip
  const road = c.oil ? 0.31 : c.muddy && c.power !== 'trail' ? 0.56 : dry
  const grip = c.air ? 0.38 : road + (dry - road) * (c.relief || 0)
  const front = axle(slip, 68 * grip)
  const rear = axle(slip, c.drifting ? 38 : 60 * grip)
  const lateral = frontWeight * front + (1 - frontWeight) * rear
  c.vx = clamp(c.vx + (lateral * (1 - Math.exp(-11 * dt))) / 11, -24, 24)
  // Turning into a slide progressively breaks rear grip. Relax yaw with a
  // damped moment so releasing the button does not instantly snap straight.
  const driftAngle = c.oil
    ? Math.sin((1.05 - c.oil) * 8) * c.oil * 0.21
    : c.drifting
      ? c.steer * setup.slide
      : 0
  const target = Math.atan2(c.vx, Math.max(20, c.v)) + 0.04 * c.steer * speed + driftAngle
  const steps = Math.max(1, Math.ceil(dt * 60)),
    h = dt / steps
  for (let n = 0; n < steps; n++) {
    const torque = (target - c.yaw) * 162 - 21 * c.yawRate + (front - rear) * 0.18
    c.yawRate += torque * h
    c.yaw = clamp(c.yaw + c.yawRate * h, -0.49, 0.49)
  }
  c.lat = relax(c.lat, clamp(curve * 0.32 + lateral * 0.55, -20, 20), 12, dt)
  c.long = relax(c.long, accel, 10, dt)
}

// Four sprung masses under the chassis, with an independent rolling speed
// for every rendered wheel. Cosmetics share these load points for fairness.
export function suspension() {
  return { corners: Array.from({ length: 4 }, () => ({ height: 0, velocity: 0 })), air: false }
}

export function solveChassis(state, car, k, dt) {
  const landing = state.air && !car.air
  state.air = car.air > 0
  const steps = Math.max(1, Math.ceil(dt * 120)),
    h = dt / steps
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1,
      axle = i < 2 ? -1 : 1
    const x = car.x + (side * track) / 2
    const rumble = Math.abs(x) > 8.4 ? 0.035 + 0.012 * Math.sin((car.s - axle * 1.4) * 3.14) : 0
    const gravel = car.muddy ? 0.014 * Math.sin(car.s * 2 + i) : 0
    const transfer = side * car.lat * 0.002 - axle * car.long * 0.0014
    const corner = state.corners[i]
    const target = car.air ? 0.034 : rumble + gravel + transfer
    if (landing) corner.velocity = -1.98
    // A damped spring supporting 310 kg. Substeps isolate it from frame rate.
    for (let n = 0; n < steps; n++) {
      const force = (target - corner.height) * 67000 - corner.velocity * 5600
      corner.velocity += (force * h) / 310
      corner.height = clamp(corner.height + corner.velocity * h, -0.083, 0.089)
    }
  }
  const [fl, fr, rl, rr] = state.corners.map(c => c.height)
  state.roll = (fr + rr - fl - rl) / (2 * track)
  state.pitch = (fl + fr - rl - rr) / (2 * WHEELBASE)
  state.heave = (fl + fr + rl + rr) * 0.25
  const counter = car.yaw - Math.atan2(car.vx, Math.max(20, car.v))
  state.steer = clamp(k * WHEELBASE * Math.min(1, Math.abs(car.steer) * 4) + car.steer * 0.1 - counter * 1.15, -0.38, 0.38)
  state.turnSpeed = k * car.v + car.yawRate
}

export function wheelMotion(state, car, x, z, radius) {
  // Inside and outside wheels follow different radii. The angle of the
  // inside front wheel is larger, with countersteer on breakaway.
  const steering =
    z < -0.65 ? Math.atan2(Math.tan(state.steer) * WHEELBASE, WHEELBASE - x * Math.tan(state.steer)) : 0
  const longitudinal = car.v - x * state.turnSpeed
  const lateral = car.vx - z * state.turnSpeed
  const speed = Math.hypot(longitudinal, lateral)
  const spin = car.braking ? 0.82 : car.drifting && z > 0 ? 1.22 : car.muddy ? 1.14 : 1
  const compression = Math.abs(car.x + x) > 8.4 ? 0.032 : 0
  // Unload the wheel over the first 12 cm and retract it before touchdown.
  const travel = car.air ? -Math.min(0.048, car.lift * 0.4) : compression
  return { steering, omega: (speed * spin) / radius, travel }
}
