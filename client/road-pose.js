import { MathUtils, Vector3 } from 'three'
import { JUMP, PAD } from '../shared/surfaces.js'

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
    const d = Math.abs(track.gap(c.s - pad.s)) - PAD.span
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

export function alignToRoad(model, c, p, track) {
  const data = model.userData
  const ramp = c.lift > 0 && !c.air
  data.roadHeading = p.heading
  data.roadPitch = gradeAt(p, c.x)
  data.clearance = 0.002 + plateHeight(track, c)
  // A hop changes the velocity vector in one tick. Pitch the body
  // progressively as the rear wheel leaves the road. At 1.7 metres
  // the entire car is clear and a ramp launch keeps its deck angle.
  const tilt = c.air ? c.tilt * MathUtils.smoothstep(c.lift, 0, JUMP.height) : c.tilt
  let pitch = ramp ? gradeAt(p, c.x, slope) : data.roadPitch + tilt
  if (!c.route && (c.air || c.lift < 0.4)) {
    for (const feature of track.ramps) {
      const d = JUMP.run - track.gap(feature.s - c.s)
      if (d < -2.5 || d > JUMP.run + 10 || (d > 0 && !ramp && !c.air)) continue
      const edge = Math.abs(feature.x - c.x) - JUMP.half
      if (edge > (c.air ? 1 : 0)) continue
      const rate = Math.max(0.65, Math.cos(p.pitch) - p.curvature * c.x)
      const scale = Math.cos(c.yaw) / rate
      const nose = 1.405 * scale
      const tail = (c.chassis === 'trike' ? 2.05 : 1.41) * scale
      if (d < -nose - 0.15) continue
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
        const weight = side * (1 - MathUtils.smoothstep(d, beyond, beyond + 6))
        pitch += (tangent - pitch) * weight * (1 - MathUtils.smoothstep(Math.abs(gap), 0, 1.2))
        // A car dropping off the side or passing underneath the lip
        // must stay on its falling trajectory. Bound the support at
        // the largest single tick of travel up the slope plus droop.
        if (c.vy > 0) {
          const drop = Math.min(0.048, c.lift * 0.4) // wheelMotion
          const lift = MathUtils.clamp(deck + drop + 0.008 - c.lift - data.clearance, 0, 0.22)
          data.clearance += weight * MathUtils.smoothstep(gap, -0.15, -0.07) * lift
        }
      } else {
        data.clearance = 0.002 + deck - c.lift
        pitch = tangent
      }
      break
    }
  }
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
