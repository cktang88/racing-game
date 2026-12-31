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
  const { readings, slides } = await page.evaluate(async () => {
    const { TRACKS } = await import('/shared/track.js')
    const { roadVoice } = await import('/client/road-audio.js')
    const { buildLayers } = await import('/client/soundstage.js')
    const { effectBank } = await import('/client/effect-bank.js')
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
    async function render(pose, v, chassis = 'street', air = 0, silent) {
      const me = { v, chassis, air, x: 0, vx: 0, ...pose }
      const ctx = new OfflineAudioContext(2, rate * 2, rate)
      let seed = 179
      const noise = ctx.createBuffer(1, rate * 2, rate)
      const pcm = noise.getChannelData(0)
      for (let i = 0; i < pcm.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        pcm[i] = seed / 2147483648 - 1
      }
      const bank = effectBank(ctx, noise)
      const clips = {
        ...bank,
        loop(kind, offset) {
          const loop = bank.loop(kind, offset)
          if (kind === silent) loop.connect = node => node
          return loop
        }
      }
      const road = roadVoice(ctx, ctx.destination, buildLayers(ctx, noise), noise, clips)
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
    // Only Lido and Nami still have paved grids. Reuse their dry and
    // rainy controls so the difference is the tyre contact in each run.
    const controls = {}
    for (const track of ['lido', 'nami']) {
      const start = { track, s: 0, route: 0 }
      if (roadProfile(TRACKS[track], start) !== tyreProfiles.asphalt)
        throw Error('Missing asphalt reference for ' + track)
      controls[track] = {
        drive: await render(start, 54),
        hover: await render(start, 54, 'hover'),
        flight: await render(start, 54, 'street', 1)
      }
    }
    for (const name of Object.keys(tyreProfiles)) {
      const pose = stations.get(name)
      if (!pose) throw Error('No station for ' + name)
      const control = controls[pose.track === 'nami' ? 'nami' : 'lido']
      const drive = await render(pose, 54)
      const hover = measure(await render(pose, 54, 'hover'), control.hover)
      const flight = measure(await render(pose, 54, 'street', 1), control.flight)
      results.push({
        name,
        ...measure(drive),
        stones: measure(drive, await render(pose, 54, 'street', 0, 'gravel')).level,
        change: measure(drive, control.drive).level,
        hover: hover.peak,
        air: flight.peak,
        slow: measure(await render(pose, 24)).level,
        fast: measure(await render(pose, 77)).peak
      })
    }
    // Subtract a straight run at the same speed and position. Otherwise
    // rolling noise alone could disguise identical tyre squeal on sand.
    async function drift(pose) {
      const a = await render({ ...pose, drifting: true }, 48)
      const b = await render(pose, 48)
      for (let c = 0; c < 2; c++) for (let i = 0; i < a[c].length; i++) a[c][i] -= b[c][i]
      return a
    }
    const paved = await drift({ track: 'lido', s: 30 })
    const slides = []
    for (const name of ['beach', 'arena', 'forest', 'gravel', 'shale', 'hardpan', 'cinder', 'saltpan']) {
      const slip = await drift(stations.get(name))
      slides.push({ name, ...measure(slip), change: measure(slip, paved).level })
    }
    const sand = await drift({ track: 'caldera', s: 172, x: -0.6, muddy: true })
    slides.push({ name: 'sand', ...measure(sand), change: measure(sand, paved).level })
    const mud = await drift({ track: 'lido', s: 234, x: 3.8, muddy: true })
    slides.push({ name: 'mud', ...measure(mud), change: measure(mud, sand).level })
    for (const [name, track, s, x] of [
      ['ash', 'caldera', 2643, -4.4],
      ['scree', 'spire', 2036, -3.2]
    ]) {
      const slip = await drift({ track, s, x, muddy: true })
      slides.push({ name, ...measure(slip), change: measure(slip, sand).level })
    }
    return { readings: results, slides }
  })
  console.table(readings)
  console.table(slides)
  for (const { name, level, peak, change } of slides) {
    assert.ok(level > -45 && peak < -3, name + ' slide is silent or clipping')
    assert.ok(change > -50, name + ' slide matches its reference')
  }
  // Loose roads cover whole circuits. Straight driving there must not
  // crackle on top of the ordinary tyre and wind noise.
  for (const { name, stones } of readings) assert.ok(stones < -46, name + ' rolls with a constant crackle')
  for (const { name, level, peak, fast, slow, hover, air, change } of readings) {
    assert.ok(level > -40 && level < -25 && level > slow + 3, name + ' has no dynamic range')
    assert.ok(peak < -6 && fast < -3, name + ' has little headroom for cues')
    assert.ok(hover < -100 && air < -100, name + ' contains tyre sound without contact')
    if (name !== 'asphalt') assert.ok(change > -58, name + ' sounds like asphalt')
  }
} finally {
  await browser?.close()
  server.close()
}
