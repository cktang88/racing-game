// Exercise the exact code shipped in the browser's hashed production chunk.
// Shared source tests alone do not exercise compression or tree shaking.
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as server from '../shared/sim.js'
import { lapsFor, RACE_LIMIT } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'

const assets = resolve(process.argv[2] || 'dist', 'assets')
const files = await readdir(assets)
// Missing level-of-detail data falls back to the complete body. Verify
// both optimized families and the preparation worker reach the release.
for (const name of ['approach', 'distance']) {
  const relative = 'rivals/' + name + '.bin'
  assert.ok(
    (await readFile(resolve(assets, '..', relative))).equals(await readFile(resolve('public', relative))),
    'Missing or stale ' + relative
  )
}
assert.equal(files.filter(name => /^rival-worker-[\w-]+\.js$/.test(name)).length, 1, 'Missing rival worker')
// Safari runs a module worker again when a later chunk imports its entry
// file (WebKit bug 324459). The second copy steals the messages.
const entries = files.filter(name => /worker-[\w-]+\.js$/.test(name))
assert.ok(entries.some(name => name.startsWith('render-worker-')), 'Missing render worker')
for (const file of files.filter(name => name.endsWith('.js'))) {
  const code = await readFile(resolve(assets, file), 'utf8')
  for (const [, target] of code.matchAll(/(?:from|import)\s*\(?\s*["'`]\.\/([\w-]+\.js)["'`]/g))
    assert.ok(!entries.includes(target), file + ' imports the worker entry ' + target)
}
const chunks = files.filter(name => /^race-engine-[\w-]+\.js$/.test(name))
assert.equal(chunks.length, 1, 'Expected one hashed entry for the browser simulation')
const browser = await import(pathToFileURL(resolve(assets, chunks[0])))
assert.deepEqual(browser.POWERS, server.POWERS)
assert.deepEqual(browser.ITEMS, server.ITEMS)
assert.equal(browser.LAPS, server.LAPS)
assert.equal(browser.DT, server.DT)
const items = Object.keys(server.ITEMS)
const copyCheck = (a, b, track, tick) => {
  // Stop at the divergent tick and identify the exact object, so a CI failure
  // does not print two entire courses into its log.
  for (let i = 0; i < a.cars.length; i++)
    assert.deepEqual(a.cars[i], b.cars[i], track + ' tick ' + tick + ' driver ' + i)
  for (const key of ['pickups', 'obstacles', 'events', 'projectiles', 'time', 'sequence', 'plan'])
    assert.deepEqual(a[key], b[key], track + ' tick ' + tick + ' ' + key)
}
const fired = new Set()
for (const track of Object.keys(TRACKS)) {
  const roster = [
    { id: 'one', power: 'magnet', model: 'pack' },
    { id: 'two', power: 'rebound', model: 'flow' }
  ]
  const plan = Object.keys(TRACKS).indexOf(track) * 3
  const a = browser.createRace(roster, track, 'tour', plan),
    b = server.createRace(roster, track, 'tour', plan)
  copyCheck(a, b, track, -1)
  const budget = Math.ceil(RACE_LIMIT / server.DT)
  let ticks = 0
  for (let t = 0; t < budget; t++) {
    // Exercise dormant actions in the opening thirty seconds. After
    // that, collect and spend only the six items on the actual course.
    if (t < 1800 && t % 90 === 0) {
      const type = items[(t / 90) % items.length]
      for (const race of [a, b]) race.cars[1].item = type
    }
    const controls = {
      one: { gas: t % 300 > 15, steer: Math.cos(t * 0.02), boost: t % 210 < 40, drift: t % 230 > 125, use: t % 50 === 1 },
      two: { steer: Math.sin(t * 0.036), gas: true, boost: t % 330 > 190, use: t % 90 === 0 }
    }
    server.stepRace(b, controls)
    browser.stepRace(a, controls)
    if (t % 15 === 0 || a.events.some(e => e.type === 'finish' || e.type === 'lap')) copyCheck(a, b, track, t)
    for (const event of a.events) if (event.type === 'use') fired.add(event.item)
    ticks = t + 1
    if (a.cars.every(c => c.finish !== null)) break
  }
  copyCheck(a, b, track, ticks - 1)
  for (const car of a.cars) {
    assert.ok(car.finish !== null, track + ' driver ' + car.id + ' did not finish')
    assert.equal(car.stats.laps.length, lapsFor(track))
    const total = car.stats.laps.reduce((sum, time) => sum + time, 0)
    assert.ok(Math.abs(total - car.finish) < 1e-8, 'Split times should sum to the finish time')
  }
  console.log(track, '·', ticks, 'ticks matched the server through all', lapsFor(track), 'laps')
}
assert.deepEqual(fired, new Set(items))
console.log('Verified all', items.length, 'pickup actions in', chunks[0])
