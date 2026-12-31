// Measure real scene submissions and completion separately. Use the same
// machine, browser version, rendering path and viewport for a comparison.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { overdraw } from './overdraw.mjs'
import { previewServer } from './render-server.mjs'

const server = previewServer()
const samples = Number(process.env.FRAMES || 12)
assert(Number.isInteger(samples) && samples >= 3)
const software = process.env.NATIVE !== '1'
const quality = process.env.QUALITY || 'auto'
assert(['auto', 'speed', 'ultra'].includes(quality))
const output = process.env.SHOTS
if (output) await mkdir(output, { recursive: true })
// Exercise a low-core, non-software WebGL profile on a headless Linux host.
// The actual driver is reported below. This is never a hardware FPS result.
const profile = process.env.PROFILE || 'device'
assert(['device', 'four-core'].includes(profile))
const warm = Number(process.env.WARM || 4)
assert(Number.isInteger(warm) && warm > 0)
// PHONE=1 STATION=2540 FRAMES=24 node scripts/performance.mjs vale
const phone = process.env.PHONE === '1'
// Model a 1080p laptop display independently of the device hints. Adaptive
// on the four-core profile should start a 1280 × 720 race on this display.
const desktop = process.env.LAPTOP === '1' ? { width: 1920, height: 1080 } : { width: 1024, height: 614 }
const station = process.env.STATION == null ? null : Number(process.env.STATION)
assert(station == null || (Number.isFinite(station) && station >= 0))
const circuits = process.argv.length > 2 ? process.argv.slice(2) : ['lido', 'caldera', 'nami', 'spire', 'delta', 'vale']
function median(a) {
  const values = a.toSorted((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2
}
let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: software ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : []
  })
  const cdp = await browser.newBrowserCDPSession()
  async function cpu() {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo')
    return processInfo.reduce((t, p) => t + p.cpuTime, 0)
  }
  for (const id of circuits) {
    const errors = []
    const page = await browser.newPage(phone
      ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: desktop })
    if (profile === 'four-core') {
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
        Object.defineProperty(navigator, 'deviceMemory', { value: 4 })
      })
    }
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    const info = await page.evaluate(async ({ id, station, phone, profile, quality, warm }) => {
      if (phone) {
        const meta = document.createElement('meta')
        meta.name = 'viewport'
        meta.content = 'width=device-width,initial-scale=1'
        document.head.appendChild(meta)
      }
      const { createWorld } = await import('/client/world.js')
      const { createRace } = await import('/shared/sim.js')
      const driver = { name: 'Lido', id: 'id', track: id, model: 'pack', power: 'pack' }
      const race = createRace([driver], id)
      const canvas = document.getElementById('scene')
      const prototype = WebGL2RenderingContext.prototype
      const extension = prototype.getExtension
      if (profile === 'four-core') prototype.getExtension = function (name) {
        if (name === 'WEBGL_debug_renderer_info') return null
        return extension.call(this, name)
      }
      const world = createWorld(canvas, null)
      prototype.getExtension = extension
      world.configure({ quality, reducedMotion: false, camera: 'chase' })
      world.customize(driver)
      world.setup(race, 'id')
      const gl = canvas.getContext('webgl2')
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const pixel = new Uint8Array(4)
      const next = () => new Promise(resolve => requestAnimationFrame(resolve))
      const grid = station ?? (race.pickups[0].s - 20)
      window.sample = async (n, capture = false, start = 10) => {
        const frames = []
        for (let i = 0; i < n; i++) {
          await next()
          // The same tight field at the first set of pickups, moving a
          // metre per frame to exercise local light and suspension.
          for (const [j, c] of race.cars.entries()) {
            Object.assign(c, { s: grid + 8 * j + i, v: 60, boosting: j % 2 === 1 })
          }
          race.time = start + i / 60
          const t = performance.now()
          while (!world.render(1 / 60, race, race.cars[0])) await next()
          const submit = performance.now() - t
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          const { calls, triangles } = world.stats.render
          frames.push({ submit, complete: performance.now() - t, calls, triangles })
          if (capture && i === n - 1) window.lastFrame = canvas.toDataURL('image/png').split(',')[1]
        }
        return frames
      }
      // Give streamed textures the usual grid wait before the first driving frame.
      await window.sample(1, false, 0)
      await window.sample(warm, false, 10 - warm / 60)
      return {
        station: grid,
        viewport: [innerWidth, innerHeight],
        cars: race.cars.length,
        driver: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'masked',
        software: world.software,
        size: [canvas.width, canvas.height]
      }
    }, { id, station, phone, profile, quality, warm })
    if (profile === 'four-core') assert.equal(info.software, false)
    else if (software) assert(info.software, 'The software run must use a software driver')
    const c0 = await cpu()
    const frames = await page.evaluate(n => window.sample(n), samples)
    const cpuMs = (1000 * ((await cpu()) - c0)) / samples
    if (output) {
      const png = await page.evaluate(async () => {
        await window.sample(1, true)
        return window.lastFrame
      })
      await writeFile(output + '/' + id + '.png', Buffer.from(png, 'base64'))
    }
    let coverage
    if (process.env.OVERDRAW === '1') {
      const { png, ...stats } = await page.evaluate(overdraw, !!output)
      coverage = stats
      assert(coverage.calls.opaque > 0 && coverage.mean > 0)
      if (png) await writeFile(output + '/' + id + '-writes.png', Buffer.from(png, 'base64'))
    }
    assert.deepEqual(errors, [])
    assert(frames.every(f => f.calls > 0 && f.triangles > 0))
    const stat = key => Number(median(frames.map(f => f[key])).toFixed(2))
    console.log(
      JSON.stringify({
        circuit: id,
        profile,
        quality,
        warm,
        chromium: browser.version(),
        ...info,
        samples,
        submitMedianMs: stat('submit'),
        completeMedianMs: stat('complete'),
        completeP90Ms: +frames.map(f => f.complete).sort((a,b) => a-b)[Math.ceil(.9 * samples) - 1].toFixed(2),
        meanCpuMs: +cpuMs.toFixed(2),
        medianCalls: stat('calls'),
        medianTriangles: stat('triangles'),
        coverage
      })
    )
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
