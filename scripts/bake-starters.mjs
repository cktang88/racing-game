// A single early request carries a small version of each circuit map.
// Generate from the exact material scans, including cutout silhouettes.
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { tilesFor, scanPath } from '../client/districts.js'
import { streetPaintPath } from '../client/street-paint.js'
import { railPath } from '../client/barriers.js'
import { previewServer } from './render-server.mjs'

const server = previewServer()
await new Promise(ok => server.listen(0, '127.0.0.1', ok))
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:' + server.address().port)
  await mkdir('public/first', { recursive: true })
  for (const id of ['lido', 'caldera', 'nami']) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
    const wet = id === 'nami'
    const loose = id === 'lido' ? 'mud' : 'sand'
    const paths = wet
      ? ['/nami.webp', '/light/nami-sky.webp', '/light/east-quay.webp']
      : (await readdir('public/' + id)).filter(f => f.endsWith('.webp')).map(f => '/' + id + '/' + f)
    if (id === 'caldera') paths.push('/caldera.webp', '/light/caldera-sky.webp')
    paths.push('/road/' + id + '-wear.webp')
    if (id !== 'caldera') paths.push(streetPaintPath(id))
    if (!wet) paths.push('/road/timber.webp', '/road/timber-n.webp')
    if (id === 'lido') {
      paths.push('/spire/redwood.webp', streetPaintPath('delta'), '/road/vale-wear.webp', '/road/delta-wear.webp')
      for (const folder of ['vale', 'rome'])
        for (const file of await readdir('public/' + folder))
          if (file.endsWith('.webp')) paths.push('/' + folder + '/' + file)
      for (const component of ['diff', 'orm', 'normal']) paths.push(railPath('vale', component))
    }
    if (id === 'caldera')
      paths.push('/spire/firs.webp', '/spire/duff.webp', '/spire/duff-n.webp', '/spire/fern.webp',
        '/road/spire-wear.webp', '/spire/sunset.webp', '/light/spire-sky.webp')
    if (wet) paths.push('/road/arm.webp', '/road/diff.webp', '/road/nor_gl.webp')
    else
      for (const file of await readdir('public/road')) {
        if ((id === 'lido' && file.startsWith('aggregate')) || file.startsWith(loose + '-')) paths.push('/road/' + file)
      }
    // The Caldera and Spire verges reuse rock from the terrain kit.
    if (id !== 'caldera')
      for (const component of ['diff', 'orm', 'normal']) paths.push(railPath(id, component))
    for (const tile of new Set([
      ...tilesFor(id),
      ...(id === 'caldera' ? tilesFor('spire') : []),
      ...(id === 'lido' ? [...tilesFor('delta'), ...tilesFor('vale')] : [])
    ]))
      for (const part of ['diff', 'orm', 'normal']) paths.push(scanPath(tile, part))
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
              : /villaggio|groves|firs|scrub|canopy/.test(url)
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
      { paths: paths.sort(), id }
    )
    const text = JSON.stringify(maps) + '\n'
    console.log(id, paths.length, text.length)
    assert.ok(text.length < 300000)
    await writeFile('public/first/' + id + '.json', text)
  }
} finally {
  await browser?.close()
  server.close()
}
