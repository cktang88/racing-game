// Drive an entire lap with the production rendering worker and the driver's
// own effects timeline. Sample every STEP simulation ticks. The tiny default
// viewport keeps the software probe practical. Use pace.mjs for live FPS.
import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'
import { createRace, stepRace } from '../shared/sim.js'
import { trackFor } from '../shared/track.js'
import { driverShow, cues } from '../client/course-cues.js'
import { sceneTime } from '../client/scene-time.js'
import { driver } from './drive-inputs.mjs'
import { countPrograms } from './program-probe.mjs'

const step = Number(process.env.STEP || 24)
const quality = process.env.QUALITY || 'auto'
const ratio = Number(process.env.DPR || 0.25)
const root = resolve(process.env.BUILD || 'dist') + '/'
assert(Number.isInteger(step) && step >= 1 && step <= 30)
assert(['auto', 'speed', 'ultra'].includes(quality))
assert(ratio > 0 && ratio <= 3)
const circuits = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cues)
const bundle = (await readdir(root + 'assets')).find(name => /^render-worker-[\w-]+\.js$/.test(name))
assert(bundle, 'Run npm run build before probing a lap')
const service = await createService({ root })
await new Promise(done => service.server.listen(0, '127.0.0.1', done))
let browser

async function lap(track) {
  const tab = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: ratio })
  const errors = []
  tab.on('pageerror', e => errors.push(e.message))
  tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  await tab.route('**/sample.html', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><link rel="icon" href="data:,"><canvas></canvas>' }))
  await tab.route('**/assets/' + bundle, async route => {
    const response = await route.fetch()
    await route.fulfill({ response, body: '(' + countPrograms + ')();\n' + await response.text() })
  })
  await tab.goto('http://127.0.0.1:' + service.server.address().port + '/sample.html')
  const race = createRace([{ id: 'me', name: 'Vita', model: 'pack', power: 'pack' }], track.id, 'tour')
  const me = race.cars[0], drive = driver('hunter', track, 7), show = driverShow()
  const adapter = await tab.evaluate(async ({ bundle, race, quality }) => {
    const worker = new Worker('/assets/' + bundle, { type: 'module' })
    const canvas = document.querySelector('canvas').transferControlToOffscreen()
    const size = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio, limited: false, handheld: false }
    const phases = (window.phases = [])
    let pending
    worker.onmessage = ({ data }) => {
      if (data.status && phases.at(-1) !== data.status[0]) phases.push(data.status[0])
      if (data.op === 'loading') return
      if (data.op === 'lost' || data.op === 'failed') pending.reject(new Error(data.error || 'Lost renderer'))
      else pending.resolve(data)
    }
    worker.onerror = e => pending.reject(new Error(e.message))
    function submit(packet, transfer) {
      pending = Promise.withResolvers()
      worker.postMessage(packet, transfer)
      return pending.promise
    }
    const ready = await submit({ op: 'start', choice: '0', canvas, size }, [canvas])
    const call = (name, ...args) => worker.postMessage({ op: 'call', name, args })
    call('configure', { quality, reducedMotion: false, camera: 'chase' })
    call('customize', race.cars[0])
    call('setup', race, 'me', true)
    let sequence = 0
    window.draw = async ({ race, dt, ages, faro, scoop, events }) => {
      const first = race.gridTicks == null
      const start = performance.now()
      for (const args of events) call(...args)
      for (;;) {
        const data = await submit({
          op: 'frame', sequence: ++sequence, mode: 'race', first, ages, faro, scoop,
          args: [dt, race, race.cars[0], false, dt]
        })
        if (data.drawn) return { links: data.links, firstUses: data.firstUses, ms: Math.round(performance.now() - start) }
        if (performance.now() - start > 120000) throw new Error('Timed out at ' + phases.at(-1))
        await new Promise(resolve => setTimeout(resolve, 4))
      }
    }
    return { name: ready.name, frames: ready.software ? 2 : 3 }
  }, { bundle, race, quality })
  let ages = show(track, me, sceneTime(race, 0, 0))
  function render(dt, events = []) {
    return tab.evaluate(payload => window.draw(payload), { race, dt, ages: Array.from(ages), faro: ages.faro, scoop: ages.scoop, events })
  }
  let links, uses, gridMs = 0
  for (let i = 0; i < adapter.frames; i++) {
    const result = await render(1 / 60)
    gridMs += result.ms
    links = result.links
    uses = result.firstUses
  }
  assert(links > 0 && uses > 0)
  const warmed = links, drawn = uses
  const phases = await tab.evaluate(() => window.phases)
  const late = [], stations = [], frames = [], seen = new Set()
  let last = 0, tick = 0
  while (me.s < track.length && tick < 60 * 200) {
    for (let i = 0; i < step; i++) {
      stepRace(race, { me: drive(tick, me, race) })
      race.gridTicks = ++tick
      ages = show(track, me, sceneTime(race, 0, 0))
    }
    const events = []
    for (const event of race.events) {
      if (event.id <= last || event.type === 'pass') continue
      last = event.id
      const car = race.cars.find(c => c.id === event.car)
      if (event.type === 'impact' || event.type === 'scrape') {
        if (car && Math.abs(track.gap(event.s - me.s)) < 175) events.push(['impact', event, car, car === me])
      } else events.push(['event', event, car])
    }
    const { links: count, firstUses, ms } = await render(Math.min(0.1, step / 60), events)
    const active = cues[track.id].filter((_, i) => ages[i] >= 0 && ages[i] < 5).map(c => c[0] + '@' + c[2])
    for (const key of active) seen.add(key)
    const frame = { m: Math.round(me.s), ms, active, events: events.map(([, e]) => e.type) }
    if (count > links) late.push({ ...frame, added: count - links })
    if (firstUses > uses) stations.push({ ...frame, added: firstUses - uses })
    links = count
    uses = firstUses
    frames.push(frame)
  }
  assert(me.s >= track.length)
  assert.deepEqual(errors, [])
  const ordered = frames.toSorted((a, b) => a.ms - b.ms)
  const p = fraction => ordered[Math.ceil(fraction * ordered.length) - 1].ms
  console.log(JSON.stringify({
    track: track.id, quality, step, ratio, adapter: adapter.name, metres: Math.round(me.s), frames: frames.length,
    warmed, live: links - warmed, late, gridMs, p50: p(.5), p95: p(.95), worst: ordered.slice(-4).reverse(),
    firstUse: { grid: drawn, live: uses - drawn, stations },
    stages: phases.filter((s, i) => i === phases.length - 1 || !/\d+\/\d+/.test(s) || !/\d+\/\d+/.test(phases[i + 1])),
    cues: [...seen], ...(process.env.RAW && { frames })
  }))
  await tab.close()
}

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: process.env.NATIVE === '1' ? [] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (const name of circuits) await lap(trackFor(name))
} finally {
  await browser?.close()
  await service.close()
}
