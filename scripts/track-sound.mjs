// Listen to the three passing effects alone at two hardware sample rates.
// This checks the shipped, compressed loop and the actual Web Audio graph.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--disable-gpu']
  })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port)
  const readings = await page.evaluate(async () => {
    const { TRACKS } = await import('/shared/track.js')
    const { trackVoice } = await import('/client/track-audio.js')
    const { buildLayers } = await import('/client/soundstage.js')
    const report = []
    // One source per audible segment. A replay seek can start a new
    // segment before the old one has finished its 60 ms release.
    for (const rate of [44100, 48000]) {
      const ctx = new OfflineAudioContext(2, rate * 28, rate)
      const decode = ctx.decodeAudioData.bind(ctx)
      let ready
      const wait = new Promise(resolve => {
        ready = resolve
      })
      let source,
        started = 0
      const create = ctx.createBufferSource.bind(ctx)
      ctx.createBufferSource = () => {
        started++
        return (source = create())
      }
      ctx.decodeAudioData = async bytes => {
        const sample = await decode(bytes)
        setTimeout(() => ready(sample), 0)
        return sample
      }
      const render = trackVoice(ctx, ctx.destination, buildLayers(ctx))
      const audio = await Promise.race([
        wait,
        new Promise((_, reject) => setTimeout(() => reject(Error('Failed audio decode')), 6500))
      ])
      if (audio.numberOfChannels !== 1 || Math.abs(audio.duration - 19.2) > 0.04) throw Error('Bad loop bank')
      const pcm = audio.getChannelData(0)
      const spans = []
      for (const [id, station, t, seconds, when] of [
        ['lido', -12, 3, 7, 0],
        ['caldera', 775, 14, 8, 8],
        ['nami', 2525, 38, 8, 17]
      ]) {
        const track = TRACKS[id],
          s = { v: 61, x: 0 }
        const prior = started
        for (let i = 0; i < seconds * 60; i++) {
          const age = i / 60
          const race = { time: t - 3 + age, gridTicks: 0 }
          s.s = station + age * s.v
          render(s, race, when + age, !i, track, track.sample(s.s))
        }
        if (started !== prior + 1) throw Error(id + ' allocated ' + (started - prior) + ' passes')
        const first = Math.round(source.loopStart * rate),
          last = Math.round(source.loopEnd * rate)
        const seam = Math.abs(pcm[first] - pcm[last - 1])
        if (last - first !== rate * 6 || seam > 0.08) throw Error(id + ' click at loop seam ' + seam)
        spans.push({ id, rate, when, seconds, seam: +seam.toFixed(4) })
      }
      const focus = TRACKS.lido.sample(135, 0)
      const me = { s: 135, v: 75 }
      render(me, { time: 2.1 }, 25, true, TRACKS.lido, focus)
      render(me, { time: 2.4 }, 25.3, false, TRACKS.lido, focus)
      render(me, { time: 2.1 }, 25.4, false, TRACKS.lido, focus)
      render(me, { time: 2.5 }, 25.7, false, TRACKS.lido, focus, true)
      if (started !== 5) throw Error('Missing seek')
      const result = await ctx.startRendering()
      const left = result.getChannelData(0),
        right = result.getChannelData(1)
      for (const a of spans) {
        let L = 0,
          R = 0,
          peak = 0
        for (let i = a.when * rate; i < (a.when + a.seconds) * rate; i++) {
          L += left[i] ** 2
          R += right[i] ** 2
          peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]))
        }
        report.push({
          ...a,
          leftDB: +(10 * Math.log10(L / (a.seconds * rate))).toFixed(2),
          rightDB: +(10 * Math.log10(R / (a.seconds * rate))).toFixed(2),
          peak: +peak.toFixed(3)
        })
      }
      for (let i = 0; i < result.length; i++) {
        if (!Number.isFinite(left[i] + right[i])) throw Error('Invalid output')
        if (i >= 26 * rate && (left[i] || right[i])) throw Error('Reduced motion flyby')
      }
    }
    return report
  })
  console.table(readings)
  for (const { id, leftDB, rightDB, peak } of readings) {
    assert(peak > 0.01 && peak < 0.65)
    if (id === 'lido') assert(leftDB > rightDB + 2)
    if (id === 'nami') assert(leftDB < rightDB - 2)
  }
} finally {
  await browser?.close()
  server.close()
}
