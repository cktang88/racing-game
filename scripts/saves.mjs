// Use real downloads and file inputs across independent browser profiles.
// The destination can be the standalone edition running without a network.
import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { readBuild } from '../client/builds.js'
import { readRecords } from '../client/records.js'
import { championship } from '../client/solo.js'
import { GRID } from '../shared/sim.js'
import { importDriver } from '../client/progress.js'

const output = 'artifacts/saves'
await mkdir(output, { recursive: true })
const url = process.env.RACE_URL || 'http://127.0.0.1:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const errors = []
const pilot = {
  name: 'Rika',
  track: 'nami',
  ...readBuild({ model: 'estate', power: 'swap', decal: 'koi', rims: '#ee7529' })
}
const slots = [null, readBuild({ model: 'flow', chassis: 'trike', color: '#0000ff' }), null, null]
const records = readRecords(null)
Object.assign(records.nami, {
  races: 4,
  wins: 1,
  podiums: 2,
  passes: 23,
  best: 218.251,
  lap: 40.345,
  last: 'private'
})
const cup = championship('caldera', 'pro')
cup.rounds.push(
  Array.from({ length: GRID }, (_, i) => ({ rank: i + 1, time: i === GRID - 1 ? null : 201.2 + i }))
)
const act = (p, key) => p.locator(`[data-act="${key}"]`).first().click()
const still = (p, key) => p.screenshot({ path: output + '/' + key + '.png' })
async function open(width, height, from = false) {
  const offline = !from && process.argv.includes('--portable')
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500, offline })
  p.on('pageerror', e => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', m => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  p.setDefaultTimeout(130000)
  if (offline)
    await p.route(url, route =>
      route.fulfill({
        path: resolve('artifacts/portable/Turbolido.html'),
        contentType: 'text/html; charset=utf-8'
      })
    )
  if (from)
    await p.addInitScript(
      data => {
        if (!sessionStorage.getItem('seeded')) {
          sessionStorage.setItem('seeded', 'yes')
          for (const [key, item] of Object.entries(data)) localStorage.setItem(key, item)
        }
      },
      {
        turbolido: JSON.stringify(pilot),
        'turbolido.series': JSON.stringify(cup),
        'turbolido.cars': JSON.stringify(slots),
        'turbolido.records': JSON.stringify(records),
        'turbolido.level': 'sport',
        mute: 'yes'
      }
    )
  else
    await p.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blocked', 'SecurityError')
        }
      })
    })
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#loading', { state: 'hidden' })
  await p.evaluate(() => document.fonts.ready)
  return p
}
async function download(p) {
  const [download] = await Promise.all([p.waitForEvent('download'), act(p, 'export-save')])
  const text = await readFile(await download.path(), 'utf8')
  assert.equal(download.suggestedFilename(), 'Turbolido-Rika.json')
  assert.ok(!text.includes('private'))
  const file = importDriver(text)
  assert.deepEqual(file.driver, pilot)
  assert.deepEqual(file.series, cup)
  assert.deepEqual(file.slots, slots)
  return text
}
async function choose(p, value) {
  const [picker] = await Promise.all([p.waitForEvent('filechooser'), act(p, 'load-save')])
  await picker.setFiles({ name: 'Driver.json', mimeType: 'application/json', buffer: Buffer.from(value) })
}
try {
  const from = await open(1120, 680, true)
  await act(from, 'name')
  await still(from, 'original')
  const text = await download(from)
  await from.close()
  console.log('Downloaded driver, builds, times and championship')
  const tab = await open(390, 844)
  assert.equal(await tab.locator('body').getAttribute('data-storage'), 'tab')
  await still(tab, 'temporary')
  await act(tab, 'name')
  assert.match(await tab.locator('.driver-files').innerText(), /this tab only/i)
  const original = await tab.locator('#alias').inputValue()
  await choose(tab, '{ bad')
  await tab.locator('#save-error:not(:empty)').waitFor()
  await still(tab, 'wrong')
  await choose(tab, text)
  await tab.locator('.driver-preview').waitFor()
  await still(tab, 'confirm')
  assert.equal(await tab.evaluate(() => document.activeElement.dataset.act), 'close')
  await tab.keyboard.press('Enter')
  await act(tab, 'name')
  assert.equal(await tab.locator('#alias').inputValue(), original)
  await tab.keyboard.press('Escape')
  console.log('Rejected damaged file and cancelled safely')
  await act(tab, 'solo')
  await act(tab, 'name')
  await choose(tab, text)
  await act(tab, 'restore')
  await tab.locator('.resume-series').waitFor()
  assert.match(await tab.locator('.resume-series').textContent(), /Round 2/)
  assert.equal(await tab.locator('[data-level][aria-pressed=true]').getAttribute('data-level'), 'sport')
  await still(tab, 'restored')
  await act(tab, 'name')
  assert.equal(await tab.locator('#alias').inputValue(), 'Rika')
  assert.equal(await download(tab), text)
  await tab.keyboard.press('Escape')
  await act(tab, 'home')
  await act(tab, 'garage')
  await tab.locator('[data-bay="tool-slots"]').click()
  await tab.locator('[data-bay="load-1"]').click()
  await act(tab, 'name')
  assert.equal(await tab.locator('#load-save').count(), 0)
  const [portable] = await Promise.all([tab.waitForEvent('download'), act(tab, 'export-save')])
  const file = importDriver(await readFile(await portable.path(), 'utf8'))
  assert.equal(file.driver.model, 'flow')
  assert.equal(file.driver.chassis, 'trike')
  assert.deepEqual(file.series, cup)
  await tab.close()
  console.log('Recovered the series and selected a custom trike in blocked storage')
  const local = await open(568, 320, true)
  await local.evaluate(() => localStorage.clear())
  await act(local, 'name')
  await choose(local, text)
  await local.locator('.driver-preview').waitFor()
  await still(local, 'landscape')
  await act(local, 'restore')
  await local.reload({ waitUntil: 'domcontentloaded' })
  await local.waitForSelector('#loading', { state: 'hidden' })
  await act(local, 'name')
  assert.equal(await download(local), text)
  assert.deepEqual(errors, [])
  console.log('Confirmed local restore survives a full reload')
} finally {
  await browser.close()
}
