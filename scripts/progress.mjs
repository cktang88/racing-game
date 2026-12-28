// Exercise real event handlers, storage, solo timing and the worker. Put
// each car near the line so even the last-tick cases fit on a CI runner.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { raceTestServer } from './race-test-server.mjs'

const server = await raceTestServer(`
  window.run = {
    get session(){return solo},
    approach(action,seconds) {
      // Count the lights down, then race from the last sector.
      while (solo.ticks < 0) solo.advance(.25,{})
      race.time = seconds
      const line = LAPS * trackFor(race.track).length
      for (const [j,c] of race.cars.entries()) {
        Object.assign(c,{s:line - .3 - 37*j, x: j%2 ? 2 : -2, v:54})
        c.stats.laps=Array(LAPS-1).fill(seconds/LAPS)
      }
      lastStep=performance.now()-21
      advanceSolo()
      if(action==='beforePaint'){
        for(let i=0;i<30 && !solo.complete;i++){
          lastStep=performance.now()-245
          advanceSolo()
        }
        if(!solo.complete) throw Error('Race did not settle')
        document.querySelector('#tools [data-act="exit"]').click()
      }
      if(action==='pagehide')window.dispatchEvent(new Event('pagehide'))
      return {finish:me.finish, complete:solo.complete, track:race.track}
    }
  }`)
await server.listen()
let browser
const errors = []
const act = (p, name) => p.locator(`[data-act="${name}"]:visible`).first().click()
const wait = p => p.waitForFunction(() => window.run && document.querySelector('#loading').hidden)
const disk = p =>
  p.evaluate(() =>
    Object.fromEntries(
      ['records', 'titles', 'series'].map(k => [
        k,
        JSON.parse(localStorage.getItem('turbolido.' + k) || 'null')
      ])
    )
  )
async function open(context) {
  const p = await context.newPage()
  p.on('pageerror', e => errors.push(e.message))
  await p.goto(server.resolvedUrls.local[0])
  await wait(p)
  return p
}
async function start(p, action) {
  await act(p, action)
  await p.waitForFunction(() => run.session?.ticks > -179 && !run.session.complete)
}
async function drive(p, action, seconds = 234) {
  const state = await p.evaluate(([a, t]) => run.approach(a, t), [action, seconds])
  assert.ok(state.finish > seconds && state.finish < seconds + 0.02)
  if (action === 'flag') {
    assert.equal(state.complete, false)
    await p.locator('.flag-time').waitFor()
    assert.equal((await disk(p)).records[state.track].best, state.finish)
    await p.keyboard.press('Escape')
  }
  if (action !== 'pagehide') {
    await p.locator('.results').waitFor()
    assert.ok(await p.locator('#modal').isHidden())
  }
  return state
}

try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  const context = await browser.newContext()
  const a = await open(context)
  await act(a, 'solo')
  await start(a, 'series')
  await drive(a, 'flag')
  assert.equal((await disk(a)).series.rounds.length, 1)
  await act(a, 'standings')
  await start(a, 'continue')
  await drive(a, 'beforePaint')
  assert.equal((await disk(a)).series.rounds.length, 2)
  await act(a, 'standings')
  await start(a, 'continue')
  await drive(a, 'pagehide')
  await a.reload()
  await wait(a)
  const saved = await disk(a)
  assert.equal(saved.series, null)
  assert.equal(saved.titles.tour, 1)
  assert.deepEqual(
    Object.values(saved.records).map(r => [r.races, r.wins]),
    [
      [1, 1],
      [1, 1],
      [1, 1]
    ]
  )
  console.log('One championship preserved over Escape at the flag, pause before paint and page exit.')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
