// A single early request carries a small version of each circuit map.
// Generate from the exact material scans, including cutout silhouettes.
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { TRACKS } from '../shared/track.js'
import { courseKit } from '../client/course-kit.js'
import { previewServer } from './render-server.mjs'

const server = previewServer()
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage()
  const out = process.env.OUT || 'public/first'
  await mkdir(out, { recursive: true })
  const ids = process.argv.slice(2)
  for (const id of ids.length ? ids : Object.keys(TRACKS)) {
    assert.ok(Object.hasOwn(TRACKS, id), 'Unknown circuit ' + id)
    await page.goto('http://127.0.0.1:' + server.address().port)
    // Let the actual builders choose the images. A full-detail build
    // includes the simpler material path. Canvas overlays already have
    // a base colour and never register for a starter. Nothing needs to
    // download before the builder hands back the pending URL list.
    const paths = await page.evaluate(async id => {
      const T = await import('three')
      const { createStage } = await import('/client/stage.js')
      const { trackFor } = await import('/shared/track.js')
      T.TextureLoader.prototype.load = () => new T.Texture()
      const scene = new T.Scene()
      const stage = createStage(scene, new T.HemisphereLight(), new T.DirectionalLight(), false)
      stage.select(trackFor(id))
      const group = scene.children.find(o => o.courseStream)
      return [...new Set(group.courseStream.pendingUrls)].sort()
    }, id)
    assert.ok(paths.length > 10, 'Missing scenery for ' + id)
    const maps = await page.evaluate(
      async ({ paths, id }) => {
        const maps = {}
        const tile = document.createElement('canvas')
        const ctx = tile.getContext('2d')
        for (const url of paths) {
          const image = new Image()
          image.src = url
          await image.decode()
          const sky = /sky|sunset|^\/(caldera|nami)\.webp/.test(url)
          const small = /basalt-|arena-|beach-|delta-paint|heritage-rail|road\/timber|rome\//.test(url) ||
            (id === 'lido' && /-orm\.webp$/.test(url))
          const limit = small
            ? 64
            : sky
              ? id === 'lido'
                ? 512
                : 576
              : /villaggio|groves|firs|scrub|canopy|circus|faces/.test(url)
                ? 256
                : /-wear/.test(url)
                  ? id === 'lido'
                    ? 640
                    : 768
                  : /-diffuse|east-quay/.test(url)
                    ? 160
                    : 96
          // The full-turn ranges need enough height for the alpha skyline.
          // The reflection probe has no visible sky detail on the starter.
          const probe = url === '/lido/sky-env.webp'
          const edge = probe || url.endsWith('/ranges.webp') ? 256 : limit
          const scale = Math.min(1, edge / Math.max(image.width, image.height))
          tile.width = Math.round(image.width * scale)
          tile.height = Math.round(image.height * scale)
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(image, 0, 0, tile.width, tile.height)
          maps[url] = tile.toDataURL('image/webp', id === 'lido' ? 0.7 : 0.78).split(',')[1]
        }
        return maps
      },
      { paths, id: courseKit(id) }
    )
    const text = JSON.stringify(maps) + '\n'
    console.log(id, paths.length, text.length)
    assert.ok(text.length < 300000)
    await writeFile(out + '/' + id + '.json', text)
  }
} finally {
  await browser?.close()
  server.close()
}
