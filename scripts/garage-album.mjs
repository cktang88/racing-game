// Reproduce the garage photographs with the production Inspect and Save
// photo actions. For a quick check, pass just the desired photo names, e.g.
// node scripts/garage-album.mjs track papaya touring
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createService } from '../server/service.js'
import { buildParts, raceBuilds } from '../client/race-builds.js'
import { photos, photoParts } from './garage-photos.mjs'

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
    const expected = photoParts(photos[name])
    // Apply the selections in one browser turn. Leave only the final
    // combination for the worker to paint on a software renderer.
    const buttons = ['tool-model', 'presets', 'fit-' + build]
    if (livery) {
      if (raceBuilds[build].decal !== 'auto') buttons.push('tool-decal', 'pick-decal-auto')
      buttons.push('tool-livery', 'pick-livery-' + livery, 'match')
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
