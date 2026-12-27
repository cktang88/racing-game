// Run each real browser (including its workers) through its own loopback
// relay. Cut one transport without injecting any test controls into the app.
import { createServer, request } from 'node:http'
import { request as secureRequest } from 'node:https'
import { WebSocketServer, WebSocket } from 'ws'
import { readFrame } from '../shared/snapshot.js'

export async function relay(target, onPacket, onInput) {
  const origin = new URL(target)
  const protocol = origin.protocol === 'https:' ? secureRequest : request
  const endpoint = new URL('/race', origin)
  endpoint.protocol = origin.protocol === 'https:' ? 'wss:' : 'ws:'
  const server = createServer((req, res) => {
    const upstream = protocol(
      origin,
      { path: req.url, method: req.method, headers: req.headers },
      response => {
        res.writeHead(response.statusCode, response.headers)
        response.pipe(res)
      }
    )
    upstream.on('error', () => res.destroy())
    req.pipe(upstream)
  })
  const sockets = new WebSocketServer({ server, path: '/race' })
  let latest
  sockets.on('connection', client => {
    latest = client
    const upstream = new WebSocket(endpoint)
    const queue = []
    client.on('message', (data, binary) => {
      if (onInput) {
        const packet = JSON.parse(data)
        if (packet.type === 'input') onInput(packet)
      }
      if (upstream.readyState === 1) upstream.send(data, { binary })
      else if (upstream.readyState === 0) queue.push({ data, binary })
    })
    upstream.on('open', () => {
      for (const item of queue) upstream.send(item.data, { binary: item.binary })
      queue.length = 0
    })
    upstream.on('message', (data, binary) => {
      if (client.readyState !== 1) return
      onPacket(readFrame(JSON.parse(data)))
      client.send(data, { binary })
    })
    client.on('close', () => upstream.terminate())
    upstream.on('close', () => client.terminate())
    client.on('error', () => client.terminate())
    upstream.on('error', () => upstream.terminate())
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  return {
    url: 'http://127.0.0.1:' + server.address().port + origin.pathname + origin.search,
    disconnect() {
      latest.terminate()
    },
    close() {
      for (const socket of sockets.clients) socket.terminate()
      sockets.close()
      server.close()
      server.closeAllConnections()
    }
  }
}
