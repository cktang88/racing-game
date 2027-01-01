import test from 'node:test'
import assert from 'node:assert/strict'
import {
  handling,
  performanceSheet,
  stockStats,
  options,
  paintChips,
  readBuild,
  readPortrait,
  portraitVersion,
  readSlots,
  sameBuild
} from '../client/builds.js'
import { buildParts, raceBuilds } from '../client/race-builds.js'
import { CARS, MODELS } from '../shared/models.js'
import { TUNE } from '../shared/tuning.js'
import { factoryPower, powerFor } from '../shared/powers.js'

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
  assert.equal(powerFor({ ...old, power: 'sting' }), 'sting')
  // Saved cars with a retired power fall back to the factory one.
  for (const power of ['apex', 'pass', 'sling', 'mimic']) assert.equal(powerFor({ ...old, power }), factoryPower(old.model))
})
test('ranked handling differences and available colours are consistent with the menu', () => {
  const fast = handling('pursuit'),
    quick = handling('pack'),
    agile = handling('flow')
  assert.ok(quick.sprint < agile.sprint && quick.sprint < fast.sprint)
  assert.ok(agile.response < fast.response && agile.response < quick.response)
  assert.ok(fast.top > agile.top && fast.top > quick.top)
  assert.equal(new Set(paintChips.map(([, hex]) => hex)).size, 24)
  for (const [, hex] of paintChips) assert.equal(readBuild({ color: hex }).color, hex)
  for (const [field, list] of Object.entries(options))
    for (const value of Object.keys(list)) assert.equal(readBuild({ [field]: value })[field], value)
})

test('portraits must match a complete current slot and use bounded inline raster data', () => {
  const model = readBuild({ model: 'flow', wheelStyle: 'lace' })
  const image = 'data:image/webp;base64,' + 'abcu'.repeat(54)
  const raw = JSON.stringify({ model, image, version: portraitVersion })
  assert.equal(readPortrait(raw, model), image)
  for (const input of [
    'null',
    0,
    [],
    null,
    JSON.stringify({ model, image }),
    JSON.stringify({ model, image, version: portraitVersion - 1 }),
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

test('pinning a car compares the simulated values and treats short times as quicker', () => {
  for (const model of MODELS) {
    const rows = performanceSheet(model, 'volt')
    const find = label => rows.find(stat => stat.label === label)
    const c = CARS[model]
    assert.equal(+find('Top speed').value, Math.round((c.cruise + TUNE.push) * 3.6))
    assert.equal(+find('On boost').value, handling(model).boosted)
    assert.equal(+find('Top speed').value, handling(model).top)
    assert.equal(+find('On boost').value, Math.round((c.cruise + TUNE.push + c.pull) * 3.6))
    assert.equal(+find('Boost time').value, c.tank)
    assert.equal(+find('Boost time').base, CARS.volt.tank)
    assert.equal(+find('Steering').value, handling(model).response)
    assert.equal(+find('0–100 km/h').value, +handling(model).sprint)
    for (const row of rows) {
      assert.ok(row.level >= 20 && row.level <= 100)
      if (model === 'volt') assert.equal(row.level, row.mark)
    }
  }
  for (const [model, label] of [
    ['drag', '0–100 km/h'],
    ['drag', 'On boost'],
    ['touring', '100–0 km/h'],
    ['volt', 'Boost time'],
    ['estate', 'Corner grip'],
    ['pursuit', 'Top speed'],
    ['flow', 'Drift charge'],
    ['flow', 'Steering']
  ])
    assert.equal(performanceSheet(model).find(stat => stat.label === label).level, 100)
})

test('the model picker shows both straight-line and cornering strengths before driver powers', () => {
  for (const id of MODELS) {
    const rows = stockStats(id)
    assert.equal(rows.length, 6)
    assert.equal(performanceSheet(id).length, 12)
    const stat = label => rows.find(row => row.label === label)
    assert.equal(+stat('Corner grip').value, Math.round(CARS[id].grip * 100))
    assert.equal(+stat('Steering').value, handling(id).response)
    assert.equal(+stat('Drift charge').value, TUNE.driftCharge + CARS[id].driftCharge)
    assert.ok(rows.every(row => row.hint && row.rank >= 1 && row.rank <= MODELS.length))
  }
  const sirena = stockStats('flow')
  assert.deepEqual(
    sirena.filter(row => row.rank === 1).map(row => row.label),
    ['Steering', 'Drift charge']
  )
  assert.equal(stockStats('touring').find(row => row.label === 'Corner grip').rank, 2)
  assert.equal(sirena.find(row => row.label === 'Corner grip').rank, 3)
})

test('every complete race build uses real editable parts and round-trips with the selected power', () => {
  const builds = Object.values(raceBuilds)
  assert.equal(new Set(builds.map(b => b.name)).size, builds.length)
  assert.deepEqual(new Set(builds.map(b => b.model)), new Set(MODELS))
  const signatures = new Set()
  for (const design of builds) {
    const parts = buildParts(design)
    const saved = { ...parts, power: 'relay' }
    assert.deepEqual(readBuild(saved), saved)
    assert.deepEqual(readSlots(JSON.stringify([saved]))[0], saved)
    assert.equal(powerFor(saved), saved.power)
    assert.equal(powerFor({ ...parts, power: 'factory' }), factoryPower(parts.model))
    signatures.add([parts.model, parts.chassis, parts.livery, parts.wheelStyle, parts.aero].join('/'))
  }
  assert.equal(signatures.size, builds.length)
})
