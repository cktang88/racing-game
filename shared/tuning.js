// Metres, seconds and percentage points of boost. The simulation and
// the driver's instruments share one source for all advertised rewards.
export const LAPS = 4
// Circuit defaults always apply to online and championship races. Local
// sprints also carry the format on the cars for camera and sound helpers.
export function lapsFor(track, event) {
  if (event?.oneLap === true) return 1
  const id = typeof track === 'string' ? track : track.id
  return id === 'delta' ? 2 : id === 'spire' || id === 'vale' ? 3 : LAPS
}

export const RACE_LIMIT = 360
export const TUNE = {
  turbo: 2.65,
  boltRange: 130,
  siphonRange: 95,
  pulse: 36,
  pulseBurst: 0.85,
  mine: 15,
  shield: 10,
  parry: 2,
  hop: 2.15,
  cell: 58,
  magnet: 14,
  reach: 2.8,
  pack: 2.79,
  pursuit: 5,
  relay: 10,
  apex: 6.57,
  apexCharge: 7,
  // Timed traits share one cooldown, HUD duration and tank reward.
  // A burst gives free thrust for the timer's duration.
  pass: { seconds: 1.9, cooldown: 2.6, charge: 21, burst: true },
  sling: { seconds: 2.1, cooldown: 3.4, charge: 7, burst: true },
  rebound: { seconds: 1.6, cooldown: 7.5, charge: 10, burst: true },
  trail: { seconds: 1.65, cooldown: 2.2, charge: 17, burst: true },
  vault: { seconds: 1.3, straight: 1.75, cooldown: 2, charge: 8, burst: true },
  sting: { seconds: 1.95, cooldown: 2.25, charge: 35, burst: true },
  aegis: { seconds: 4, cooldown: 1, charge: 33 },
  mimic: { seconds: 1.7, cooldown: 4.5, charge: 16 },
  clean: 3.555,
  driftCharge: 9,
  driftReady: 0.28,
  driftCurve: 0.0028,
  driftWidth: 6.35,
  driftMax: 1.65,
  flowCharge: 16,
  flow: 1.48,
  ignite: 17,
  baseRecharge: 2.8,
  push: 2.61,
  overdrive: 3.15,
  // A full charge requires both forward travel and powered time on blue.
  pad: 3,
  padKick: 40 / 3.6,
  padRun: 40,
  padTime: 0.5,
  ramp: 1.4,
  // Strips, jumps, traits and catch-up all share one ceiling above the
  // car's Turbo speed. Free boost from every source shares one bank.
  headroom: 25 / 3.6,
  bank: 4
}

export function topSpeed(setup) {
  return setup.cruise + TUNE.push + setup.pull + (setup.overdrive ?? TUNE.overdrive) + TUNE.headroom
}

// Holding a clean arc continues to build up the free burn after ignition.
export function driftBurst(bank) {
  const base = bank * 0.82 + Math.min(0.18, bank * 0.65)
  return Math.min(TUNE.driftMax, base + Math.max(0, bank - 1.25) * 0.45)
}

// Part of a free burst survives the next reward. Preserve a long
// remaining timer when crossing a short feature.
export function burstTime(remaining, seconds) {
  return Math.max(remaining, Math.min(TUNE.bank, remaining * 0.22 + seconds))
}
export function burst(car, seconds) {
  car.turbo = burstTime(car.turbo, seconds)
}
