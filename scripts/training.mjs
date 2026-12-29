// Use the live controls and local physics. Only the 3D surface is replaced.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { raceTestServer } from './race-test-server.mjs'

const server = await raceTestServer(`
  window.lessonState = () => ({ ...solo?.training, time:race?.time, paused:solo?.paused, racers:race?.cars.length, s:me?.s, gas:lessonInput?.gas, boost:me?.boost })
`)
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--disable-gpu']
})
const errors = []
await mkdir('artifacts/training', { recursive: true })
async function drive(width, height, touch) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch })
  p.on('pageerror', err => errors.push(err.message))
  p.setDefaultTimeout(16000)
  const action = name =>
    p
      .locator('[data-act="' + name + '"]:visible')
      .first()
      .click()
  const step = name => p.waitForFunction(s => document.body.dataset.training === s, name)
  const state = () => p.evaluate(() => lessonState())
  const shot = async name => {
    if (process.env.CAPTURE_TRAINING)
      await p.screenshot({ path: 'artifacts/training/' + width + '-' + name + '.png' })
  }
  await p.addInitScript(() => {
    localStorage.setItem('mute', 'yes')
    localStorage.setItem('turbolido', JSON.stringify({ model: 'flow', name: 'Ren', track: 'nami' }))
  })
  await p.goto(server.resolvedUrls.local[0])
  await action('solo')
  await shot('solo')
  await action('training')
  await step('gas')
  assert.equal((await state()).racers, 1)
  await shot('gas')
  await action('exit')
  assert.equal((await state()).paused, true)
  await action('training-again')
  await step('gas')
  const session = await p.context().newCDPSession(p)
  const points = {}
  async function press(key, down = true) {
    if (!touch)
      return p.keyboard[down ? 'down' : 'up']({ gas: 'w', right: 'd', drift: 'Space', boost: 'Shift' }[key])
    const id = key === 'right' ? 1 : 2
    const button = p.locator('#touch .' + (key === 'right' ? 'stick' : key))
    const box = await (key === 'right' ? button.locator('.stick-dial') : button).boundingBox()
    assert.ok(box && box.width > 0 && box.height > 0, key + ' is missing')
    const x = box.x + box.width * (key === 'right' ? 0.78 : 0.5),
      y = box.y + box.height / 2
    assert.ok(
      await button.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x, y)), [x, y]),
      key + ' is covered'
    )
    if (key === 'right' && down) {
      points[id] = { x: box.x + box.width / 2, y, id }
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: Object.values(points)
      })
    }
    const type = down ? (points[id] ? 'touchMove' : 'touchStart') : 'touchEnd'
    const lifted = points[id]
    if (down) points[id] = { x, y, id }
    else delete points[id]
    // CDP takes the changed contact on a partial release. Keep the
    // accelerator held when the steering thumb lifts.
    const touchPoints = down ? Object.values(points) : [lifted]
    await session.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  await press('gas')
  await step('boost')
  const stored = (await state()).boost
  await shot('boost')
  await press('boost')
  await p.waitForFunction(() => lessonState().releaseBoost)
  assert.ok((await state()).boost < stored)
  if (touch) await press('gas')
  else await press('boost', false)
  await step('steer')
  await p.waitForFunction(() => lessonState().scale === 0)
  const waiting = await state()
  await p.waitForTimeout(180)
  assert.equal((await state()).time, waiting.time)
  await shot('steer')
  await press('right')
  await step('drift')
  await shot('drift')
  await press('drift')
  await step('release')
  await p.waitForFunction(() => lessonState().scale === 0)
  assert.equal((await state()).gas, true)
  const banked = (await state()).boost
  await shot('release')
  if (touch) await press('gas')
  else await press('drift', false)
  await press('right', false)
  await p.waitForFunction(() => lessonState().burst)
  await shot('burst')
  await step('done')
  assert.ok((await state()).boost >= banked)
  assert.ok((await state()).reward > 0)
  assert.ok((await state()).s > waiting.s)
  await shot('done')
  if (touch) await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  else {
    await press('gas', false)
  }
  await action('training-exit')
  await p.waitForSelector('.solo-setup')
  assert.equal(await p.evaluate(() => document.body.dataset.training), undefined)
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('turbolido')).track), 'nami')
  for (const key of ['series', 'records', 'titles'])
    assert.equal(await p.evaluate(k => localStorage.getItem('turbolido.' + k), key), null)
  await action('training')
  await step('gas')
  await p.keyboard.press('Escape')
  await p.locator('#modal [data-act="training-exit"]').click()
  await p.waitForSelector('.solo-setup')
  await p.close()
  console.log(
    width,
    height,
    touch ? 'touch' : 'keyboard',
    '· manual boost, drift, release, burst and exit verified'
  )
}
try {
  await drive(1366, 768, false)
  await drive(844, 390, true)
  await drive(390, 844, true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
