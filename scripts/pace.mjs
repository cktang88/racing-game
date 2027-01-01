// Fresh worker pictures in a real seven-rival race, including the first
// live frame. A software WebGL reply waits for its GPU fence. On hardware
// this measures submissions, not monitor refresh or GPU completion.
import { countPrograms } from './program-probe.mjs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'

const frames = Number(process.env.FRAMES || 40)
const quality = process.env.QUALITY || 'auto'
const traceLinks = process.env.LINKS === '1'
// Match render sizes across revisions with different software pixel caps.
const dpr = Number(process.env.DPR || 1)
assert(dpr > 0 && dpr <= 3)
assert(Number.isInteger(frames) && frames >= 10)
assert(['auto', 'speed', 'ultra'].includes(quality))
const circuits = process.argv.length > 2 ? process.argv.slice(2) : ['lido', 'caldera', 'nami', 'spire', 'delta', 'vale']
const service = await createService(process.env.BUILD ? { root: resolve(process.env.BUILD) + '/' } : {})
const round = x => Math.round(x * 100) / 100
function stats(durations) {
  const sorted = durations.toSorted((x, y) => x - y)
  const p = n => round(sorted[Math.max(0, Math.ceil(n * sorted.length) - 1)] ?? 0)
  return { p50: p(0.5), p95: p(0.95), max: p(1), over100: durations.filter(d => d > 100).length }
}

function programReport(warmed, pictures, field) {
  assert(warmed > 0, 'The instrumented rendering worker must draw the grid')
  const intervals = []
  let count = warmed
  for (const picture of pictures) {
    const total = picture[field]
    assert(total >= count)
    if (total > count) intervals.push({ tick: picture.tick, s: round(picture.s), added: total - count })
    count = total
  }
  return { warmed, live: count - warmed, intervals }
}

let browser
try {
  await new Promise(done => service.server.listen(0, '127.0.0.1', done))
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: process.env.NATIVE === '1' ? [] : ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (const track of circuits) {
    const errors = []
    const page = await browser.newPage({ viewport: { width: 1024, height: 614 }, deviceScaleFactor: dpr })
    page.setDefaultTimeout(240000)
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    if (traceLinks) {
      await page.route(/\/assets\/render-worker-[\w-]+\.js$/, async route => {
        const response = await route.fetch()
        await route.fulfill({ response, body: '(' + countPrograms + ')();\n' + await response.text() })
      })
    }
    await page.addInitScript(({ track, quality, frames }) => {
      localStorage.setItem('turbolido', JSON.stringify({ name: 'Riviera', model: 'pack', power: 'pack', track }))
      localStorage.setItem('turbolido.settings', JSON.stringify({ quality }))
      const results = { pictures: [], refresh: [], heartbeat: [] }
      window.pace = results
      // Playwright can spend seconds waiting for the control to settle
      // on a cold CPU. Time the race from the click the game receives.
      document.addEventListener('click', event => {
        if (event.target.closest?.('[data-act="sprint"]')) results.start = performance.now()
      }, true)
      // Page animation frames share the compositor with WebGL. A separate
      // timer reveals whether input handlers could run between those paints.
      let previous = performance.now()
      const timer = setInterval(() => {
        const now = performance.now()
        if (results.pictures.length) results.heartbeat.push(now - previous)
        previous = now
        if (results.pictures.length > frames) clearInterval(timer)
      }, 20)
      let last
      function sample(now) {
        if (last && results.pictures.length) results.refresh.push(now - last)
        last = now
        if (results.pictures.length <= frames) requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
      window.Worker = class extends Worker {
        constructor(...args) {
          super(...args)
          this.addEventListener('message', ({ data }) => {
            const p = this.current
            if (data?.op !== 'frame' || !p || p.sequence !== data.sequence) return
            if (data.gridReady && p.tick == null && !data.stale) {
              results.warmed = data.links
              results.used = data.firstUses
              results.gridReused = true
            }
            if (!data.drawn) return
            const now = performance.now()
            if (p.tick == null) {
              results.grid ??= now
              results.gridReused = false
            }
            if (p.tick == null || p.tick < 0) {
              results.warmed = data.links
              results.used = data.firstUses
            }
            if (Number.isFinite(p.tick) && p.tick >= 0 && results.pictures.length <= frames)
              results.pictures.push({ ...p, now, links: data.links, firstUses: data.firstUses, resolution: data.resolution })
          })
        }
        postMessage(packet, ...rest) {
          if (packet.op === 'frame') {
            const [, race, me] = packet.args
            this.current = packet.mode === 'race'
              ? {
                  tick: race.gridTicks,
                  track: race.track,
                  cars: race.cars.length,
                  s: me.s,
                  v: me.v,
                  sequence: packet.sequence
                }
              : null
          }
          super.postMessage(packet, ...rest)
        }
      }
    }, { track, quality, frames })
    await page.goto('http://127.0.0.1:' + service.server.address().port + '/?gpu=0', { waitUntil: 'domcontentloaded' })
    await page.locator('#loading').waitFor({ state: 'hidden' })
    await page.locator('[data-act="solo"]').first().click()
    await page.evaluate(() => { window.pace.request = performance.now() })
    await page.locator('[data-act="sprint"]').first().click()
    await page.keyboard.down('w')
    await page.waitForFunction(
      n => window.pace.pictures.length > n || document.body.dataset.drawing === 'local',
      frames,
      { polling: 200 }
    )
    const { pictures, refresh, heartbeat, grid, request, start, drawing, adapter, gridLoading, warmed, used, gridReused } =
      await page.evaluate(() => ({ ...window.pace, ...document.body.dataset }))
    assert.equal(drawing, 'worker')
    assert.equal(gridLoading, undefined)
    assert.deepEqual(errors, [])
    assert(pictures.every(p => p.track === track && p.cars === 8))
    const first = pictures[0],
      last = pictures.at(-1)
    assert(start >= request && grid >= start && first.now > grid)
    assert(last.tick > first.tick && pictures.some(p => p.v > 0) && last.s > first.s)
    const times = pictures.slice(1).map((p, i) => p.now - pictures[i].now)
    console.log(JSON.stringify({
      track, quality, frames, chromium: browser.version(), adapter, dpr,
      firstSize: first.resolution, lastSize: last.resolution,
      clickWaitMs: round(start - request),
      gridMs: round(grid - start), firstLiveMs: round(first.now - start), gridReused,
      ticks: last.tick - first.tick, metres: round(last.s - first.s),
      workerFps: round(frames * 1000 / (last.now - first.now)),
      meanMs: round((last.now - first.now) / frames),
      pictureMs: stats(times), pageMs: stats(refresh), timerMs: stats(heartbeat),
      ...(traceLinks && {
        programs: programReport(warmed, pictures, 'links'),
        firstUse: programReport(used, pictures, 'firstUses')
      }),
      ...(process.env.RAW && { intervals: times.map(round) })
    }))
    await page.close()
  }
} finally {
  await browser?.close()
  await service.close()
}
