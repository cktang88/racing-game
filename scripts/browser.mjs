import { relay } from './test-relay.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { RACE_LIMIT, LAPS } from '../shared/tuning.js'

const url = process.env.RACE_URL || 'http://127.0.0.1:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader']
})
const errors = [],
  relays = []
async function player(width, height) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500 })
  await p.addInitScript(() => {
    // Exercise unavailable / damaged saved player data.
    try {
      localStorage.setItem('turbolido', 'invalid')
    } catch {}
  })
  p.setDefaultTimeout(90000)
  p.on('pageerror', e => errors.push(e.message))
  p.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  p.link = await relay(
    url,
    msg => {
      if (['grid', 'restored', 'results'].includes(msg.type)) console.log(width, msg.type, p.frames)
      if (msg.type === 'error') errors.push(msg.message)
      if (msg.type === 'restored') p.restored = msg.id
      if (msg.type === 'lobby') p.lobby = msg.players
      if (msg.type === 'grid') {
        p.grid ??= msg.race.cars
        p.currentGrid = msg.race.cars
      }
      if (msg.type === 'results') p.results = msg.cars
      if (msg.type === 'frame') {
        p.frames++
        if (msg.cars.some(c => c.boosting && !c.bot)) p.boosted = true
        if (msg.cars[1].steer > 0.4) p.turned = true
      }
    },
    input => {
      if (input.boost) {
        if (input.drift) p.paired = true
        else p.onlyBoost = true
      }
    }
  )
  relays.push(p.link)
  p.frames = 0
  await p.goto(p.link.url, { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#loading', { state: 'hidden' })
  return p
}
const act = (p, key) =>
  p
    .locator('[data-act="' + key + '"]')
    .first()
    .click()
const pick = (p, key) => p.locator('[data-bay="' + key + '"]').click()
function verifyTrike(cars, id) {
  const car = cars.find(c => c.id === id)
  assert.equal(car.chassis, 'trike')
  assert.equal(car.livery, 'stripes')
  assert.equal(car.decal, 'spark')
  assert.equal(car.accent, '#cbfa22')
  assert.equal(car.rims, '#ffad05')
  assert.equal(car.wheelStyle, 'mono')
}
const shot = (p, name) => p.screenshot({ path: 'artifacts/' + name + '.png' })
try {
  await mkdir('artifacts', { recursive: true })
  const [a, b] = await Promise.all([player(960, 600), player(390, 844)])
  await Promise.all([shot(a, 'lobby-desktop'), shot(b, 'lobby-mobile')])
  await act(b, 'settings')
  const paired = b.locator('[data-setting="pairDrift"][value=true]')
  await paired.click()
  assert.equal(await paired.getAttribute('aria-pressed'), 'true')
  await b.locator('.setup-actions [data-act="close"]').click()
  assert.equal(await b.locator('#touch .boost').textContent(), 'Boost + Drift')
  await act(b, 'garage')
  await pick(b, 'tool-chassis')
  await pick(b, 'pick-chassis-trike')
  await pick(b, 'tool-wheelStyle')
  await pick(b, 'pick-wheelStyle-mono')
  await pick(b, 'tool-accent')
  await pick(b, 'dye-#cbfa22')
  await pick(b, 'tool-rims')
  await pick(b, 'dye-#ffad05')
  await pick(b, 'tool-livery')
  await pick(b, 'pick-livery-stripes')
  await pick(b, 'tool-decal')
  await pick(b, 'pick-decal-spark')
  await shot(b, 'test-garage')
  await b.locator('.garage .hot').click()
  await Promise.all([act(a, 'multi'), act(b, 'multi')])
  await act(a, 'create')
  const key = await a.locator('.roomcode b').textContent()
  await b.locator('#code').fill(key)
  await b.locator('#code').press('Enter')
  await a.waitForSelector('ol li:nth-child(2)')
  console.log('Joined from desktop and portrait clients')
  await a.locator('li:nth-child(2) [data-entrant]').click()
  assert.equal(
    await a.locator('[data-entrant][aria-pressed=true]').getAttribute('data-entrant'),
    a.lobby[1].id
  )
  await shot(a, 'test-inspect-guest')
  const touch = await b.context().newCDPSession(b)
  await act(a, 'start')
  await Promise.all([a.waitForSelector('#hud'), b.waitForSelector('#hud')])
  assert.deepEqual(a.grid, b.grid)
  const guest = a.grid[1].id
  for (const p of [a, b]) {
    verifyTrike(p.lobby, guest)
    verifyTrike(p.grid, guest)
  }
  const shift = a.keyboard.down('Shift')
  const fingers = await b.locator('#touch .stick, #touch .boost').evaluateAll(buttons =>
    buttons.map((button, id) => {
      const rect = button.getBoundingClientRect()
      return {
        id,
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2
      }
    })
  )
  assert.equal(fingers.length, 2)
  // CDP can acknowledge a touch only after the next composited frame.
  // Drive the outage by server ticks even on a very slow software renderer.
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers })
  fingers[0].x += 46
  const pressing = touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers })
  const until = Date.now() + 30000
  while ((!b.turned || b.frames < 110) && Date.now() < until) await b.waitForTimeout(100)
  const releasing = touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  console.log('Disconnecting guest after', b.frames, 'frames')
  b.restored = null
  b.link.disconnect()
  const deadline = Date.now() + 18000
  while (!b.restored && !errors.length && Date.now() < deadline) await b.waitForTimeout(100)
  assert.equal(b.restored, a.grid[1].id, errors[0] || 'Seat was not restored')
  await b.waitForSelector('#hud')
  await Promise.all([pressing, releasing, shift])
  assert.notEqual(b.currentGrid, b.grid)
  verifyTrike(b.currentGrid, guest)
  await Promise.all([shot(a, 'test-race'), shot(b, 'test-race-mobile')])
  console.log('Driving', a.frames, b.frames)
  await a.keyboard.up('Shift')
  await a.keyboard.press('e')
  await Promise.all([a, b].map(p => p.waitForSelector('.results', { timeout: (RACE_LIMIT + 45) * 1000 })))
  assert.deepEqual(a.results, b.results)
  assert.ok(a.boosted && b.turned)
  assert.ok(a.onlyBoost && !a.paired, 'keyboard should send boost independently by default')
  assert.ok(b.paired && !b.onlyBoost, 'paired touch control should send both inputs')
  assert.equal(await a.locator('.results li').count(), 8)
  assert.equal(await b.locator('.results li').count(), 8)
  for (const p of [a, b]) {
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('turbolido.records')).lido.races), 1)
    assert.equal(await p.locator('.race-stats div').count(), 6)
    assert.equal(await p.locator('.lap-times > div').count(), LAPS + 1)
  }
  await shot(b, 'test-finish-mobile')
  await shot(a, 'test-finish')
  await act(a, 'again')
  await b.waitForSelector('ol li:nth-child(2)')
  assert.equal(await b.locator('.roomcode b').textContent(), key)
  await a.waitForSelector('.entrants .self [aria-pressed=true]')
  await b.locator('li:first-child [data-entrant]').click()
  for (const p of [a, b]) verifyTrike(p.lobby, guest)
  await act(a, 'home')
  await b.waitForSelector('[data-act=start]')
  assert.equal(await b.locator('[data-entrant][aria-pressed=true]').getAttribute('data-entrant'), guest)
  verifyTrike(b.lobby, guest)
  console.log('Verified results, rematch and host transfer', a.frames, b.frames)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors.slice(0, 5))
  await browser.close()
  for (const link of relays) link.close()
}
