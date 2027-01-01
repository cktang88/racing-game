import { MathUtils, Vector3 } from 'three'
import { CUT_CENTER } from '../shared/track.js'
import { JUMP } from '../shared/surfaces.js'
import { onCourse } from './run-out.js'
import { tailKits } from './aero-layout.js'

const { sin, cos, exp, atan, atan2, tan, abs, min, max } = Math
const { clamp, smoothstep, DEG2RAD, RAD2DEG } = MathUtils

// Space for the right rear quarter shot. Include traffic approaching
// from behind the normal draw cutoff so a passing wing never forces
// an abrupt correction. A car on the far side can stay in the shot.
function finishRoom(track, me, field) {
  let space = 1
  for (const other of field) {
    if (other === me || other.id === me.id || !onCourse(other, me, track)) continue
    const gap = track.gap(other.s - me.s)
    if (gap <= -19 || gap >= 10) continue
    const dx = other.x - me.x
    space = min(
      space,
      max(
        smoothstep(-gap, 6, 19),
        smoothstep(gap, -0.5, 10),
        smoothstep(-dx, 0, 2.85),
        smoothstep(dx, 3.15, 6.9)
      )
    )
  }
  return space
}

export function chaseCamera(camera, focus) {
  let nitro = 0,
    kick = 0,
    pulse = 0,
    jolt = 0,
    thump = 0,
    age = 0,
    ahead,
    azimuth,
    yawRate = 0,
    correction = 0,
    room,
    speed,
    cross,
    riseSpeed,
    lean = 0
  const driver = new Vector3()
  const rival = new Vector3()
  function reset() {
    nitro = age = thump = jolt = kick = pulse = lean = 0
    cross = riseSpeed = speed = ahead = room = azimuth = undefined
    yawRate = correction = 0
  }
  function impact(strength, side = 0, source) {
    const raw = clamp(strength || 0, 0, 1)
    if (!raw) return
    // Cones give way. Solid scenery needs a readable bump even on a
    // glancing blow, while ordinary panel contact scales with impulse.
    let intensity = raw
    if (source === 'cone') intensity = min(0.26, 0.12 + raw * 0.65)
    else if (source && source !== 'car') intensity = min(1, 0.24 + raw * 0.82)
    if (source && thump && age < 0.13 && intensity <= thump + 0.08) return
    if (intensity * 0.54 < jolt) return
    jolt = intensity * 0.54
    thump = source ? intensity : 0
    age = 0
    pulse = side * intensity * 0.28
  }
  function aim(track, c, dt, raceTime, ticks, calm, view, field) {
    const launch = calm || ticks == null ? 0 : 1 - smoothstep(ticks, 0, 64)
    nitro += ((c.boosting ? 1 : 0) - nitro) * (1 - exp(-dt * 8))
    // Solve the kick under a decaying impulse over the frame. The same
    // collision has the same displacement at 30, 60 and 120 Hz. Start the
    // shake at contact so a hit never begins at a random maximum.
    jolt = max(jolt - dt, 0)
    age += dt
    const quick = exp(-dt * 32),
      slow = exp(-dt * 10)
    kick = kick * quick + pulse * (32 / 22) * (slow - quick)
    pulse *= slow
    if (calm) reset()
    // Use the same short response for steering, overspeed and the light
    // trails. The film reads the eased velocities in the road frame.
    const follow = 1 - exp(-dt * 22)
    speed = speed === undefined ? c.v : speed + (c.v - speed) * follow
    lean += ((calm ? 0 : c.steer) - lean) * follow
    const ascent = c.air ? (c.vy ?? 0) : c.lift ? c.v * tan(c.tilt || 0) : 0
    const lateral = c.vx || 0
    cross = cross === undefined ? lateral : cross + (lateral - cross) * follow
    riseSpeed = riseSpeed === undefined ? ascent : riseSpeed + (ascent - riseSpeed) * follow
    // Back away from the grid to show the front row and starting lights.
    const distance = view === 'wide' ? 1 : view === 'close' ? -1 : 0
    const h = c.lift || 0
    const portrait = 1 - smoothstep(camera.aspect, 0.84, 1.32)
    // The largest wing on long-travel suspension sits a metre above
    // the standard roof. Keep a sightline to the apex over that wing.
    const roofKit = c.aero === 'wing' || tailKits[c.aero]
    const rise =
      (c.chassis === 'lift' || c.chassis === 'hover' ? 0.32 : 0) +
      (c.aero === 'wing' ? 0.67 : c.aero === 'fin' ? 0.35 : (tailKits[c.aero]?.rise ?? 0))
    // Keep the rear wheels in view on very tall phones. Split the
    // correction between boom length and FOV to limit distortion.
    const tight = max(1, (distance < 0 ? 0.51 : 0.49) / max(0.28, camera.aspect))
    const tilt = c.tilt || 0
    camera.clearViewOffset()
    // A shorter boom holds the car in frame through a boost. Keep the
    // static reduced-motion camera and the full grid view. Approach at
    // road speed, allowing more room for lateral drift and jump pitch.
    const moving = calm ? 0 : (1 - portrait) * (1 - launch) * smoothstep(c.v, 3, 30)
    const chase = distance === 0 ? moving : 0
    const low = distance < 0 ? moving : 0
    const rollRoom = calm ? 0 : smoothstep(abs(c.yaw || 0), 0.13, 0.46)
    const swing = chase * (1 - 0.22 * rise - 0.12 * rollRoom - 0.66 * smoothstep(h, 0.12, 2.45))
    const drive = calm ? 0 : (1 - launch) * smoothstep(c.v, 8, 36)
    // Let the flag clear the roof before swinging down beside the tail.
    // Key the shot to official time for a stable paused replay. The entire
    // sequence stays behind the car. Keep the tall phone and calm framing.
    const flag =
      calm || c.finish == null || c.route ? 0 : (1 - portrait) * smoothstep(raceTime - c.finish, 0.05, 1.42)
    const clear = flag && field ? finishRoom(track, c, field) : 1
    const reveal = flag * (1 - 0.77 * rollRoom) * (1 - 0.75 * smoothstep(h, 0.12, 2))
    const degrees =
      50 -
      reveal * 3.8 +
      portrait * (18 + 3 * drive) +
      (calm ? 2 : speed * 0.043) +
      nitro * (5.5 - chase * 2.25 - low * 2.5) +
      distance * 1.6
    const tangent = tan(degrees * DEG2RAD * 0.5) * tight ** 0.76
    camera.fov = tight === 1 ? degrees : 2 * atan(tangent) * RAD2DEG
    const p = track.sample(c.s, c.x, c.route)
    let x = c.x,
      bend = p.curvature,
      shoulder = 1
    // A split uses a new lane origin. Carry the main track's framing
    // through the seam and settle into the narrower road over 18 metres.
    if (c.route) {
      const cut = track.cuts[c.route - 1],
        s = track.local(c.s)
      shoulder = 1 - smoothstep(min(s - cut.start, cut.end - s), 0, 18)
      if (shoulder > 0) {
        x += cut.side * CUT_CENTER * shoulder
        const main = track.sample(c.s)
        bend += (main.curvature - bend) * shoulder
        // A fork can head downhill at the same time as the parent road
        // bends sharply. Blend both the grade and the boom correction.
        p.pitch += (main.pitch - p.pitch) * shoulder
      }
    }
    const back =
      6.52 -
      reveal * 0.29 -
      swing * (0.52 + nitro * 0.24) -
      low * (0.25 + nitro * 0.23) * (1 - smoothstep(h, 0.05, 1.6)) +
      portrait * 2.08 +
      launch * (1.06 - 0.69 * portrait) +
      nitro * 0.38 +
      distance * (distance > 0 ? 1.32 : 0.42) +
      rise +
      min(1.6, (tight - 1) * 2.5)
    // A short pitch oscillation still reads when the rail limits sway.
    // Settle before the next contact and leave steady grinding to the audio.
    const nod = thump && age < 0.31 ? thump * 0.013 * sin(age * 44) * (1 - age / 0.31) ** 2 : 0
    const shake = jolt * 0.095 * (thump ? 1 - smoothstep(age, 0.1, 0.31) : 1)
    const sway = kick + shake * sin(age * 55) + (calm ? 0 : lean * 0.11)
    const angle = p.heading + clamp(bend * 3.7, -0.09, 0.09)
    const right = cos(angle),
      along = sin(angle)
    let slide = sway + reveal * (0.13 + 1.73 * clear)
    const eyeX = p.x - along * back
    const eyeZ = p.z + right * back
    // The rear boom can swing outside a guardrail even with all four
    // wheels inside. Keep its end inside the road under signs and flags.
    if (shoulder && abs(x) > 3.1) {
      const near = track.sample(c.s - back)
      const lane = (eyeX - near.x) * cos(near.heading) + (eyeZ - near.z) * sin(near.heading)
      const outward = Math.sign(x) * (lane - x + slide)
      if (outward > 0) slide -= Math.sign(x) * outward * smoothstep(abs(x), 3.1, 7.92) * shoulder
    }
    const height =
      2.6 -
      swing * 0.163 +
      portrait * 0.41 +
      distance * (distance > 0 ? 0.76 : 0.57) +
      // Give the wagon's roof mount room in close view. On steep
      // descents, also clear the outer wing as the next bend drops away.
      (roofKit && distance < 0 && c.model === 'estate' && c.chassis !== 'formula' ? 0.365 : 0) +
      (roofKit ? 0.44 * smoothstep(-p.pitch, 0.085, 0.18) : 0) +
      rise * 1.22 -
      reveal * (distance < 0 ? 0.34 : 0.63) * (0.38 + clear * 0.62)
    const y = p.y + height - back * p.pitch + (0.85 + 0.14 * rise) * h + shake * sin(age * 43)
    camera.position.set(eyeX + right * slide, y, eyeZ + along * slide)
    const lane = -x * (0.0105 - 0.004 * portrait)
    let yaw = angle - atan2(slide - sway * 0.32, back - 1.26 * reveal) + lane * (1 - 0.85 * flag)
    // Let the eyes lead the car by about half a second at speed. Turn
    // the lens in place so that bends never swing the boom into signs.
    // Blend the aim point across both ends of a shortcut with the boom.
    let pan = 0
    if (drive > 0) {
      const station = c.s + 38
      const point = track.sample(station, 0, c.route)
      if (c.route && shoulder > 0) {
        const road = track.sample(station)
        point.x += (road.x - point.x) * shoulder
        point.z += (road.z - point.z) * shoulder
      }
      const dx = point.x - camera.position.x,
        dz = point.z - camera.position.z,
        r = cos(yaw),
        f = sin(yaw)
      const offset = atan2(dx * r + dz * f, dx * f - dz * r)
      // A sideways car already fills more of the frame. Share one soft
      // limit between the lane, the sideways rear axle and the look ahead.
      const limit = 0.126 - portrait * 0.05
      const slip = (c.yaw || 0) * 0.135
      pan = (limit * Math.tanh((0.36 * offset + lane + slip) / limit) - lane - slip) * drive
    }
    ahead = ahead === undefined ? pan : ahead + (pan - ahead) * (1 - exp(-dt * 15))
    yaw += ahead * (1 - 0.9 * flag)
    // Carry turn rate through small kinks without dragging behind a
    // steady corner. A large position correction starts a clean shot.
    if (azimuth !== undefined && dt > 0 && !calm) {
      const expected = azimuth + yawRate * dt
      const error = atan2(sin(yaw - expected), cos(yaw - expected))
      const gain = 1 - exp(-dt * 24)
      if (abs(error) < 0.14) {
        correction = clamp(error, -0.03, 0.03) * (1 - gain) ** 2
        yawRate += (error * gain * gain) / dt
      } else yawRate = correction = 0
    }
    // A paused replay may redraw after a texture load or a resize.
    // Reapply the last correction without advancing the turn filter.
    if (correction) {
      // Orbit around the rear axle so a delayed turn does not drag the
      // tail across the screen. Give way to the guardrail and impacts.
      const orbit = (1 - smoothstep(abs(x), 3.1, 7.92)) * (1 - smoothstep(jolt, 0, 0.2))
      const drift = correction * (back - 1.65) * orbit
      camera.position.x += right * drift
      camera.position.z += along * drift
      yaw -= correction
    }
    azimuth = yaw
    // Hold the rear in the lower part of the frame on crests, ramps,
    // jumps and sharp changes in grade. Leave room beneath the diffuser
    // as the nose pitches up. A low view keeps a lower horizon.
    const frame =
      0.674 -
      reveal * 0.038 -
      chase * (0.011 + 0.009 * rollRoom + 0.012 * rise) -
      0.067 * portrait +
      (distance < 0 ? -0.054 + 0.04 * portrait : 0) +
      rise * (0.067 - 0.048 * portrait)
    const zoom = tangent * 2
    let target = min(0.018 + 0.082 * h, max(0, tilt) * 0.25)
    // Begin making room as the front tyres climb the deck. Waiting for
    // lift at the centre of the chassis crops the long tail of a trike.
    if (drive && !c.air && !c.route) {
      for (const ramp of track.ramps) {
        const entry = track.gap(ramp.s - c.s) - JUMP.run
        if (entry > 10 || entry < -5) continue
        const edge = abs(ramp.x - c.x) - (ramp.width ?? JUMP.half)
        const approaching = (1 - smoothstep(entry, 0, 10)) * smoothstep(entry, -5, -1)
        target = max(target, 0.041 * drive * approaching * (1 - smoothstep(edge, 0.08, 1.52)))
      }
    }
    room = room === undefined ? target : room + (target - room) * follow
    const q = frame + launch * 0.016 - nitro * (0.023 - 0.011 * portrait) - room * (1 - 0.67 * portrait)
    const anchor = height - 0.805 - (back - 1.65) * p.pitch - 0.095 * h
    const pitch = atan2(-anchor, back - 1.65) + atan((q - 0.5) * zoom) + nod
    camera.lookAt(camera.position.x + sin(yaw), y + tan(pitch), camera.position.z - cos(yaw))
    if (!calm) camera.rotateZ(kick * 0.09 + lean * (0.011 + 0.021 * smoothstep(abs(c.yaw || 0), 0.09, 0.31)))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    driver.set(p.x, p.y + h + 0.865, p.z).applyMatrix4(camera.matrixWorldInverse)
    focus.set(p.x + sin(p.heading) * 8, p.y + p.pitch * 8, p.z - cos(p.heading) * 8)
  }

  // A rival in phase or falling off a ramp may pass through the boom.
  // Intersect its body with the sightline to the driver at the rival's
  // depth. This also works across the two coordinate systems at a fork.
  function obscures(p, c, gap) {
    if (gap >= -0.5) return false
    rival.set(p.x, p.y + c.lift + 0.965, p.z).applyMatrix4(camera.matrixWorldInverse)
    // The end of a phone or wide boom can be more than ten metres
    // behind the driver. Retain the nose of a passing car until it
    // leaves the frame, including the shorter line inside a bend.
    const raised = c.chassis === 'lift' || c.chassis === 'hover' ? 0.34 : 0
    const wing = c.aero === 'wing' ? 0.56 : (tailKits[c.aero]?.rise ?? 0)
    if (gap <= -5.2) {
      const clip = camera.projectionMatrix.elements
      const depth = -rival.z
      if (depth < -2.8 || abs(rival.x) * clip[0] > depth + 2.7 + 1.55 * clip[0]) return true
      // In clip space the bottom edge is y = -w. Allow for the
      // forward reach of the bonnet and the taller, shorter cabin.
      const bottom = (1 - clip[9]) * depth + rival.y * clip[5]
      const lip = 2.66 + clip[5] * (raised + 2.5 * abs(c.tilt || 0))
      const roof = 1.14 + clip[5] * (0.79 + raised + wing)
      if (bottom < -max(lip, roof)) return true
    }

    // A rival in mid-air may cross the boom even as its own centre is
    // behind the eye. Test in its local frame before dividing by depth.
    const rx = camera.position.x - p.x,
      rz = camera.position.z - p.z
    if (rx * rx + rz * rz < 10) {
      const heading = p.heading + (c.yaw || 0)
      const side = rx * cos(heading) + rz * sin(heading)
      const ahead = rx * sin(heading) - rz * cos(heading)
      const up = camera.position.y - p.y - c.lift - ahead * ((p.pitch || 0) + (c.tilt || 0))
      if (abs(side) < 1.36 && abs(ahead) < 2.76 && up > -0.24 && up < 1.78 + raised + wing) return true
    }
    const ratio = rival.z / driver.z
    if (ratio <= 0 || ratio >= 1) return false
    const x = rival.x - driver.x * ratio
    const y = rival.y - driver.y * ratio
    // The roof is narrower than the body. Keep the outer shoulders of
    // cars passing beside us and the space under a clean jump visible.
    return abs(y) < 1.25 && abs(x) < 1.45 + 0.3 * min(y, 0)
  }
  return {
    aim,
    reset,
    impact,
    obscures,
    get thrust() {
      return nitro
    },
    get lateralSpeed() {
      return cross
    },
    get verticalSpeed() {
      return riseSpeed
    },
    get forwardSpeed() {
      return speed
    }
  }
}
