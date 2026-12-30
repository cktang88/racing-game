// Run from a checkout root. Exercise the real menu scene and camera on
// a counting renderer, keeping display speed out of the submission test.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

const server = previewServer()
let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  const counts = await page.evaluate(async () => {
    const { createWorld } = await import('/client/world.js')
    const { createRace } = await import('/shared/sim.js')
    const canvas = document.getElementById('scene')
    let draws = 0,
      allocating = true
    const noop = () => {}
    const renderer = {
      domElement: canvas,
      shadowMap: {},
      setDrawingBufferSize(w, h, ratio) {
        canvas.width = Math.floor(w * ratio)
        canvas.height = Math.floor(h * ratio)
      },
      setRenderTarget: noop,
      getRenderTarget: () => null,
      getDrawingBufferSize: v => v.set(canvas.width, canvas.height),
      render: noop
    }
    const world = createWorld(canvas, {
      renderer,
      render() {
        draws++
        if (draws === 1 && allocating) {
          allocating = false
          return false
        }
      },
      adapt: noop,
      prepare: noop
    })
    function run(count, race = null, editing = false) {
      draws = 0
      for (let i = 0; i < count; i++) world.render(1 / 60, race, race?.cars[0], editing)
      return draws
    }
    const driver = { name: 'Vita', id: 'id', model: 'pack', power: 'pack', color: '#ffbb13', track: 'lido' }
    const race = createRace([driver], driver.track)
    world.customize(driver)
    while (world.render(1 / 60) === false) await new Promise(r => setTimeout(r, 20))
    const first = draws
    const intro = first + run(119)
    const idle = run(600)
    window.dispatchEvent(new Event('resize'))
    const resize = run(120)
    world.customize({ ...driver, color: '#f92f33' })
    const paint = run(120)
    world.setup(race, driver.id)
    const driving = run(60, race)
    const returnHome = run(120)
    world.configure({ camera: 'chase', quality: 'ultra', reducedMotion: true })
    const ultra = run(120)
    world.configure({ camera: 'chase', quality: 'speed', reducedMotion: false })
    const speed = run(120)
    return { first, intro, idle, resize, paint, driving, returnHome, ultra, speed }
  })
  console.log(JSON.stringify(counts))
  assert.deepEqual(errors, [])
  assert.equal(counts.first, 2)
  assert.equal(counts.idle, 0)
  assert.ok(counts.intro >= 85 && counts.intro <= 86)
  assert.equal(counts.intro, counts.returnHome)
  assert.equal(counts.resize, 5)
  assert.equal(counts.paint, 5)
  assert.equal(counts.driving, 60)
  assert.equal(counts.ultra, 9)
  assert.equal(counts.speed, 1)
} finally {
  await browser?.close()
  server.close()
}
