// Reproduce docs/race-pace.md with node scripts/race-balance.mjs --full.
// Scripts generate ordinary buttons only. Race order, handling, inventory,
// collision responses and results come from the same code as a live room.
import assert from 'node:assert/strict'
import { createRace, stepRace, GRID, DT, MODELS, POWERS } from '../shared/sim.js'
import { lapsFor, RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { driver, levels } from './drive-inputs.mjs'

const tourOnly = process.argv.includes('--tour-only')
const all = process.argv.includes('--full')
const log = process.argv.includes('--json')
const powerKeys = Object.keys(POWERS)
const chassis = ['street', 'trike', 'hover', 'six', 'lift']
const json = r => {
  if (log) console.log(JSON.stringify(r))
}
const out = (...args) => {
  if (!log) console.log(...args)
}
const median = values => {
  const a = values.toSorted((a, b) => a - b)
  const n = a.length
  return (a[(n - 1) >> 1] + a[n >> 1]) / 2
}
const mean = values => values.reduce((sum, v) => sum + v, 0) / values.length
const fixed = n => Number(n.toFixed(2))
const totals = {
  gaps: [],
  pressing: [],
  fast: [],
  passes: [],
  win: new Map(MODELS.map(name => [name, 0])),
  near: []
}

// Half a lap of clear air after the lights and half a lap before the flag.
// Distances are progress along the main spline, including on shortcuts.
function run(course, players, ai, group, plan = 0) {
  const race = createRace(players, course.id, ai, plan)
  const commands = {},
    lead = new Uint32Array(GRID),
    best = new Uint32Array(GRID),
    near = new Uint32Array(GRID)
  const gaps = []
  let t = 0
  while (t < RACE_LIMIT / DT) {
    for (const [i, p] of players.entries())
      if (!race.cars[i].finish) commands[p.id] = p.input(t, race.cars[i], race)
    stepRace(race, commands)
    t++
    if (group === 'matched' && t % 30 === 0) {
      const ranked = race.cars.toSorted((a, b) => a.rank - b.rank)
      if (ranked[0].s > 0.5 * course.length && ranked[0].s < (lapsFor(course) - 0.5) * course.length)
        for (let i = 1; i < ranked.length; i++) gaps.push(ranked[i - 1].s - ranked[i].s)
    }
    if (group === 'matched')
      for (let i = 0; i < GRID; i++) {
        const c = race.cars[i]
        if (c.finish) continue
        lead[i] = c.rank === 1 ? lead[i] + 1 : 0
        best[i] = Math.max(best[i], lead[i])
        if (race.cars.some(o => o !== c && o.route === c.route && !o.finish && Math.abs(c.s - o.s) < 25))
          near[i]++
      }
    if (group === 'solo' ? race.cars[0].finish : race.cars.every(c => c.finish)) break
  }
  assert.ok(
    race.cars[0].finish && t < RACE_LIMIT / DT,
    `${course.name} • ${ai} • ${players[0].name} reached the room limit`
  )
  if (group === 'matched') {
    const winner = race.cars.find(c => c.rank === 1)
    totals.win.set(winner.model, totals.win.get(winner.model) + 1)
    totals.gaps.push(...gaps)
    totals.fast.push(winner.finish)
    totals.pressing.push(best[race.cars.indexOf(winner)] * DT)
    race.cars.forEach((c, i) => {
      totals.passes.push(c.stats.passes)
      totals.near.push((100 * near[i]) / (Math.ceil(c.finish / DT) - 1))
    })
  }
  return race.cars.map(c => ({
    place: c.rank,
    model: c.model,
    style: c.name,
    power: c.power,
    seconds: c.finish && fixed(c.finish),
    passes: c.stats.passes
  }))
}

function matched(seed, j, course, style, power, rot) {
  const players = Array.from({ length: GRID }, (_, i) => ({
    id: 'p' + i,
    name: style,
    model: MODELS[(i * (seed % 2 ? 1 : MODELS.length - 1) + rot) % MODELS.length],
    power: power === 'rotate' ? powerKeys[(seed + j * 7 + i * 2) % powerKeys.length] : power,
    chassis: chassis[(i + j + seed) % chassis.length],
    input: driver(
      style,
      course,
      (seed + 3) * 91 + levels.indexOf(style) * 875 + i * 7735,
      2 + ((seed + i) % 4)
    )
  }))
  json({ seed, style, power, rot, track: course.id, score: run(course, players, 'sport', 'matched') })
}

function field(seed, course, ai, styles, body) {
  const solo = body !== undefined
  const players = styles.map((name, i) => ({
    name,
    model: body ?? MODELS[(i + seed) % MODELS.length],
    id: 'p' + i,
    power: 'factory',
    chassis: ['street', 'trike', 'six', 'hover', 'lift'][(i + seed) % 5],
    input: driver(
      name,
      course,
      seed * 171 + (levels.indexOf(name) + 1) * 775 + 91,
      solo ? 0 : 2 + ((seed + i * 3) % 4)
    )
  }))
  const score = run(course, players, ai, solo ? 'solo' : 'mixed', seed - 1)
  json({ seed, track: course.id, difficulty: ai, body, score: solo ? [score[0]] : score })
  return score
}

const circuits = Object.values(TRACKS)
if (!tourOnly && !process.argv.includes('--bots-only')) {
  for (const seed of all ? [70, 75, 78, 124, 637, 894] : [70])
    for (const [j, tr] of circuits.entries())
      for (const style of all ? ['hunter', 'keys', 'sprint'] : ['hunter'])
        for (const power of all ? ['aegis', 'factory', 'rotate'] : ['factory'])
          for (let rot = 0; rot < MODELS.length; rot++) matched(seed, j, tr, style, power, rot)
  out('Matched results', {
    wins: Object.fromEntries(totals.win),
    medianSpacing: fixed(median(totals.gaps)),
    medianLeadRun: fixed(median(totals.pressing)),
    meanPasses: fixed(mean(totals.passes)),
    meanNearbyPercentage: fixed(mean(totals.near)),
    seconds: [Math.min(...totals.fast), median(totals.fast), Math.max(...totals.fast)].map(fixed)
  })
}
if (!process.argv.includes('--matched-only')) {
  const seeds = all ? [1, 2, 3] : [1]
  const styles = all ? levels : ['straight', 'novice', 'hunter']
  for (const ai of tourOnly ? ['tour'] : all ? ['tour', 'sport', 'pro', 'legend'] : ['tour', 'sport']) {
    const wins = Object.fromEntries(styles.map(s => [s, 0]))
    for (const seed of seeds)
      for (const tr of circuits)
        for (const s of styles)
          for (const model of all ? MODELS : ['pack']) {
            const [player] = field(seed, tr, ai, [s], model)
            if (player.place === 1) wins[s]++
          }
    out(ai, 'solo wins in', seeds.length * circuits.length * (all ? MODELS.length : 1), 'per style', wins)
  }
  if (all && !tourOnly) {
    const first = {}
    for (const seed of seeds)
      for (const tr of circuits)
        for (let i = 0; i < GRID; i++) {
          const result = field(seed, tr, 'sport', [...levels.slice(i), ...levels.slice(0, i)])
          const winner = result.find(c => c.place === 1).style
          first[winner] = (first[winner] ?? 0) + 1
        }
    out('Mixed styles, wins', first)
  }
}
