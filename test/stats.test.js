import assert from 'node:assert/strict'
import test from 'node:test'
import { frameStats, gpuName, statsLine } from '../client/stats.js'
import { percentile, schedule, summarize, TIERS } from '../client/benchmark-stats.js'
import { graphics } from '../client/graphics.js'

test('the stats line names the chip without the driver plumbing', () => {
  for (const [raw, name] of [
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'Apple M2'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00003EA0) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel(R) UHD Graphics 620'],
    ['Apple GPU', 'Apple GPU'],
    ['', ''],
    [undefined, '']
  ])
    assert.equal(gpuName(raw), name)
})

test('stats count finished pictures, expose the slowest gap and go idle with a still menu', () => {
  const stats = frameStats(500)
  let sample
  for (let t = 0; t <= 500; t += 10) {
    if (t % 20 === 0 && t !== 100) stats.draw()
    sample = stats.tick(t) ?? sample
  }
  assert.equal(Math.round(sample.fps), 50)
  assert.equal(sample.worst, 40)
  for (let t = 510; t <= 1000; t += 10) sample = stats.tick(t) ?? sample
  assert.equal(sample.fps, 0)
  assert.equal(statsLine(sample, { renderer: 'webgl' }), 'Idle · WebGL')
  assert.equal(
    statsLine(
      { fps: 59.8, worst: 17.2 },
      { renderer: 'webgpu', name: 'apple', resolution: { scene: [1280, 720], output: [1920, 1080] }, ping: 41.6 }
    ),
    '60 FPS · 17 ms slowest · WebGPU · apple · 1280×720 → 1920×1080 · 42 ms ping'
  )
})

test('benchmark summaries use every frame and each tier runs once in both directions', () => {
  const times = Array.from({ length: 100 }, (_, i) => (i === 50 ? 50 : 10))
  assert.equal(percentile(times, 0.95), 10)
  assert.deepEqual(summarize(times), { frames: 100, ms: 10.4, median: 10, p95: 10, fps: 96.15, low: 20 })
  assert.equal(summarize([]), null)
  const order = schedule()
  for (const tier of TIERS) assert.equal(order.indexOf(tier) + order.lastIndexOf(tier), order.length - 1)
})

test('a device that gets WebGL is told why', async t => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  t.after(() => Object.defineProperty(globalThis, 'navigator', old))
  const why = async (navigator, choice = null) => {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigator })
    let reason
    assert.equal(await graphics({}, choice, text => (reason = text)), null)
    return reason
  }
  const adapter = (features, info = {}) => ({
    hardwareConcurrency: 8,
    gpu: { requestAdapter: async () => ({ features: new Set(features), info, limits: { maxColorAttachments: 8 } }) }
  })
  assert.match(await why({ hardwareConcurrency: 8 }), /no WebGPU/)
  assert.match(await why({ hardwareConcurrency: 4, gpu: {} }), /6 processor cores/)
  assert.match(await why(adapter([])), /desktop WebGPU features/)
  assert.match(await why(adapter(['texture-compression-bc'], { description: 'SwiftShader' })), /without graphics hardware/)
  assert.match(await why({ gpu: {} }, '0'), /requested/)
})
