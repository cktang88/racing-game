import { createService } from './service.js'

const value = process.env.PORT?.trim() || '3000'
if (!/^\d{1,5}$/.test(value) || Number(value) > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535.')
}

const { server, close } = await createService({ dev: process.argv.includes('--dev') })
const local = process.argv.includes('--local')
server.listen(Number(value), local ? '127.0.0.1' : '0.0.0.0', () => {
  const port = server.address().port
  console.log('Turbolido listening on port', port)
  console.log('Play at http://127.0.0.1:' + port + '/')
  if (!local) console.log('For LAN play, share this computer’s network address and port with your friends.')
})

function stop(signal) {
  console.log(signal, 'received. Closing connections.')
  close().catch(error => {
    console.error(error)
    process.exitCode = 1
  })
}

process.once('SIGTERM', stop)
process.once('SIGINT', stop)
