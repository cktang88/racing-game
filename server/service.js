import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { connectRaces } from './rooms.js'
import { reply, securityHeaders, staticFiles } from './http.js'

const production = fileURLToPath(new URL('../dist/', import.meta.url))
const disconnect = ws => ws.close(1001, 'Server shutting down')

export async function createService({ dev = false, root = production, graceMs = 5000 } = {}) {
  const server = createServer({
    headersTimeout: 15000,
    requestTimeout: 30000,
    connectionsCheckingInterval: 5000
  })
  let vite, serve, stopping
  if (dev) {
    const { createServer: createVite } = await import('vite')
    vite = await createVite({ server: { middlewareMode: true, ws: { server } } })
  } else {
    serve = staticFiles(root)
  }
  server.on('request', (req, res) => {
    if (!dev) securityHeaders(req, res)
    if (stopping) {
      res.setHeader('Connection', 'close')
      return reply(res, 503)
    }
    const path = req.url.split('?', 1)[0]
    if (dev && path !== '/healthz') return vite.middlewares(req, res)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      return reply(res, 405)
    }
    if (path === '/healthz') return reply(res, 200, 'ok\n')
    if (path === '/race') {
      res.setHeader('Connection', 'Upgrade')
      res.setHeader('Upgrade', 'websocket')
      return reply(res, 426)
    }
    serve(req, res, path)
  })

  // Track raw sockets as well as game clients. A partial HTTP request or
  // a peer that ignores a close handshake must not stall a deployment.
  const sockets = new Set()
  const clients = new Set()
  server.on('connection', socket => {
    sockets.add(socket)
    socket.once('close', () => sockets.delete(socket))
  })
  connectRaces(server, {
    onSocket(ws) {
      clients.add(ws)
      ws.once('close', () => clients.delete(ws))
      if (stopping) disconnect(ws)
    }
  })
  // Vite owns an additional WebSocket endpoint during local development.
  if (!dev)
    server.on('upgrade', (req, socket) => {
      if (req.url === '/race') return
      socket.on('error', () => socket.destroy())
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
      socket.destroySoon()
    })

  function close() {
    if (stopping) return stopping
    const deadline = setTimeout(() => {
      for (const socket of sockets) socket.destroy()
    }, graceMs).unref()
    const closed = new Promise((resolve, reject) => {
      server.close(err => (err && err.code !== 'ERR_SERVER_NOT_RUNNING' ? reject(err) : resolve()))
    })
    stopping = Promise.all([closed, vite?.close()]).finally(() => clearTimeout(deadline))
    for (const ws of clients) disconnect(ws)
    return stopping
  }
  return { server, close }
}
