// RACE_URL=http://127.0.0.1:3874 node scripts/responsive.mjs
// Exercise a cold tab against an already running game server. Timings in ms.
import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
  const client = await page.context().newCDPSession(page)
  page.on('pageerror', error => console.error(error))
  await page.addInitScript(() => {
    const data = (window.probe = { ready: null, clickHandlers: [], tasks: [], frames: [], inputs: [] })
    const watch = new MutationObserver(() => {
      if (!document.querySelector('#loading')?.hidden) return
      data.ready = performance.now()
      watch.disconnect()
    })
    watch.observe(document, { subtree: true, attributes: true, attributeFilter: ['hidden'] })
    function observe(type, callback) {
      new PerformanceObserver(batch => batch.getEntries().forEach(callback)).observe({
        type,
        buffered: true,
        durationThreshold: 16
      })
    }
    observe('longtask', entry => data.tasks.push([entry.startTime, entry.duration]))
    observe('long-animation-frame', entry =>
      data.frames.push([
        entry.startTime,
        entry.duration,
        ...[...entry.scripts]
          .sort((a, b) => b.duration - a.duration)
          .slice(0, 2)
          .map(s => [s.sourceURL.split('/').pop(), s.sourceFunctionName, s.duration])
      ])
    )
    window.addEventListener(
      'click',
      event => {
        const button = event.target.closest('button')
        const action = button?.dataset.bay || button?.dataset.act
        const start = performance.now()
        // A later task includes work done by all click listeners. This is an
        // upper bound on dispatch time, not a measurement of screen refresh.
        setTimeout(
          () =>
            data.clickHandlers.push({
              action,
              delay: Math.round(start - event.timeStamp),
              untilNextTask: Math.round(performance.now() - start)
            }),
          0
        )
      },
      true
    )
    window.addEventListener(
      'keydown',
      e => {
        if (e.code === 'ShiftLeft') data.inputs.push([e.timeStamp, performance.now() - e.timeStamp])
      },
      true
    )
  })
  await page.goto((process.env.RACE_URL || 'http://127.0.0.1:3000') + '/?gpu=0', {
    waitUntil: 'domcontentloaded'
  })
  await page.waitForFunction(() => window.probe.ready != null)
  // Independent heartbeat. A blocked main thread can also stall locator resolution
  // so issue keyboard input on a wall clock without waiting for each event's ack.
  const heartbeat = setInterval(() => {
    for (const type of ['rawKeyDown', 'keyUp'])
      client
        .send('Input.dispatchKeyEvent', { type, code: 'ShiftLeft', key: 'Shift', windowsVirtualKeyCode: 16 })
        .catch(() => {})
  }, 150)
  const locatorMs = []
  try {
    await page.waitForTimeout(Number(process.env.HOME_MS ?? 1350))
    for (const key of ['garage', 'parts-model', 'pick-model-volt', 'pick-model-flow', 'pick-model-estate']) {
      const element = page.locator(key === 'garage' ? '[data-act=garage]' : '[data-bay="' + key + '"]')
      const start = performance.now()
      if (process.env.DEBUG_UI) console.error(key, new Date().toISOString())
      await element.click({ force: true })
      locatorMs.push([key, Math.round(performance.now() - start)])
      await page.waitForTimeout(300)
    }
    await page.waitForTimeout(1000)
  } finally {
    clearInterval(heartbeat)
  }
  const data = await page.evaluate(() => window.probe)
  if (data.clickHandlers.map(e => e.action).join() !== locatorMs.map(e => e[0]).join())
    throw new Error('An interaction missed its intended target. ' + JSON.stringify(data.clickHandlers))
  if (!data.inputs.length) throw new Error('No keyboard samples')
  function summarize(tasks) {
    const values = tasks.map(t => Math.round(t[1])).sort((a, b) => a - b)
    return {
      n: values.length,
      p50: values[Math.floor(values.length / 2)],
      p95: values[Math.floor(values.length * 0.95)],
      max: values.at(-1)
    }
  }
  const relative = ([start, duration, ...others]) => [
    Math.round(start - data.ready),
    Math.round(duration),
    ...others
  ]
  const worst = rows =>
    rows
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(relative)
  console.log(
    JSON.stringify({
      menuReady: Math.round(data.ready),
      locatorMs,
      keyDelay: summarize(data.inputs),
      worstInputs: worst(data.inputs),
      longTasks: summarize(data.tasks.filter(t => t[0] >= data.ready)),
      worstTasks: worst(data.tasks),
      slowFrames: worst(data.frames),
      clickHandlers: data.clickHandlers
    })
  )
} finally {
  await browser.close()
}
