// Run the actual named roster through every rematch plan at every tier.
import assert from 'node:assert/strict'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { RACE_LIMIT } from '../shared/tuning.js'

console.log('difficulty,plan,winner,model,first_seconds,last_seconds')
for (let plan = 0; plan < 8; plan++) {
  for (const difficulty of ['tour', 'sport', 'pro', 'legend']) {
    const race = createRace([], 'delta', difficulty, plan)
    for (let i = 0; i < RACE_LIMIT / DT && race.cars.some(c => !c.finish); i++) stepRace(race, {})
    assert.ok(race.cars.every(c => c.finish))
    const first = race.cars.find(c => c.rank === 1)
    const last = Math.max(...race.cars.map(c => c.finish))
    console.log([difficulty, plan, first.name, first.model, first.finish.toFixed(2), last.toFixed(2)].join(','))
  }
}
