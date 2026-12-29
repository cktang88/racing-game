// node scripts/skill-check.mjs [seeds] — paired five-lap private-room races.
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
  .replaceAll("from './", "from '" + new URL('.', url).href)
const { stepRace: unassisted } = await import('data:text/javascript,' + encodeURIComponent(control))
const seeds = Number(process.argv[2] ?? 2)
assert.ok(Number.isInteger(seeds) && seeds > 0)
const rows = []
for (const track of Object.values(TRACKS)) {
  for (const model of MODELS) {
    for (const opponent of ['sloppy', 'novice', 'keys']) {
      for (let seed = 1; seed <= seeds; seed++) {
        for (const swap of [false, true]) {
          for (const step of [stepRace, unassisted]) {
            const pair = ['hunter', opponent].map((id, i) => ({
              id, model, power: 'factory', input: driver(id, track, seed * 101 + i)
            }))
            if (swap) pair.reverse()
            const race = createRace(pair, track.id, 'sport', 0, false)
            const cars = race.cars
            assert.ok(cars.length === 2 && cars.every(c => !c.bot))
            const inputs = {}
            for (let t = 0; t < RACE_LIMIT / DT && !cars.every(c => c.finish); t++) {
              for (const [i, p] of pair.entries()) inputs[p.id] = p.input(t, cars[i], race)
              step(race, inputs)
            }
            const expert = cars[Number(swap)]
            const rival = cars[Number(!swap)]
            rows.push({
              track: track.id, model, opponent, seed, swap, assisted: step === stepRace,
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
  for (const opponent of ['sloppy', 'novice', 'keys']) {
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
