import { createService } from './service.js'

const value = process.env.PORT?.trim() || '3000'
if (!/^\d{1,5}$/.test(value) || Number(value) > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535.')
}

const { server, close } = await createService({ dev: process.argv.includes('--dev') })
server.listen(Number(value), '0.0.0.0', () => {
  console.log('Turbolido listening on port', server.address().port)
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
