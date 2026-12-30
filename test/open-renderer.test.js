import assert from 'node:assert/strict'
import test from 'node:test'
import { startRenderWorker } from '../client/open-renderer.js'
import { graphics } from '../client/graphics.js'

function gpuDevice(t, requestAdapter) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const device = { hardwareConcurrency: 4, gpu: { requestAdapter } }
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: device })
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'navigator', old)
    else delete globalThis.navigator
  })
  return device
}

test('low-core automatic startup goes straight to WebGL without waking a second adapter', async t => {
  const requestAdapter = t.mock.fn(async () => null)
  const device = gpuDevice(t, requestAdapter)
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

test('a silent WebGPU adapter leaves the original canvas free for WebGL', async t => {
  const request = Promise.withResolvers()
  gpuDevice(t, () => request.promise).hardwareConcurrency = 8
  const canvas = { replaceWith: t.mock.fn(), cloneNode: t.mock.fn() }
  let timeout
  t.mock.method(globalThis, 'setTimeout', (fire, ms) => (timeout = { fire, ms }))
  const clear = t.mock.method(globalThis, 'clearTimeout', () => {})
  const opening = graphics(canvas, null)
  assert.equal(timeout?.ms, 4000)
  timeout.fire()
  assert.equal(await opening, null)
  assert.equal(clear.mock.calls[0].arguments[0], timeout)
  request.reject(new Error('Late adapter failure'))
  await Promise.resolve()
  assert.equal(canvas.replaceWith.mock.callCount(), 0)
})

test('a stalled device uses the same deadline and a late reply is released without touching the canvas', async t => {
  const pending = Promise.withResolvers()
  const requested = Promise.withResolvers()
  const adapter = {
    features: new Set(['texture-compression-bc', 'float32-filterable', 'unsupported-experimental-feature']),
    limits: { maxColorAttachments: 8 },
    requestDevice(options) {
      requested.resolve(options)
      return pending.promise
    }
  }
  const query = t.mock.fn(async () => adapter)
  gpuDevice(t, query).hardwareConcurrency = 8
  const canvas = { replaceWith: t.mock.fn(), cloneNode: t.mock.fn(), getContext: t.mock.fn() }
  let expire
  t.mock.method(globalThis, 'setTimeout', (fire, ms) => {
    assert.equal(ms, 4000)
    assert.equal(expire, undefined)
    expire = fire
  })
  const opening = graphics(canvas, null)
  const options = await Promise.race([requested.promise, opening])
  assert.deepEqual(options.requiredFeatures.toSorted(), ['float32-filterable', 'texture-compression-bc'])
  expire()
  assert.equal(await opening, null)
  const destroy = t.mock.fn()
  pending.resolve({ destroy })
  await Promise.resolve()
  assert.equal(destroy.mock.callCount(), 1)
  assert.equal(query.mock.callCount(), 1)
  assert.equal(canvas.getContext.mock.callCount(), 0)
  assert.equal(canvas.replaceWith.mock.callCount(), 0)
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
