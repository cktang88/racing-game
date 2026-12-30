// Render the tyre bus alone. Compare the same motion and noise on every
// road without an actual sound device, engine, score or network involved.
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
    const { courseKit } = await import('/client/course-kit.js')
    const { roadVoice } = await import('/client/road-audio.js')
    const { buildLayers } = await import('/client/soundstage.js')
    const { roadProfile, tyreProfiles } = await import('/client/deck-audio.js')
    const { roadSections } = await import('/client/ribbons.js')
    const { splitStreets } = await import('/client/districts.js')
    const stations = new Map()
    for (const track of Object.values(TRACKS)) {
      for (const { surface, route, start, end } of splitStreets(track, roadSections(track))) {
        const pose = { track: track.id, s: (start + end) / 2, route }
        if (!tyreProfiles[surface] || roadProfile(track, pose) !== tyreProfiles[surface])
          throw Error('Missing ' + surface)
        if (!stations.has(surface)) stations.set(surface, pose)
      }
    }
    const rate = 48000
    async function render(pose, v, chassis = 'street', air = 0) {
      const me = { v, chassis, air, x: 0, vx: 0, ...pose }
      const ctx = new OfflineAudioContext(2, rate * 2, rate)
      let seed = 179
      const noise = ctx.createBuffer(1, rate * 2, rate)
      const pcm = noise.getChannelData(0)
      for (let i = 0; i < pcm.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        pcm[i] = seed / 2147483648 - 1
      }
      const road = roadVoice(ctx, ctx.destination, buildLayers(ctx, noise), noise)
      for (let i = 0; i < 120; i++) road(me, i / 60, i === 0, TRACKS[me.track])
      const data = await ctx.startRendering()
      return [data.getChannelData(0), data.getChannelData(1)]
    }
    const results = []
    const db = x => Math.round(200 * Math.log10(Math.max(1e-8, x))) / 10
    const measure = (frames, other) => {
      let sum = 0,
        peak = 0,
        n = 0
      for (let k = 0; k < 2; k++)
        for (let i = rate / 5; i < frames[k].length; i++) {
          const x = frames[k][i] - (other ? other[k][i] : 0)
          sum += x * x
          n++
          peak = Math.max(peak, Math.abs(x))
        }
      return { level: db(Math.sqrt(sum / n)), peak: db(peak) }
    }
    for (const [name, pose] of stations) {
      // Via starts on arena sand and Bellfort on plaza stone. Use the
      // matching dry-road kit's actual asphalt for a valid reference.
      const start = { track: courseKit(pose.track), s: 0, route: 0 }
      if (roadProfile(TRACKS[start.track], start) !== tyreProfiles.asphalt)
        throw Error('Missing asphalt reference for ' + pose.track)
      const dry = await render(start, 54)
      const drive = await render(pose, 54)
      const hover = measure(await render(pose, 54, 'hover'), await render(start, 54, 'hover'))
      const flight = measure(await render(pose, 54, 'street', 1), await render(start, 54, 'street', 1))
      results.push({
        name,
        ...measure(drive),
        change: measure(drive, dry).level,
        hover: hover.peak,
        air: flight.peak,
        slow: measure(await render(pose, 24)).level,
        fast: measure(await render(pose, 77)).peak
      })
    }
    return results
  })
  console.table(readings)
  assert.ok(readings.length >= 11)
  for (const { name, level, peak, fast, slow, hover, air, change } of readings) {
    assert.ok(level > -40 && level < -25 && level > slow + 3, name + ' has no dynamic range')
    assert.ok(peak < -6 && fast < -3, name + ' has little headroom for cues')
    assert.ok(hover < -100 && air < -100, name + ' contains tyre sound without contact')
    if (name !== 'asphalt') assert.ok(change > -46, name + ' sounds like asphalt')
  }
} finally {
  await browser?.close()
  server.close()
}
