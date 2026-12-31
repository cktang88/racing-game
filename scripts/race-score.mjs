// Exercise real AudioBufferSources, automation and stereo MP3 decoding
// through a complete drive without waiting for a wall clock or speakers.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'
import { TRACKS } from '../shared/track.js'

const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  console.log('Chromium', browser.version())
  for (const track of Object.values(TRACKS)) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('http://127.0.0.1:' + server.address().port)
    const result = await page.evaluate(
      async ([name, rate, secs]) => {
        const { createScore } = await import('/client/score.js')
        const { masters } = await import('/client/score-loop.js')
        const ctx = new OfflineAudioContext(2, rate * secs, rate)
        const voices = []
        const decoded = []
        const idle = () => new Promise(resolve => setTimeout(resolve, 0))
        // Supply the entire response at once. The short prefix handoff is a
        // separate path with its own stalled-transfer test.
        const get = window.fetch.bind(window)
        window.fetch = async url => {
          const response = await get(url)
          if (!response.ok) throw new Error('No file at ' + url)
          return { ok: true, blob: () => response.blob() }
        }
        const api = {
          createBufferSource() {
            const src = ctx.createBufferSource()
            const log = {}
            voices.push(log)
            return new Proxy(src, {
              get(o, k) {
                if (k === 'start')
                  return (at, offset) => {
                    Object.assign(log, { at, offset, duration: o.buffer.duration })
                    o.start(at, offset)
                  }
                if (k === 'stop')
                  return at => {
                    log.stop = at
                    o.stop(at)
                  }
                if (typeof o[k] === 'function') return o[k].bind(o)
                return o[k]
              },
              set(o, k, v) {
                o[k] = v
                return true
              }
            })
          },
          get currentTime() {
            return ctx.currentTime
          },
          sampleRate: rate,
          destination: ctx.destination,
          createGain: () => ctx.createGain(),
          async decodeAudioData(data) {
            const audio = await ctx.decodeAudioData(data)
            decoded.push(audio.duration)
            return audio
          }
        }
        const player = createScore()
        const ready = async n => {
          const start = performance.now()
          while (decoded.length < n) {
            if (performance.now() - start > 12000) throw Error('Recording ' + n + ' failed to decode')
            await idle()
          }
          await idle()
        }
        player.unlock(api)
        player.prepare(name)
        player.sync(true, false, 1)
        await ready(1)
        const checkpoints = [0.2, 0.39, 0.61, 0.8, 0.93].map(r => [r, ctx.suspend(secs * r)])
        const render = ctx.startRendering()
        for (const [fraction, stop] of checkpoints) {
          await stop
          player.drive(fraction)
          if (fraction === 0.2) await ready(2)
          if (fraction === 0.39 && voices[1]) {
            // Visit the actual 85 ms crossfade. Sampling only at lap
            // milestones can miss a return scheduled one bar after entry.
            const splice = ctx.suspend(voices[1].at + 0.04)
            await ctx.resume()
            await splice
            player.drive(ctx.currentTime / secs)
            if (voices.length !== 2) throw Error(name + ' cut the middle song during its opening beat')
          }
          await ctx.resume()
        }
        const pcm = await render
        const [a, b] = [pcm.getChannelData(0), pcm.getChannelData(1)]
        const joins = voices.slice(0, -1).map(({ stop }) => {
          const j = Math.round(stop * rate)
          let silent = 0,
            maxStep = 0,
            energy = 0
          for (let i = j - rate * 0.1; i < j + rate * 0.1; i++) {
            if (Math.max(Math.abs(a[i]), Math.abs(b[i])) < 1e-6) silent++
            energy += a[i] ** 2 + b[i] ** 2
            maxStep = Math.max(maxStep, Math.abs(a[i] - a[i - 1]), Math.abs(b[i] - b[i - 1]))
          }
          return { at: stop, silent, maxStep, db: 10 * Math.log10(energy / (rate * 0.4)) }
        })
        let quiet = 0,
          longest = 0,
          peak = 0
        for (let i = rate; i < a.length; i++) {
          const abs = Math.max(Math.abs(a[i]), Math.abs(b[i]))
          peak = Math.max(peak, abs)
          quiet = abs < 1e-6 ? quiet + 1 : 0
          longest = Math.max(longest, quiet)
        }
        return { name, rate, voices, joins, longest, peak, duration: masters[name].duration + (masters[name].tail ?? 0) }
      },
      [track.soundtrack, Number(process.env.RATE || 48000), Number(process.env.TIME || 206)]
    )
    console.log(JSON.stringify(result))
    assert.deepEqual(errors, [])
    assert.equal(result.voices.length, 3)
    assert.ok(result.voices[2].at - result.voices[1].at > 0.3 * (process.env.TIME || 206))
    assert.ok(result.longest <= 2)
    assert.ok(result.peak < 0.38 && result.peak > 0.05)
    assert.ok(result.joins.every(j => j.silent < 3 && j.db > -36))
    assert.ok(Math.abs(result.voices[2].duration - result.duration) < 0.05)
    assert.ok(result.voices[0].duration !== result.voices[1].duration)
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
