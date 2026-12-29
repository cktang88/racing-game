// Measure synchronous work between yields, independent of GPU throughput.
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

const server = previewServer()
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage()
  // Label yields in the harness only. The page builds unmodified Three.js objects.
  await page.route('**/client/stage.js', async route => {
    const response = await route.fetch()
    const source = (await response.text())
      .replace(/yield\* (\w+)\(/g, 'yield* (window.phase="$1", $1)(')
      .replace(/^( +)yield$/gm, '$1yield\n$1window.phase="stage"')
    await route.fulfill({ response, body: source })
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  const ids = process.argv.slice(2)
  for (const id of ids.length ? ids : ['vale', 'delta', 'spire', 'nami', 'caldera', 'lido']) {
    console.log(
      JSON.stringify(
        await page.evaluate(async id => {
          const { createStage } = await import('/client/stage.js')
          const { TRACKS } = await import('/shared/track.js')
          const T = await import('three')
          if (!window.stage) {
            window.scene = new T.Scene()
            window.stage = createStage(scene, new T.HemisphereLight(), new T.DirectionalLight(), false)
          }
          window.phase = 'stage'
          const start = performance.now()
          const steps = stage.build(TRACKS[id])
          const times = []
          let t = start
          for (let i = 0; ; i++) {
            const start = performance.now()
            const { done } = steps.next()
            const now = performance.now()
            times.push({ i, phase: window.phase, ms: Math.round((now - start) * 10) / 10 })
            if (done) break
            if (now - t >= 6) {
              await scheduler.yield()
              t = performance.now()
            }
          }
          const sorted = times.slice().sort((a, b) => b.ms - a.ms)
          return {
            id,
            steps: times.length,
            elapsed: Math.round(performance.now() - start),
            cpu: Math.round(times.reduce((a, b) => a + b.ms, 0)),
            over16: times.filter(x => x.ms > 16).length,
            over50: times.filter(x => x.ms > 50).length,
            worst: sorted.slice(0, 6)
          }
        }, id)
      )
    )
  }
} finally {
  await browser?.close()
  server.close()
}
