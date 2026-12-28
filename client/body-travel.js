// The body pivots around the two road axles. Keep the wheel centres
// fixed on their contact patches when a compressed corner hits its stop.
export function bumpStops(state, car) {
  if (car.chassis === 'lift' || car.chassis === 'hover') return
  // Roll into a 32 mm kerb over a tyre width before the hub reaches it.
  const q = Math.max(0, Math.min(1, (Math.abs(car.x) - 7.04) / 0.32))
  const rise = 0.016 * q * q * (3 - 2 * q)
  const bank = Math.sign(car.x) * rise
  const cross = 1.09 * state.roll - bank
  const along = 1.58 * state.pitch
  const span = Math.abs(cross) + Math.abs(along)
  // The narrower Volt arches and the turning front wheels have less room.
  const slim = car.model === 'volt'
  const turn = Math.abs(state.steer)
  const front = (slim ? 0.033 : 0.045) - 0.05 * turn
  const rear = slim ? 0.03 : 0.052
  // The two axle limits ramp in over the last 14 mm of compression.
  const over = Math.abs(cross) + rise - state.heave + Math.max(-along - front, along - rear)
  if (over <= -0.007) return
  const reaction = over >= 0.007 ? over : (over + 0.007) ** 2 / 0.028
  // Distribute the correction between heave and lean. At maximum
  // extension, unwind more lean so the unloaded wheel stays in its arch.
  const sag = Math.min(reaction, Math.max(0, span + state.heave - rise - 0.084))
  const unwind = Math.min(span, (reaction + sag) * 0.5)
  const scale = span ? 1 - unwind / span : 1
  state.roll = (cross * scale + bank) / 1.09
  state.pitch *= scale
  state.heave += reaction - unwind
}
