import { createServer } from 'node:http'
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
// Workers do not inherit the HTML import map. Bundle this module once
// on demand, as in production, to exercise the real preparation path.
async function bundleRival() {
  const { build } = await import('vite')
  const out = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, minify: false, rolldownOptions: { input: 'client/rival-worker.js' } }
  })
  return out.output[0].code
}
export function previewServer() {
  let rival
  return createServer(async (req, res) => {
    if (req.url === '/client/rival-worker.js') {
      res.setHeader('Content-Type', 'text/javascript')
      rival ??= bundleRival()
      return res.end(await rival)
    }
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
}
