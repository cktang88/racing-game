// A delayed renderer download is a deterministic way to test menu readiness.
// Use the production CSP, workers and hashed assets, including the fallback.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'

const service = await createService(process.argv[2] ? { root: process.argv[2] } : {})
await new Promise(resolve => service.server.listen(0, '127.0.0.1', resolve))
const url = 'http://127.0.0.1:' + service.server.address().port + '/?gpu=0'
const script = /\/assets\/render-worker-[\w-]+\.js$/
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  for (const failWorker of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const blocked = Promise.withResolvers(),
      release = Promise.withResolvers()
    await page.route(script, async route => {
      blocked.resolve()
      await release.promise
      if (failWorker) await route.abort()
      else await route.continue()
    })
    const tap = key =>
      page
        .locator('[data-act="' + key + '"]')
        .first()
        .tap()
    const meter = page.locator('#load-meter')
    if (!failWorker) {
      // Invalidate a submitted grid between consumption and the follow-up
      // drawComplete check. A resize here used to leave the grid waiting forever.
      await page.addInitScript(() => {
        window.linkStatus = []
        window.Worker = class extends Worker {
          constructor(...args) {
            super(...args)
            this.addEventListener('message', ({ data }) => {
              if (data?.status?.[2] === 'shaders') window.linkStatus.push(data.status)
              if (data?.op !== 'frame' || !data.drawn || !document.body.dataset.gridLoading) return
              if (window.gridResized) return
              window.gridResized = true
              requestAnimationFrame(() => window.dispatchEvent(new Event('resize')))
            })
          }
        }
      })
    }
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await Promise.race([blocked.promise, page.waitForFunction(() => document.body.dataset.renderer)])
    assert.equal(await page.evaluate(() => document.body.dataset.renderer), undefined)
    await meter.waitFor()
    assert.equal(await meter.locator('span').textContent(), 'Starting graphics')
    await tap('garage')
    await page.locator('[data-bay=lens-side]').tap()
    await page.locator('[data-bay=pick-model-volt]').tap()
    await page.waitForFunction(() => document.querySelector('#load-meter b').textContent === 'Garage')
    const bounds = await meter.boundingBox()
    const strip = await page.locator('.bay-view').boundingBox()
    assert.ok(bounds.y + bounds.height < strip.y, 'Progress must not cover garage controls')
    assert.equal(await page.locator('[data-bay=pick-model-volt]').getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('[data-bay=lens-side]').getAttribute('aria-pressed'), 'true')
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/garage-' + failWorker + '.jpg' })
    if (!failWorker) {
      await tap('home')
      await tap('solo')
      await tap('sprint')
      await page.waitForFunction(() => document.body.dataset.gridLoading)
      const sound = page.locator('[data-act=sound]')
      const initial = await sound.getAttribute('aria-label')
      await tap('sound')
      assert.notEqual(await sound.getAttribute('aria-label'), initial)
      assert.equal(await meter.isVisible(), true)
      assert.equal(await page.evaluate(() => document.body.dataset.renderer), undefined)
      await page.waitForFunction(() => /s elapsed/.test(document.querySelector('#load-meter small').textContent))
      // While the worker is still blocked, open Settings from the race.
      // The grid must finish underneath the panel without starting the race.
      await tap('exit')
      await page.locator('#modal[open][data-screen=pause] [data-act=settings]').tap()
      await page.locator('#modal[open][data-screen=settings]').waitFor()
      assert.equal(await page.locator('#graphics-label').textContent(), 'Starting graphics…')
      await page.locator('#mix-music').focus()
      await page.evaluate(() => {
        const stage = document.querySelector('#load-meter span')
        window.gridPhases = []
        window.gridValues = []
        new MutationObserver(() => {
          window.gridPhases.push(stage.textContent)
          window.gridValues.push(document.querySelector('#load-meter progress').value)
        }).observe(stage, {
          childList: true
        })
      })
    }
    release.resolve()
    await page.waitForFunction(
      () => document.body.dataset.drawing || document.querySelector('#loading').dataset.failed
    )
    assert.equal(await page.evaluate(() => document.body.dataset.drawing), failWorker ? 'local' : 'worker')
    await page.waitForFunction(() => !document.body.dataset.opening && !document.body.dataset.gridLoading)
    if (!failWorker) {
      assert.equal(await page.evaluate(() => window.gridResized), true)
      const software = await page.evaluate(() => document.body.dataset.adapter === 'cpu')
      assert.equal(await page.locator('#graphics-label').textContent(), software ? 'WebGL 2 · Software' : 'WebGL 2')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'mix-music')
      const { phases, counts, values } = await page.evaluate(() => ({
        phases: window.gridPhases, counts: window.linkStatus, values: window.gridValues
      }))
      assert.ok(values.every((v, i) => v < 100 && (!i || v >= values[i - 1])), values.join(', '))
      assert.ok(counts.some(([label]) => /^Preparing shaders [1-9]\d*\/\d+$/.test(label)), JSON.stringify(counts))
      assert.ok(phases.some(label => /shaders/.test(label)), phases.join(', '))
      if (software) {
        // The injected resize can discard the first picture before its
        // acknowledgement. Shader work must precede any second draw.
        const before = phases.findIndex(label => label.startsWith('Rendering grid 1/'))
        const after = phases.findIndex(label => label.startsWith('Rendering grid 2/') || label.startsWith('Finishing grid 2/'))
        assert.ok(before >= 0 && after > before && phases.slice(before + 1, after).some(label => /shaders/.test(label)), phases.join(', '))
      }
      const count = Number(phases.find(s => s.startsWith('Finishing grid 1/'))?.at(-1))
      assert.ok(count === 2 || count === 3, phases.join(', '))
      for (let i = 1; i <= count; i++) {
        assert.ok(phases.includes('Finishing grid ' + i + '/' + count), phases.join(', '))
      }
    }
    assert.equal(await meter.isHidden(), true)
    if (!failWorker) {
      assert.equal(await page.locator('#modal[open][data-screen=settings]').isVisible(), true)
      const clock = page.locator('[data-part=time]')
      const start = await clock.textContent()
      await page.locator('#modal [data-act=close]').last().tap()
      const pause = page.locator('#modal[open][data-screen=pause]')
      await pause.waitFor()
      assert.equal(await clock.textContent(), start)
      await pause.locator('.action[data-act=close]').tap()
      await page.waitForFunction(t => document.querySelector('[data-part=time]').textContent !== t, start)
    }
    assert.equal(await page.locator('#loading').isHidden(), true)
    assert.deepEqual(errors, [])
    console.log(
      failWorker
        ? 'Garage survived worker failure and a replacement canvas'
        : 'Selected car and toggled sound before download, finished grid behind Settings and resumed'
    )
    await page.close()
  }
} finally {
  await browser?.close()
  await service.close()
}
