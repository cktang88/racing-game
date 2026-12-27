import { createServer } from 'node:http'
import sirv from 'sirv'
import { connectRaces } from './rooms.js'

const port = Number(process.env.PORT) || 3000
const server = createServer()
connectRaces(server)
if (process.argv.includes('--dev')) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({ server: { middlewareMode: true, hmr: { server } } })
  server.on('request', vite.middlewares)
} else {
  server.on('request', sirv('dist', { etag: true }))
}
server.listen(port, '0.0.0.0', () => console.log('Turbolido listening on port', port))
