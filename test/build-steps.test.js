import test from 'node:test'
import assert from 'node:assert/strict'
import { advanceBuild, finishBuild } from '../client/build-steps.js'

test('pending input interrupts a build between steps without repeating work', t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { scheduling: { isInputPending: () => true } }
  })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'navigator', old)
    else delete globalThis.navigator
  })
  const calls = []
  function* build() {
    calls.push('road')
    yield
    calls.push('stands')
    yield
    return 'ready'
  }
  const steps = build()
  assert.equal(advanceBuild(steps), false)
  assert.deepEqual(calls, ['road'])
  assert.equal(advanceBuild(steps), false)
  assert.deepEqual(calls, ['road', 'stands'])
  assert.equal(advanceBuild(steps), true)
  assert.equal(finishBuild(build()), 'ready')
})
