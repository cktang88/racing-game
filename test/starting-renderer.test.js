import assert from 'node:assert/strict'
import test from 'node:test'
import { startingRenderer } from '../client/starting-renderer.js'

test('a cold start replays the chosen settings and latest controls without old frames', async () => {
  const init = Promise.withResolvers()
  const calls = []
  const record =
    name =>
    (...args) =>
      calls.push([name, ...args])
  const bridge = startingRenderer(init.promise, () => calls.push(['ready']), assert.fail)
  bridge.configure({ quality: 'ultra' })
  bridge.configure({ quality: 'speed' })
  bridge.prepare()
  bridge.prepare()
  bridge.select('spire')
  bridge.select('vale')
  for (let i = 0; i < 300; i++) {
    bridge.rotate(1, -2)
    assert.equal(bridge.render(i / 60), false)
    assert.equal(bridge.drawComplete(), false)
  }
  bridge.rotate()
  bridge.zoom(0.5)
  bridge.zoom(1.1)
  const race = { id: 'local' }
  bridge.setup(race, 'me', true)
  assert.equal(await bridge.photograph(), null)
  assert.ok(!calls.length)
  let stale = true
  init.resolve({
    ...Object.fromEntries(
      ['configure', 'select', 'prepare', 'zoom', 'rotate', 'setup'].map(k => [k, record(k)])
    ),
    render: () => true,
    software: true,
    get stale() {
      return stale
    }
  })
  await init.promise
  assert.deepEqual(calls, [
    ['ready'],
    ['configure', { quality: 'speed' }],
    ['prepare'],
    ['select', 'vale'],
    ['rotate', 300, -600],
    ['rotate'],
    ['zoom', 0.55],
    ['setup', race, 'me', true]
  ])
  assert.equal(bridge.render(0), true)
  assert.equal(bridge.software, true)
  stale = false
  assert.equal(bridge.stale, false)
})

test('a missing device reports one error even when the user starts a race first', async () => {
  const init = Promise.withResolvers(),
    messages = []
  const bridge = startingRenderer(init.promise, assert.fail, e => messages.push(e.message))
  bridge.setup({ id: 7 })
  init.reject(new Error('missing device'))
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(messages, ['missing device'])
  assert.equal(bridge.render(1), false)
})

test('a cold garage save waits for its selected car and skips a superseded portrait', async () => {
  const init = Promise.withResolvers(), captured = []
  const bridge = startingRenderer(init.promise, () => {}, assert.fail)
  bridge.customize({ model: 'touring' })
  const old = bridge.portrait()
  bridge.customize({ model: 'prototype' })
  const latest = bridge.portrait()
  let fitted
  init.resolve({
    customize({ model }) { fitted = model },
    portrait() { captured.push(fitted); return fitted }
  })
  assert.equal(await old, null)
  assert.equal(await latest, 'prototype')
  assert.deepEqual(captured, ['prototype'])
})
