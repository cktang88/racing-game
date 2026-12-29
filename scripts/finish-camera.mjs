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
import { lapsFor } from '../shared/tuning.js'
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
  const image = name => page.screenshot({ path: 'artifacts/finish/' + name + '.png', animations: 'disabled' })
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
  const laps = lapsFor(race.track)
  const length = trackFor(race.track).length
  const elapsed = (laps * length) / 64
  race.time = elapsed
  room.ticks = Math.floor(elapsed * 60)
  // Give both guests the final sector and another lap. At race speed
  // this leaves room for a real touch gesture, GPU readback and reconnect
  // before they reach the flag, even with a software renderer.
  for (const [i, car] of [me, first, second].entries()) {
    Object.assign(car, { s: laps * length - [18, length + 810, length + 1060][i], x: i - 1, v: 58 })
    car.stats.laps = Array(i ? laps - 2 : laps - 1).fill(length / 64)
  }
  console.log('Timing the flag on', race.track, elapsed)
  const panel = page.locator('.finish-cam')
  const strip = page.locator('.flag-time')
  await strip.waitFor({ state: 'visible' })
  assert.equal(await strip.locator('b').textContent(), 'P1')
  assert.equal(await strip.locator('span').textContent(), 'Victory')
  await image('winner')
  const label = panel.locator('strong')
  await panel.waitFor({ state: 'visible', timeout: 23000 })
  assert.match(await label.textContent(), /Gia/)
  assert.ok(me.finish)
  const filed = await page.evaluate(() => JSON.parse(localStorage.getItem('turbolido.records')).lido)
  assert.equal(room.phase, 'racing')
  assert.equal(filed.races, 1)
  assert.equal(filed.best, me.finish)
  assert.equal(filed.last, race.id)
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
  first.s = laps * length - 0.1
  first.stats.laps = Array(laps - 1).fill(length / 64)
  await page.waitForFunction(
    () => document.querySelector('.finish-cam strong').textContent.includes('Sal'),
    null,
    { timeout: 10000 }
  )
  await image('next')
  second.s = laps * length - 0.1
  second.stats.laps = Array(laps - 1).fill(length / 64)
  await page.waitForSelector('.results', { timeout: 18000 })
  assert.equal(await panel.isHidden(), true)
  const commands = inputs
  await act('replay')
  const review = page.locator('dialog[data-screen=replay]')
  await review.waitFor()
  const follow = review.locator('.film-driver strong')
  const local = await follow.textContent()
  await page.keyboard.press('Space')
  await review.locator('[data-film=next]').tap()
  assert.equal(await follow.textContent(), 'Gia')
  await page.keyboard.press('KeyD')
  assert.equal(await follow.textContent(), 'Sal')
  await page.keyboard.press('KeyR')
  await page.keyboard.press('KeyR')
  assert.equal(await review.locator('[data-film=rate]').textContent(), '0.5×')
  await review.locator('input').focus()
  await page.keyboard.press('End')
  await page.waitForFunction(() => document.querySelector('.film-telemetry small').textContent === 'Finished')
  await image('replay-guest')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body:not([data-replay]) .results')
  await act('replay')
  assert.equal(await follow.textContent(), local)
  assert.equal(commands, inputs, 'replay sent live race input')
  await page.keyboard.press('Space')
  const playhead = () => review.locator('input').inputValue()
  const before = await playhead()
  restored = undefined
  link.disconnect()
  const end = performance.now() + 16000
  while (!restored && performance.now() < end) await page.waitForTimeout(100)
  assert.equal(restored, me.id)
  await page.waitForTimeout(700)
  assert.ok(await review.isVisible(), 'reconnect closed an active replay')
  assert.equal(await playhead(), before)
  assert.equal(inputs, commands, 'reconnect sent inputs from a finished seat')
  // A true disconnect transfers hosting rights. Have the current host
  // request the rematch, including when the original seat was restored.
  const owner = room.members.values().next().value
  const guest = guests.find((_, i) => owner.player.name === ['Gia', 'Sal'][i])
  const command = type => (guest ? guest.send(JSON.stringify({ type })) : act(type))
  await command('again')
  await page.waitForSelector('.roomcode')
  assert.ok(await review.isHidden(), 'the replay survived a rematch')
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
  const lastRace = room.race
  const rematchStart = performance.now()
  while (room.phase !== 'racing' && performance.now() - rematchStart < 45000) await page.waitForTimeout(50)
  assert.equal(room.phase, 'racing')
  const localCar = lastRace.cars.find(c => c.id === me.id)
  lastRace.time = elapsed
  room.ticks = Math.floor(elapsed * 60)
  for (const [i, c] of lastRace.cars.entries()) {
    c.stats.laps = Array(laps - 1).fill(length / 64)
    const last = c === localCar
    Object.assign(c, { s: laps * length - (last ? 58 : 5 + i * 6), v: 60, x: last ? -4.2 : 3.5 })
  }
  await strip.waitFor({ state: 'visible' })
  assert.equal(room.phase, 'done')
  assert.equal(await strip.locator('b').textContent(), 'P' + localCar.rank)
  assert.ok(localCar.rank > 1)
  assert.ok(
    await strip.evaluate(sign =>
      [sign, sign.querySelector('b')].every(
        layer => getComputedStyle(layer, '::before').backgroundImage !== 'none'
      )
    ),
    'missing finish backing in the production cascade'
  )
  const clock = await strip.locator('strong').textContent()
  await image('last')
  await page.locator('.results').waitFor()
  assert.equal(await page.locator('.classification li.mine small').textContent(), clock)
  assert.equal(await strip.isHidden(), true)
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('turbolido.records')).lido.races), 2)
  console.log('Final driver saw the flag and kept the same official time, position and record.')
} finally {
  if (errors.length) console.log(errors.slice(0, 4))
  await browser?.close()
  link?.close()
  for (const c of guests) c.terminate()
  server.closeAllConnections()
  server.close()
}
