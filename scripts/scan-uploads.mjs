// Run from either checkout: node scripts/scan-uploads.mjs spire caldera
// Upload only material and uniform views that received a starter image.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { courseKit } from '../client/course-kit.js'
import { TRACKS } from '../shared/track.js'
import { previewServer } from './render-server.mjs'

const server = previewServer()
async function measure(browser, id) {
  assert.ok(Object.hasOwn(TRACKS, id), 'Unknown course ' + id)
  const bundle = JSON.parse(await readFile('public/first/' + courseKit(id) + '.json', 'utf8'))
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const gate = Promise.withResolvers()
  try {
    // Let scans without bundled pixels load normally. Holding those too
    // would force the game's timeout before every view could be ready.
    await page.route(
      url => Object.hasOwn(bundle, url.pathname) || url.pathname.endsWith('-horizon.webp'),
      async route => {
        await gate.promise
        await route.continue()
      }
    )
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.evaluate(async id => {
      const T = await import('three')
      const { createStage } = await import('/client/stage.js')
      const { trackFor } = await import('/shared/track.js')
      const renderer = new T.WebGLRenderer()
      const gl = renderer.getContext()
      const scene = new T.Scene()
      const stage = createStage(scene, new T.HemisphereLight(), new T.DirectionalLight(), false)
      stage.graphics('speed')
      T.DefaultLoadingManager.onLoad = () => (window.fullReady = true)
      stage.select(trackFor(id))
      window.previewReady = () => stage.fraction === 1

      const observed = new Set()
      scene.children.find(o => o.courseStream).traverse(object => {
        for (const mat of [object.material].flat()) {
          if (!mat) continue
          for (const t of Object.values(mat)) if (t?.isTexture) observed.add(t)
          for (const u of Object.values(mat.uniforms ?? {})) if (u?.value?.isTexture) observed.add(u.value)
        }
      })
      const starter = t => t.image?.naturalWidth && t.image.src.startsWith('data:image/webp')
      const store = gl.texStorage2D.bind(gl)
      let maps
      window.upload = () => {
        maps ??= [...observed].filter(starter)
        const formats = { RGBA8: 0, SRGB8_ALPHA8: 0 }
        let bytes = 0
        // Count real allocations. The byte estimate covers the specified
        // mip levels, excluding driver overhead, row padding and staging.
        gl.texStorage2D = (target, levels, format, w, h) => {
          if (target !== gl.TEXTURE_2D || (format !== gl.RGBA8 && format !== gl.SRGB8_ALPHA8))
            throw new Error('Unexpected texture storage ' + [target, format])
          formats[format === gl.RGBA8 ? 'RGBA8' : 'SRGB8_ALPHA8']++
          for (let i = 0; i < levels; i++) bytes += 4 * Math.max(w >> i, 1) * Math.max(h >> i, 1)
          store(target, levels, format, w, h)
        }
        for (const map of maps) {
          if (!map.image?.naturalWidth) throw new Error('Missing image after upgrade')
          renderer.initTexture(map)
        }
        gl.texStorage2D = store
        gl.finish()
        return {
          views: maps.length,
          starters: maps.filter(starter).length,
          sources: new Set(maps.map(t => t.source)).size,
          allocations: formats.RGBA8 + formats.SRGB8_ALPHA8,
          formats,
          bytes,
          textures: renderer.info.memory.textures,
          error: gl.getError()
        }
      }
      window.switchCourse = () => {
        stage.select(trackFor(id === 'nami' ? 'lido' : 'nami'))
        gl.finish()
        const result = { textures: renderer.info.memory.textures, error: gl.getError() }
        renderer.dispose()
        return result
      }
    }, id)
    const wait = { timeout: 120000, polling: 50 }
    await page.waitForFunction(() => window.previewReady(), null, wait)
    const preview = await page.evaluate(() => window.upload())
    gate.resolve()
    await page.waitForFunction(() => window.fullReady, null, wait)
    const full = await page.evaluate(() => window.upload())
    await page.unrouteAll({ behavior: 'wait' })
    const released = await page.evaluate(() => window.switchCourse())
    console.log(JSON.stringify({ id, preview, full, released, errors }))
    assert.ok(preview.views > 5)
    assert.equal(preview.starters, preview.views)
    assert.equal(full.views, preview.views)
    assert.equal(full.starters, 0)
    for (const pass of [preview, full]) {
      assert.equal(pass.error, 0)
      assert.equal(pass.textures, pass.allocations)
      assert.ok(pass.sources <= pass.allocations && pass.allocations <= pass.views)
    }
    assert.deepEqual(released, { textures: 0, error: 0 })
    assert.deepEqual(errors, [])
  } finally {
    gate.resolve()
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.close()
  }
}

let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
  })
  const ids = process.argv.slice(2)
  for (const id of ids.length ? ids : ['spire']) await measure(browser, id)
} finally {
  await browser?.close()
  server.close()
}
