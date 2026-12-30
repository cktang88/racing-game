import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cueBank, layers, samples } from '../client/cue-bank.js'
import { ITEMS } from '../shared/items.js'

test('all twelve item cues use separate cuts or arrangements', () => {
  let end = -0.1
  for (const [start, duration] of Object.values(samples)) {
    assert.ok(start - end > 0.06)
    assert.ok(duration > 0.12)
    end = start + duration
  }
  const arrangements = new Set()
  for (const item of Object.keys(ITEMS)) {
    assert.ok(layers[item]?.length > 0, item)
    arrangements.add(JSON.stringify(layers[item]))
  }
  assert.equal(arrangements.size, 12)
  for (const parts of Object.values(layers))
    for (const [name, gain, rate, delay = 0, pan = 0] of parts) {
      assert.ok(samples[name])
      assert.ok(gain > 0 && gain < 1 && rate > 0 && delay >= 0 && Math.abs(pan) <= 1)
    }
})

function context() {
  const sources = []
  const gains = []
  const pans = []
  const node = () => ({
    connect() {},
    disconnect() {
      this.closed = true
    },
    gain: {
      events: [],
      setValueAtTime(value, time) {
        this.events.push(['set', value, time])
      },
      linearRampToValueAtTime(value, time) {
        this.events.push(['ramp', value, time])
      }
    },
    playbackRate: {},
    pan: {}
  })
  return {
    sources,
    gains,
    currentTime: 0,
    createGain() {
      const output = node()
      gains.push(output.gain)
      return output
    },
    pans,
    createStereoPanner() {
      const panner = node()
      pans.push(panner.pan)
      return panner
    },
    decodeAudioData: raw => raw,
    createBufferSource() {
      const source = {
        ...node(),
        start(...args) {
          this.started = args
        }
      }
      sources.push(source)
      return source
    }
  }
}
const load = async () => ({ arrayBuffer: () => new ArrayBuffer(8) })

test('an air launch takes priority over simultaneous boost, while alerts remain audible', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, load)
  await bank.ready
  assert.equal(bank.trigger('jump'), 'layered')
  assert.equal(bank.trigger('boost'), 'skip')
  assert.equal(bank.trigger('jump'), 'skip')
  assert.equal(bank.trigger('warning'), 'synth')
  assert.equal(ctx.sources.length, 2)
  assert.deepEqual(ctx.sources[1].started, [0.034, ...samples.air])
  ctx.currentTime = 0.3
  assert.equal(bank.trigger('boost'), 'layered')
  ctx.currentTime = 0.55
  assert.equal(bank.trigger('boost'), 'skip')
  ctx.currentTime = 1.03
  assert.equal(bank.trigger('boost'), 'layered')
})
test('the decoded voice pool has a hard cap and releases ended voices', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, load)
  await bank.ready
  for (const layer in layers) bank.trigger(layer)
  assert.ok(ctx.sources.length <= 14 && ctx.sources.length > 10)
  ctx.sources.forEach(source => source.onended())
  assert.ok(ctx.sources.every(s => s.closed))
  ctx.currentTime = 1
  assert.equal(bank.trigger('volley'), 'layered')
  assert.deepEqual(
    ctx.sources.slice(-3).map(s => s.started[0]),
    [1, 1 + 0.069, 1 + 0.136]
  )
})
test('cold cache and unavailable recordings leave synthesized timing cues active', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, () => Promise.reject(new Error('offline')))
  assert.equal(bank.trigger('go'), 'synth')
  await bank.ready
  assert.equal(bank.trigger('jump'), 'synth')
  assert.equal(ctx.sources.length, 0)
})

test('foreground splices use a short ramp and preserve the end of each sampled cut', async () => {
  for (const event of [
    'jump',
    'hop',
    'drift',
    'shield',
    'lap',
    'pickup',
    'passive',
    'trait',
    'parry',
    'finish'
  ]) {
    const ctx = context()
    const bank = cueBank(ctx, {}, load)
    await bank.ready
    ctx.currentTime = 4
    assert.equal(bank.trigger(event), 'layered')
    let spliced = 0
    for (const [i, [name, gain, , delay = 0]] of layers[event].entries()) {
      const [at, offset, length] = ctx.sources[i].started
      const [start, duration] = samples[name]
      assert.equal(at, 4 + delay)
      assert.ok(offset >= start && length > 0)
      assert.ok(Math.abs(start + duration - offset - length) < 1e-6)
      const { events } = ctx.gains[i]
      if (offset === start) {
        assert.equal(events.length, 0)
        continue
      }
      spliced++
      assert.deepEqual(events[0], ['set', 0, at])
      assert.equal(events[1][0], 'ramp')
      assert.ok(events[1][1] >= gain && events[1][1] <= 1)
      assert.ok(events[1][2] - at > 0.002 && events[1][2] - at < 0.006)
      if (name === 'stands') assert.ok(events.at(-1)[1] < gain)
      else assert.equal(events.at(-1)[1], gain)
    }
    assert.ok(spliced > 0)
  }
})

test('a full field leaves room for spectator audio without exceeding the fourteen-voice cap', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, load)
  await bank.ready
  for (let i = 0; i < 14; i++) {
    ctx.currentTime += 0.05
    assert.equal(bank.trigger('click'), i < 13 ? 'layered' : 'synth')
  }
  assert.equal(bank.trigger('finish'), 'layered')
  assert.equal(ctx.sources.length, 14)
  const [, offset, duration] = ctx.sources.at(-1).started
  assert.ok(offset >= samples.stands[0] && duration > 5)
  assert.equal(bank.trigger('pickup'), 'synth')
  assert.equal(bank.trigger('warning'), 'synth')
})

test('drift pitch and stereo motion follow the delivered burst and turn direction', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, load)
  await bank.ready
  bank.trigger('drift', { burst: 0.2, side: 1 })
  assert.equal(ctx.sources.length, 2)
  assert.ok(ctx.pans[0].value < 0 && ctx.pans[1].value > 0)
  ctx.currentTime = 2
  bank.trigger('drift', { burst: 1.65, side: -1 })
  assert.equal(ctx.sources.length, 5)
  assert.ok(ctx.pans[2].value > 0 && ctx.pans[3].value < 0)
  assert.ok(ctx.sources[0].playbackRate.value < ctx.sources[2].playbackRate.value)
  assert.ok(ctx.sources[1].playbackRate.value > ctx.sources[3].playbackRate.value)
  assert.equal(ctx.sources[4].started[1], samples.combustion[0])
  ctx.currentTime = 4
  bank.trigger('drift', { burst: 0 })
  assert.equal(ctx.sources.length, 6)
  assert.ok(ctx.sources[5].started[1] >= samples.flutter[0])
})

test('a fast follow-up chirp leaves space for another release and for a launch', async () => {
  const ctx = context()
  const bank = cueBank(ctx, {}, load)
  await bank.ready
  const drift = { burst: 1.2 }
  bank.trigger('drift', drift)
  ctx.currentTime = 1.3
  bank.trigger('drift', drift)
  assert.ok(ctx.gains[3].value < ctx.gains[0].value)
  ctx.currentTime = 3
  bank.trigger('hop')
  ctx.currentTime += 1 / 60
  const voices = ctx.sources.length
  bank.trigger('drift', drift)
  assert.equal(ctx.sources.length - voices, 2)
  assert.ok(ctx.gains[voices].value < ctx.gains[3].value)
})

test('off-centre cuts survive one missing speaker without changing the mono mix or adjacent cues', async () => {
  for (const sampleRate of [44100, 48000]) {
    const channels = [new Float32Array(sampleRate * 8).fill(0.08), new Float32Array(sampleRate * 8).fill(0.9)]
    const ctx = context()
    ctx.decodeAudioData = () => ({ numberOfChannels: 2, sampleRate, getChannelData: i => channels[i] })
    const bank = cueBank(ctx, {}, load)
    await bank.ready
    for (const [name, [start]] of Object.entries(samples)) {
      const index = Math.round((start + 0.03) * sampleRate)
      if (index >= channels[0].length) continue
      const [left, right] = channels.map(c => c[index])
      assert.ok(Math.abs(left + right - 0.98) < 1e-6)
      if (['catch', 'reverse', 'arc', 'combustion'].includes(name)) assert.ok(left > 0.25)
      else assert.ok(left < 0.09)
    }
  }
})

test('menu input can interrupt processing without acquiring partially mixed audio', async t => {
  const ctx = context()
  const sampleRate = 48000
  const channels = [new Float32Array(sampleRate * 8), new Float32Array(sampleRate * 8).fill(1)]
  ctx.decodeAudioData = () => ({ numberOfChannels: 2, sampleRate, getChannelData: i => channels[i] })
  let elapsed = 0
  t.mock.method(performance, 'now', () => (elapsed += 7))
  const old = globalThis.scheduler
  const start = Promise.withResolvers()
  const resume = Promise.withResolvers()
  globalThis.scheduler = {
    yield() {
      start.resolve()
      return resume.promise
    }
  }
  t.after(() => {
    if (old) globalThis.scheduler = old
    else delete globalThis.scheduler
  })
  const bank = cueBank(ctx, {}, load)
  await start.promise
  assert.equal(bank.trigger('click'), 'synth')
  assert.equal(ctx.sources.length, 0)
  assert.ok(channels[0][Math.round(4.2 * sampleRate)] > 0)
  assert.equal(channels[0][Math.round(5.1 * sampleRate)], 0)
  resume.resolve()
  await bank.ready
  assert.ok(channels[0][Math.round(5.1 * sampleRate)] > 0)
  ctx.currentTime = 0.1
  assert.equal(bank.trigger('click'), 'layered')
  assert.equal(ctx.sources.length, 1)
})
