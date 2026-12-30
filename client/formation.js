// Parameter along the surveyed display path, in seconds. Each driver
// enters the two sections independently. X is east.
export const showPeriod = 47
const east = 5.33,
  westward = 33.1

// Camera trials put the best approach to the eastern pass at 130 m
// and the run over the bay at 1975 m. Once the planes reach the
// foreground they keep their speed, even if the driver locks up.
export function faroClock() {
  let leg, progress
  return (s, speed, dt, reset) => {
    const next = s < 1010 ? east : westward
    const crossing = next === east ? 130 : 1975
    if (leg !== next || reset || progress < -1.6) {
      const estimate = (s - crossing) / Math.max(12, speed)
      // A late boost or correction may move the predicted arrival by
      // seconds. Once in the draw radius, approach without teleporting.
      progress =
        leg !== next || reset || progress < -6
          ? estimate
          : Math.max(progress, Math.min(progress + 3 * dt, estimate))
      leg = next
    } else progress += dt
    // Never wrap back onto the other display when waiting beside the bay.
    return s > 0 && Math.abs(progress) < 8.8 ? leg + progress : null
  }
}

// State is reused for each trail sample, with no Three.js dependency in
// the audio graph. Velocities in m/s are the analytic path derivatives.
export function formation(t, state) {
  const phase = t - showPeriod * Math.floor((t + 4) / showPeriod)
  const west = phase >= 18
  const u = phase - (west ? westward : east)
  const speed = west ? -91 : 90
  const yaw = west ? 1.45 : -0.24
  const a = west ? 7 : 6
  const hill = Math.sqrt(u * u + 0.8)
  const out = Math.max(0, west ? u - 2.6 : u + 0.49)
  const entry = Math.min(0, west ? u + 2.6 : u + 1.25)
  state.vx = Math.cos(yaw) * speed
  state.vz = Math.sin(yaw) * speed
  state.x = (west ? -598 : 31) + u * state.vx
  state.z = (west ? 68 : -231) + u * state.vz
  // Climb clear of the sea stack just beyond the palms. Approach in
  // a higher arc over the fleet so the team forms beyond the fog.
  const dive = 6.1 + (west ? 0 : 3.2)
  state.y = (west ? 57 : 29) + a * (hill - 0.9) + 10.45 * out * out + dive * entry * entry
  state.vy = (a * u) / hill + 20.9 * out + 2 * dive * entry
  state.yaw = -yaw + (west ? Math.PI : 0)
  state.pitch = Math.atan2(state.vy, Math.abs(speed))
  state.roll = (west ? -1 : 1) * (0.45 + 0.22 * Math.sin(u * 0.8))
  state.age = u
  return Math.abs(u) < 8.8
}
