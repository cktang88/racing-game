// Extract exactly what will ship and run it outside the source checkout.
// The temporary folder has no access to the development node_modules tree.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync } from 'three/addons/libs/fflate.module.js'
import { WebSocket } from 'ws'

const archive = await readFile('artifacts/release-server/Turbolido-server.zip')
const dir = await mkdtemp(join(tmpdir(), 'turbolido release '))
const signal = AbortSignal.timeout(45000)
const drivers = []
let child, exit
try {
  const files = unzipSync(archive)
  for (const [key, bytes] of Object.entries(files)) {
    assert.match(key, /^Turbolido\/[\w. -]+(?:\/[\w. -]+)*$/)
    assert.ok(!key.split('/').some(s => s === '.' || s === '..'))
    const path = join(dir, key)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, bytes)
  }
  const cwd = join(dir, 'Turbolido')
  child = spawn(process.execPath, ['server/index.js', '--local'], {
    cwd,
    env: { ...process.env, PORT: '0', NODE_PATH: '' },
    stdio: ['ignore', 'pipe', 'inherit']
  })
  exit = once(child, 'exit')
  const [notice] = await Promise.race([once(child.stdout, 'data', { signal }), exit])
  const port = /listening on port (\d+)/.exec(String(notice))?.[1]
  assert.ok(port, 'Server did not start')
  const origin = 'http://127.0.0.1:' + port
  const get = (path, headers = {}) => fetch(origin + path, { signal, headers })
  assert.equal(await (await get('/healthz')).text(), 'ok\n')
  const home = await (await get('/')).text()
  assert.ok(home.includes('Turbolido'))
  const script = /src="(\/assets\/main-[^"]+\.js)"/.exec(home)?.[1]
  assert.ok(script)
  assert.equal((await get(script)).status, 200)
  assert.equal((await get('/Cinder.mp3', { Range: 'bytes=0-4095' })).status, 206)
  assert.equal((await get('/server/index.js')).status, 404)
  const packet = async (socket, expected) => {
    const [data] = await once(socket, 'message', { signal })
    const message = JSON.parse(data)
    assert.equal(message.type, expected)
    return message
  }
  async function connect() {
    const socket = new WebSocket('ws://127.0.0.1:' + port + '/race')
    drivers.push(socket)
    await packet(socket, 'hello')
    return socket
  }
  const [host, guest] = await Promise.all([connect(), connect()])
  const send = (ws, type, data = {}) => ws.send(JSON.stringify({ type, ...data }))
  send(host, 'create', { name: 'One', track: 'caldera' })
  const { code } = await packet(host, 'lobby')
  send(guest, 'join', { name: 'Two', code })
  const rooms = await Promise.all(drivers.map(ws => packet(ws, 'lobby')))
  for (const room of rooms)
    assert.deepEqual(
      room.players.map(p => p.name),
      ['One', 'Two']
    )
  send(host, 'start')
  const grids = await Promise.all(drivers.map(ws => packet(ws, 'grid')))
  assert.equal(grids[0].race.id, grids[1].race.id)
  assert.equal(grids[0].race.cars.length, 8)
  assert.equal(grids[0].race.track, 'caldera')
  console.log(
    'Unpacked server started, served script and audio, seated two clients and six bots on the same grid.'
  )
} finally {
  for (const socket of drivers) socket.terminate()
  if (child && child.exitCode === null && child.signalCode === null) {
    child.kill('SIGTERM')
    await exit
  }
  await rm(dir, { recursive: true, force: true })
}
