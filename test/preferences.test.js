import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  preferences,
  updatePreference,
  preferencesPanel,
  driveBindings,
  boostCaption
} from '../client/preferences.js'
import { frameBudget } from '../client/frame-budget.js'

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
  assert.ok(governor.pixels(true) < governor.pixels(false))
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
