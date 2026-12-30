// Build a single playable HTML file. Reuse the production minifier,
// renderer, audio and race engine. No server, browser extensions or
// file-access flags are required to run it.
import { build } from 'vite'
import { readFile, mkdir, readdir, writeFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
import assert from 'node:assert/strict'
import config from '../vite.config.js'

const output = resolve('artifacts/portable')
const mime = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.json': 'application/json',
  '.bin': 'application/octet-stream'
}
const data = (type, bytes) => 'data:' + type + ';base64,' + Buffer.from(bytes).toString('base64')

// Let Vite inline complete worker modules, including any dependencies.
// A file URL cannot load a sibling worker in a normal browser session.
const workers = {
  name: 'portable-workers',
  enforce: 'pre',
  transform(source, id) {
    if (!id.endsWith('.js') || !id.includes('/client/') || !source.includes('new Worker(')) return
    const imports = []
    const body = source.replace(
      /new Worker\(new URL\('(.+?-worker\.js)', import\.meta\.url\), \{ type: 'module' \}\)/g,
      (_, file) => {
        // Embedded games use the document as the asset store, so they
        // always render locally. Skip this unreachable branch before Vite
        // emits the renderer's nested rival worker and WebGPU chunks.
        if (file === './render-worker.js') return 'null'
        const name = 'EmbeddedWorker' + imports.length
        imports.push(`import ${name} from '${file}?worker&inline'`)
        return `new ${name}()`
      }
    )
    assert.ok(!body.includes('new Worker('), 'Unexpected worker entry in ' + id)
    return imports.join('\n') + '\n' + body
  }
}
const bundle = await build({
  configFile: false,
  define: { ...config.define, __EMBEDDED__: 'true' },
  plugins: [workers],
  build: {
    ...config.build,
    write: false,
    modulePreload: false,
    copyPublicDir: false,
    assetsInlineLimit: 50000,
    chunkSizeWarningLimit: 3000,
    rolldownOptions: { input: 'index.html', output: { codeSplitting: false } }
  }
})
const files = new Map(bundle.output.map(f => [extname(f.fileName), f]))
assert.equal(bundle.output.length, 3, bundle.output.map(f => f.fileName).join(', '))
const js = files.get('.js')
assert.ok(js.isEntry && !js.imports.length && !js.dynamicImports.length)
const css = files.get('.css').source
assert.ok(!/url\(['"]?\//.test(css))
let html = files.get('.html').source
html = html.replace(/<script type="module"[^>]*><\/script>/, '').replace(/<link rel="stylesheet".+?>/, '')
for (const name of ['icon.svg', 'turbolido.svg', 'starting-grid.webp'])
  html = html.replace('"/' + name + '"', '"' + data(mime[extname(name)], await readFile('public/' + name)) + '"')
html = html.replace('</head>', () => '<style>' + css + '</style>\n</head>')
const inline = (code, mode = '') =>
  '<script' + mode + '>' + code.replace(/<\/script/gi, '<\\/script') + '</script>'
const blocks = []
for (const path of (await readdir('public', { recursive: true })).sort()) {
  const type = mime[extname(path)]
  if (!type || path === 'starting-grid.webp') continue
  const key = path.replaceAll('\\', '/')
  assert.match(key, /^[.a-zA-Z0-9_/-]+$/)
  const content = (await readFile('public/' + path)).toString('base64')
  blocks.push(
    `<script type="application/octet-stream" id="asset:/${key}" data-mime="${type}">${content}</script>`
  )
}
const bootstrap = await readFile('public/startup.js', 'utf8')
assert.ok(html.includes('<script src="/startup.js"></script>'))
html = html.replace('<script src="/startup.js"></script>', () =>
  [inline(bootstrap), ...blocks, inline(js.code, ' type="module"')].join('\n')
)
assert.ok(!html.includes('src="/assets/'))
await mkdir(output, { recursive: true })
await writeFile(output + '/Turbolido.html', html)
console.log('Turbolido.html', Buffer.byteLength(html), 'bytes,', blocks.length, 'embedded assets')
