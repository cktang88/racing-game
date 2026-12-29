// node scripts/skill-check.mjs [seeds] [size] — paired private-room races.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createRace, stepRace, MODELS, DT } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { driver } from './drive-inputs.mjs'

// Load a test-only copy with the recovery contribution zeroed. No runtime
// switch, alternate vehicle stats or changes to the production engine.
const url = new URL('../shared/sim.js', import.meta.url)
const source = await readFile(url, 'utf8')
const assignment = 'context.recovery = factors[i]'
assert.equal(source.split(assignment).length, 2)
const control = source.replace(assignment, 'context.recovery = 0')
  .replace('const leader = updateDeficits(cars, END)', 'const leader = Math.max(...cars.map(c => Math.min(c.s, END)))')
  .replaceAll("from './", "from '" + new URL('.', url).href)
const { stepRace: unassisted } = await import('data:text/javascript,' + encodeURIComponent(control))
const size = Number(process.argv[3] ?? 2)
assert.ok([2, 3, 4, 8].includes(size))
const opponents = size === 2 ? ['sloppy', 'novice', 'keys'] : ['novice', 'mixed']
const seeds = Number(process.argv[2] ?? 2)
assert.ok(Number.isInteger(seeds) && seeds > 0)
const rows = []
for (const track of Object.values(TRACKS)) {
  for (const model of MODELS) {
    for (const opponent of opponents) {
      for (let seed = 1; seed <= seeds; seed++) {
        for (const swap of [false, true]) {
          for (const step of [stepRace, unassisted]) {
            // Mixed fields add one competent rival. Keep each driver's seed
            // attached to its identity when reversing the grid.
            const players = Array.from({ length: size }, (_, i) => {
              const style = i === 0 ? 'hunter' : opponent === 'mixed' ? (i === 1 ? 'keys' : 'novice') : opponent
              return { id: 'p' + i, model, power: 'factory', input: driver(style, track, seed * 101 + i) }
            })
            if (swap) players.reverse()
            const race = createRace(players, track.id, 'sport', 0, false)
            const cars = race.cars
            assert.ok(cars.length === size && cars.every(c => !c.bot))
            const inputs = {}
            for (let t = 0; t < RACE_LIMIT / DT && !cars.every(c => c.finish); t++) {
              for (const [i, p] of players.entries()) inputs[p.id] = p.input(t, cars[i], race)
              step(race, inputs)
            }
            const expert = cars.find(c => c.id === 'p0')
            const rival = cars.find(c => c.rank === (expert.rank === 1 ? 2 : 1))
            rows.push({
              track: track.id, model, opponent, seed, swap, size, rank: expert.rank,
              winner: cars.find(c => c.rank === 1).id, finishers: cars.filter(c => c.finish).length,
              assisted: step === stepRace,
              won: expert.rank === 1 && !!expert.finish,
              expert: expert.finish, rival: rival.finish
            })
          }
        }
      }
    }
  }
  console.error(track.id, rows.length, 'races complete')
}
if (process.env.JSON_RESULTS) console.log(JSON.stringify(rows))
else {
  for (const opponent of opponents) {
    for (const assisted of [true, false]) {
      const group = rows.filter(r => r.opponent === opponent && r.assisted === assisted)
      const margins = group.filter(r => r.expert && r.rival).map(r => r.rival - r.expert).sort((a,b) => a-b)
      const n = margins.length
      console.log(opponent, assisted ? 'on' : 'off', {
        wins: group.filter(r => r.won).length, races: group.length, bothFinished: n,
        medianSeconds: n ? (margins[(n-1)>>1] + margins[n>>1]) / 2 : null
      })
    }
  }
}
