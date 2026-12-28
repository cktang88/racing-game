// Use a real browser, socket and server. Move three cars near the finish
// once the production grid is ready to exercise the end of a long race.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { WebSocket } from 'ws'
import { staticFiles, securityHeaders } from '../server/http.js'
import { connectRaces } from '../server/rooms.js'
import { trackFor } from '../shared/track.js'
import { LAPS } from '../shared/sim.js'
import { relay } from './test-relay.mjs'

const files = staticFiles(resolve(process.argv[2] ?? 'dist'))
const server = createServer((req, res) => {
  securityHeaders(req, res)
  files(req, res, req.url.split('?')[0])
})
const rooms = connectRaces(server)
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = '127.0.0.1:' + server.address().port
const errors = [],
  guests = []
let restored,
  browser,
  link,
  inputs = 0
try {
  await mkdir('artifacts/finish', { recursive: true })
  link = await relay(
    'http://' + base,
    m => {
      if (m.type === 'restored') restored = m.id
      if (m.type === 'error') errors.push(m.message)
    },
    () => inputs++
  )
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true })
  page.setDefaultTimeout(45000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 260))
  })
  const act = key =>
    page
      .locator('[data-act="' + key + '"]')
      .first()
      .click()
  const image = name => page.screenshot({ path: 'artifacts/finish/' + name + '.png' })
  await page.goto(link.url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#loading', { state: 'hidden' })
  await act('multi')
  await act('create')
  const code = await page.locator('.roomcode b').textContent()
  const room = rooms.get(code)
  for (const [name, model] of [
    ['Gia', 'volt'],
    ['Sal', 'estate']
  ]) {
    const client = new WebSocket('ws://' + base + '/race')
    guests.push(client)
    await once(client, 'message')
    client.send(JSON.stringify({ type: 'join', code, model, name }))
    const [packet] = await once(client, 'message')
    assert.equal(JSON.parse(packet).type, 'lobby')
  }
  await page.waitForSelector('ol li:nth-child(3)')
  await act('start')
  await page.waitForSelector('#hud')
  const start = performance.now()
  while (room.phase !== 'racing' && performance.now() - start < 45000) await page.waitForTimeout(50)
  assert.equal(room.phase, 'racing')
  const race = room.race
  const [me, first, second] = race.cars
  const length = trackFor(race.track).length
  const elapsed = (LAPS * length) / 64
  race.time = elapsed
  room.ticks = Math.floor(elapsed * 60)
  for (const [i, car] of [me, first, second].entries()) {
    Object.assign(car, { s: LAPS * length - [18, 830, 1020][i], x: i - 1, v: 58 })
    car.stats.laps = Array(LAPS - 1).fill(length / 64)
  }
  console.log('Timing the flag on', race.track, elapsed)
  const panel = page.locator('.finish-cam')
  const label = panel.locator('strong')
  await panel.waitFor({ state: 'visible', timeout: 23000 })
  assert.match(await label.textContent(), /Gia/)
  assert.ok(me.finish)
  const count = inputs
  await image('flag')
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(
    () => document.querySelector('.finish-cam strong').textContent.includes('Sal'),
    null,
    { timeout: 10000 }
  )
  assert.equal(await page.locator('#touch').isHidden(), true)
  await page.locator('button[aria-label="Watch previous driver"]').tap()
  await page.waitForFunction(
    () => document.querySelector('.finish-cam strong').textContent.includes('Gia'),
    null,
    { timeout: 10000 }
  )
  assert.equal(count, inputs, 'camera controls sent driving commands')
  link.disconnect()
  const until = performance.now() + 10000
  while (!restored && performance.now() < until) await page.waitForTimeout(100)
  assert.equal(restored, me.id)
  await page.waitForFunction(
    () => document.querySelector('.finish-cam:not([hidden]) strong')?.textContent.includes('Gia'),
    null,
    { timeout: 10000 }
  )
  console.log('Cycled both directions and restored finished seat')
  first.s = LAPS * length - 0.1
  await page.waitForFunction(
    () => document.querySelector('.finish-cam strong').textContent.includes('Sal'),
    null,
    { timeout: 10000 }
  )
  await image('next')
  second.s = LAPS * length - 0.1
  await page.waitForSelector('.results', { timeout: 18000 })
  assert.equal(await panel.isHidden(), true)
  // A true disconnect transfers hosting rights. Have the current host
  // request the rematch, including when the original seat was restored.
  const owner = room.members.values().next().value
  const guest = guests.find((_, i) => owner.player.name === ['Gia', 'Sal'][i])
  const command = type => (guest ? guest.send(JSON.stringify({ type })) : act(type))
  await command('again')
  await page.waitForSelector('.roomcode')
  await command('start')
  await page.waitForSelector('#hud')
  await page.keyboard.down('ArrowRight')
  await page.waitForTimeout(500)
  await page.keyboard.up('ArrowRight')
  assert.ok(inputs > count)
  assert.equal(await panel.isHidden(), true)
  assert.equal(await page.locator('#touch').evaluate(el => el.hidden), false)
  assert.deepEqual(errors, [])
  console.log('Camera, results, rematch and driving inputs verified.')
} finally {
  if (errors.length) console.log(errors.slice(0, 4))
  await browser?.close()
  link?.close()
  for (const c of guests) c.terminate()
  server.closeAllConnections()
  server.close()
}
