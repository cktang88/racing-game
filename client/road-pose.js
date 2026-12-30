import { MathUtils, Vector3 } from 'three'
import { JUMP, PAD, padSpan } from '../shared/surfaces.js'

const up = new Vector3(0, 1, 0)
const slope = JUMP.height / JUMP.run
const plate = 0.033
const clamp = n => Math.max(0, Math.min(1, n))

// The spline measures distance along the middle of the lane. Each metre
// covers less horizontal ground on the inside of a bend, but the rise
// stays the same across its width. The launcher rises per metre of spline.
function gradeAt(p, x, ramp = 0) {
  return Math.atan2(Math.sin(p.pitch) + ramp, Math.cos(p.pitch) - p.curvature * x)
}

function plateHeight(track, c) {
  if (c.air) return plate * clamp(c.air * 12)
  if (c.lift > 0) return plate
  if (c.muddy) return 0.023
  if (c.route) return 0
  // Blend the 33 mm of deck thickness over a wheelbase as the axles run
  // on and off boost plates. No change to the boost activation area.
  for (const pad of track.pads) {
    const d = Math.abs(track.gap(c.s - pad.s)) - padSpan(pad)
    const w = Math.abs(c.x - pad.x) - PAD.half
    if (d < 1.4 && w < 0.9) return plate * Math.min(1, 0.5 - d / 2.8) * Math.min(1, 0.5 - w / 1.8)
  }
  return 0
}

// The simulation measures ramp height at the vehicle centre. During
// entry the front wheels climb first. Span both contact points until
// the rear axle reaches the same slope. Blend the 33 mm step at the
// foot as each axle rolls over the edge of the first plate.
function riseOnDeck(d) {
  return Math.max(0, d) * slope + plate * clamp((d + 0.15) / 0.22)
}

export function alignToRoad(model, c, p, track, dt = 1 / 60) {
  const data = model.userData
  const ramp = c.lift > 0 && !c.air
  data.roadHeading = p.heading
  data.roadPitch = gradeAt(p, c.x)
  data.clearance = 0.002 + plateHeight(track, c)
  // On a steep switchback the two axles straddle different gradients.
  // Project the wheelbase onto the inside line in road coordinates. In a
  // drift the leading tyre also sits on a different radius. The mean
  // longitudinal × lateral offset of the four contact patches is
  // (halfWheelbase² - halfTrack²) sin(yaw) cos(yaw).
  if (!c.air && !c.lift && Math.abs(p.pitch) > 0.08) {
    const radius = Math.max(0.65, Math.cos(p.pitch) - c.x * p.curvature)
    const heading = Math.cos(c.yaw) * Math.cos(data.roadPitch)
    const span = (1.407 * heading) / (radius * (p.rate ?? 1))
    const front = track.sample(c.s + span, 0, c.route)
    const rear = track.sample(c.s - span, 0, c.route)
    const blend = MathUtils.smoothstep(Math.abs(p.pitch), 0.08, 0.14)
    // A changing radius moves the contact stations forward or backward
    // together. Correct the centre displacement of that pair.
    const bend = ((front.curvature - rear.curvature) * c.x * span * Math.sin(p.pitch)) / (4 * radius)
    const tilt = (1.15 * Math.sin(c.yaw) * heading * Math.sin(p.pitch) * p.curvature) / (radius * radius)
    const correction = (front.y + rear.y) * 0.5 - p.y + tilt + bend - 0.002
    data.clearance += correction * blend
  }
  // A hop changes the velocity vector in one tick. Pitch the body
  // progressively as the rear wheel leaves the road. At 1.7 metres
  // the entire car is clear and a ramp launch keeps its deck angle.
  const tilt = c.air ? c.tilt * MathUtils.smoothstep(c.lift, 0, JUMP.height) : c.tilt
  let pitch = ramp ? gradeAt(p, c.x, slope) : data.roadPitch + tilt
  if (!c.route && (c.air || c.lift < 0.4)) {
    for (const feature of track.ramps) {
      const d = JUMP.run - track.gap(feature.s - c.s)
      if (d < -(c.air ? 4.8 : 2.5) || d > JUMP.run + 10) continue
      const edge = Math.abs(feature.x - c.x) - (feature.width ?? JUMP.half)
      // On a shallow side approach the inner front tyre can touch the
      // first plate before the chassis reaches its driveable strip.
      const straddle = !c.air && !ramp
      if (straddle ? edge > 0.78 || d > 3 || (edge <= 0 && d > 0) : edge > (c.air ? 1 : 0)) continue
      const rate = Math.max(0.65, Math.cos(p.pitch) - p.curvature * c.x)
      const scale = Math.cos(c.yaw) / rate
      const nose = 1.405 * scale
      const tail = (c.chassis === 'trike' ? 2.05 : 1.41) * scale
      if (d < -nose - (c.air ? 2.1 : 0.15)) continue
      // The single wheel trails the rear axle of the other chassis.
      const rear = riseOnDeck(d - tail)
      const grade = (riseOnDeck(d + nose) - rear) / (nose + tail)
      const deck = rear + tail * grade
      const tangent = gradeAt(p, c.x, grade)
      if (c.air) {
        // Keep the car tangent to the ramp until the tyres clear it.
        // Carry the launch slope past the lip for the rear axle, then
        // ease back to the flight path as the suspension unloads.
        const gap = c.lift + data.clearance - Math.min(deck, JUMP.height + plate)
        const beyond = JUMP.run + tail
        const side = 1 - MathUtils.smoothstep(edge, 0, 1)
        const skimming = c.vy < 0 && edge > 0 ? MathUtils.smoothstep(gap, -0.25, 0.035) : 1
        const weight =
          side *
          skimming *
          (1 - MathUtils.smoothstep(d, beyond, beyond + 6)) *
          MathUtils.smoothstep(d + nose, -2.1, 0.08)
        const landing = c.vy < 0 ? Math.min(-c.vy * 0.035, 0.36) : 0
        pitch +=
          (tangent - pitch) * weight * (1 - MathUtils.smoothstep(Math.abs(gap), landing, 1.2 + landing * 2.7))
        // A car dropping off the side or passing underneath the lip
        // must stay on its falling trajectory. Bound the support at
        // the largest single tick of travel up the slope plus droop.
        if (c.vy > 0) {
          const drop = Math.min(0.048, c.lift * 0.4) // wheelMotion
          const lift = MathUtils.clamp(deck + drop + 0.008 - c.lift - data.clearance, 0, 0.22)
          data.clearance += weight * MathUtils.smoothstep(gap, -0.15, -0.07) * lift
        }
      } else {
        const contact = straddle
          ? (1 - MathUtils.smoothstep(edge, 0, 0.78)) * (1 - MathUtils.smoothstep(d, 1.14, 3))
          : 1
        data.clearance = 0.002 + (straddle && edge > 0 ? Math.min(0.142, deck) : deck - c.lift) * contact
        pitch += (tangent - pitch) * contact
      }
      break
    }
  }
  // A hop can reverse the vertical velocity while the car is already
  // airborne. Let the nose follow over a few frames. Gate on continuous
  // flight so a new network pose never inherits an unrelated old angle.
  if (c.air && data.flight && Math.abs(c.s - data.station) < Math.max(1.8, 95 * dt)) {
    const limit = (c.vy > 0 ? 3.25 : 4.4) * dt
    pitch = data.roadPitch + MathUtils.clamp(pitch - data.roadPitch, data.tilt - limit, data.tilt + limit)
  }
  // The trike wheel can swing outside the lip before its spring
  // unloads. Reserve 17 mm through the first wheelbase of flight.
  if (c.chassis === 'trike' && (ramp || (c.air && !c.hopFlight && c.vy > 0)))
    data.clearance += 0.017 * MathUtils.smoothstep(c.lift, 1.42, 1.66) * (1 - MathUtils.smoothstep(c.lift, JUMP.height + 0.42, JUMP.height + 0.95))
  data.flight = c.air
  data.station = c.s
  data.tilt = pitch - data.roadPitch
  model.position.set(p.x, p.y + data.clearance + c.lift, p.z)
  // A drift rotates around the road normal. Rotating about world Y
  // instead raises one tyre off the surface and sinks the opposite tyre.
  model.rotation.set(pitch, -p.heading, 0, 'YXZ')
  model.rotateOnAxis(up, -c.yaw)
  if (data.shadow) {
    data.shadow.visible = !c.air
    data.shadow.position.y = ramp ? 0.039 : 0.028
  }
}
