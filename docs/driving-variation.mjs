// Vary the timing and accuracy of steering inputs while keeping the
// game itself fully deterministic. The player starts in the solo slot.
import { createRace, stepRace, DT, MODELS } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { LEVELS } from '../shared/rivals.js'

function coarseDriver(kind, track, seed) {
  const panic = kind === 'panic'
  let state = (seed * 35353) >>> 0
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
  let decide = 0,
    steer = 0,
    stop = 0,
    recover = 0
  return (tick, car) => {
    if (tick >= decide) {
      const k = track.sample(car.s + 14, 0, car.route).curvature
      decide = tick + (panic ? 35 : 26) + Math.floor((panic ? 20 : 15) * random())
      const recentre = Math.abs(car.x) > (panic ? 5.8 : 4.8)
      steer = recentre ? -Math.sign(car.x) : Math.abs(k) > 0.006 ? Math.sign(k) : 0
      const mistake = random()
      if (mistake < (panic ? 0.17 : 0.085)) steer = random() < 0.5 ? 1 : -1
      if (mistake > 0.92) steer = 0
      if (kind === 'timid' && Math.abs(k) > 0.016 && tick >= recover) {
        stop = tick + Math.round(18 + 9 * random())
        recover = tick + 180
      }
    }
    return {
      steer,
      gas: kind === 'mobile',
      brake: tick < stop,
      boost: tick > 90 && (tick - 90) % 380 < 48,
      use: tick % 145 === 0
    }
  }
}

function run(track, level, kind, model, seed) {
  const race = createRace([{ id: 'me', name: 'Driver', model, power: model }], track.id, level)
  const [me, ...bots] = race.cars
  const input = coarseDriver(kind, track, seed)
  let tick = 0,
    nearby = 0,
    away = 0,
    worst = 0,
    firstLap,
    wall = 0,
    heavy = 0
  while (me.finish === null && tick < 135 / DT) {
    stepRace(race, { me: input(tick++, me) })
    const near = bots.some(
      bot => bot.finish === null && bot.route === me.route && Math.abs(bot.s - me.s) <= 25
    )
    if (near) nearby++
    away = near || me.rank === 1 ? 0 : away + 1
    worst = Math.max(worst, away)
    if (me.stats.laps.length) firstLap ??= me.stats.passes
    for (const event of race.events) {
      if (event.time !== race.time || event.type !== 'impact' || event.car !== me.id) continue
      if (event.source === 'rail') wall++
      if (event.strength >= 0.6) heavy++
    }
  }
  if (me.finish === null) throw new Error('Race timed out')
  return [
    level,
    track.id,
    kind,
    model,
    seed,
    me.rank,
    me.finish.toFixed(2),
    ((100 * nearby) / tick).toFixed(2),
    (worst * DT).toFixed(2),
    me.stats.passes,
    me.stats.passes - firstLap,
    wall,
    heavy,
    race.cars.find(car => car.rank === 1).name
  ].join('\t')
}

const levels = process.env.LEVEL ? [process.env.LEVEL] : Object.keys(LEVELS)
const seeds = process.env.SEEDS?.split(',').map(Number) ?? [1, 2, 3]
if (!levels.every(value => Object.hasOwn(LEVELS, value)) || !seeds.every(Number.isSafeInteger)) {
  throw new Error('Unknown difficulty or invalid seed')
}
console.log(
  'level\tcircuit\tinputs\tbuild\tseed\trank\tsec\tnear%\tisolated\tpasses\tlap2\twalls\thard\twinner'
)
for (const level of levels) {
  for (const kind of ['first', 'panic', 'timid', 'mobile']) {
    for (const seed of seeds) {
      for (const track of Object.values(TRACKS)) {
        for (const model of MODELS) console.log(run(track, level, kind, model, seed))
      }
    }
  }
}
