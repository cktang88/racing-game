// node scripts/grid-check.mjs [blocks per style] [track] [first seed]
// Every car races without a power, to compare the cars themselves. Set
// POWER=factory for the stock powers, POWER=mix to give every car the same
// power and change it each race, or name one power for everybody.
import assert from 'node:assert/strict'
import { createRace, stepRace, MODELS, POWERS, DT } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { brakeIndicator } from '../client/braking.js'
import { driver } from './drive-inputs.mjs'

const rounds = Number(process.argv[2] || 2)
assert.ok(Number.isInteger(rounds) && rounds > 0)
const first = Number(process.argv[4] || 1)
assert.ok(Number.isInteger(first) && first > 0)
const n = MODELS.length
// A stride of two only reaches half of an eight-car field. Use only
// shuffles that visit every model before wrapping back to the first one.
const shuffles = MODELS.map((_, stride) => MODELS.map((_, i) => (i * stride) % n))
  .filter(order => new Set(order).size === n)
const setting = process.env.POWER || 'none'
const names = Object.keys(POWERS)
assert.ok(['none', 'mix', 'factory', ...names].includes(setting))
for (const track of process.argv[3] ? [TRACKS[process.argv[3]]] : Object.values(TRACKS)) {
  const rows = []
  for (const style of ['hunter', 'keys']) {
    for (let seed = first; seed < first + rounds; seed++) {
      const order = shuffles[(seed - 1) % shuffles.length]
      for (let rotation = 0; rotation < n; rotation++) {
        // Every car gets every seat and that seat's driver seed. Change
        // neighbours between blocks, retaining identical rules for all seats.
        const players = order.map((index, seat) => ({
          id: 'p' + seat, model: MODELS[(index + rotation) % n],
          power: 'factory'
        }))
        const race = createRace(players, track.id, 'sport', 0, false)
        assert.equal(race.cars.length, n)
        const shared = setting === 'mix' ? names[(seed * n + rotation) % names.length] : setting
        if (setting !== 'factory') for (const car of race.cars) car.power = shared
        const controls = players.map((_, seat) => driver(style, track, seed * 101 + seat))
        // Optional second cohort follows the same red cue shown in the HUD.
        // Keep the original flat-out inputs as the reproducible baseline.
        const cues = process.env.BRAKE_CUES === '1' && players.map(() => brakeIndicator())
        const inputs = {}
        for (let tick = 0; tick < RACE_LIMIT / DT && race.cars.some(c => !c.finish); tick++) {
          race.cars.forEach((car, i) => {
            const input = controls[i](tick, car, race)
            if (cues && Math.abs(cues[i].update(track, car, race.time)) === 2) {
              input.gas = input.boost = false
              input.brake = true
            }
            inputs[car.id] = input
          })
          stepRace(race, inputs)
        }
        for (const car of race.cars) {
          assert.ok(car.finish && !car.bot)
          rows.push({ style, seed, rotation, seat: car.id, model: car.model, rank: car.rank,
            time: car.finish, gap: car.finish - Math.min(...race.cars.map(c => c.finish)), drifts: car.stats.drifts })
        }
      }
    }
  }
  if (process.env.JSON_RESULTS) console.log(JSON.stringify({ track: track.id, rows }))
  else {
    console.log(track.name)
    console.table(MODELS.map(model => {
      const runs = rows.filter(r => r.model === model)
      const mean = key => (runs.reduce((sum, r) => sum + r[key], 0) / runs.length).toFixed(2)
      return { model, races: runs.length, wins: runs.filter(r => r.rank === 1).length,
        rank: mean('rank'), seconds: mean('time'), gap: mean('gap'), drifts: mean('drifts') }
    }))
  }
}
