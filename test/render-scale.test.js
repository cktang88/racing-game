import assert from 'node:assert/strict'
import test from 'node:test'
import { frameBudget, modestDevice, MIN_SCENE_PIXELS } from '../client/frame-budget.js'

test('missing hardware hints keep normal Adaptive settings', () => {
  assert.equal(modestDevice({}), false)
  assert.equal(modestDevice({ hardwareConcurrency: 0, deviceMemory: 0 }), false)
  assert.equal(modestDevice({ hardwareConcurrency: 4 }), true)
  assert.equal(modestDevice({ hardwareConcurrency: 8, deviceMemory: 4 }), true)
  assert.equal(modestDevice({ hardwareConcurrency: 8, deviceMemory: 8 }), false)
})

const HD = 1280 * 720
const area = (budget, screen, driving = true) =>
  Math.round(screen.width * screen.height * budget.ratio(screen, driving) ** 2)

test('no quality, device or frame rate draws fewer pixels than 720p', () => {
  assert.equal(MIN_SCENE_PIXELS, HD)
  const screens = [
    { width: 1280, height: 720, ratio: 1 },
    { width: 1470, height: 956, ratio: 2 },
    { width: 1920, height: 1080, ratio: 1 },
    { width: 2560, height: 1440, ratio: 1.5 },
    { width: 844, height: 390, ratio: 3 }
  ]
  for (const software of [false, true]) for (const handheld of [false, true]) for (const limited of [false, true])
    for (const mode of ['auto', 'speed', 'ultra']) {
      const budget = frameBudget(software, handheld, limited)
      budget.reset(mode)
      for (const dt of [1 / 60, 0.05, 0.1]) {
        for (let i = 0; i < 300; i++) {
          budget.frame(dt, true)
          if (i % 25) continue
          for (const screen of screens) for (const driving of [true, false]) {
            // Phones and small windows can own fewer pixels than that.
            const own = screen.width * screen.height * Math.min(screen.ratio, mode === 'ultra' ? 2 : 1.65) ** 2
            assert.ok(area(budget, screen, driving) >= Math.min(HD, Math.floor(own)) - 1)
          }
        }
      }
    }
})

test('small windows keep their own pixels and never render above them', () => {
  for (const limited of [true, false]) {
    const budget = frameBudget(false, false, limited)
    for (const mode of ['auto', 'speed']) {
      budget.reset(mode)
      for (let i = 0; i < 200; i++) budget.frame(0.05, true)
      assert.equal(budget.ratio({ width: 500, height: 290, ratio: 1 }, true), 1)
      assert.equal(budget.output({ width: 500, height: 290, ratio: 1 }, true), 1)
    }
  }
})

test('an economical grid starts at 720p with the cheap lighting and keeps it', () => {
  const budget = frameBudget(false, false, true)
  const display = { width: 1920, height: 1080, ratio: 1 }
  const normal = frameBudget(false)
  assert.equal(budget.reset(), 0.75)
  assert.equal(area(budget, display), HD)
  assert.equal(budget.ratio(display, false), normal.ratio(display, false))
  for (let i = 0; i < 360; i++) budget.frame(1 / 60, true)
  assert.equal(area(budget, display), HD)
  assert.ok(budget.detail(true) < 0.7)
  assert.equal(budget.detail(false), 1)
  for (const b of [normal, budget]) b.reset('ultra')
  assert.equal(budget.detail(true), 1)
  assert.equal(budget.ratio(display, true), normal.ratio(display, true))
})

test('Performance races at 720p and protects the parked car', () => {
  const display = { width: 1920, height: 1080, ratio: 1 }
  for (const limited of [false, true]) {
    const budget = frameBudget(false, false, limited)
    budget.reset('speed')
    assert.equal(area(budget, display), HD)
    assert.equal(budget.ratio(display, false), 0.69)
    assert.equal(budget.shadows(true), false)
    budget.reset('ultra')
    assert.equal(budget.ratio(display, true), 1)
  }
})

test('the canvas keeps the display size while a smaller race picture is upscaled', () => {
  const display = { width: 1920, height: 1080, ratio: 1 }
  for (const mode of ['auto', 'speed', 'ultra']) {
    const budget = frameBudget(false)
    budget.reset(mode)
    assert.equal(budget.output(display, true), 1)
    assert.equal(budget.output(display, false), budget.ratio(display, false))
  }
  // CPU renderers and phones cannot use or show the extra pass.
  for (const budget of [frameBudget(true), frameBudget(false, true)])
    assert.equal(budget.output(display, true), budget.ratio(display, true))
})

test('a benchmark holds one tier through race resets until it is released', () => {
  const display = { width: 1920, height: 1080, ratio: 1 }
  const budget = frameBudget(false)
  budget.reset('auto')
  budget.pin({ scale: 0.6, upscale: false })
  budget.reset()
  for (let i = 0; i < 200; i++) budget.frame(1 / 120, true)
  assert.equal(area(budget, display), HD)
  assert.equal(budget.output(display, true), budget.ratio(display, true))
  budget.pin({ scale: 0.6 })
  assert.equal(budget.output(display, true), 1)
  budget.pin({ scale: 0.6, lean: true })
  assert.equal(budget.lean, true)
  budget.pin(null)
  assert.equal(budget.ratio(display, true), 1)
  assert.equal(budget.lean, false)
})
