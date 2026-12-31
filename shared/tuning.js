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
  turbo: 2.5,
  boltRange: 130,
  siphonRange: 95,
  pulse: 35,
  pulseBurst: 1,
  mine: 15,
  shield: 10,
  parry: 2,
  hop: 2,
  cell: 58,
  magnet: 15,
  reach: 3,
  // Extra speed in m/s. Both are 15 km/h.
  pack: 15 / 3.6,
  pursuit: 6,
  relay: 15,
  // Distances in metres and speeds in m/s that switch a power on.
  packRange: 10,
  pursuitGap: 10,
  relayRange: 20,
  cleanSpeed: 120 / 3.6,
  trailSpeed: 100 / 3.6,
  driftSpeed: 60 / 3.6,
  // Timed traits share one cooldown, HUD duration and tank reward.
  // A burst gives free thrust for the timer's duration.
  rebound: { seconds: 1.5, cooldown: 7, charge: 10, burst: true },
  trail: { seconds: 1.5, cooldown: 2, charge: 15, burst: true },
  vault: { seconds: 1.5, straight: 2, cooldown: 2, charge: 10, burst: true },
  sting: { seconds: 2, cooldown: 2, charge: 35, burst: true },
  aegis: { seconds: 4, cooldown: 1, charge: 35 },
  clean: 15 / 3.6,
  driftCharge: 9,
  driftReady: 0.28,
  driftCurve: 0.0028,
  driftWidth: 6.35,
  driftMax: 1.65,
  flowCharge: 16,
  flow: 1.5,
  ignite: 15,
  baseRecharge: 2.8,
  // Most charge a held boost can take in from a power and a draft.
  feed: 15,
  push: 2.61,
  overdrive: 3.15,
  // A full charge requires both forward travel and powered time on blue.
  pad: 3,
  padKick: 40 / 3.6,
  padRun: 40,
  padTime: 0.5,
  ramp: 1.4,
  // Free boost from every source shares one bank.
  bank: 4
}

// Turbo is the fastest a car can go. Strips, jumps and catch-up get it there
// sooner but never push it past. Only a power that advertises extra speed
// adds that amount on top.
export function topSpeed(setup) {
  return setup.cruise + TUNE.push + setup.pull + (setup.overdrive ?? TUNE.overdrive)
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
// A driver power always pays its full time on top of the thrust in hand.
export function extend(car, seconds) {
  car.turbo = Math.max(car.turbo, Math.min(TUNE.bank, car.turbo + seconds))
}
