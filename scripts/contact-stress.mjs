// Measure every pair after each 60 Hz contact step. Use --full for all
// 144 heats. The mesh ray tests separately check the actual paint and tyres.
import assert from 'node:assert/strict'
import { createRace, stepRace, GRID, DT, MODELS } from '../shared/sim.js'
import { carContact } from '../shared/contacts.js'
import { TRACKS } from '../shared/track.js'
import { driver, levels } from './drive-inputs.mjs'

const powers = ['factory', 'trail', 'swap', 'pack', 'vault']
const full = process.argv.includes('--full')
let heats = 0,
  ticks = 0,
  peak = 0,
  over = 0,
  worst
for (let seed = 0; seed < (full ? 12 : 1); seed++) {
  for (const track of Object.values(TRACKS)) {
    for (const mode of ['hunter', 'mixed', 'sprint', 'bots']) {
      const players = Array.from({ length: mode === 'bots' ? 1 : GRID }, (_, i) => ({
        id: 'p' + i,
        name: 'Person',
        model: MODELS[(seed + i * 3) % MODELS.length],
        power: powers[seed % powers.length]
      }))
      const race = createRace(players, track.id, ['tour', 'sport', 'pro', 'legend'][seed % 4], seed)
      const controls = players.map((_, i) =>
        driver(
          mode === 'mixed' ? levels[(i + seed) % levels.length] : mode === 'bots' ? 'hunter' : mode,
          track,
          seed * 658 + 1637 * i,
          1 + (i % 3)
        )
      )
      const inputs = {}
      const previous = new Float64Array(GRID)
      for (let tick = 0; tick < 265 / DT; tick++) {
        for (let i = 0; i < GRID; i++) {
          const car = race.cars[i]
          previous[i] = car.s
          if (i < controls.length && !car.finish) inputs[car.id] = controls[i](tick, car, race)
        }
        stepRace(race, inputs)
        ticks++
        for (let i = 0; i < GRID; i++) {
          const a = race.cars[i]
          // A completed Shiftgate exchange is an intentional position change.
          if (a.s < previous[i] - 0.0001)
            assert.ok(
              race.events.some(e => e.type === 'gateCross' && e.time === race.time && e.target === a.id)
            )
          for (let j = 0; j < i; j++) {
            const b = race.cars[j]
            const hit = carContact(a, b, track.length)
            if (!hit) continue
            // At a roof, use the shorter separating displacement.
            const d = Math.min(hit.depth, hit.height - Math.abs(a.lift - b.lift))
            if (d > 0.01) over++
            if (d > peak) {
              peak = d
              worst = {
                track: track.id,
                seed,
                mode,
                tick,
                drivers: [a.id, b.id],
                depthMM: Math.round(1e5 * d) / 100
              }
            }
          }
        }
        if (race.cars.every(c => c.finish)) break
      }
      heats++
    }
  }
}
console.log({ heats, ticks, overOneCentimetre: over, worst })
