// Measure real scene submissions and completion separately. Use the same
// machine, browser version, rendering path and viewport for a comparison.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import sirv from 'sirv'

const routes = new Map(
  ['client', 'shared', 'node_modules/three', 'public'].map(root => [
    '/' + root + '/',
    sirv(root, { dev: true })
  ])
)
const imports = {
  three: '/node_modules/three/build/three.module.js',
  'three/addons/': '/node_modules/three/examples/jsm/'
}
const server = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    return res.end(`<!doctype html><link rel="icon" href="data:,"><script type="importmap">${JSON.stringify({ imports })}</script>
    <canvas id="scene"></canvas><div id="tags"></div>`)
  }
  for (const [prefix, serve] of routes) {
    if (req.url.startsWith(prefix)) {
      req.url = req.url.slice(prefix.length - 1)
      return serve(req, res)
    }
  }
  routes.get('/public/')(req, res)
})
const samples = Number(process.env.FRAMES || 12)
assert(Number.isInteger(samples) && samples >= 3)
const software = process.env.NATIVE !== '1'
const circuits = process.argv.length > 2 ? process.argv.slice(2) : ['lido', 'caldera', 'nami']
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
    const page = await browser.newPage({ viewport: { width: 1024, height: 614 } })
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    const info = await page.evaluate(async id => {
      const { createWorld } = await import('/client/world.js')
      const { createRace } = await import('/shared/sim.js')
      const driver = { name: 'Lido', id: 'id', track: id, model: 'pack', power: 'pack' }
      const race = createRace([driver], id)
      const canvas = document.getElementById('scene')
      const world = createWorld(canvas, null)
      world.customize(driver)
      world.setup(race, 'id')
      const gl = canvas.getContext('webgl2')
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const pixel = new Uint8Array(4)
      const next = () => new Promise(resolve => requestAnimationFrame(resolve))
      const grid = race.pickups[0].s - 20
      window.sample = async n => {
        const frames = []
        for (let i = 0; i < n; i++) {
          await next()
          // The same tight field at the first set of pickups, moving a
          // metre per frame to exercise local light and suspension.
          for (const [j, c] of race.cars.entries()) {
            Object.assign(c, { s: grid + 8 * j + i, v: 60, boosting: j % 2 === 1 })
          }
          const t = performance.now()
          while (!world.render(1 / 60, race, race.cars[0])) await next()
          const submit = performance.now() - t
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
          const { calls, triangles } = world.stats.render
          frames.push({ submit, complete: performance.now() - t, calls, triangles })
        }
        return frames
      }
      await window.sample(4)
      return {
        driver: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'masked',
        software: world.software,
        size: [canvas.width, canvas.height]
      }
    }, id)
    if (software) assert(info.software, 'The software run must use a software driver')
    const c0 = await cpu()
    const frames = await page.evaluate(n => window.sample(n), samples)
    const cpuMs = (1000 * ((await cpu()) - c0)) / samples
    assert.deepEqual(errors, [])
    assert(frames.every(f => f.calls > 0 && f.triangles > 0))
    const stat = key => Number(median(frames.map(f => f[key])).toFixed(2))
    console.log(
      JSON.stringify({
        circuit: id,
        chromium: browser.version(),
        ...info,
        samples,
        submitMedianMs: stat('submit'),
        completeMedianMs: stat('complete'),
        meanCpuMs: +cpuMs.toFixed(2),
        medianCalls: stat('calls'),
        medianTriangles: stat('triangles')
      })
    )
    await page.close()
  }
} finally {
  await browser?.close()
  server.close()
}
