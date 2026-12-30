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

test('software Performance reduces only the driving surface and keeps it stable across missed frames', () => {
  for (const handheld of [false, true]) {
    const budget = frameBudget(true, handheld)
    const viewport = { width: 1024, height: 614, ratio: 1.5 }
    const pixels = () => Math.round(viewport.width * viewport.height * budget.ratio(viewport, true) ** 2)
    const garage = budget.ratio(viewport, false)
    budget.reset('speed')
    assert.equal(pixels(), 115200)
    assert.equal(budget.ratio(viewport, false), garage)
    assert.equal(budget.ratio({ width: 392, height: 234, ratio: 1 }, true), 1)
    for (let i = 0; i < 240; i++) budget.frame(i < 45 ? 0.14 : 1 / 60, i % 3 > 0 || i >= 45)
    assert.equal(pixels(), 115200)
    budget.reset('auto')
    assert.equal(pixels(), MIN_SCENE_PIXELS)
    budget.reset('ultra')
    assert.equal(pixels(), 1000000)
  }
})

test('an economical grid starts at three-quarter resolution and can recover without a shader change', () => {
  const budget = frameBudget(false, false, true)
  const display = { width: 1280, height: 720, ratio: 2 }
  const normal = frameBudget(false)
  assert.equal(budget.reset(), 0.75)
  assert.equal(budget.ratio(display, true), 0.75)
  assert.equal(budget.ratio(display, false), normal.ratio(display, false))
  assert.ok(budget.detail(true) < 0.7)
  const f = () => budget.frame(1 / 60, true)
  for (let i = 0; i < 360; i++) f()
  assert.equal(budget.ratio(display, true), 1)
  assert.ok(budget.detail(true) < 0.7)
  assert.equal(budget.detail(false), 1)
  for (const b of [normal, budget]) b.reset('ultra')
  assert.equal(budget.detail(true), 1)
  assert.equal(budget.ratio(display, true), normal.ratio(display, true))
})

test('scene resolution preserves small screens and caps the laptop and high-DPI workloads', () => {
  const window = { width: 1920, height: 1080, ratio: 1.5 }
  const mobile = { width: 568, height: 320, ratio: 1 }
  const pixels = (budget, screen) => Math.round(screen.width * screen.height * budget.ratio(screen, true) ** 2)
  for (const limited of [true, false]) {
    const budget = frameBudget(false, false, limited)
    budget.reset('speed')
    assert.ok(pixels(budget, window) < (limited ? 440000 : 688000))
    assert.equal(pixels(budget, mobile), MIN_SCENE_PIXELS)
    assert.equal(budget.ratio({ width: 500, height: 290, ratio: 1 }, true), 1)
    const cpu = frameBudget(true, false, limited)
    cpu.reset('auto')
    assert.equal(pixels(cpu, window), MIN_SCENE_PIXELS)
    assert.equal(cpu.detail(true), 0.69)
    assert.equal(cpu.detail(false), 1)
  }
})

test('Performance starts small, recovers on the grid and protects the parked car', () => {
  const display = { width: 1280, height: 720, ratio: 1 }
  for (const limited of [false, true]) {
    const budget = frameBudget(false, false, limited)
    budget.reset('speed')
    assert.equal(budget.ratio(display, true), 0.5)
    assert.equal(budget.ratio(display, false), 0.69)
    assert.equal(budget.detail(false), 0.69)
    for (let f = 0; f < 96; f++) budget.frame(1 / 60, true, true)
    assert.equal(budget.ratio(display, true), 0.69)
    assert.equal(budget.shadows(true), false)
    for (let f = 0; f < 8; f++) budget.frame(1 / 20, true)
    assert.equal(budget.ratio(display, true), 0.5)
    budget.reset('ultra')
    assert.equal(budget.ratio(display, true), 1)
  }
})

test('only modest Adaptive gets a lower floor on sustained overload', () => {
  for (const limited of [false, true]) {
    const budget = frameBudget(false, false, limited)
    budget.reset('auto')
    const display = { width: 1280, height: 720, ratio: 1 }
    for (let f = 0; f < 16; f++) budget.frame(1 / 19, true)
    assert.equal(budget.ratio(display, true), limited ? 0.5 : 0.6)
    assert.equal(budget.ratio(display, false), 1)
  }
})
