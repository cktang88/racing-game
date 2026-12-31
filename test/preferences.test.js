import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  autoGas,
  preferences,
  updatePreference,
  preferencesPanel,
  driveBindings,
  boostControl,
  boostCaption
} from '../client/preferences.js'
import { frameBudget, sceneScale } from '../client/frame-budget.js'

test('Presentation names the active renderer only once graphics are ready', () => {
  const panel = (...args) => preferencesPanel(preferences(null), false, ...args)
  assert.match(panel(), /Starting graphics…/)
  assert.doesNotMatch(panel(), /WebGL|WebGPU/)
  assert.match(panel('webgpu', 'gpu'), />WebGPU</)
  assert.match(panel('webgl', 'cpu'), />WebGL 2 · Software</)
  assert.match(panel('webgpu', 'gpu', null, 'apple <m2>'), />WebGPU · apple &#60;m2&#62;</)
  assert.match(panel('webgl', 'gpu', null, 'Apple M2', 'This browser has no WebGPU'), /Using WebGL\. This browser has no WebGPU\./)
})

test('corrupt device settings fall back to OS motion and safe volume and display limits', () => {
  const defaults = preferences(null, true)
  assert.equal(defaults.reducedMotion, true)
  assert.deepEqual(preferences('{bad', true), defaults)
  assert.deepEqual(
    preferences(
      '{"music":8,"effects":-3,"quality":"constructor","camera":"__proto__","vibration":"false","reducedMotion":0}',
      true
    ),
    { ...defaults, music: 1, effects: 0 }
  )
  assert.equal(updatePreference(defaults, 'quality', 'ultra'), true)
  assert.equal(updatePreference(defaults, '__proto__', 'oops'), false)
  assert.equal(updatePreference(defaults, 'effects', 'three'), false)
  assert.equal(updatePreference(defaults, 'effects', '71'), true)
  updatePreference(defaults, 'vibration', 'false')
  assert.equal(defaults.vibration, false)
  assert.equal(defaults.effects, 0.71)
  const value = preferences(JSON.stringify(defaults))
  assert.deepEqual(defaults, value)
  const html = preferencesPanel(value, true, 'webgl', 'cpu')
  assert.match(html, /71%/)
  assert.match(html, /Software/)
  assert.match(html, /value="ultra" aria-pressed="true"/)
})

test('the software budget includes skipped animation callbacks without dropping below its floor', () => {
  const governor = frameBudget(true)
  for (let i = 0; i < 8; i++) {
    governor.frame(1 / 60, false)
    governor.frame(1 / 60, false)
    governor.frame(1 / 60, true)
  }
  assert.equal(governor.frame(1 / 60, true), 0.875)
  for (let i = 0; i < 100; i++) governor.frame(0.08, true)
  assert.equal(governor.frame(0.05, true), 0.75)
  assert.equal(governor.pixels(true), 1280 * 720)
})

test('adaptive quality needs sustained recovery and respects user caps', () => {
  const budget = frameBudget(false)
  let result
  const window = seconds => {
    for (let i = 0; i < 44; i++) result = budget.frame(seconds, true)
  }
  window(0.04)
  assert.equal(result, 0.875)
  window(0.016)
  assert.equal(result, 0.875)
  window(0.016)
  assert.equal(result, 0.9375)
  budget.reset('speed')
  for (let j = 0; j < 4; j++) window(0.01)
  assert.ok(result <= 0.69)
  budget.reset('ultra')
  window(0.1)
  assert.equal(result, 1)
})

test('paired boost does exactly what holding both buttons does on a bend', async () => {
  const { createRace, stepRace } = await import('../shared/sim.js')
  const setup = preferences('{}')
  const held = { boost: true, gas: true, drift: false, steer: 0.7, use: false }
  assert.equal(boostCaption(setup), 'Boost')
  assert.equal(driveBindings(held, setup), held)
  assert.equal(updatePreference(setup, 'pairDrift', 'true'), true)
  assert.equal(updatePreference(setup, 'pairDrift', 'always'), false)
  const settings = preferences(JSON.stringify(setup))
  assert.equal(boostCaption(settings), 'Boost + Drift')
  assert.equal(settings.pairDrift, true)
  assert.equal(driveBindings({ boost: false, drift: true }, settings).drift, true)
  const create = () => createRace([{ id: 'me', model: 'flow', power: 'flow' }], 'lido')
  const macro = create(),
    keys = create()
  for (const race of [macro, keys]) Object.assign(race.cars[0], { s: 124, v: 54, x: -1 })
  let sawDrift = false
  for (let i = 0; i < 124; i++) {
    const steer = i < 41 ? 0.72 : 0
    const boosting = i < 85
    const stick = { ...held, steer, boost: boosting }
    stepRace(macro, { me: driveBindings(stick, settings) })
    stepRace(keys, { me: { ...stick, drift: boosting } })
    assert.equal(stick.drift, false)
    sawDrift ||= macro.cars[0].drifting
  }
  assert.ok(sawDrift)
  assert.deepEqual(macro.cars[0], keys.cars[0])
  assert.equal(driveBindings({ boost: false, drift: false }, settings).drift, false)
})

test('ultra resolves multiple geometry samples within the pixel and adapter limits', () => {
  for (const [w, h, k] of [
    [0, 0, 1],
    [1280, 720, 2],
    [1920, 1080, 1.5],
    [2100, 1300, 1.25],
    [2560, 1440, 1],
    [3840, 2160, 1]
  ]) {
    for (const [x, y] of [
      [w, h],
      [h, w]
    ]) {
      assert.equal(sceneScale(x, y, 8192, true), k)
      assert.equal(sceneScale(x, y, 8192, false), 1)
    }
  }
  assert.equal(sceneScale(3400, 280, 4096, true), 1)
  for (let w = 128; w <= 8192; w += 61) {
    for (let h = 128; h <= 8192; h += 127) {
      const k = sceneScale(w, h, 8192, true)
      assert.ok(k >= 1 && w * k <= 8192 && h * k <= 8192)
      if (k > 1) assert.ok(k * k * w * h <= 4800000)
    }
  }
})

test('tap both is opt-in, persisted and leaves existing Boost bindings unchanged', () => {
  assert.equal(preferences(null).tapBoost, false)
  assert.equal(preferences('{"pairDrift":true}').tapBoost, false)
  assert.equal(preferences('{"tapBoost":true}').tapBoost, false)
  assert.equal(preferences('{"pairDrift":true,"tapBoost":"true"}').tapBoost, false)
  const saved = preferences(null)
  assert.ok(updatePreference(saved, 'pairDrift', 'tap'))
  const settings = preferences(JSON.stringify(saved))
  assert.equal(settings.tapBoost, true)
  assert.equal(settings.pairDrift, true)
  const html = preferencesPanel(settings, false, 'webgl', 'gpu')
  assert.match(html, /value="tap" aria-pressed="true"/)
  assert.match(html, /data-setting="pairDrift" value="true" aria-pressed="false"/)
  for (const mode of ['true', 'false']) {
    assert.ok(updatePreference(settings, 'pairDrift', mode))
    assert.equal(settings.pairDrift, mode === 'true')
    assert.equal(settings.tapBoost, false)
  }
})

test('tap both tracks deliberate presses, pauses during braking and exactly matches held input', async () => {
  const { createRace, stepRace } = await import('../shared/sim.js')
  const make = () => createRace([{ id: 'me', model: 'flow', power: 'flow' }], 'lido')
  const tap = make(),
    manual = make()
  for (const race of [tap, manual]) Object.assign(race.cars[0], { s: 124, v: 54, x: -1 })
  const events = []
  const settings = preferences('{"pairDrift":true,"tapBoost":true}')
  const control = boostControl(settings, value => events.push(value))
  for (let tick = 0; tick < 280; tick++) {
    const boost = (tick >= 4 && tick < 9) || tick === 140 || tick === 154 || tick === 230
    const brake = (tick >= 64 && tick < 73) || (tick >= 130 && tick < 151)
    const drift = tick >= 220
    const state = Object.freeze({ boost, brake, drift, steer: tick < 44 ? 0.73 : 0, gas: !brake })
    if (tick === 200) assert.equal(control.clear(), true)
    const on = ((tick >= 4 && tick < 140) || (tick >= 154 && tick < 200) || tick >= 230) && !brake
    const expected = { ...state, boost: on, drift: drift || on }
    for (let poll = 0; poll < 4; poll++) assert.deepEqual(control.read(state), expected)
    stepRace(tap, { me: control.read(state) })
    stepRace(manual, { me: expected })
  }
  control.clear()
  assert.equal(control.clear(), false)
  assert.deepEqual(events, [true, false, true, false, true, false])
  const held = { boost: true }
  assert.equal(control.read(held).boost, true)
  control.clear(true)
  assert.equal(control.read(held).boost, false)
  assert.equal(control.read({ boost: false }).boost, false)
  assert.equal(control.read(held).boost, true)
  assert.deepEqual(tap.cars, manual.cars)
  assert.ok(tap.cars[0].stats.drifts > 0)
})

test('automatic resolution responds to slow frames during the starting countdown', () => {
  const grid = frameBudget(false)
  const race = frameBudget(false)
  for (let i = 0; i < 11; i++) grid.frame(0.04, true, true)
  assert.equal(grid.frame(0.04, true, true), 0.875)
  for (let i = 0; i < 12; i++) assert.equal(race.frame(0.04, true), 1)
  grid.reset('ultra')
  for (let i = 0; i < 12; i++) assert.equal(grid.frame(0.04, true, true), 1)
})

test('handheld racing reacts to a slow bend early and waits for sustained recovery', () => {
  const phone = frameBudget(false, true)
  const desktop = frameBudget(false)
  assert.equal(phone.pixels(false), desktop.pixels(false))
  assert.ok(phone.pixels(true) < desktop.pixels(true))
  for (let i = 0; i < 21; i++) assert.equal(phone.frame(1 / 25, true), 1)
  assert.equal(phone.frame(1 / 25, true), 0.875)
  for (let i = 0; i < 87; i++) assert.equal(phone.frame(1 / 60, true), 0.875)
  assert.equal(phone.frame(1 / 60, true), 0.9375)
  phone.reset('ultra')
  desktop.reset('ultra')
  assert.equal(phone.pixels(true), desktop.pixels(true))
  for (let i = 0; i < 50; i++) assert.equal(phone.frame(1 / 20, true), 1)
})

test('Auto reacts quickly to sustained overload and ignores an isolated long frame', () => {
  for (const phone of [true, false]) {
    const budget = frameBudget(false, phone)
    assert.equal(budget.frame(0.1, true), 1)
    for (let i = 0; i < 15; i++) assert.equal(budget.frame(1 / 60, true), 1)
    for (let i = 0; i < 3; i++) assert.equal(budget.frame(0.08, true), 1)
    assert.ok(budget.frame(0.08, true) <= 0.7)
    // The normal floor holds first, then the rescue tier takes over.
    for (let i = 0; i < 7; i++) assert.ok(budget.frame(0.08, true) >= 0.6)
    for (let i = 0; i < 40; i++) budget.frame(0.08, true)
    assert.ok(budget.detail(true) < 0.5)
    budget.reset('ultra')
    for (let i = 0; i < 20; i++) assert.equal(budget.frame(0.08, true), 1)
  }
})

test('mobile races reduce shadow texels and restore full maps in the garage and Ultra', () => {
  const phone = frameBudget(false, true)
  const desktop = frameBudget(false)
  assert.equal(phone.shadowSize(false), 2048)
  assert.equal(phone.shadowSize(true), 1024)
  assert.equal(desktop.shadowSize(true), 2048)
  for (let i = 0; i < 44; ++i) desktop.frame(0.04, true)
  assert.equal(desktop.shadowSize(true), 1024)
  assert.equal(desktop.shadowSize(false), 2048)
  phone.reset('ultra')
  assert.equal(phone.shadowSize(true), 2048)
})

test('auto-accelerate holds the gas only while driving and always yields to the brake', () => {
  const settings = preferences(null)
  const idle = { gas: false, brake: false, steer: 0.4, boost: true }
  assert.equal(settings.autoGas, false)
  assert.equal(autoGas(idle, settings, true), idle)
  assert.ok(updatePreference(settings, 'autoGas', 'true'))
  assert.equal(preferences(JSON.stringify(settings)).autoGas, true)
  assert.deepEqual(autoGas(idle, settings, true), { ...idle, gas: true })
  assert.equal(autoGas({ ...idle, brake: true }, settings, true).gas, false)
  assert.equal(autoGas(idle, settings, false).gas, false)
  assert.match(preferencesPanel(settings), /data-setting="autoGas" value="true" aria-pressed="true"/)
})
