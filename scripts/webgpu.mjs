// Exercise all lighting tiers in a deterministic, single-frame render harness.
import { buildParts, raceBuilds } from '../client/race-builds.js'
import { palettes } from '../client/livery-palettes.js'
import { albumCars, photoParts } from './garage-photos.mjs'
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const html = (await readFile('index.html', 'utf8')).replace('/client/main.js', '/scripts/render.js')
const directory = 'artifacts/gpu'
await mkdir(directory, { recursive: true })
const server = await createServer({
  cacheDir: directory + '/cache',
  plugins: [
    {
      name: 'render-sample',
      configureServer(vite) {
        vite.middlewares.use('/sample.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(html)
        })
      }
    }
  ],
  server: { host: '127.0.0.1', port: 3793, hmr: false },
  optimizeDeps: {
    include: [
      'three',
      'three/webgpu',
      'three/tsl',
      'three/addons/geometries/RoundedBoxGeometry.js',
      ...['SSGI', 'GTAO', 'SSR', 'Godrays'].map(n => 'three/addons/tsl/display/' + n + 'Node.js')
    ]
  }
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: [
      '--enable-unsafe-webgpu',
      '--enable-unsafe-swiftshader',
      '--use-angle=swiftshader',
      '--enable-features=Vulkan',
      '--use-vulkan=swiftshader',
      '--disable-vulkan-surface'
    ]
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 768 } })
  const errors = []
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 800))
  })
  page.on('pageerror', e => {
    errors.push(e.message)
    console.log(e.message)
  })
  const fallback = process.env.AO === '1'
  const circuit = process.env.CIRCUIT ?? 'lido'
  const url =
    server.resolvedUrls.local[0] +
    'sample.html?gpu=1&circuit=' +
    encodeURIComponent(circuit) +
    (fallback ? '&ao=1' : '')
  await page.goto(url)
  await page.waitForFunction(() => window.renderSample !== undefined, null, { timeout: 60000 })
  for (const [n, q, name] of [
    [0, 0.6, 'direct'],
    [0, 1, 'home'],
    [65, 1, 'pack'],
    [68, 1, 'boost'],
    [40, 0.81, 'approach'],
    [440, 1, 'jump'],
    [60, 1, 'full'],
    [1, 1, 'ultra'],
    [4, 0.6, 'low'],
    [1, 1, 'restart']
  ]) {
    if (name === 'low') await page.setViewportSize({ width: 390, height: 844 })
    const sample = await page.evaluate(args => window.renderSample(...args), [n, q, name])
    console.log(name, sample)
    assert.ok(Number.isInteger(sample.calls) && sample.calls > 0, name + ' submitted no draws')
    assert.ok(sample.triangles > 0, name + ' submitted no triangles')
    if (name === 'jump') assert.ok(sample.height > 2.5, 'the car must be airborne in the jump sample')
    await page.waitForTimeout(500)
    await page.screenshot({
      path:
        directory + '/' + (circuit === 'lido' ? '' : circuit + '-') + (fallback ? 'ao-' : '') + name + '.png'
    })
    assert.deepEqual(errors, [])
  }
  await page.setViewportSize({ width: 900, height: 540 })
  const { large, small, repeats } = await page.evaluate(() => window.photographBuild())
  console.log('Unframed PNG, saved miniature, idle submissions', large, small, repeats)
  assert.ok(
    large.bright > 100 && large.black > 350 && large.coloured > 200 && large.clear < 10 && large.red > 100
  )
  assert.ok(small.opaque > 1000 && small.clear > 1200 && small.red > 60)
  assert.equal(repeats, 0)
  assert.deepEqual(errors, [])
  await page.screenshot({ path: directory + '/' + circuit + '-garage.png' })
  const warm = await page.evaluate(() => window.inkSample('#f88855'))
  await page.screenshot({ path: directory + '/' + circuit + '-tide.png' })
  await page.evaluate(() => window.inkSample('#ff7755', true))
  const cool = await page.evaluate(() => window.inkSample('#15f3ef'))
  await page.screenshot({ path: directory + '/' + circuit + '-azure.png' })
  console.log('Custom inks', warm, cool)
  assert.ok(warm.warm > cool.warm + 60 && cool.cool > warm.cool + 60)
  assert.deepEqual(errors, [])
  await page.evaluate(() => window.renderSample(1, 1, 'restart'))
  assert.deepEqual(errors, [])
  await page.setViewportSize({ width: 1280, height: 720 })
  // Compare one race view per livery with its matching garage photo,
  // or check every race preset, including the unwrapped cars.
  let kits
  if (process.env.BUILDS === 'album') {
    kits = Object.entries(albumCars).map(([name, photo]) => [name, photoParts(photo)])
    const painted = kits.map(([, parts]) => parts.livery)
    assert.deepEqual(painted.sort(), Object.keys(palettes).sort())
  } else {
    const ids =
      process.env.BUILDS === 'all'
        ? Object.keys(raceBuilds)
        : ['strip', 'groupa', 'stint', 'concept', 'formula', 'track', 'sport', 'wagon']
    kits = ids.map(id => [id, buildParts(raceBuilds[id])])
  }
  for (const [id, parts] of kits) {
    const sample = await page.evaluate(parts => window.raceBuildSample(parts), parts)
    assert.equal(sample.model, parts.model)
    assert.equal(sample.chassis, parts.chassis)
    assert.equal(sample.livery, parts.livery)
    assert.ok(sample.calls > 0 && sample.triangles > 0)
    console.log('Chase view', id, sample.calls, 'draws', sample.triangles, 'triangles')
    await page.screenshot({ path: directory + '/' + circuit + '-' + id + '.png' })
    assert.deepEqual(errors, [])
  }
} finally {
  await browser?.close()
  await server.close()
}
