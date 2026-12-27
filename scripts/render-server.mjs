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
export function previewServer() {
  return createServer((req, res) => {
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
