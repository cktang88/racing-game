import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { lapsFor } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'

const url = process.env.RACE_URL || 'http://127.0.0.1:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const dir = 'artifacts/single'
await mkdir(dir, { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 600 } })
  const errors = []
  p.setDefaultTimeout(120000)
  p.on('pageerror', e => {
    errors.push(e.message)
    console.error(e)
    p.close().catch(() => {})
  })
  p.on('console', m => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  const act = name =>
    p
      .locator('[data-act="' + name + '"]')
      .first()
      .click()
  const photo = name => p.screenshot({ path: dir + '/' + name + '.png' })
  const stamp = Date.now()
  const note = (...args) => console.log(Math.round((Date.now() - stamp) / 1000), ...args)
  const ready = () => p.locator('#loading').waitFor({ state: 'hidden' })
  // The hidden HUD retains the previous finish speed while the next
  // circuit loads. Only drive and photograph the new round once it opens.
  const moving = speed =>
    p.waitForFunction(
      threshold =>
        document.body.dataset.view === 'race' &&
        !document.body.dataset.gridLoading &&
        +document.querySelector('[data-part=speed]').textContent > threshold,
      speed
    )
  const clock = () => p.locator('[data-part=time]').textContent()
  const series = () => p.evaluate(() => JSON.parse(localStorage.getItem('turbolido.series') || 'null'))
  await p.addInitScript(() => {
    // A solo run must work on the static release even with no race service.
    window.WebSocket = class {
      constructor() {
        throw new Error('Solo contacted the network')
      }
    }
  })
  await p.goto(url)
  await ready()
  note('Loaded')
  await photo('home')
  await act('solo')
  await p.locator('[data-level=tour]').click()
  await photo('event')
  await act('rivals')
  await photo('rivals')
  await p.keyboard.press('Escape')
  await act('series')
  await p.keyboard.down('w')
  await moving(35)
  await p.keyboard.up('w')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#modal[open][data-screen=pause]')
  const before = await clock()
  await photo('pause')
  await act('settings')
  await p.locator('[data-setting=camera][value=wide]').click()
  assert.equal(await clock(), before)
  await p.keyboard.press('Escape')
  const paused = p.locator('#modal[open][data-screen=pause]')
  await paused.waitFor()
  assert.equal(await clock(), before)
  await paused.locator('.action[data-act=close]').click()
  await p.waitForFunction(() => document.querySelector('#pending').textContent === 'Resuming in 2')
  assert.equal(await clock(), before)
  await p.waitForFunction(t => document.querySelector('[data-part=time]').textContent !== t, before)
  await p.keyboard.press('Escape')
  await act('restart')
  note('Paused and restarted')
  assert.equal(await series(), null)
  const order = Object.keys(TRACKS)
  for (const [i, id] of order.entries()) {
    const laps = lapsFor(id)
    if (i === 1) {
      await p.reload()
      await ready()
      await act('solo')
      await photo('progress')
      await act('series')
      await p.waitForSelector('#modal[open][data-screen=replaceSeries]')
      await p.keyboard.press('Escape')
      await act('continue')
    }
    if (i >= 2) await act('continue')
    await p.keyboard.down('w')
    await moving(80)
    assert.equal(await p.locator('[data-part=lap]').textContent(), '1')
    await p.keyboard.down('Shift')
    await p.keyboard.down('Space')
    note('Round', i + 1)
    await photo('start-' + i)
    await p.waitForFunction(n => +document.querySelector('[data-part=lap]').textContent === n, laps, {
      timeout: 1080000
    })
    await p.keyboard.press('e')
    await photo('lap-' + i)
    await p.waitForSelector('.results', { timeout: 450000 })
    assert.equal(await p.locator('.split-time').count(), laps)
    assert.ok(await p.locator('.split-time.quickest').count())
    for (const key of ['w', 'Shift', 'Space']) await p.keyboard.up(key)
    await photo('result-' + i)
    await act('standings')
    await p.waitForSelector('.series-table')
    assert.equal(await p.locator('.series-table>div').count(), 9)
    await photo('table-' + i)
    if (i + 1 < order.length) assert.equal((await series())?.rounds.length, i + 1)
    else assert.equal(await series(), null)
    note('Round completed', i + 1)
  }
  await act('solo-home')
  await p.waitForSelector('.solo-setup')
  const records = await p.evaluate(() => JSON.parse(localStorage.getItem('turbolido.records')))
  for (const result of Object.values(records)) assert.equal(result.races, 1)
  assert.deepEqual(errors, [])
  note('Title table, reload, all race records and no race socket verified')
} finally {
  await browser.close()
}
