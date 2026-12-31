// Play five full laps in fixed steps. Skip only the wall-clock wait and
// the live rendering of those laps. All recorded states come from soloRace.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const out = 'artifacts/replay'
await mkdir(out, { recursive: true })
const circuit = process.env.CIRCUIT || 'lido'
const server = await createServer({
  logLevel: 'error',
  cacheDir: out + '/cache',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [
    {
      name: 'solo-review',
      enforce: 'pre',
      transform(source, id) {
        if (!id.endsWith('/client/main.js')) return
        return (
          source +
          `
import {driver as testInputs} from '../scripts/drive-inputs.mjs'
import {replayCuts,liveCut} from './replay-cuts.js'
window.completeHeat = () => {
  const track = solo.race.track
  const inputs = testInputs('keys',trackFor(track),track==='nami'?211:3)
  for(let i=0; i<23000 && !solo.complete; i++) {
    const command = inputs(i,solo.me,solo.race)
    if(command.use)solo.fire()
    solo.advance(1/60,command)
    if(i%6===0)encounters(trackFor(track),solo.me,solo.race.time+3)
  }
  if(!solo.complete)throw Error('Did not finish the heat')
  awaitingGrid=false
  // Show an actual pass for first, with a clean lead-in on both cameras.
  // Prefer a late pass that gives replay seeking several laps to cover.
  const {cuts} = replayCuts(film,id)
  const passes = cuts.filter(e=>e.type==='pass' && liveCut(cuts,e.time-.3)?.source===e.source)
  const moment = passes.findLast(e=>e.source.car===id && e.source.rank===1 &&
    liveCut(replayCuts(film,e.other).cuts,e.time-.3)?.source===e.source)
    ?? passes.findLast(e=>e.source.car===id && e.source.rank===1) ?? passes.at(-1)
  return {
    scenes:cuts.filter(e=>e.type==='course').map(e=>e.text),
    jousts:cuts.filter(e=>e.source.kind==='joust').slice(0,2).map(e=>e.source),
    passes:me.stats.passes,
    events:film.events.filter(e=>e.car===id && e.type==='pass').length,
    duration:film.end,bytes:film.carBytes,
    finish:me.finish,
    moment:moment?.time,title:moment?.text
  }
}
window.heatState = () => JSON.stringify(race.cars)
window.atRail = key => {
  const scene = film.race.watchScene
  return scene?.kind === 'joust' && scene.key === key && world.drawComplete()
}
window.replayReady = () => !world.stale && world.drawComplete()
`
        )
      }
    }
  ]
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  page.setDefaultTimeout(180000)
  const errors = []
  page.on('pageerror', err => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('console', m => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(0, 250))
    }
  })
  await page.addInitScript(track => {
    localStorage.setItem(
      'turbolido',
      JSON.stringify({ name: 'Riviera', model: 'flow', power: 'sting', track })
    )
    localStorage.setItem('turbolido.level', 'sport')
    const pad = {
      id: 'Replay',
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ value: 0, pressed: false }))
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
    window.pressButton = async key => {
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      await frame()
      pad.buttons[key].pressed = true
      await frame()
      pad.buttons[key].pressed = false
      await frame()
    }
  }, circuit)
  await page.goto(server.resolvedUrls.local[0] + '?gpu=0')
  const photo = async label => {
    await page.evaluate(
      () =>
        new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        )
    )
    await page.screenshot({ path: out + '/' + circuit + '-' + label + '.png' })
    console.log(label)
  }
  const act = action =>
    page
      .locator('[data-act="' + action + '"]')
      .first()
      .click()
  const button = key => page.locator('[data-film="' + key + '"]')
  const setTime = seconds =>
    page.locator('.film-track input').evaluate((bar, t) => {
      bar.value = t
      bar.dispatchEvent(new Event('input', { bubbles: true }))
    }, seconds)
  const now = () => page.locator('.film-track input').evaluate(bar => bar.valueAsNumber)
  const name = () => page.locator('.film-driver strong').textContent()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await act('solo')
  await act('series')
  await page.locator('#hud').waitFor()
  const summary = await page.evaluate(() => window.completeHeat())
  console.log(summary)
  assert.equal(summary.passes, summary.events)
  assert.ok(summary.duration >= 180 && summary.duration <= 360)
  assert.ok(summary.finish && summary.moment)
  await page.waitForSelector('.results')
  const baseline = await page.evaluate(() => [
    window.heatState(),
    localStorage.getItem('turbolido.series'),
    localStorage.getItem('turbolido.records')
  ])
  await photo('results')
  await act('replay')
  const modal = page.locator('#modal[data-screen=replay]')
  await modal.waitFor()
  await page.keyboard.press('Space')
  assert.match(await button('toggle').getAttribute('title'), /Play/)
  assert.equal(await name(), 'Riviera')
  const diamonds = page.locator('.film-ticks .film-course')
  assert.ok(summary.scenes.length >= 2)
  assert.equal(await diamonds.count(), summary.scenes.length)
  const scene = page.locator('.film-scene strong')
  await button('course').tap()
  assert.equal(await scene.textContent(), summary.scenes[0])
  if (circuit === 'vale') {
    assert.deepEqual(summary.scenes.slice(0, 3), ['Wall breach', 'Lance strike', 'Return tilt'])
    assert.equal(new Set(summary.jousts.map(mark => mark.key)).size, 2)
    for (const [i, mark] of summary.jousts.entries()) {
      await page.keyboard.press('KeyT')
      assert.equal(await scene.textContent(), mark.text)
      await page.waitForFunction(at => {
        if (document.querySelector('.film-track input').valueAsNumber < at + 0.01) return false
        document.querySelector('[data-film=toggle]').click()
        return true
      }, mark.time)
      await page.waitForFunction(key => window.atRail(key), mark.key)
      await photo(i ? 'rail-return' : 'rail')
    }
  } else {
    await page.keyboard.press('KeyT')
    assert.equal(await scene.textContent(), summary.scenes[1])
    await page.keyboard.press('Space')
  }
  await setTime(0)
  if (summary.duration > summary.finish + 2.5) {
    await setTime(summary.finish + 0.21)
    assert.equal(await name(), 'Riviera')
    assert.equal(await page.locator('.film-telemetry > div:first-child small').textContent(), 'Finished')
    await setTime(summary.finish + 2.5)
    assert.notEqual(await name(), 'Riviera')
    await button('next').focus()
    await setTime(summary.duration)
    if (await button('next').isDisabled()) {
      assert.ok(
        await button('toggle').evaluate(el => el === document.activeElement),
        'driver focus lost at flag'
      )
      await page.keyboard.press('KeyD')
    }
    await setTime(summary.finish - 1.2)
    assert.equal(await name(), 'Riviera')
  }
  await page.locator('.film-track input').focus()
  await page.keyboard.press('End')
  assert.ok(Math.abs((await now()) - summary.duration) < 1e-5)
  await page.keyboard.press('Space')
  assert.ok((await now()) < 6, 'End must restart in a single press')
  // Seek and toggle in one task so no animation frame can pause playback.
  await page.locator('.film-track input').evaluate(bar => {
    bar.value = bar.max
    bar.dispatchEvent(new Event('input', { bubbles: true }))
    document.querySelector('[data-film=toggle]').click()
  })
  assert.ok((await now()) < 6, 'immediate replay before the last frame')
  assert.match(await button('toggle').getAttribute('title'), /Pause/)
  await page.keyboard.press('Space')
  await setTime(summary.moment - 0.3)
  const instant = await now()
  const t = summary.moment - 0.3
  assert.ok(Math.abs(instant - t) < 0.001)
  await photo('pass')
  await button('other').tap()
  assert.notEqual(await name(), 'Riviera')
  assert.equal(await diamonds.count(), 0)
  assert.equal(await button('course').isVisible(), false)
  assert.equal(await now(), instant)
  await photo('reverse')
  await page.keyboard.press('KeyV')
  assert.equal(await name(), 'Riviera')
  await button('other').focus()
  await setTime(summary.duration)
  assert.ok(await button('toggle').evaluate(el => el === document.activeElement), 'opponent focus lost')
  await setTime(t)
  await page.keyboard.press('Shift+ArrowLeft')
  assert.ok(Math.abs((await now()) - (t - 0.05)) < 0.002)
  await button('later').click()
  assert.match(await button('toggle').getAttribute('title'), /Pause/)
  await page.waitForFunction(
    t => Math.abs(document.querySelector('.film-track input').valueAsNumber - t) > 0.21,
    instant
  )
  await page.keyboard.press('KeyL')
  await page.keyboard.press('KeyJ')
  await button('rate').tap()
  await page.keyboard.press('KeyR')
  assert.equal(await button('rate').textContent(), '0.5×')
  await page.keyboard.press('Space')
  await setTime(t)
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [960, 600]
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => window.replayReady())
    await photo('review-' + width)
    const issues = await page.evaluate(() => {
      const box = s => document.querySelector(s).getBoundingClientRect()
      const list = ['.film-head', '.film-subject', '.film-telemetry', '.film-deck']
      const issues = []
      if (Math.abs(box('#scene').top) > 0.5 || box('#scene').bottom < innerHeight - 0.5)
        issues.push('misaligned scene')
      for (let i = 0; i < list.length; i++) {
        const a = box(list[i])
        if (a.left < 0 || a.right > innerWidth + 0.5 || a.bottom > innerHeight + 0.5 || a.top < 0)
          issues.push('outside ' + list[i])
        for (let j = i + 1; j < list.length; j++) {
          const b = box(list[j])
          if (
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
          )
            issues.push(list[i] + ' and ' + list[j])
        }
      }
      for (const el of document.querySelectorAll('#modal button, #modal input')) {
        if (!el.getClientRects().length) continue
        const r = el.getBoundingClientRect()
        if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
          issues.push('unreachable ' + (el.dataset.film || el.dataset.act || el.type))
      }
      return issues
    })
    if (issues.length) errors.push(width + ' ' + issues.join(', '))
  }
  await page.keyboard.press('Escape')
  await page.waitForSelector('body:not([data-replay]) .results')
  await act('replay')
  await page.evaluate(() => window.pressButton(0))
  assert.match(await button('toggle').getAttribute('title'), /Play/)
  const held = await now()
  await photo('pad')
  assert.equal(held, await now())
  await page.evaluate(() => window.pressButton(1))
  console.log(
    'After controller B',
    await page.evaluate(() => [document.body.dataset.view, document.querySelector('#modal').open])
  )
  await modal.waitFor({ state: 'hidden', timeout: 10000 })
  await page.waitForSelector('body:not([data-replay]) .results')
  assert.deepEqual(
    await page.evaluate(() => [
      window.heatState(),
      localStorage.getItem('turbolido.series'),
      localStorage.getItem('turbolido.records')
    ]),
    baseline
  )
  console.log('Checking series points')
  await act('standings')
  await page.waitForSelector('.series-table')
  await page.keyboard.press('Escape')
  console.log('Returning to menu')
  await act('home')
  await page.waitForSelector('body[data-view=home] #menu [data-act=solo]')
  assert.deepEqual(errors, [])
  console.log('Replay controls, POV, records, standings and back navigation verified.')
} finally {
  await browser?.close()
  await server.close()
}
