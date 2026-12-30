// Hold every full-size circuit scan until the first frame can draw, then
// break a building request. No test-only hooks are needed in the renderer.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { courseProbe } from '../client/course-kit.js'
import { TRACKS } from '../shared/track.js'
import { chromium } from 'playwright-core'
import { previewServer } from './render-server.mjs'

const server = previewServer()
const software = process.argv.includes('--software')
let browser
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  for (const id of Object.keys(TRACKS)) {
    const bundle = JSON.parse(await readFile('public/first/' + id + '.json', 'utf8'))
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    let release
    const gate = new Promise(done => (release = done))
    const filename = '/lido/villaggio.webp'
    const atlas = courseProbe(id)
    const lostProbe = software && id === 'vale'
    await page.route(
      url => /\.(webp|jpg|png)$/.test(url.pathname),
      async route => {
        await gate
        const url = route.request().url()
        if (url.endsWith(filename) || (lostProbe && url.endsWith(atlas))) await route.abort()
        else await route.continue()
      }
    )
    try {
      await page.goto('http://127.0.0.1:' + server.address().port)
      const preview = await page.evaluate(async ({ id, software }) => {
        const T = await import('three')
        const { createStage } = await import('/client/stage.js')
        const { trackFor } = await import('/shared/track.js')
        const maps = []
        const load = T.TextureLoader.prototype.load
        T.TextureLoader.prototype.load = function (url, ...rest) {
          const map = load.call(this, url, ...rest)
          maps.push([map, url])
          return map
        }
        const scene = new T.Scene()
        const stage = createStage(scene, new T.HemisphereLight(), new T.DirectionalLight(), software)
        stage.graphics('speed')
        window.finished = false
        T.DefaultLoadingManager.onLoad = () => (window.finished = true)
        stage.select(trackFor(id))
        const group = scene.children.find(obj => obj.courseStream)
        const required = [...new Set(group.courseStream.pendingUrls)].sort()
        const used = new Set([group.environment, group.horizon])
        group.traverse(o => {
          for (const m of [o.material].flat()) {
            if (!m) continue
            for (const t of Object.values(m)) if (t?.isTexture) used.add(t)
            for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) used.add(u.value)
          }
        })
        if (group.compactSky) maps.push([group.horizon, 'compact sky'])
        const environment = group.environment
        let discarded = 0
        group.horizon?.addEventListener('dispose', () => discarded++)
        window.maximum = () => stage.graphics('ultra')
        const visible = maps.filter(([map]) => used.has(map))
        let probe
        window.summary = () => ({
          probe: group.probe?.version ?? 0,
          bound: !!probe && group.probe === probe && scene.environment === probe,
          count: visible.length,
          required,
          missing: [...group.courseStream.pendingUrls],
          sky: group.horizon?.image?.naturalWidth,
          environment: group.environment === environment,
          discarded,
          empty: visible.filter(([t]) => !t.image?.naturalWidth).map(([, url]) => url),
          previews: visible.filter(([t]) => t.image?.src.startsWith('data:')).map(([, url]) => url),
          revision: stage.revision
        })
        while (stage.pending) await new Promise(r => setTimeout(r, 10))
        probe = group.probe
        return window.summary()
      }, { id, software })
      const urls = Object.keys(bundle)
      if (atlas) {
        assert.ok(bundle[atlas])
        urls.splice(urls.indexOf(atlas), 1)
      }
      if (software && atlas) {
        assert.equal(preview.probe, 1)
        assert.ok(preview.bound, id + ' must light the scene before the lossless atlas arrives')
      } else assert.equal(preview.probe, 0)
      if (software) assert.ok(preview.required.every(url => urls.includes(url)))
      else assert.deepEqual(preview.required, urls.sort(), id + ' starter must match the course')
      assert.deepEqual(preview.missing, [], id + ' should start before the fallback deadline')
      assert.ok(preview.count > 3)
      assert.deepEqual(preview.empty, [])
      assert.equal(preview.previews.length, preview.count)
      release()
      await page.waitForFunction(() => window.finished, null, { timeout: 10000 })
      if (software && atlas && !lostProbe) await page.waitForFunction(() => window.summary().probe === 2)
      const full = await page.evaluate(() => window.summary())
      if (software && atlas) {
        assert.ok(full.bound, id + ' must keep the same lighting texture')
        assert.equal(full.probe, lostProbe ? 1 : 2)
      }
      assert.deepEqual(full.empty, [])
      assert.deepEqual([...new Set(full.previews)], id === 'lido' ? [filename] : [])
      assert.ok(full.revision > preview.revision)
      assert.equal(full.sky, 2048)
      await page.evaluate(() => window.maximum())
      await page.waitForFunction(() => window.summary().sky === 4096, null, { timeout: 10000 })
      const large = await page.evaluate(() => window.summary())
      assert.ok(large.revision > full.revision)
      assert.equal(large.discarded, full.discarded + 1)
      assert.equal(large.environment, true)
      assert.deepEqual(errors, [])
      console.log(id, preview.count, 'ready before full downloads,', full.previews.length, 'fallbacks after')
    } finally {
      release()
      await page.close()
    }
  }
} finally {
  await browser?.close()
  server.close()
}
