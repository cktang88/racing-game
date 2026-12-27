import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { setImmediate as tick } from 'node:timers/promises'
import test from 'node:test'
import { createScore } from '../client/score.js'
import { cueBytes, masters, scoreLoop } from '../client/score-loop.js'

function pcm(rate, frames) {
  const left = new Float32Array(frames)
  return {
    sampleRate: rate,
    length: frames,
    duration: frames / rate,
    numberOfChannels: 1,
    getChannelData: () => left
  }
}

test('every cold-start cue ends on an MP3 packet boundary in the shipped master', async () => {
  const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
  for (const [name, { bytes, packets, cue }] of Object.entries(masters)) {
    const raw = readFileSync(new URL('../public/' + name + '.mp3', import.meta.url))
    const original = raw.readUInt32BE(88)
    const prefix = new DataView(await cueBytes(name, [raw.subarray(0, bytes + 13)]))
    assert.equal(raw.readUInt32BE(88), original)
    assert.equal(prefix.getUint32(88), packets)
    assert.equal(prefix.getUint32(92), bytes - 44)
    let frame = 44
    for (let i = 0; i <= packets; i++) {
      assert.equal(prefix.getUint16(frame), 0xfffb)
      const flags = prefix.getUint8(frame + 2)
      assert.equal(flags & 12, 4) // MPEG-1 Layer III, 48 kHz
      frame += kbps[flags >> 4] * 3 + ((flags >> 1) & 1)
    }
    assert.equal(frame, bytes)
    assert.ok(packets * 0.024 > cue + 0.13)
  }
})

test('full repeats preserve duration and bridge a quiet intro at a known contiguous hit', () => {
  for (const [name, { duration, kick }] of Object.entries(masters)) {
    for (const [rate, extra] of [
      [44100, -1],
      [48000, 0],
      [48000, 1152]
    ]) {
      const frames = Math.round(duration * rate)
      const buffer = pcm(rate, frames + extra)
      const samples = buffer.getChannelData(0)
      const delay = extra > 0 ? 1105 : 0
      const attack = delay + Math.round(kick * rate)
      samples.set([0.21, 0.22, 0.23], attack - 1)
      const loop = scoreLoop(name, buffer)
      assert.equal(loop.delay, delay / rate)
      assert.equal(loop.start, 0)
      assert.equal(loop.end, Math.min(frames, buffer.length) / rate)
      const last = delay + Math.round(loop.end * rate)
      assert.ok(Math.abs(samples[last - 1] - 0.21) < 0.00001)
      assert.equal(samples[delay], samples[attack])
      assert.equal(samples[delay + 1], samples[attack + 1])
      if (delay) assert.equal(samples[0], 0)
    }
  }
  const short = pcm(48000, 128)
  assert.equal(scoreLoop('Cinder', short).end, short.duration)
  assert.equal(scoreLoop('Cinder', short, true), undefined)
})

function setup(t) {
  const calls = [],
    sources = [],
    requests = [],
    media = []
  const ctx = {
    currentTime: 0,
    sampleRate: 1000,
    async decodeAudioData(bytes) {
      const name = new TextDecoder().decode(bytes)
      calls.push(name)
      return pcm(1000, masters[name].duration * 1000)
    },
    createGain() {
      const gain = {
        cancelScheduledValues() {},
        setValueAtTime() {},
        linearRampToValueAtTime(v, t) {
          this.level = v
          this.at = t
        }
      }
      return {
        gain,
        connect() {},
        disconnect() {
          this.off = true
        }
      }
    },
    createBufferSource() {
      const s = {
        connect(output) {
          this.output = output
        },
        disconnect() {
          this.off = true
        },
        start(at, offset) {
          Object.assign(this, { at, offset })
        },
        stop(at = ctx.currentTime) {
          this.until = at
        }
      }
      sources.push(s)
      return s
    }
  }
  const old = { fetch: globalThis.fetch, document: globalThis.document, Audio: globalThis.Audio }
  t.after(() => Object.assign(globalThis, old))
  globalThis.document = { hidden: false }
  globalThis.fetch = async url => {
    requests.push(url)
    return new Response(url.slice(1, -4))
  }
  globalThis.Audio = class {
    paused = true
    constructor() {
      media.push(this)
    }
    async play() {
      this.paused = false
    }
    pause() {
      this.paused = true
    }
    load() {}
    removeAttribute() {}
  }
  return { score: createScore(), calls, sources, requests, media, ctx }
}

test('only start after a gesture, respect silence, pause the clock and reuse PCM on replay', async t => {
  const { score, calls, sources, requests, ctx } = setup(t)
  score.prepare('Nightshift')
  score.unlock(ctx)
  score.sync(false, true, 1)
  score.sync(true, false, 0)
  await tick()
  assert.deepEqual(requests, [])
  score.sync(true, false, 0.5)
  await tick()
  const [first] = sources
  assert.equal(first.offset, 11.16)
  assert.equal(first.loop, true)
  assert.equal(first.loopEnd, 89.3)
  assert.equal(first.output.gain.level, 0.273 * 0.5)
  ctx.currentTime = first.at + 90
  document.hidden = true
  score.sync(true, false, 1)
  assert.equal(first.until, ctx.currentTime)
  assert.equal(first.off, true)
  ctx.currentTime += 30
  document.hidden = false
  score.sync(true, false, 1)
  assert.ok(Math.abs(sources[1].offset - 11.86) < 1e-8)
  score.sync(true, false, 0.2)
  assert.equal(sources.length, 2)
  assert.equal(sources[1].output.gain.level, 0.273 * 0.2)
  ctx.currentTime += 2
  score.prepare('Nightshift')
  score.sync(true, false, 0.7)
  assert.equal(sources[2].at, sources[1].until)
  assert.equal(sources[2].offset, 11.16)
  score.sync(true, true, 0.7)
  assert.equal(sources[2].output.gain.level, 0)
  assert.deepEqual(calls, ['Nightshift'])
  assert.deepEqual(requests, ['/Nightshift.mp3'])
})

test('skip superseded grids, crossfade and reuse the menu through multiple races', async t => {
  const { score, calls, sources, requests, ctx } = setup(t)
  score.unlock(ctx)
  score.sync(false, false, 1)
  await tick()
  const [menu] = sources
  ctx.currentTime = 3
  for (const name of ['__proto__', 'Lido-Days', 'Sunbreak', 'Nightshift', 'Cinder', 'Sunbreak'])
    score.prepare(name)
  await tick()
  assert.deepEqual(calls, ['Lido-Days', 'Sunbreak'])
  score.sync(true, false, 1)
  const race = sources.at(-1)
  assert.ok(Math.abs(menu.until - race.at - 0.24) < 1e-8)
  assert.equal(race.output.gain.level, 0.23)
  menu.onended()
  ctx.currentTime = 15
  score.sync(false, false, 1)
  assert.equal(sources.at(-1).offset, menu.until - menu.at)
  score.prepare('Sunbreak')
  score.sync(true, false, 1)
  score.sync(false, false, 1)
  score.prepare('Cinder')
  await tick()
  score.prepare('Sunbreak')
  await tick()
  assert.deepEqual(calls, ['Lido-Days', 'Sunbreak', 'Cinder', 'Sunbreak'])
  assert.equal(requests.length, 4)
  assert.equal(new Set(requests).size, 4)
})

test('native fallback waits for a gesture, retries blocked play and stops on mute', async t => {
  const { score, media } = setup(t)
  score.unlock()
  score.prepare('Nightshift')
  score.sync(true, false, 1)
  assert.equal(media[0].currentTime, 11.16)
  assert.equal(media[0].volume, 0.273)
  media[0].pause()
  score.unlock()
  assert.equal(media[0].paused, false)
  score.sync(true, true, 1)
  assert.equal(media[0].paused, true)
  score.sync(true, false, 0.5)
  assert.equal(media.length, 1)
  score.sync(false, false, 0.5)
  assert.equal(media[0].paused, true)
  assert.equal(media[1].volume, 0.33 * 0.5)
})

test('a failed full decode reuses fetched data and never mixes in an extra player', async t => {
  const { score, ctx, media, requests, sources } = setup(t)
  ctx.decodeAudioData = async () => {
    throw new Error('unsupported codec')
  }
  score.unlock(ctx)
  score.sync(false, false, 1)
  await tick()
  assert.match(media[0].src, /^blob:/)
  assert.equal(media[0].paused, false)
  score.sync(false, false, 0)
  assert.equal(media[0].paused, true)
  assert.equal(media.length, 1)
  assert.equal(requests.length, 1)
  assert.equal(sources.length, 0)
})

test('the first bars loop across a stalled response, then hand over on the same audio sample', async t => {
  const { score, sources, ctx } = setup(t)
  const master = readFileSync(new URL('../public/Lido-Days.mp3', import.meta.url))
  const { bytes, packets } = masters['Lido-Days']
  let reader
  globalThis.fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          reader = controller
          controller.enqueue(master.subarray(0, bytes))
        }
      })
    )
  const cue = Promise.withResolvers()
  const full = Promise.withResolvers()
  ctx.decodeAudioData = async data => {
    if (data.byteLength === bytes) {
      cue.resolve()
      return pcm(1000, packets * 24 - 24)
    }
    full.resolve()
    return pcm(1000, 48000)
  }
  score.unlock(ctx)
  score.sync(false, false, 1)
  await cue.promise
  await tick()
  const [preview] = sources
  assert.equal(preview.loopStart, 0.08)
  assert.equal(preview.loopEnd, 4.08)
  ctx.currentTime = preview.at + 9
  reader.enqueue(master.subarray(bytes))
  reader.close()
  await full.promise
  await tick()
  const next = sources[1]
  assert.equal(sources.length, 2)
  assert.equal(preview.until, next.at)
  assert.equal(next.loopStart, 0)
  assert.equal(next.loopEnd, 48)
  assert.equal(next.output, preview.output)
  assert.ok(Math.abs(next.offset - (next.at - preview.at - 8)) < 1e-8)
})
