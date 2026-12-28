// Archive only what the production server needs. A clean machine can
// host on a LAN with Node alone, including when npm is unavailable.
import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { zipSync } from 'three/addons/libs/fflate.module.js'

const release = 'artifacts/release-server'
const manifest = JSON.parse(await readFile('package.json', 'utf8'))
const ws = JSON.parse(await readFile('node_modules/ws/package.json', 'utf8'))
assert.ok(!Object.keys(ws.dependencies ?? {}).length, 'Include any new WebSocket runtime dependencies')
const contents = Object.create(null)
function add(path, bytes) {
  assert.match(path, /^[\w. -]+(?:\/[\w. -]+)*$/)
  const level = /\.(mp3|png|webp|woff2?|jpe?g)$/i.test(path) ? 0 : 6
  contents['Turbolido/' + path] = [Buffer.from(bytes), { level, mtime: new Date(2026, 0, 1) }]
}
async function include(dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))
  for (const entry of entries) {
    const name = dir + '/' + entry.name
    if (entry.isDirectory()) await include(name)
    else if (entry.isFile()) add(name, await readFile(name))
    else throw new Error('Unexpected entry ' + name)
  }
}
for (const dir of ['dist', 'server', 'shared', 'node_modules/ws']) await include(dir)
assert.ok(contents['Turbolido/dist/index.html'])
const { name, version, type, engines } = manifest
add(
  'package.json',
  JSON.stringify(
    {
      name,
      private: true,
      version,
      type,
      engines,
      scripts: { start: 'node server/index.js' },
      dependencies: { ws: ws.version }
    },
    null,
    2
  ) + '\n'
)
add(
  'Start here.txt',
  `TURBOLIDO    /    WORLD RACING SERIES

Unzip the entire folder and keep its contents together.
Use Node.js 22.13 or later. This package already includes the browser game,
the race server and its runtime dependency. No npm install is needed.

SOLO ON THIS COMPUTER

Open a terminal in this folder. Run the following command.

    node server/index.js --local

Open http://127.0.0.1:3000 and choose Single player.

RACE WITH FRIENDS ON YOUR NETWORK

On a trusted network run the command below on one computer.

    node server/index.js

All players, including the host, should use the same LAN address.
For example, if the host is 192.168.1.20, open http://192.168.1.20:3000
in each browser. A local firewall may require permission for Node.

Choose Multiplayer, then Create room. Share the five-character code.
Guests choose Multiplayer and enter the code. Start when everyone is in.
Up to eight drivers can play. In private rooms, the host can switch Bots off beside the room code.

Keep the terminal running during play. Press Ctrl+C to stop the server.
Stopping ends all rooms. PORT overrides the default port of 3000.

DRIVING

Steer with A and D. Hold W to push, S to brake and Shift for boost.
Steer into a turn with Space to drift. Straighten for an exit burst.
Use E for pickups. Use Q with Shiftgate. Esc opens the race menu.
See How to play for touch and gamepad controls.

SERVER NOTES AND CREDITS

The public server needs HTTPS with WebSocket upgrades at /race.
See https://github.com/cktang88/racing-game/blob/main/docs/hosting.md
See dist/third-party.txt, dist/lido/credits.txt, dist/caldera/credits.txt
and node_modules/ws/LICENSE for third-party notices.
`
)
await mkdir(release, { recursive: true })
const bytes = zipSync(contents)
const destination = join(release, 'Turbolido-server.zip')
await writeFile(destination, bytes)
console.log(destination, bytes.length, 'bytes,', Object.keys(contents).length, 'files')
