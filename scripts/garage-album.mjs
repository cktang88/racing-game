// Reproduce the garage photographs with the production Inspect and Save
// photo actions. For a quick check, pass just the desired photo names, e.g.
// node scripts/garage-album.mjs track papaya touring
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'
import { buildParts, raceBuilds } from '../client/race-builds.js'
import { palettes } from '../client/livery-palettes.js'

// Start from a normal build. Choose an optional replacement livery and
// match its paint, then orbit the indicated lens by (dx, dy) screen pixels.
const photos = {
  offset: ['offset', null, 'nose', -85, -69],
  track: ['track', null, 'hero', -12, -16],
  sprint: ['sprint', null, 'side', -2, -9],
  sport: ['sport', null, 'side', -36, 2],
  casting: ['track', null, 'wheel', 0, 0],
  swan: ['track', null, 'aero', -53, 30],
  cup24: ['sprint', 'apex', 'nose', 30, 16],
  papaya: ['track', 'sunset', 'nose', 19, -42],
  rosa: ['sport', 'pop', 'side', -23, 26],
  touring: ['wagon', 'hive', 'side', -30, 14],
  carbon: ['offset', 'shark', 'nose', -7, -37],
  attack: ['ev', 'shard', 'hero', 7, 34],
  sunburst: ['stint', 'vortex', 'nose', 27, -28],
  aurora: ['hyper', 'orbit', 'side', 29, 20],
  cobalt: ['sprint', 'topo', 'nose', 29, -43],
  verde: ['track', 'deco', 'side', -34, 19],
  rally: ['gravel', 'rally', 'side', -35, 32],
  wind: ['sprint', 'camo', 'hero', 0, 69],
  gold: ['sport', 'stars', 'hero', -17, -14],
  hill: ['ring', 'ridge', 'nose', 16, 0],
  twin: ['strip', 'sponsor', 'nose', -7, 8],
  works: ['sprint', 'magma', 'hero', 23, 68],
  electric: ['concept', 'circuit', 'hero', -6, 18],
  team: ['sport', 'flame', 'side', -23, 10],
  wagon: ['wagon', null, 'nose', 25, 14],
  oval: ['oval', null, 'hero', 12, 82],
  strip: ['strip', null, 'nose', -4, -78],
  stint: ['stint', null, 'nose', -7, -49],
  groupa: ['groupa', null, 'hero', -6, 7],
  fuji: ['fuji', null, 'hero', 13, 53],
  formula: ['formula', null, 'nose', -7, -3]
}
const requested = process.argv.slice(2)
const names = requested.length ? requested : Object.keys(photos)
for (const name of names) assert(Object.hasOwn(photos, name), 'Unknown photograph ' + name)
const output = 'artifacts/garage-album'
await mkdir(output, { recursive: true })
const service = await createService()
await new Promise(done => service.server.listen(0, '127.0.0.1', done))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const page = await browser.newPage({ viewport: { width: 1512, height: 864 }, acceptDownloads: true })
  page.setDefaultTimeout(95000)
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 200))
  })
  await page.addInitScript(build => {
    localStorage.setItem('turbolido', JSON.stringify({ name: 'Mira', track: 'lido', ...build }))
    localStorage.setItem('turbolido.settings', JSON.stringify({ quality: 'ultra', reducedMotion: true }))
  }, buildParts(raceBuilds.offset))
  await page.goto('http://127.0.0.1:' + service.server.address().port + '/?gpu=0', {
    waitUntil: 'domcontentloaded'
  })
  await page.locator('[data-act=garage]').click()
  await page.waitForFunction(
    () =>
      !document.body.hasAttribute('data-opening') &&
      document.querySelector('.garage') &&
      document.getElementById('load-meter').hidden
  )
  const press = id => page.locator('[data-bay="' + id + '"]').click()
  for (const name of names) {
    const [build, livery, lens, dx, dy] = photos[name]
    const expected = buildParts(raceBuilds[build])
    // Apply the selections in one browser turn. Leave only the final
    // combination for the worker to paint on a software renderer.
    const buttons = ['tool-model', 'presets', 'fit-' + build]
    if (livery) {
      if (expected.decal !== 'auto') buttons.push('tool-decal', 'pick-decal-auto')
      buttons.push('tool-livery', 'pick-livery-' + livery, 'match')
      Object.assign(expected, { livery, decal: 'auto' }, palettes[livery])
    }
    const selected = await page.evaluate(ids => {
      for (const id of ids) {
        const control = document.querySelector('[data-bay="' + id + '"]')
        if (!control || control.disabled) throw Error('Missing garage control ' + id)
        control.click()
      }
      return JSON.parse(localStorage.getItem('turbolido'))
    }, buttons)
    for (const [part, value] of Object.entries(expected))
      assert.equal(selected[part], value, name + ' ' + part)
    if (name === 'sport' || name === 'rosa') {
      await page.mouse.move(980, 5)
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map(image => image.decode()))
      })
      await page.locator('#load-meter').waitFor({ state: 'hidden' })
      await page.waitForFunction(() => !document.body.hasAttribute('data-opening'))
      await page.screenshot({ path: output + '/' + name + '-ui.png' })
    }
    await press('lens-' + lens)
    await press('photo')
    if (dx || dy) {
      await page.mouse.move(772, 393)
      await page.mouse.down()
      await page.mouse.move(772 + dx, 393 + dy)
      await page.mouse.up()
    }
    const image = page.waitForEvent('download')
    await press('export')
    const shot = await image
    await shot.saveAs(output + '/' + name + '.png')
    console.log(name, shot.suggestedFilename())
    await page.keyboard.press('Escape')
    assert.deepEqual(errors, [])
  }
} finally {
  await browser?.close()
  await service.close()
}
