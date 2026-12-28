// Metres, seconds and percentage points of boost. The simulation and
// the driver's instruments share one source for all advertised rewards.
export const TUNE = {
  turbo: 2.65,
  pulse: 22,
  mine: 10,
  shield: 6,
  parry: 1.45,
  hop: 1.85,
  cell: 58,
  magnet: 14,
  pack: 3.8,
  pursuit: 7,
  relay: 13,
  apex: 5.6,
  clean: 3.7,
  driftCharge: 9,
  flowCharge: 17,
  flow: 1.6,
  ignite: 17,
  baseRecharge: 2.8,
  push: 2.9,
  overdrive: 3.5,
  pad: 1.53,
  ramp: 1.4
}

// Part of a free burst survives the next reward. Preserve a long
// remaining timer when crossing a short feature.
export function burst(car, seconds) {
  car.turbo = Math.max(car.turbo, Math.min(4, car.turbo * 0.22 + seconds))
}
