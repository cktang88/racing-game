// A guest can miss the lobby while the host starts another heat.
// Use the real worker, server, joystick and keyboard, shortening only the laps.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { trackFor, TRACKS } from '../shared/track.js'
import { lapsFor } from '../shared/tuning.js'
import { raceTestServer } from './race-test-server.mjs'

const server = await raceTestServer(`
  const realPrepare = score.prepare
  const scoreHeat = logbook.score
  const relays = []
  window.delayGrid = () => {
    const draw = world.render, status = world.loadingStatus
    world.loadingStatus = () => awaitingGrid ? ['Building road', 12] : ['Preparing cars', 55]
    world.render = (...args) => {
      if (!args[1]) return draw(...args)
      if (awaitingGrid) return false
      window.waitingForDraw = true
      // A pending fence returns undefined on the live rendering path.
    }
    window.releaseGrid = () => {
      world.render = draw
      world.loadingStatus = status
    }
  }
  score.prepare = song => { window.theme = song; realPrepare(song) }
  logbook.score = (heat, car) => {
    if (car.assisted) relays.push(heat.track)
    return scoreHeat(heat, car)
  }
  window.grid = () => ({
    track: race?.track, circuit: room?.track, theme: window.theme, dialog: $('modal').open,
    relays, steering: input().steer, finishes: Object.values(records).map(r => r.races)
  })
`)
const rooms = connectRaces(server.httpServer)
await server.listen()
const url = server.resolvedUrls.local[0]
const host = new WebSocket(url.replace('http:', 'ws:') + 'race')
const send = (type, track) => host.send(JSON.stringify({ type, track }))
async function until(check) {
  const end = performance.now() + 8000
  while (!check()) {
    if (performance.now() > end) throw Error('Timeout waiting for ' + check)
    await delay(15)
  }
}
function stage(room, distance) {
  const { race } = room
  race.time = 225
  room.ticks = 225 * 60
  for (const [i, car] of race.cars.slice(0, 2).entries()) {
    Object.assign(car, {
      s: lapsFor(race.track) * trackFor(race.track).length - (i ? 0.1 : distance),
      x: i ? 3 : -3,
      v: 53
    })
    car.stats.laps = Array(lapsFor(race.track) - 1).fill(45)
  }
}
let browser
try {
  await once(host, 'message')
  send('create')
  await until(() => rooms.size === 1)
  const [room] = rooms.values()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  const p = await browser.newPage({ hasTouch: true })
  const errors = []
  p.on('pageerror', e => errors.push(e.message))
  await p.addInitScript(() => localStorage.setItem('mute', 'yes'))
  await p.goto(url + '#' + room.code)
  await p.locator('#code').press('Enter')
  await until(() => room.members.size === 2)
  const id = [...room.members][1].id
  const guest = () => [...room.members].find(m => m.id === id)
  const kb = p.keyboard
  const edit = p.locator('.edit-car')
  await edit.click()
  const first = guest().player.model
  await p.locator('.grid-model [aria-pressed=false]').first().click()
  await until(() => guest().player.model !== first)
  send('track', 'caldera')
  await p.waitForFunction(() => window.grid().circuit === 'caldera')
  await p.locator('[data-act="abilities"]').click()
  await p.locator('[data-power="swap"]').click()
  await until(() => guest().player.power === 'swap')
  await p.getByRole('button', { name: 'Back to room' }).click()
  await edit.click()
  await kb.press('Escape')
  await edit.click()
  send('track', 'lido')
  await p.waitForFunction(() => window.grid().circuit === 'lido')
  assert.equal(await p.locator('.garage').count(), 1)
  assert.equal(room.members.size, 2)
  // Let the server's loading deadline expire with a late rendering worker.
  await p.setViewportSize({ width: 568, height: 280 })
  const touch = await p.context().newCDPSession(p)
  const gas = p.locator('#touch .gas')
  const meter = p.locator('#load-meter')
  await p.evaluate(() => delayGrid())
  send('start')
  await until(() => room.phase === 'loading')
  const progress = meter.locator('span')
  await p.waitForFunction(() => document.querySelector('#load-meter span').textContent === 'Building road')
  assert.ok(await gas.isHidden())
  room.loadUntil = 0
  await p.waitForFunction(() => window.waitingForDraw)
  assert.equal(await progress.textContent(), 'Preparing cars')
  assert.ok(await progress.isVisible())
  assert.equal(await p.evaluate(() => document.body.dataset.gridLoading), 'live')
  assert.match(await meter.locator('b').textContent(), /^Start in [123]$/)
  assert.ok(await gas.isVisible())
  const pedal = await gas.boundingBox()
  const bar = await meter.boundingBox()
  assert.ok(bar.y + bar.height < pedal.y, 'The late start meter must leave the pedals clear')
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 1, x: pedal.x + pedal.width / 2, y: pedal.y + pedal.height / 2 }]
  })
  await until(() => room.inputs[id]?.gas)
  await kb.down('ArrowLeft')
  await until(() => room.inputs[id]?.steer === -1)
  await kb.up('ArrowLeft')
  await p.waitForFunction(() => document.querySelector('#load-meter b').textContent === 'GO!')
  await p.waitForFunction(() => document.querySelector('#load-meter b').textContent === 'Race live')
  assert.ok(await progress.isVisible())
  assert.equal(await meter.locator('strong').textContent(), '55%')
  assert.ok(room.race.cars[1].v > 0)
  await p.evaluate(() => releaseGrid())
  await p.waitForFunction(() => !document.body.dataset.gridLoading)
  assert.ok(await progress.isHidden())
  assert.equal(await gas.getAttribute('data-pressed'), '')
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await until(() => room.inputs[id]?.gas === false)
  await p.setViewportSize({ width: 1280, height: 720 })
  await until(() => room.phase === 'racing')
  // Follow the analog input all the way to the server, including a fast
  // reversal and release while the previous move might still be queued.
  const box = await p.locator('#touch .stick-dial').boundingBox()
  const steer = (type, x) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x == null ? [] : [{ id: 1, x: 224 + box.width * (x - 0.5), y: 335 }]
    })
  await steer('touchStart', 0.5)
  await steer('touchMove', 0.68)
  await until(() => room.inputs[id]?.steer > 0.2 && room.inputs[id].steer < 0.6)
  await steer('touchMove', 0.08)
  await until(() => room.inputs[id]?.steer === -1)
  await steer('touchMove', 0.72)
  await steer('touchEnd')
  await until(() => room.inputs[id]?.steer === 0)
  await delay(90)
  assert.equal(room.inputs[id].steer, 0)
  for (const next of ['nami', 'caldera']) {
    if (next === 'nami') {
      await kb.press('Escape')
      await p.locator('[data-act="settings"]:visible').click()
      await p.locator('#modal[data-screen="settings"]').waitFor()
    } else {
      await kb.down('ArrowLeft')
      await until(() => room.inputs[id]?.steer === -1)
    }
    const old = guest()
    await p.context().setOffline(true)
    old.terminate()
    await until(() => room.away.has(id))
    stage(room, 0.4)
    await until(() => room.phase === 'done')
    assert.equal(room.race.cars[1].assisted, true)
    send('again')
    send('track', next)
    send('start')
    await until(() => room.race?.track === next)
    await p.context().setOffline(false)
    await p.waitForFunction(track => grid().track === track, next)
    if (next === 'caldera') await kb.down('ArrowLeft') // OS auto-repeat of the old hold
    assert.deepEqual(await p.evaluate(() => grid()), {
      track: next,
      circuit: next,
      theme: trackFor(next).soundtrack,
      dialog: false,
      relays: next === 'nami' ? ['lido'] : ['lido', 'nami'],
      steering: 0,
      finishes: Object.keys(TRACKS).map(() => 0)
    })
    await until(() => room.inputs[id]?.steer === 0)
    if (next === 'caldera') await kb.up('ArrowLeft')
    await kb.down('ArrowRight')
    await until(() => room.inputs[id]?.steer === 1)
    await kb.up('ArrowRight')
    await until(() => room.phase === 'racing')
  }

  // The guest crosses before the host and recovers again as a spectator.
  stage(room, 1800)
  await until(() => room.race.cars[1].finish)
  await p.waitForFunction(() => grid().finishes[1] === 1)
  guest().terminate()
  await until(() => room.away.has(id))
  await until(guest)
  room.deadline = 0
  await p.locator('.results').waitFor()
  const records = await p.evaluate(() => JSON.parse(localStorage.getItem('turbolido.records')))
  assert.deepEqual(
    Object.values(records).map(r => r.races),
    Object.keys(TRACKS).map(id => Number(id === 'caldera'))
  )
  assert.equal(records.caldera.best, room.race.cars[1].finish)
  assert.equal(records.caldera.wins, 1)
  assert.deepEqual(errors, [])
  // Hand hosting to the browser and change the circuit using the actual picker.
  send('leave')
  await p.locator('[data-act=again]').click()
  await p.getByRole('button', { name: /Choose circuit, Caldera/ }).click()
  await p.locator('[data-track=vale]').click()
  await p.waitForFunction(() => grid().circuit === 'vale')
  assert.equal(room.track, 'vale')
  assert.equal(room.phase, 'lobby')
  await p.locator('[data-act=start]').click()
  await p.waitForFunction(() => grid().track === 'vale')
  assert.equal(room.race.track, 'vale')
  assert.deepEqual(errors, [])
  console.log('Two rematches recovered with fresh controls and music. The new host chose Bellfort through the rematch lobby.')
} finally {
  host.terminate()
  await browser?.close()
  await server.close()
}
