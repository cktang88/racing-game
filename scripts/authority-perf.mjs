// Run the same 60 Hz matches under two revisions. Variations in completion
// time are useful only after the matches have produced identical results.
// Node 22.19+. Pass the roots of two checkouts with the same game rules.
import { threadCpuUsage } from 'node:process'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const roots = process.argv.slice(2)
if (!roots.length) roots.push('.')
const revisions = await Promise.all(
  roots.map(async root => ({
    name: root,
    ...(await import(pathToFileURL(resolve(root, 'shared/sim.js'))))
  }))
)
const blocks = +(process.env.BLOCKS ?? 10)
const count = +(process.env.TICKS ?? 1800)
assert(Number.isInteger(blocks) && blocks >= 2 && Number.isInteger(count) && count >= 120)
const median = a => {
  const v = [...a].sort((x, y) => x - y)
  return (v[Math.floor((v.length - 1) / 2)] + v[Math.floor(v.length / 2)]) / 2
}

function grid(sim, track, mode) {
  const entrants =
    mode !== 'bots'
      ? Array.from({ length: mode === 'field' ? 8 : 1 }, (_, i) => ({
          id: 'car' + i,
          name: 'Pilot ' + i,
          model: sim.MODELS[i % sim.MODELS.length],
          power: ['sting', 'flow', 'relay', 'swap', 'magnet', 'rebound', 'trail', 'vault'][i]
        }))
      : []
  return sim.createRace(entrants, track, 'sport')
}
function command(i) {
  const input = {}
  for (let k = 0; k < 8; k++) {
    const t = i + 31 * k
    input['car' + k] = {
      steer: Math.sign(Math.sin(t * 0.037 + k * 0.21)) * (0.4 + 0.25 * Math.sin(t * 0.012)),
      gas: t % 179 < 160,
      brake: t % 307 < 5,
      drift: t % 213 > 95,
      boost: t % 349 < 131,
      swap: t % 199 === 1,
      use: t % 59 === 0
    }
  }
  return input
}
const frames = Array.from({ length: count }, (_, i) => command(i))

// Ignore only the optional cosmetic keys when absent from a bot object.
// Preserve undefined, NaN and negative zero in the simulation itself.
function comparable(race) {
  const copy = structuredClone(race)
  for (const car of copy.cars) {
    if (!car.bot) continue
    for (const key of ['accent', 'rims', 'wheelStyle']) if (car[key] === undefined) delete car[key]
  }
  return copy
}
const verify = roots.length > 1

for (const track of ['lido', 'caldera', 'nami']) {
  for (const mode of ['bots', 'solo', 'field']) {
    const runs = revisions.map(sim => ({ sim, race: grid(sim, track, mode), samples: [] }))
    for (let block = -2; block < blocks; block++) {
      if (runs.some(r => r.race.cars[0].finish !== null)) {
        for (const r of runs) r.race = grid(r.sim, track, mode)
      }
      for (const { sim, race, samples } of runs) {
        const start = verify ? null : threadCpuUsage()
        for (let i = 0; i < count; i++) sim.stepRace(race, frames[i])
        if (!verify && block >= 0) {
          const { user, system } = threadCpuUsage(start)
          samples.push((user + system) / count)
        }
      }
      for (let r = 1; r < runs.length; r++) {
        assert.deepStrictEqual(
          comparable(runs[r].race),
          comparable(runs[0].race),
          'Divergence on ' + track + ' ' + mode + ' at block ' + block
        )
      }
    }
    if (!verify) console.log(track, mode, median(runs[0].samples).toFixed(2))
  }
}

if (verify) {
  console.log('All race states match across ' + (blocks + 2) * count * 9 + ' steps per revision.')
  // Avoid polluting the JIT's call sites with another revision's functions
  // and object shapes. Alternate the order to reduce warm-machine bias.
  if (!process.env.VERIFY_ONLY) {
    const repeats = +(process.env.REPEATS ?? 2)
    assert(Number.isInteger(repeats) && repeats >= 1)
    for (let n = 0; n < repeats; n++) {
      for (const root of n % 2 ? [...roots].reverse() : roots) {
        console.log(root)
        const p = spawnSync(process.execPath, [fileURLToPath(import.meta.url), root], { stdio: 'inherit' })
        if (p.error) throw p.error
        if (p.status !== 0) process.exit(p.status ?? 1)
      }
    }
  }
} else
  console.log(roots.join(' / '), blocks + ' × ' + count + ' ticks after warm-up · median thread µs per tick')
