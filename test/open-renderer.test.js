import assert from 'node:assert/strict'
import test from 'node:test'
import { startRenderWorker } from '../client/open-renderer.js'
import { graphics } from '../client/graphics.js'

test('low-core automatic startup goes straight to WebGL without waking a second adapter', async t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const requestAdapter = t.mock.fn(async () => null)
  const device = { hardwareConcurrency: 4, gpu: { requestAdapter } }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: device })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'navigator', old)
    else delete globalThis.navigator
  })
  assert.equal(await graphics({}, null), null)
  assert.equal(requestAdapter.mock.callCount(), 0)
  await graphics({}, '1')
  assert.equal(requestAdapter.mock.callCount(), 1)
  device.hardwareConcurrency = 6
  await graphics({}, '0')
  assert.equal(requestAdapter.mock.callCount(), 1)
  await graphics({}, null)
  assert.equal(requestAdapter.mock.callCount(), 2)
})

function launch(t, failTransfer) {
  let alarm
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => {
    assert.equal(alarm, undefined)
    return (alarm = { callback, delay })
  })
  t.mock.method(globalThis, 'clearTimeout', timer => {
    assert.equal(timer, alarm)
    alarm = undefined
  })
  const canvas = {}
  const size = { width: 800, height: 600 }
  const worker = {
    postMessage(packet, transfer) {
      assert.deepEqual(packet, { op: 'start', canvas, choice: '0', size })
      assert.equal(transfer[0], canvas)
      if (failTransfer) throw new Error('Transfer failed')
    }
  }
  t.after(() => {
    assert.equal(alarm, undefined)
    for (const name of ['onmessage', 'onmessageerror', 'onerror']) assert.equal(worker[name], null)
  })
  const ready = startRenderWorker(worker, canvas, '0', size)
  return {
    worker,
    ready,
    tick(ms) {
      alarm.delay -= ms
      if (alarm.delay <= 0) alarm.callback()
    }
  }
}

test('a slow renderer can finish startup and hands its listeners to the bridge', async t => {
  const { worker, ready, tick } = launch(t)
  tick(29999)
  const data = { op: 'ready', software: true, renderer: 'webgl' }
  worker.onmessage({ data })
  assert.equal(await ready, data)
})

test('a silent worker releases startup after 30 seconds even if a late reply races the timeout', async t => {
  const { worker, ready, tick } = launch(t)
  tick(30000)
  worker.onmessage({ data: { op: 'ready' } })
  await assert.rejects(ready, /did not start/)
})

test('an unreadable worker reply releases startup immediately', async t => {
  const { worker, ready } = launch(t)
  worker.onmessageerror()
  await assert.rejects(ready, /Unreadable/)
})

test('an immediate canvas transfer failure also clears the deadline', async t => {
  await assert.rejects(launch(t, true).ready, /Transfer failed/)
})
