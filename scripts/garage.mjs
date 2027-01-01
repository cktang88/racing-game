// Production inspection flow on a small touchscreen and a desktop. Run
// against npm start, or set RACE_URL for a separate release candidate.
import { raceBuilds, buildParts } from '../client/race-builds.js'
import { portraitVersion } from '../client/builds.js'
import { MODELS } from '../shared/models.js'
import { palettes } from '../client/livery-palettes.js'
import { AERO, DECAL, LIVERY, WHEELS } from '../shared/styles.js'
import { inspectPhoto } from './car-photo.js'
import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const output = 'artifacts/garage'
await mkdir(output, { recursive: true })
const url = process.env.RACE_URL || 'http://127.0.0.1:3000'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
const errors = []
async function driver(width, height, privateMode = false) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: width < 500 })
  p.setDefaultTimeout(95000)
  p.on('pageerror', e => {
    errors.push(e.message)
    console.error('Browser error', e.message.slice(0, 360))
  })
  p.on('console', m => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  p.on('response', r => {
    if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
  })
  await p.addInitScript(privateMode => {
    if (privateMode) {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Disabled', 'SecurityError')
        }
      })
    } else if (!localStorage.getItem('turbolido')) {
      localStorage.setItem('turbolido', JSON.stringify({ name: 'Ren', color: '#ff6507', track: 'lido' }))
      localStorage.setItem('turbolido.cars', '[invalid')
    }
  }, privateMode)
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await p.waitForFunction(
    () => document.querySelector('#loading').hidden || document.querySelector('#loading').dataset.failed
  )
  assert.equal(await p.locator('#loading').isHidden(), true, errors.join(' '))
  return p
}
const body = p => p.evaluate(() => JSON.parse(localStorage.getItem('turbolido')))
const garage = p => p.locator('[data-act=garage]').click()
const act = (p, key) => p.locator('[data-bay="' + key + '"]').click()
async function checkSelection(page, key, id) {
  const installed = page.locator('[data-bay="pick-' + key + '-' + id + '"]')
  assert.equal(await installed.getAttribute('aria-pressed'), 'true', 'Expected selected ' + key + ' ' + id)
  const bounds = await installed.boundingBox()
  const picker = await page.locator('.bay-picker').boundingBox()
  const list = await page.locator('.bay-scroll').boundingBox()
  assert(bounds.y >= picker.y + picker.height - 1, 'Hidden under controls: ' + key + ' ' + id)
  assert(bounds.y + bounds.height <= list.y + list.height + 1, 'Scrolled out: ' + key + ' ' + id)
  assert.equal(await page.locator('.bay-scroll').evaluate(el => el.scrollWidth > el.clientWidth + 1), false)
}
async function visibleShelf(p, selector) {
  const last = p.locator(selector).last()
  const area = await p.locator('.bay-scroll').boundingBox()
  const b = await last.boundingBox()
  assert.ok(b.height > 0 && b.y + b.height <= area.y + area.height + 1, selector + ' is below the fold')
  assert.ok(b.x + b.width <= area.x + area.width + 1, selector + ' is clipped on the right')
}
const shoot = async (p, tag) => {
  // The controls are interactive while a cold worker is still drawing the
  // first car. Check the actual garage rather than its opening placeholder.
  await p.waitForFunction(
    () => !document.body.hasAttribute('data-opening') && document.getElementById('load-meter').hidden
  )
  await p.evaluate(async () => {
    await Promise.all([...document.images].map(image => image.decode()))
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  await p.screenshot({ path: output + '/' + tag + '.png' })
  console.log(tag)
}
try {
  const p = await driver(1240, 740)
  const light = p.waitForResponse(r => r.url().endsWith('/garage/lighting.webp'))
  await garage(p)
  assert.equal((await light).status(), 200)
  await p.waitForFunction(() => !document.body.hasAttribute('data-opening'))
  await shoot(p, '01-build')
  await visibleShelf(p, '.bay-rating > div')
  await act(p, 'tool-model')
  for (const model of [...MODELS.slice(1), MODELS[0]]) {
    await act(p, 'pick-model-' + model)
    assert.equal((await body(p)).model, model)
    if (model === 'flow') {
      const stats = await p.locator('.bay-rating').innerText()
      assert.match(stats, /115\s*%/)
      assert.match(stats, /15\.25\s*%\/s/i)
      assert.match(stats, /92\s*ms/i)
      await shoot(p, '01-sirena')
    }
    if (model === 'estate') {
      await shoot(p, '01-model')
      await act(p, 'compare')
      const cars = p.locator('.bay-compare-choice span')
      assert.deepEqual(await cars.allTextContents(), ['Sirena R', 'Brina RS'])
      assert.equal(await p.locator('.bay-duel').count(), 12)
      await act(p, 'against-prev')
      assert.deepEqual(await cars.allTextContents(), ['Falco S', 'Brina RS'])
      await p.locator('[data-act="model+"]').click()
      assert.deepEqual(await cars.allTextContents(), ['Falco S', 'Nivale E'])
      await shoot(p, '01-specs')
      await p.keyboard.press('Escape')
      assert.equal(await p.locator('[data-bay="pick-model-volt"]').getAttribute('aria-pressed'), 'true')
    }
  }
  await act(p, 'tool-chassis')
  await act(p, 'pick-chassis-six')
  await act(p, 'tool-aero')
  await act(p, 'pick-aero-wing')
  await act(p, 'tool-wheelStyle')
  await act(p, 'pick-wheelStyle-lace')
  await shoot(p, '02-wheel')
  await act(p, 'tool-color')
  await act(p, 'dye-#00bc75')
  await act(p, 'pick-finishStyle-pearl')
  await act(p, 'tool-rims')
  await act(p, 'dye-#bd6436')
  await act(p, 'tool-accent')
  await p.locator('#color').evaluate(el => {
    el.value = '#ffd028'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await shoot(p, '03-paint')
  await act(p, 'tool-livery')
  await act(p, 'pick-livery-topo')
  await act(p, 'tool-decal')
  await act(p, 'pick-decal-koi')
  await shoot(p, '04-graphics')
  await act(p, 'lens-hero')
  await act(p, 'photo')
  assert.equal(await p.locator('.garage').count(), 0)
  await p.keyboard.press('d')
  await p.mouse.move(720, 320)
  await p.mouse.down()
  await p.mouse.move(676, 328, { steps: 3 })
  await p.mouse.up()
  await p.mouse.wheel(0, 90)
  await shoot(p, '05-inspect')
  const exportFrame = p.waitForEvent('download')
  await act(p, 'export')
  const download = await exportFrame
  assert.match(download.suggestedFilename(), /Vespro GT\.png$/)
  const file = output + '/05-clean.png'
  await download.saveAs(file)
  const photo = await readFile(file)
  assert.equal(photo.toString('ascii', 1, 4), 'PNG')
  assert.ok(photo.length > 45000)
  const [w, h] = await p.locator('#scene').evaluate(canvas => [canvas.width, canvas.height])
  assert.deepEqual([photo.readUInt32BE(16), photo.readUInt32BE(20)], [w, h])
  const pixels = await p.evaluate(inspectPhoto, 'data:image/png;base64,' + photo.toString('base64'))
  assert.ok(
    pixels.bright > 100 && pixels.black > 350 && pixels.coloured > 200 && pixels.clear < 10,
    JSON.stringify(pixels)
  )
  console.log('Downloaded photo', pixels)
  await p.keyboard.press('Escape')
  await act(p, 'tool-model')
  await p.locator('[data-act="abilities"]').click()
  await p.locator('[data-power="relay"]').click()
  const choice = await body(p)
  assert.deepEqual(choice, {
    color: '#00bc75',
    accent: '#ffd028',
    rims: '#bd6436',
    model: 'pack',
    wheelStyle: 'lace',
    livery: 'topo',
    decal: 'koi',
    chassis: 'six',
    aero: 'wing',
    finishStyle: 'pearl',
    power: 'relay',
    name: 'Ren',
    track: 'lido'
  })
  // Try complete race kits over an existing build with a non-factory
  // power. The race identity and power must survive each one-step undo.
  await act(p, 'tool-model')
  await act(p, 'presets')
  await visibleShelf(p, '.grid-build button')
  assert.equal(await p.locator('.grid-build button').count(), Object.keys(raceBuilds).length)
  for (const [id, design] of Object.entries(raceBuilds)) {
    await act(p, 'fit-' + id)
    assert.deepEqual(await body(p), { ...choice, ...buildParts(design) })
    assert.equal(await p.locator('[data-bay="fit-' + id + '"]').getAttribute('aria-pressed'), 'true')
    assert.equal(await p.locator('.bay-mast p').textContent(), design.name)
    assert.ok((await p.locator('.bay-opening img').getAttribute('src')).endsWith('build-' + id + '.webp'))
    if (id === 'stint') await shoot(p, '05-race-builds')
    if (id === 'formula') await shoot(p, '05-formula')
    await act(p, 'undo')
    assert.deepEqual(await body(p), choice)
  }
  await p.keyboard.press('Escape')
  await p.waitForSelector('[data-bay="pick-model-pack"]')
  await act(p, 'tool-slots')
  await act(p, 'save-0')
  await act(p, 'tool-model')
  await act(p, 'pick-model-pursuit')
  await act(p, 'tool-slots')
  await act(p, 'save-0')
  assert.equal(await p.locator('.bay-ask').count(), 1)
  await act(p, 'cancel')
  await act(p, 'load-0')
  assert.deepEqual(await body(p), choice)
  await act(p, 'undo')
  assert.equal((await body(p)).model, 'pursuit')
  await act(p, 'save-1')
  await act(p, 'save-0')
  await act(p, 'save-0')
  await p.waitForSelector('[data-bay="load-0"] img[src^="data:image"]')
  await p.waitForSelector('[data-bay="load-1"] img[src^="data:image"]')
  await shoot(p, '06-stored')
  // Simulate a driver upgrading from the previous artwork. Only the
  // selected slot should need a new picture. Its parts must survive.
  await p.evaluate(() => {
    const key = 'turbolido.cars.paint.1'
    const previous = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify({ ...previous, version: previous.version - 1 }))
  })
  await act(p, 'tool-model')
  await act(p, 'pick-model-flow')
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#loading', { state: 'hidden' })
  await garage(p)
  await act(p, 'tool-slots')
  const thumb = await p.locator('[data-bay="load-0"] img').evaluate(image => image.getAttribute('src'))
  assert.ok(thumb.startsWith('data:image/'))
  assert.ok(thumb.length < 102400)
  const miniature = await p.evaluate(inspectPhoto, thumb)
  console.log('Saved portrait', miniature)
  assert.ok(
    miniature.opaque > 1000 && miniature.clear > 1200 && miniature.coloured > 60,
    JSON.stringify(miniature)
  )
  assert.ok((await p.locator('[data-bay="load-1"] img').getAttribute('src')).endsWith('model-pursuit.webp'))
  const saved = await p.evaluate(() => localStorage.getItem('turbolido.cars'))
  await act(p, 'load-1')
  await p.waitForSelector('[data-bay="load-1"] img[src^="data:image"]')
  const restored = await p.evaluate(() => JSON.parse(localStorage.getItem('turbolido.cars.paint.1')))
  assert.equal(restored.version, portraitVersion)
  assert.deepEqual(restored.model, JSON.parse(saved)[1])
  assert.equal(await p.evaluate(() => localStorage.getItem('turbolido.cars')), saved)
  await act(p, 'load-0')
  assert.deepEqual(await body(p), { ...choice, model: 'pursuit' })
  await act(p, 'tool-model')
  await act(p, 'tool-chassis')
  await act(p, 'pick-chassis-hover')
  assert.equal((await body(p)).chassis, 'hover')
  assert.match(await p.locator('[data-bay="tool-wheelStyle"]').textContent(), /Fans/)
  await act(p, 'tool-wheelStyle')
  await act(p, 'pick-wheelStyle-sabre')
  assert.equal(await p.locator('.grid-wheelStyle img[src*="turbine-"]').count(), Object.keys(WHEELS).length)
  await act(p, 'tool-color')
  await act(p, 'tool-rims')
  await act(p, 'dye-#ff5108')
  assert.equal((await body(p)).wheelStyle, 'sabre')
  assert.equal((await body(p)).rims, '#ff5108')
  await shoot(p, '06-turbine')
  for (const [key, menu] of Object.entries({ wheelStyle: WHEELS, livery: LIVERY, decal: DECAL, aero: AERO })) {
    const ids = Object.keys(menu)
    await act(p, 'tool-' + key)
    assert.equal(await p.locator('.grid-' + key + ' .bay-part').count(), ids.length)
    // Undo can scroll from the very bottom to the first tile.
    // A subsequent Enter must not silently restore the discarded part.
    await act(p, 'pick-' + key + '-' + ids[0])
    const last = p.locator('[data-bay="pick-' + key + '-' + ids.at(-1) + '"]')
    await last.focus()
    await p.keyboard.press('Enter')
    await checkSelection(p, key, ids.at(-1))
    await p.keyboard.press('z')
    await checkSelection(p, key, ids[0])
    assert.equal(await p.evaluate(() => document.activeElement.dataset.bay), 'pick-' + key + '-' + ids[0])
    await p.keyboard.press('Enter')
    await checkSelection(p, key, ids[0])
    await last.click()
    await act(p, 'step-next')
    assert.equal(await p.evaluate(() => document.activeElement.dataset.bay), 'step-next')
    await checkSelection(p, key, ids[0])
    await act(p, 'step-prev')
    await checkSelection(p, key, ids.at(-1))
    await act(p, 'tool-model')
    await act(p, 'tool-' + key)
    await checkSelection(p, key, ids.at(-1))
  }
  await act(p, 'tool-livery')
  await act(p, 'pick-livery-orbit')
  const priorPaint = await body(p)
  await act(p, 'match')
  assert.deepEqual(await body(p), { ...priorPaint, ...palettes.orbit })
  await shoot(p, '06-orbit')
  await act(p, 'undo')
  assert.deepEqual(await body(p), priorPaint)
  await p.locator('.garage .hot').click()
  await p.waitForSelector('.home')
  await shoot(p, '07-return')
  await p.close()
  console.log('Garage parts, inspection, power, undo, saved slot replacement and reload verified')
  const m = await driver(390, 844, true)
  await garage(m)
  await act(m, 'presets')
  await act(m, 'fit-groupa')
  await shoot(m, '08-race-builds')
  await visibleShelf(m, '.grid-build button')
  await act(m, 'undo')
  await act(m, 'models')
  await visibleShelf(m, '.bay-rating > div')
  await act(m, 'tool-livery')
  const liveries = Object.keys(LIVERY)
  await act(m, 'pick-livery-' + liveries.at(-1))
  await checkSelection(m, 'livery', liveries.at(-1))
  await act(m, 'step-next')
  await checkSelection(m, 'livery', liveries[0])
  await act(m, 'pick-livery-tide')
  await act(m, 'tool-decal')
  await act(m, 'pick-decal-tiger')
  await shoot(m, '08-touch')
  const touch = await m.context().newCDPSession(m)
  const pair = (x, y) => [
    { x: 195 - x, y, id: 1 },
    { x: 195 + x, y, id: 2 }
  ]
  for (const [type, touchPoints] of [
    ['touchStart', pair(51, 204)],
    ['touchMove', pair(61, 207)],
    ['touchEnd', []]
  ]) {
    await touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  await act(m, 'tool-slots')
  await act(m, 'save-3')
  await m.locator('#toast').filter({ hasText: 'session' }).waitFor()
  await act(m, 'tool-color')
  await act(m, 'dye-#cc075d')
  await act(m, 'tool-slots')
  await act(m, 'load-3')
  await act(m, 'tool-color')
  assert.equal(await m.locator('#color').inputValue(), '#ffad05')
  await m.setViewportSize({ width: 568, height: 320 })
  await act(m, 'tool-model')
  await shoot(m, '09-landscape')
  await m.locator('.garage .hot').click()
  await m.waitForSelector('.home')
  console.log('Touch, pinch, orientation and session saves with blocked browser storage verified')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
