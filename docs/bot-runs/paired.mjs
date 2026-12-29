import { createRace, DT, stepRace as after } from '../../shared/sim.js'
import { TRACKS } from '../../shared/track.js'
import { RACE_LIMIT } from '../../shared/tuning.js'
import { driver } from '../../scripts/drive-inputs.mjs'
// Check out the baseline alongside the results as described in bots.md.
const { stepRace: before } = await import('./baseline/shared/sim.js')
const modes = process.argv.slice(2)
const models = ['pack', 'flow', 'pursuit', 'volt', 'estate', 'pack']
let start = performance.now()
for (const level of ['sport', 'tour', 'legend', 'pro']) {
  for (const [i, track] of Object.values(TRACKS).entries()) {
    for (const mode of modes) {
      const styles =
        mode === 'bots'
          ? []
          : mode === 'mixed'
            ? i % 2
              ? ['novice', 'hunter']
              : ['hunter', 'novice']
            : [mode]
      for (const [version, step] of [
        ['before', before],
        ['after', after]
      ]) {
        const players = styles.map(id => ({
          id,
          model: mode === 'mixed' && track.id === 'delta' ? 'pack' : models[i],
          power: 'factory',
          input: driver(id, track, id === 'hunter' ? 101 : 102)
        }))
        const race = createRace(players, track.id, level, i)
        let t = 0
        const controls = {}
        for (; t < RACE_LIMIT / DT && race.cars.some(c => !c.finish); t++) {
          for (let n = 0; n < players.length; n++)
            controls[players[n].id] = players[n].input(t, race.cars[n], race)
          step(race, controls)
        }
        const result = race.cars.map(c => ({
          id: c.id,
          model: c.model,
          rank: c.rank,
          finish: c.finish,
          passes: c.stats.passes
        }))
        console.log(JSON.stringify({ level, track: track.id, plan: i, version, mode, result }))
        console.error(level, track.id, mode, version, (performance.now() - start).toFixed(0))
        start = performance.now()
      }
    }
  }
}
