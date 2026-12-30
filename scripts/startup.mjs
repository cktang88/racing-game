// Run against a complete production build so Vite's module order, CSP and
// asset names are exercised alongside the independent recovery screen.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'

const service = await createService(process.argv[2] ? { root: process.argv[2] } : {})
await new Promise(resolve => service.server.listen(0, '127.0.0.1', resolve))
const url = `http://127.0.0.1:${service.server.address().port}/`
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true })
  page.setDefaultTimeout(60000)
  const root = page.locator('#loading[role=alert]')
  const module = /\/assets\/main-[^/]+\.js$/
  async function check(label, canSwitch = false) {
    await root.waitFor()
    assert.equal(await root.locator('strong').textContent(), label)
    assert.equal(await page.locator('#menu').evaluate(el => el.inert), true)
    assert.equal(await page.locator('#retry').evaluate(el => el === document.activeElement), true)
    assert.equal(await page.locator('#compatibility').isVisible(), canSwitch)
    for (const a of await root.locator('a:visible').all()) {
      const { x, y, width, height } = await a.boundingBox()
      const view = page.viewportSize()
      assert.ok(x >= 0 && x + width <= view.width && y >= 0 && y + height <= view.height)
    }
    console.log(label, '· verified recovery at', page.url().slice(url.length))
  }
  const style = /\/assets\/main-[^/]+\.css$/
  const sheet = Promise.withResolvers()
  let requests = 0
  await page.route(style, async route => {
    requests++
    await sheet.promise
    await route.continue()
  })
  try {
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForFunction(() =>
      performance.getEntriesByName('first-contentful-paint').length &&
      document.getElementById('boot-time')?.textContent.includes('s elapsed')
    )
    assert.ok(await page.locator('#loading progress').isVisible())
    assert.equal(await page.locator('#menu > *').count(), 0)
  } finally {
    sheet.resolve()
  }
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(requests, 1, 'the stylesheet preload should serve the menu too')
  await page.unroute(style)
  console.log('Painted the splash and advanced the timer during a stalled stylesheet')
  await page.route(style, route => route.abort())
  await page.goto(url + '?css=offline#ABCDE')
  await check('Couldn’t load the game')
  await page.unroute(style)
  await page.route(module, route => route.abort())
  await page.goto(url + '?test=1#ABCDE')
  await check('Couldn’t load the game')
  await page.unroute(module)
  await page.route(module, route =>
    route.fulfill({
      contentType: 'text/javascript',
      body: "document.body.dataset.renderer='webgpu'; document.querySelector('#loading').dispatchEvent(new CustomEvent('stalled',{detail:'device'}))"
    })
  )
  await Promise.all([page.waitForEvent('load'), page.locator('#retry').click()])
  await check('Graphics interrupted', true)
  await page.unroute(module)
  await page.addInitScript(() => {
    // Test recovery for browsers whose canvas is owned by the page.
    delete HTMLCanvasElement.prototype.transferControlToOffscreen
    if (!location.hash) return
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : get.call(this, kind, ...args)
    }
  })
  await Promise.all([page.waitForEvent('load'), page.locator('#compatibility').click()])
  assert.equal(page.url(), url + '?test=1&gpu=0#ABCDE')
  await check('Graphics unavailable')
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (!document.querySelector('#loading')?.hidden || document.querySelector('#menu')?.inert !== false) return
      window.menuResources = performance.getEntriesByType('resource').map(entry => new URL(entry.name).pathname)
      observer.disconnect()
    })
    observer.observe(document, { subtree: true, childList: true, attributes: true })
  })
  await page.goto(url + '?gpu=0')
  await page.locator('#loading').waitFor({ state: 'hidden' })
  const resources = await page.evaluate(() => window.menuResources)
  assert.deepEqual(resources.filter(path => /^\/(first|road|lido|caldera|nami)\//.test(path)), [])
  await page.waitForFunction(() => document.body.dataset.renderer === 'webgl')
  await page.evaluate(() =>
    document.getElementById('scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  )
  await check('Graphics interrupted')
  await Promise.all([page.waitForEvent('load'), page.locator('#retry').click()])
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('#menu').evaluate(el => el.inert), false)
  console.log('WebGL context loss · back at home menu')
  // A working adapter can still leave the request for a device pending
  // forever. A delayed reply must not take the WebGL canvas back.
  await page.addInitScript(() => {
    window.queries = 0
    Object.defineProperty(navigator, 'gpu', {
      value: {
        async requestAdapter() {
          window.queries++
          return {
            features: new Set(),
            requestDevice() {
              return new Promise(resolve => {
                window.deliver = () => resolve({ destroy() { window.released = true } })
              })
            }
          }
        }
      }
    })
  })
  await page.goto(url + '?gpu=1')
  await page.waitForFunction(() => document.body.dataset.renderer === 'webgl')
  assert.equal(await page.evaluate(() => window.queries), 1)
  await page.evaluate(() => window.deliver())
  await page.waitForFunction(() => window.released)
  assert.equal(await page.evaluate(() => document.body.dataset.renderer), 'webgl')
  assert.equal(await page.locator('#menu').evaluate(el => el.inert), false)
  console.log('Stalled WebGPU device · late reply released after WebGL started')
} finally {
  await browser?.close()
  await service.close()
}
