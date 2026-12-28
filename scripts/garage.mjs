// Production inspection flow on a small touchscreen and a desktop. Run
// against npm start, or set RACE_URL for a separate release candidate.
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
const shoot = async (p, tag) => {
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
  await shoot(p, '01-build')
  await act(p, 'parts-model')
  for (const model of ['pursuit', 'flow', 'estate', 'volt', 'pack']) {
    await act(p, 'pick-model-' + model)
    assert.equal((await body(p)).model, model)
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
  await act(p, 'parts-close')
  await act(p, 'parts-chassis')
  await act(p, 'pick-chassis-six')
  await p.keyboard.press('Escape')
  await act(p, 'parts-aero')
  await act(p, 'pick-aero-wing')
  await act(p, 'parts-close')
  await act(p, 'parts-wheelStyle')
  await act(p, 'pick-wheelStyle-lace')
  await shoot(p, '02-wheel')
  await act(p, 'tab-paint')
  await act(p, 'dye-#00bc75')
  await act(p, 'pick-finishStyle-pearl')
  await act(p, 'channel-rims')
  await act(p, 'dye-#bd6436')
  await act(p, 'channel-accent')
  await p.locator('#color').evaluate(el => {
    el.value = '#ffd028'
    el.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await shoot(p, '03-paint')
  await act(p, 'tab-art')
  await act(p, 'pick-livery-topo')
  await act(p, 'art-decal')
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
  await act(p, 'tab-body')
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
  await act(p, 'tab-slots')
  await act(p, 'save-0')
  await act(p, 'tab-body')
  await p.locator('[data-act="model+"]').click()
  await act(p, 'tab-slots')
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
  await act(p, 'tab-body')
  await p.locator('[data-act="model+"]').click()
  await p.reload({ waitUntil: 'domcontentloaded' })
  await p.waitForSelector('#loading', { state: 'hidden' })
  await garage(p)
  await act(p, 'tab-slots')
  const thumb = await p.locator('[data-bay="load-0"] img').evaluate(image => image.getAttribute('src'))
  assert.ok(thumb.startsWith('data:image/'))
  assert.ok(thumb.length < 102400)
  const miniature = await p.evaluate(inspectPhoto, thumb)
  console.log('Saved portrait', miniature)
  assert.ok(
    miniature.opaque > 1000 && miniature.clear > 1200 && miniature.coloured > 60,
    JSON.stringify(miniature)
  )
  await act(p, 'load-0')
  assert.deepEqual(await body(p), { ...choice, model: 'pursuit' })
  await act(p, 'tab-body')
  await p.locator('[data-act="chassis+"]').click()
  await p.locator('[data-act="chassis+"]').click()
  assert.equal((await body(p)).chassis, 'hover')
  assert.match(await p.locator('[data-bay="parts-wheelStyle"]').textContent(), /Fans/)
  await act(p, 'parts-wheelStyle')
  await act(p, 'pick-wheelStyle-sabre')
  assert.equal(await p.locator('.grid-wheelStyle img[src*="turbine-"]').count(), 5)
  await act(p, 'tab-paint')
  await act(p, 'channel-rims')
  await act(p, 'dye-#ff5108')
  assert.equal((await body(p)).wheelStyle, 'sabre')
  assert.equal((await body(p)).rims, '#ff5108')
  await shoot(p, '06-turbine')
  await p.locator('.garage .hot').click()
  await p.waitForSelector('.home')
  await shoot(p, '07-return')
  await p.close()
  console.log('Garage parts, inspection, power, undo, saved slot replacement and reload verified')
  const m = await driver(390, 844, true)
  await garage(m)
  await act(m, 'tab-art')
  await act(m, 'pick-livery-tide')
  await act(m, 'art-decal')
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
  await act(m, 'tab-slots')
  await act(m, 'save-3')
  await m.locator('#toast').filter({ hasText: 'session' }).waitFor()
  await act(m, 'tab-paint')
  await act(m, 'dye-#cc075d')
  await act(m, 'tab-slots')
  await act(m, 'load-3')
  await act(m, 'tab-paint')
  assert.equal(await m.locator('#color').inputValue(), '#ffad05')
  await m.setViewportSize({ width: 568, height: 320 })
  await act(m, 'tab-body')
  await shoot(m, '09-landscape')
  await m.locator('.garage .hot').click()
  await m.waitForSelector('.home')
  console.log('Touch, pinch, orientation and session saves with blocked browser storage verified')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
