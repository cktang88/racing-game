// Enter Garage on the first interactive menu. Measure the controls and the
// first complete car separately, including actual network requests by type.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'

const service = await createService(process.env.BUILD ? { root: resolve(process.env.BUILD) + '/' } : {})
await new Promise(done => service.server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  for (let i = 0; i < Number(process.env.RUNS || 1); i++) {
    const page = await browser.newPage({ viewport: { width: 1240, height: 740 } })
    const errors = [],
      requests = []
    page.on('pageerror', err => errors.push(err.message))
    page.context().on('request', req => requests.push(new URL(req.url()).pathname))
    await page.addInitScript(model => {
      localStorage.setItem('turbolido', JSON.stringify({ track: 'lido', name: 'Jules', model }))
      window.log = { stages: [] }
      const observer = new MutationObserver(() => {
        const button = document.querySelector('[data-act=garage]')
        if (
          !window.log.start &&
          button &&
          document.getElementById('loading').hidden &&
          !button.closest('[inert]')
        ) {
          window.log.start = performance.now()
          button.click()
        }
        if (!window.log.start) return
        const ms = Math.round(performance.now() - window.log.start)
        if (window.log.ui == null && document.querySelector('.grid-model')) {
          window.log.ui = ms
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              window.log.painted = Math.round(performance.now() - window.log.start)
            })
          )
        }
        const meter = document.getElementById('load-meter')
        const status = meter?.textContent.replace(/\s+/g, ' ').trim()
        if (meter && !meter.hidden && status !== window.log.stages.at(-1)?.[1])
          window.log.stages.push([ms, status])
        if (window.log.ui != null && meter?.hidden && !document.body.hasAttribute('data-opening')) {
          window.log.ready = ms
          observer.disconnect()
        }
      })
      observer.observe(document, { subtree: true, childList: true, attributes: true })
    }, process.env.MODEL || 'pack')
    await page.goto('http://127.0.0.1:' + service.server.address().port + '/?gpu=0', {
      waitUntil: 'domcontentloaded'
    })
    await page.waitForFunction(() => window.log?.ready && window.log.painted, null, { timeout: 90000 })
    const report = await page.evaluate(() => window.log)
    const parts = requests.filter(r => r.startsWith('/parts/'))
    const traffic = requests.filter(r => r.startsWith('/rivals/') && r.endsWith('.bin'))
    console.log(JSON.stringify({ ...report, parts, traffic }))
    assert.deepEqual(errors, [])
    assert.ok(parts.some(s => s.includes('model-')))
    assert.ok(parts.every(s => s.includes('model-')))
    if (process.env.BASELINE !== '1') {
      assert.deepEqual(traffic, [])
      for (const [, text] of report.stages) {
        if (!text.includes('Rendering car')) assert.doesNotMatch(text, /s left/)
      }
    }
    await page.close()
  }
} finally {
  await browser?.close()
  await service.close()
}
