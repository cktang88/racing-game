// Run from the repository root with node docs/driving-benchmark.mjs
import { createRace, stepRace, DT, POWERS, MODELS } from '../shared/sim.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS, trackFor } from '../shared/track.js'
const models = process.env.MATRIX === 'cars' ? MODELS : [null]
const difficulty = process.env.LEVEL || 'sport'
const requested = process.env.CIRCUIT
const selection = requested ? [trackFor(requested)] : Object.values(TRACKS)
const powers = process.env.ROSTER === 'all' ? Object.keys(POWERS) : ['pack', 'flow', 'pursuit']

const profiles = {
  idle: () => ({}),
  gas: () => ({ gas: true }),
  boost: t => ({ boost: t % 330 < 60 }),
  short: t => ({ boost: t % 240 > 195 }),
  late: t => ({ brake: t < 150, gas: true, boost: t % 360 > 270 }),
  hold: t => ({ boost: true, gas: true, use: t % 60 === 0 }),
  rail: () => ({ gas: true, steer: -1 }),
  novice(t, car, input) {
    if (t % 24 === 0) {
      const k = trackFor(car.track).sample(car.s + 14, 0, car.route).curvature
      input.steer = Math.abs(car.x) > 3 ? -Math.sign(car.x) : Math.abs(k) > 0.011 ? Math.sign(k) : 0
    }
    return { steer: input.steer, boost: t % 330 < 60, use: t % 90 === 0 }
  },
  drift(t, car, input) {
    const command = profiles.novice(t, car, input)
    return { ...command, gas: true, drift: true }
  },
  precision(t, car) {
    const k = trackFor(car.track).sample(car.s + 14, 0, car.route).curvature
    const line = Math.max(-4, Math.min(4, 315 * k))
    return { steer: k * 32 + 0.3 * (line - car.x), boost: true, gas: true, drift: true, use: t % 50 === 0 }
  }
}

function run(track, profile, power, model, opponents = []) {
  const controls = [profile, ...opponents]
  const players = controls.map((name, i) => ({
    id: 'p' + i,
    name,
    model: i === 0 ? model : undefined,
    power: i === 0 ? power : Object.keys(POWERS)[i % 3]
  }))
  const race = createRace(players, track.id, difficulty)
  const [car, ...field] = race.cars
  const sides = field.map(o => Math.sign(o.s - car.s))
  let ticks = 0,
    near = 0,
    alone = 0,
    longest = 0,
    passes = 0,
    hits = 0,
    pickups = 0
  const inputs = {}
  while (!car.finish && ticks < RACE_LIMIT / DT) {
    for (const [i, player] of players.entries()) {
      inputs[player.id] = profiles[player.name](ticks, race.cars[i], inputs[player.id] || {})
    }
    ticks++
    stepRace(race, inputs)
    for (const e of race.events) {
      if (e.car !== car.id || e.time !== race.time) continue
      if (e.type === 'hit') hits++
      if (e.type === 'pickup') pickups++
    }
    // A pass requires a swing of a whole car length, filtering rank flicker.
    let close = false
    field.forEach((other, i) => {
      if (other.finish !== null) return
      const gap = other.s - car.s
      if (Math.abs(gap) <= 25 && car.route === other.route) close = true
      if (Math.abs(gap) < 2.35) return
      if (sides[i] > 0 && gap < 0) passes++
      sides[i] = Math.sign(gap)
    })
    if (close) near++
    alone = close ? 0 : alone + 1
    longest = Math.max(longest, alone)
  }
  return [
    track.id,
    profile,
    power,
    car.rank,
    car.finish?.toFixed(1) ?? 'DNF',
    Math.round((near * 100) / ticks),
    (longest * DT).toFixed(1),
    passes,
    pickups,
    hits,
    car.model
  ].join('\t')
}

for (const track of selection) {
  console.log('circuit\tprofile\tpower\trank\tsec\tnear%\talone\tpasses\titems\thits\tcar')
  for (const profile of process.env.PROFILES?.split(',') ?? Object.keys(profiles)) {
    for (const power of powers) for (const model of models) console.log(run(track, profile, power, model))
  }

  if (models.length > 1) continue
  console.log('Eight scripted players, zero bots')
  const field = ['gas', 'boost', 'novice', 'novice', 'drift', 'drift', 'precision']
  for (const profile of new Set(field)) {
    for (const power of powers) console.log(run(track, profile, power, null, field))
  }
}
