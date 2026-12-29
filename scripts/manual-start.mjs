// Exercise the real solo controls and game clock with a lightweight renderer.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { raceTestServer } from './race-test-server.mjs'

const server = await raceTestServer('window.drive = {input, get solo(){return solo}}')
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  await Promise.all([false, true].map(async hasTouch => {
    const page = await browser.newPage({ hasTouch, viewport: { width: 844, height: 390 } })
    await page.goto(server.resolvedUrls.local[0])
    await page.locator('[data-act=solo]').click()
    await page.locator('[data-act=sprint]').click()
    await page.waitForFunction(() => drive.solo?.ticks >= 60)
    assert.deepEqual(await page.evaluate(() => {
      const { v, x, steer } = drive.solo.me
      return [drive.input().gas, v, x, steer]
    }), [false, 0, 0, 0])
    const tap = await page.context().newCDPSession(page)
    if (hasTouch) {
      const r = await page.locator('#touch .gas').boundingBox()
      await tap.send('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }]
      })
    } else await page.keyboard.down('w')
    await page.waitForFunction(() => drive.solo.me.v > 12)
    if (hasTouch) await tap.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    else await page.keyboard.up('w')
    await page.waitForFunction(() => !drive.input().gas && drive.solo.me.v === 0)
    console.log(hasTouch ? 'Touch' : 'Keyboard', 'idle start, acceleration and coast passed')
    await page.close()
  }))
} finally {
  await browser?.close()
  await server.close()
}
