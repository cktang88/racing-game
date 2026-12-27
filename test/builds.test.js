import test from 'node:test'
import assert from 'node:assert/strict'
import {
  handling,
  options,
  paintChips,
  readBuild,
  readPortrait,
  readSlots,
  sameBuild
} from '../client/builds.js'
import { powerFor } from '../shared/powers.js'

test('build slots contain just the validated car and never affect race identity', () => {
  const paint = {
    model: 'flow',
    power: 'relay',
    color: '#a3C991',
    rims: '#BAc7B8',
    wheelStyle: 'lace',
    livery: 'topo',
    decal: 'viper',
    chassis: 'six',
    aero: 'fin',
    finishStyle: 'chrome',
    accent: '#aaca34'
  }
  const target = readBuild(paint)
  const saved = { ...paint, name: 'Mario', track: 'nami', active: true, lap: 2, id: 33, boost: 900 }
  assert.deepEqual(readBuild(saved), target)
  assert.equal(target.color, '#a3c991')
  assert.equal(target.rims, '#bac7b8')
  assert.equal(sameBuild(readBuild(saved), target), true)
  assert.equal(sameBuild(readBuild(saved), { ...target, power: 'pack' }), false)
  assert.deepEqual(readSlots(JSON.stringify([saved, null, 1234, saved, saved])), [target, null, null, target])
})
test('invalid slot data and legacy driver profiles are safe', () => {
  for (const raw of [
    'false',
    'null',
    '[{"model":"constructor"}]',
    '["x",true,123]',
    '{',
    '{"0":{"model":"pack"}}'
  ])
    assert.deepEqual(readSlots(raw), Array(4).fill(null))
  const input = {
    power: '__proto__',
    model: ['flow'],
    color: '#abc',
    wheelStyle: 1,
    rims: 'url(http://x)',
    accent: 'red',
    chassis: ['lift'],
    decal: 'toString'
  }
  assert.deepEqual(readBuild(input), readBuild(null))
  const old = readBuild({ power: 'flow' })
  assert.equal(old.model, 'flow')
  assert.equal(old.power, 'factory')
  assert.equal(powerFor(old), 'flow')
  assert.equal(powerFor({ ...old, model: 'pack' }), 'pack')
  assert.equal(powerFor({ ...old, power: 'pass' }), 'pass')
})
test('ranked handling differences and available colours are consistent with the menu', () => {
  const fast = handling('pursuit'),
    quick = handling('pack'),
    agile = handling('flow')
  assert.ok(quick.sprint < agile.sprint && quick.sprint < fast.sprint)
  assert.ok(agile.response < fast.response && agile.response < quick.response)
  assert.ok(fast.cruise > agile.cruise && fast.cruise > quick.cruise)
  assert.equal(new Set(paintChips.map(([, hex]) => hex)).size, 24)
  for (const [, hex] of paintChips) assert.equal(readBuild({ color: hex }).color, hex)
  for (const [field, list] of Object.entries(options))
    for (const value of Object.keys(list)) assert.equal(readBuild({ [field]: value })[field], value)
})

test('portraits must match a complete current slot and use bounded inline raster data', () => {
  const model = readBuild({ model: 'flow', wheelStyle: 'lace' })
  const image = 'data:image/webp;base64,' + 'abcu'.repeat(54)
  const raw = JSON.stringify({ model, image })
  assert.equal(readPortrait(raw, model), image)
  for (const input of [
    'null',
    0,
    [],
    null,
    JSON.stringify({ model }),
    JSON.stringify({ image }),
    raw.replace('flow', 'pack'),
    raw.replace('webp', 'svg+xml'),
    raw.replace('base64', '"'),
    raw.replace('abcu', '12340'.repeat(22000)),
    raw.replace('abcu', '<img onerror='),
    raw.replace('data:image/webp;', 'https://localhost/')
  ]) {
    assert.equal(readPortrait(input, model), null)
  }
  assert.equal(readPortrait(raw, null), null)
})
