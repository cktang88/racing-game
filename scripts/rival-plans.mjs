// Drive the opening Tour rotation, including rematches, with ordinary
// inputs. The slower tests help identify lines that drive themselves.
import { createRace, stepRace, DT, MODELS, POWERS } from '../shared/sim.js'
import { RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'

const json = process.argv.includes('--json')
const full = process.argv.includes('--full')
const output = (...args) => {
  if (!json) console.log(...args)
}
const plans = Array.from({ length: 8 }, (_, i) => i)
const totals = new Map()
const count = new Map()
const round = v => +v.toFixed(2)
const tracks = Object.keys(TRACKS)
const pressed = {
  gas: { gas: true },
  coast: {},
  burn: { boost: true },
  straight: { gas: true, boost: true, drift: true },
  fire: { gas: true, boost: true, drift: true, use: true }
}
const drive = (mode, t) =>
  mode === 'gas'
    ? pressed.gas
    : mode === 'charge'
      ? t % 330 < 60
        ? pressed.burn
        : pressed.coast
      : t % 80
        ? pressed.straight
        : pressed.fire

function run(track, plan, style, model, choice) {
  const race = createRace([{ id: 'human', name: 'Alex', model, power: choice }], track, 'tour', plan)
  const [me, ...bots] = race.cars
  let t = 0,
    near = 0
  while (!me.finish && t < RACE_LIMIT / DT) {
    stepRace(race, { human: drive(style, t) })
    if (bots.some(c => !c.finish && Math.abs(c.s - me.s) <= 25)) near++
    t++
  }
  const mode = choice === 'factory' ? style : 'custom'
  const name = mode === 'custom' ? me.power : mode
  const row = totals.get(name) ?? { runs: 0, wins: 0, near: 0, total: 0, passes: 0, rank: 0, time: 0, dnf: 0 }
  row.runs++
  row.wins += Number(me.rank === 1 && me.finish != null)
  row.near += near
  row.total += t
  row.passes += me.stats.passes
  row.rank += me.rank
  row.time += me.finish ?? RACE_LIMIT
  if (me.finish == null) row.dnf++
  totals.set(name, row)
  if (style === 'straight' && me.rank === 1 && me.finish != null) {
    const key = [track, model, choice].join(' ')
    count.set(key, (count.get(key) ?? 0) + 1)
  }
  if (json)
    console.log(
      JSON.stringify({
        track,
        plan,
        style,
        model,
        choice,
        power: me.power,
        rank: me.rank,
        winner: race.cars.find(c => c.rank === 1 && c.finish)?.name ?? null,
        ticks: t,
        nearby: near,
        seconds: me.finish == null ? null : round(me.finish),
        passes: me.stats.passes,
        cuts: me.stats.cuts,
        jumps: me.stats.jumps,
        pickups: me.stats.pickups
      })
    )
}
for (const plan of plans)
  for (const track of tracks) {
    run(track, plan, 'gas', 'pack', 'factory')
    run(track, plan, 'charge', 'pack', 'factory')
    for (const model of MODELS) run(track, plan, 'straight', model, 'factory')
  }
if (full)
  for (const power of Object.keys(POWERS))
    for (const plan of plans)
      for (const track of tracks) for (const model of MODELS) run(track, plan, 'straight', model, power)

for (const [key, r] of totals)
  output(
    key,
    r.runs,
    'runs',
    r.wins,
    'wins',
    round((r.near * 100) / r.total) + '% close',
    'P' + round(r.rank / r.runs),
    round(r.time / r.runs) + 's',
    round(r.passes / r.runs),
    'passes',
    r.dnf,
    'DNF'
  )
output('Steering-free wins', Object.fromEntries(count))
