// Exercise real event handlers, storage and solo timing. Put
// each car near the line so even the last-tick cases fit on a CI runner.
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { chromium } from 'playwright-core'
import { raceTestServer } from './race-test-server.mjs'

const server = await raceTestServer(`
  // The test fast-forwards between paints. Acknowledge each light as
  // the page would, including GO, before testing the real finish timer.
  function finishCountdown() {
    while (solo.ticks < 0) {
      const ticks = solo.ticks
      startTone(ticks)
      solo.advance(.25, {}, world.renderTick, countdown)
      if (solo.ticks === ticks) throw Error('Start signal did not advance')
    }
    startTone(solo.ticks)
  }
  window.run = {
    get session(){return solo},
    get sceneTrack(){return world.track},
    get storage(){return files},
    async pendingBackdrop() {
      // Keep the first frame of the parked car pending for one paint.
      const render = world.render
      await new Promise(resolve => {
        world.render = () => {
          world.render = render
          resolve()
          return false
        }
      })
      const meter = document.querySelector('#load-meter')
      return meter.hidden ? null : meter.textContent
    },
    timeout(){
      finishCountdown()
      race.time=RACE_LIMIT-1/60
      lastStep=performance.now()-23
      advanceSolo()
    },
    approach(action,seconds) {
      // Count the lights down, then race from the last sector.
      finishCountdown()
      race.time = seconds
      const laps = lapsFor(race.track, race)
      const line = laps * trackFor(race.track).length
      for (const [j,c] of race.cars.entries()) {
        Object.assign(c,{s:line - .3 - 37*j, x: j%2 ? 2 : -2, v:54})
        c.stats.laps=Array(laps-1).fill(seconds/laps)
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
      return {finish:me.finish, complete:solo.complete, track:race.track, oneLap:race.oneLap}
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
  const before = (await disk(p)).records
  const state = await p.evaluate(([a, t]) => run.approach(a, t), [action, seconds])
  assert.ok(state.finish > seconds && state.finish < seconds + 0.02)
  if (action === 'flag') {
    assert.equal(state.complete, false)
    await p.locator('.flag-time').waitFor()
    const field = state.oneLap ? 'sprintBest' : 'best'
    assert.equal(
      (await disk(p)).records[state.track][field],
      Math.min(before?.[state.track]?.[field] ?? Infinity, state.finish)
    )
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
  const quick = await browser.newContext()
  const speed = await open(quick)
  const lapCount = speed.locator('[data-part=lapCount]')
  await act(speed, 'solo')
  await start(speed, 'one-lap')
  assert.equal(await lapCount.textContent(), '/1')
  await speed.keyboard.press('Escape')
  await start(speed, 'restart')
  assert.equal(await speed.evaluate(() => run.session.race.oneLap), true)
  const sprint = await drive(speed, 'flag', 61)
  const first = (await disk(speed)).records.lido
  assert.equal(first.sprintBest, sprint.finish)
  assert.equal(first.best, null)
  assert.equal(first.lap, null)
  assert.match(await speed.locator('.results').textContent(), /Sprint again/)
  await start(speed, 'restart')
  await drive(speed, 'beforePaint', 63)
  assert.doesNotMatch(await speed.locator('.results').textContent(), /New PB|New personal best/)
  await start(speed, 'next-circuit')
  assert.equal(await lapCount.textContent(), '/1')
  const next = await drive(speed, 'flag', 68)
  assert.equal(next.track, 'caldera')
  assert.equal((await disk(speed)).records.caldera.sprintBest, next.finish)
  await act(speed, 'home')
  await act(speed, 'solo')
  await act(speed, 'circuits')
  await speed.locator('[data-track="lido"]').click()
  await start(speed, 'sprint')
  assert.equal(await lapCount.textContent(), '/4')
  const full = await drive(speed, 'flag', 230)
  const both = (await disk(speed)).records.lido
  assert.equal(both.best, full.finish)
  assert.equal(both.sprintBest, sprint.finish)
  assert.equal(both.races, 3)
  await start(speed, 'next-circuit')
  assert.equal(await lapCount.textContent(), '/4')
  assert.equal(await speed.evaluate(() => run.session.race.track), 'caldera')
  await quick.close()
  console.log('Kept sprint length through pause and rematch, then recorded a separate four-lap finish.')

  const context = await browser.newContext()
  const a = await open(context)
  const b = await open(context)
  await act(a, 'solo')
  await start(a, 'series')
  await drive(a, 'flag')
  assert.equal((await disk(a)).series.rounds.length, 1)
  const tracks = Object.keys(TRACKS)
  for (let n = 2; n < tracks.length; n++) {
    await act(a, 'standings')
    await start(a, 'continue')
    await drive(a, 'beforePaint')
    assert.equal((await disk(a)).series.rounds.length, n)
    if (n === 2) {
      assert.equal(await a.evaluate(() => run.pendingBackdrop()), null)
      await act(a, 'name')
      await a.locator('#alias').fill('Ria')
      await a.locator('#alias').press('Enter')
      await act(a, 'replay')
      assert.equal(await a.evaluate(() => run.sceneTrack), tracks[1])
      assert.equal(await a.evaluate(() => JSON.parse(localStorage.getItem('turbolido')).track), tracks[0])
      await a.keyboard.press('Escape')
      await a.waitForSelector('body:not([data-replay]) .results')
    }
  }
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
    tracks.map(() => [1, 1])
  )
  console.log('One championship preserved over Escape at the flag, pause before paint and page exit.')
  await act(b, 'solo')
  await start(b, 'sprint')
  await b.evaluate(() => run.timeout())
  await b.locator('.results').waitFor()
  const after = await disk(b)
  assert.equal(after.records.lido.best, saved.records.lido.best)
  assert.equal(after.records.lido.lap, saved.records.lido.lap)
  assert.deepEqual(
    Object.values(after.records).map(r => [r.races, r.wins]),
    tracks.map(id => [id === 'lido' ? 2 : 1, 1])
  )
  assert.equal(after.titles.tour, 1)
  await start(b, 'restart')
  await drive(b, 'flag', 252)
  assert.equal((await disk(b)).records.lido.improved, false)
  assert.doesNotMatch(await b.locator('.results').textContent(), /New PB|New personal best/)
  console.log('An older tab preserved a title, faster times and all circuit records after a DNF and rematch.')
  await act(b, 'home')
  await act(a, 'settings')
  await act(b, 'settings')
  await act(a, 'keyboard')
  await a.locator('#key-gas').click()
  await a.keyboard.press('KeyI')
  await a.keyboard.press('Escape')
  await b.locator('#mix-effects').evaluate(el => {
    el.value = 23
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await b.keyboard.press('Escape')
  const config = await b.evaluate(() => JSON.parse(localStorage.getItem('turbolido.settings')))
  assert.equal(config.keyboard.gas, 'KeyI')
  assert.equal(config.effects, 0.23)
  await act(a, 'name')
  await a.locator('#alias').fill('Nico')
  await a.locator('#alias').press('Enter')
  const edit = (p, name) => p.locator(`[data-bay="${name}"]`).click()
  const slots = () => a.evaluate(() => JSON.parse(localStorage.getItem('turbolido.cars')))
  await act(a, 'garage')
  await act(b, 'garage')
  await edit(a, 'tool-slots')
  await edit(b, 'tool-color')
  await edit(b, 'dye-#00bc75')
  await edit(b, 'tool-slots')
  await edit(a, 'save-0')
  await edit(b, 'save-1')
  assert.equal((await slots())[0].color, '#ffad05')
  assert.equal((await slots())[1].color, '#00bc75')
  assert.equal(await a.evaluate(() => JSON.parse(localStorage.getItem('turbolido')).name), 'Nico')
  await edit(b, 'save-0')
  assert.equal(await b.locator('.bay-ask').count(), 1)
  await edit(a, 'tool-color')
  await edit(a, 'dye-#bd6436')
  await edit(a, 'tool-slots')
  await edit(a, 'save-0')
  await edit(a, 'save-0')
  await edit(b, 'save-0')
  assert.equal((await slots())[0].color, '#bd6436')
  assert.equal(await b.locator('.bay-ask').count(), 0)
  assert.ok((await b.locator('#toast').textContent()).includes('changed'))
  await act(a, 'home')
  await act(b, 'home')
  console.log('Rebinding, mixing, renaming, painting and concurrent slot changes survived.')
  await act(a, 'solo')
  await act(b, 'solo')
  await start(a, 'series')
  await start(b, 'series')
  await drive(a, 'beforePaint')
  const theirs = (await disk(a)).series
  assert.equal(theirs.rounds.length, 1)
  await drive(b, 'beforePaint', 251)
  assert.deepEqual((await disk(b)).series, theirs)
  assert.equal(await b.evaluate(() => run.storage.conflict), true)
  assert.equal(await b.locator('body').getAttribute('data-storage'), 'tab')
  const local = await b.evaluate(() => JSON.parse(run.storage.read('turbolido.series')))
  assert.equal(local.rounds.length, 1)
  assert.ok(local.rounds[0][0].time > theirs.rounds[0][0].time)
  await act(b, 'home')
  await act(b, 'name')
  const download = b.waitForEvent('download')
  await act(b, 'export-save')
  const stream = await (await download).createReadStream()
  let text = ''
  stream.setEncoding('utf8')
  for await (const buf of stream) text += buf
  assert.deepEqual(JSON.parse(text).series, local)
  await a.reload()
  await wait(a)
  assert.deepEqual((await disk(a)).series, theirs)
  console.log('A conflicting series stayed exportable in the second tab. The first survived reload.')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
