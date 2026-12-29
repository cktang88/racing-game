// Run the actual downloadable file with the browser completely offline.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { LAPS, lapsFor } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { sourceRevision } from './revision.mjs'

const directory = resolve('artifacts/portable')
const path = directory + '/Turbolido.html'
const file = process.argv.includes('--file')
// Serve just the document to a disconnected browser. This also works in
// managed build environments where navigating to file URLs is disabled.
const url = file ? pathToFileURL(path).href : 'http://127.0.0.1/Turbolido.html'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1240, height: 740 } })
  page.setDefaultTimeout(150000)
  const errors = []
  const report = text => {
    errors.push(text)
    console.error(text.slice(0, 250))
  }
  page.on('pageerror', e => report(e.message))
  page.on('console', m => {
    if (m.type() === 'error') report(m.text())
  })
  page.on('request', r => {
    if (!/^(blob|data):/.test(r.url()) && r.url() !== url) report('External request ' + r.url())
  })
  page.on('websocket', socket => report('WebSocket ' + socket.url()))
  const act = name =>
    page
      .locator('[data-act="' + name + '"]')
      .first()
      .click()
  async function capture(name) {
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img => img.decode()))
    })
    assert.deepEqual(errors, [])
    console.log('Checked', name)
    await page.screenshot({ path: directory + '/' + name + '.png' })
  }
  if (!file) await page.route(url, route => route.fulfill({ path, contentType: 'text/html; charset=utf-8' }))
  await page.goto(url)
  await page.waitForFunction(
    () => document.querySelector('#loading').hidden || document.querySelector('#loading').dataset.failed
  )
  assert.equal(await page.locator('#loading').isHidden(), true)
  assert.equal(await page.locator('[data-act=multi]').count(), 0)
  const laps = LAPS + ' laps'
  assert.ok((await page.locator('.circuit-info').first().textContent()).includes(laps))
  await capture('home')
  await act('settings')
  assert.equal(await page.locator('.build-id').textContent(), 'Build ' + sourceRevision().id)
  await capture('settings')
  await page.keyboard.press('Escape')
  await act('rivals')
  await capture('roster')
  await page.keyboard.press('Escape')
  await act('abilities')
  await capture('powers')
  await page.keyboard.press('Escape')
  await act('garage')
  await page.locator('[data-bay=tool-model]').click()
  await page.locator('[data-bay=pick-model-estate]').click()
  await capture('garage')
  await act('home')
  await act('circuits')
  assert.equal(await page.locator('.circuit-stats').count(), Object.keys(TRACKS).length)
  for (const t of Object.values(TRACKS)) {
    const card = page.locator('[data-track="' + t.id + '"] .circuit-stats')
    assert.equal(
      await card.textContent(),
      lapsFor(t) +
        ' laps · ' +
        ((lapsFor(t) * t.length) / 1000).toFixed(2) +
        ' km · ' +
        t.ramps.length +
        ' ramps'
    )
  }
  await capture('tracks')
  await page.locator('[data-track=nami]').click()
  await act('solo')
  await act('sprint')
  await page.keyboard.down('ArrowUp')
  await page.waitForFunction(() => +document.querySelector('[data-part=speed]').textContent > 110)
  await page.keyboard.up('ArrowUp')
  assert.equal(await page.locator('.rh-lap').first().textContent(), 'Lap 1/' + LAPS)
  await capture('drive')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#modal[open][data-screen=pause]')
  await capture('pause')
  assert.deepEqual(errors, [])
  console.log('Played with no external files or server connections after the document loaded.')
} finally {
  await browser.close()
}
