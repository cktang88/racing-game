// Seconds since the hull left the water. Keep the approach in step with
// the driver through the Marina Cut, then let the climb finish on its own.
export function scoopClock() {
  let phase
  return (s, speed, dt, reset) => {
    const arrival = 2.21 + (s - 1255) / Math.max(12, speed)
    if (reset || phase === undefined || phase < -3.8) phase = arrival
    else if (phase < 1.42 && speed >= 12) {
      const change = (arrival - phase - dt) * Math.min(1, dt * 3)
      phase += dt + Math.max(-0.38 * dt, Math.min(0.34 * dt, change))
    } else phase += dt
    return s > 0 && phase >= -3.8 && phase < 7 ? phase : null
  }
}

// The open channel lies between two moving fleets. Climb out on a
// northerly run and bank inland. Position and velocity are in metres
// and metres per second, including on a backwards seek.
export function scoop(t, p) {
  const h = Math.max(0, t)
  const turn = Math.max(0, t - 1.28)
  const rise = Math.min(2.34, h)
  p.age = t
  p.x = 99 + 7.7 * t + 1.63 * turn * turn
  p.z = 359 - 50 * t
  p.y = 1.16 + 4.28 * rise * (2 * h - rise)
  p.vx = 7.7 + 3.26 * turn
  p.vz = -50
  p.vy = 8.56 * rise
  p.yaw = Math.atan2(-p.vz, p.vx)
  p.pitch = Math.atan2(p.vy, Math.hypot(p.vx, p.vz)) + 0.066
  p.roll = 0.39 * Math.sin(Math.min(Math.PI, turn * 1.18))
  return p
}
