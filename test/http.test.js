import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { once } from 'node:events'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buffer } from 'node:stream/consumers'
import { fileURLToPath } from 'node:url'
import { WebSocket } from 'ws'
import { createService } from '../server/service.js'

const limit = { timeout: 10000 }
const html = '<title>Sample</title>'
const script = '/assets/webgpu-CZj6N-3Y.js'

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'turbolido-http-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const root = join(dir, 'dist')
  mkdirSync(join(root, 'assets'), { recursive: true })
  writeFileSync(join(root, 'index.html'), html)
  writeFileSync(join(root, script), 'export default 5')
  writeFileSync(join(root, 'assets/impact-worker-CD923FuR.js'), 'self.close()')
  writeFileSync(join(root, 'assets/index-CN3bSxq_.css'), 'body{}')
  writeFileSync(join(root, 'assets/font-CFHEgImR.woff2'), 'font')
  writeFileSync(join(root, 'assets/plain.js'), 'export default false')
  writeFileSync(join(root, 'logo-ABCD1234.svg'), '<svg/>')
  writeFileSync(join(root, 'caldera.webp'), 'panorama')
  writeFileSync(join(root, 'motor.mp3'), '0123456789')
  writeFileSync(join(root, '.env'), 'private')
  if (process.platform !== 'win32') {
    writeFileSync(join(dir, 'outside.txt'), 'outside')
    symlinkSync(join(dir, 'outside.txt'), join(root, 'link.txt'))
  }
  writeFileSync(join(root, 'assets/code.js.map'), 'debug')
  return { root, dir }
}

async function start(t, options) {
  const { server, close } = await createService({ root: options?.root ?? fixture(t).root, ...options })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(close)
  const port = server.address().port
  const get = async (path, headers, method = 'GET') => {
    const req = request({ host: '127.0.0.1', port, path, method, headers })
    req.end()
    const [res] = await once(req, 'response')
    const raw = await buffer(res)
    return { status: res.statusCode, headers: res.headers, raw, body: raw.toString() }
  }
  return { get, port, close }
}

test('production loads a complete release and revalidates invites and public files', limit, async t => {
  const { root } = fixture(t)
  await assert.rejects(createService({ root: join(root, 'missing') }), /npm run build/)
  await assert.rejects(createService({ root: join(root, 'assets') }), /index.html/)
  const { get, port } = await start(t, { root })
  const home = await get('/?room=ABCDE')
  assert.equal(home.body, html)
  assert.match(home.headers['content-type'], /^text\/html/)
  assert.equal(home.headers['cache-control'], 'no-cache')
  assert.equal(home.headers['x-content-type-options'], 'nosniff')
  assert.equal(home.headers['referrer-policy'], 'no-referrer')
  const policy = home.headers['content-security-policy']
  for (const item of [
    "worker-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    'ws://127.0.0.1:' + port,
    'wss://127.0.0.1:' + port
  ]) {
    assert.ok(policy.includes(item), item)
  }
  assert.doesNotMatch(policy, /unsafe-eval|script-src[^;]*unsafe-inline/)
  const tag = home.headers.etag
  assert.ok(tag)
  assert.equal((await get('/index.html', { 'If-None-Match': tag })).status, 304)
  const date = home.headers['last-modified']
  assert.equal((await get('/', { 'If-Modified-Since': date })).status, 304)
  assert.equal((await get('/', { 'If-Modified-Since': date, 'If-None-Match': '"other"' })).status, 200)
  for (const path of ['/assets/plain.js?v=ABCD1234', '/logo-ABCD1234.svg', '/caldera.webp', '/motor.mp3']) {
    assert.equal((await get(path)).headers['cache-control'], 'no-cache')
  }
  // A live release remains consistent while the next build is prepared.
  writeFileSync(join(root, 'index.html'), html.replace('Sample', 'Update'))
  assert.equal((await get('/')).body, html)
  const next = await start(t, { root })
  const updated = await next.get('/', { 'If-None-Match': tag })
  assert.equal(updated.status, 200)
  assert.match(updated.body, /Update/)
  assert.notEqual(updated.headers.etag, tag)
})

test('Vite chunks, workers, CSS and fonts have typed immutable 200 and 304 responses', limit, async t => {
  const { get } = await start(t)
  for (const [path, mime] of [
    [script, 'text/javascript'],
    ['/assets/impact-worker-CD923FuR.js', 'text/javascript'],
    ['/assets/index-CN3bSxq_.css', 'text/css'],
    ['/assets/font-CFHEgImR.woff2', 'font/woff2']
  ]) {
    const result = await get(path + '?v=1')
    assert.equal(result.status, 200)
    assert.equal(result.headers['content-type'].split(';')[0], mime)
    assert.equal(result.headers['cache-control'], 'public, max-age=31536000, immutable')
    const head = await get(path, {}, 'HEAD')
    assert.equal(head.body, '')
    assert.equal(Number(head.headers['content-length']), Buffer.byteLength(result.body))
    const cached = await get(path, { 'If-None-Match': '"old", W/' + head.headers.etag })
    assert.equal(cached.status, 304)
    assert.equal(cached.body, '')
    assert.equal(cached.headers.etag, result.headers.etag)
    assert.equal(cached.headers['cache-control'], result.headers['cache-control'])
  }
})

test(
  'music supports byte zero, suffixes, seeking, stale validators and unsatisfiable ranges',
  limit,
  async t => {
    const { get } = await start(t)
    const url = '/motor.mp3'
    const first = await get(url, { Range: 'bytes=0-0' })
    assert.equal(first.status, 206)
    assert.equal(first.headers['content-type'], 'audio/mpeg')
    assert.equal(first.headers['content-range'], 'bytes 0-0/10')
    assert.equal(first.body, '0')
    const tag = first.headers.etag
    assert.equal((await get(url, { Range: 'bytes=-3' })).body, '789')
    assert.equal((await get(url, { Range: 'bytes=4-', 'If-Range': tag })).body, '456789')
    assert.equal((await get(url, { Range: 'bytes=4-99' })).body, '456789')
    assert.equal((await get(url, { Range: 'bytes=4-', 'If-Range': '"old"' })).body, '0123456789')
    assert.equal((await get(url, { Range: 'bytes=1-2,6-7' })).status, 200)
    for (const value of ['bytes=10-', 'bytes=5-3', 'bytes=-0']) {
      const denied = await get(url, { Range: value })
      assert.equal(denied.status, 416)
      assert.equal(denied.headers['content-range'], 'bytes */10')
    }
  }
)

test('health is uncached, missing files and misrouted upgrades fail explicitly', limit, async t => {
  const { get } = await start(t)
  const health = await get('/healthz')
  assert.equal(health.status, 200)
  assert.equal(health.body, 'ok\n')
  assert.equal(health.headers['cache-control'], 'no-store')
  assert.equal((await get('/healthz', {}, 'HEAD')).body, '')
  const post = await get('/', {}, 'POST')
  assert.equal(post.status, 405)
  assert.equal(post.headers.allow, 'GET, HEAD')
  assert.equal((await get('/race')).status, 426)
  const wrong = await get('/missing', { Connection: 'Upgrade', Upgrade: 'websocket' })
  assert.equal(wrong.status, 404)
  assert.equal((await get('/%zz')).status, 400)
  for (const path of [
    '/.env',
    '/link.txt',
    '/assets/code.js.map',
    '/../package.json',
    '/%2e%2e/server/index.js',
    '/client/main.js',
    '/assets/missing.js'
  ]) {
    const denied = await get(path)
    assert.equal(denied.status, 404)
    assert.equal(denied.headers['cache-control'], 'no-store')
  }
})

test('shutdown has a deadline for partial requests and clients that ignore close', limit, async t => {
  const { port, close } = await start(t, { graceMs: 80 })
  const idle = connect(port, '127.0.0.1')
  t.after(() => idle.destroy())
  await once(idle, 'connect')
  idle.write('GET / HTTP/1.1\r\n')
  const stuck = new WebSocket('ws://127.0.0.1:' + port + '/race')
  await once(stuck, 'message')
  stuck.pause()
  t.after(() => stuck.terminate())
  const stopping = close()
  assert.equal(close(), stopping)
  await stopping
  stuck.resume()
})

test(
  'SIGTERM closes active and menu WebSockets before exiting',
  {
    ...limit,
    skip: process.platform === 'win32'
  },
  async t => {
    // Mirror a standalone release to exercise the actual entry point without
    // relying on a prior Vite build or a particular port being available.
    const { dir } = fixture(t)
    for (const name of ['server', 'shared', 'package.json']) {
      cpSync(new URL('../' + name, import.meta.url), join(dir, name), { recursive: true })
    }
    symlinkSync(fileURLToPath(new URL('../node_modules', import.meta.url)), join(dir, 'node_modules'), 'dir')
    const child = spawn(process.execPath, ['server/index.js'], {
      cwd: dir,
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit']
    })
    const exit = once(child, 'exit')
    t.after(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL')
    })
    const [notice] = await Promise.race([once(child.stdout, 'data'), exit])
    const [, port] = /listening on port (\d+)/.exec(String(notice))
    async function driver() {
      const ws = new WebSocket('ws://127.0.0.1:' + port + '/race')
      t.after(() => ws.terminate())
      const [greeting] = await once(ws, 'message')
      assert.equal(JSON.parse(greeting).type, 'hello')
      return ws
    }
    const menu = await driver(),
      host = await driver()
    host.send(JSON.stringify({ type: 'create' }))
    const [lobby] = await once(host, 'message')
    assert.equal(JSON.parse(lobby).type, 'lobby')
    host.send(JSON.stringify({ type: 'start' }))
    const [grid] = await once(host, 'message')
    assert.equal(JSON.parse(grid).type, 'grid')
    const closed = Promise.all([once(menu, 'close'), once(host, 'close')])
    child.kill('SIGTERM')
    for (const [code] of await closed) assert.equal(code, 1001)
    assert.deepEqual(await exit, [0, null])
  }
)

test('release preparation negotiates compressed scripts and preserves ranged media', limit, async t => {
  const { root } = fixture(t)
  const source = 'console.log("Turbolido")\n'.repeat(500)
  writeFileSync(join(root, script), source)
  const indices = Buffer.concat([0, 192, 1, 3, 0, 255].map(n => Buffer.alloc(1024, n)))
  writeFileSync(join(root, 'distance.bin'), indices)
  const { get } = await start(t, { root })
  const tags = new Set()
  for (const [accept, encoding, decode] of [
    ['gzip, deflate, br', 'br', brotliDecompressSync],
    ['br;q=0.33,gzip;q=1', 'gzip', gunzipSync],
    ['Br;q=0, GZIP', 'gzip', gunzipSync],
    ['*;q=0.7, gzip;q=0', 'br', brotliDecompressSync],
    ['gzip;q=0.5, identity;q=0.8', undefined, b => b],
    ['br;q=0, gzip;q=0', undefined, b => b]
  ]) {
    const headers = { 'Accept-Encoding': accept }
    const result = await get(script, headers)
    assert.equal(result.status, 200)
    assert.equal(result.headers.vary, 'Accept-Encoding')
    assert.equal(result.headers['content-encoding'], encoding)
    assert.equal(decode(result.raw).toString(), source)
    assert.equal((await get(script, { ...headers, 'If-None-Match': result.headers.etag })).status, 304)
    tags.add(result.headers.etag)
    const head = await get(script, headers, 'HEAD')
    assert.equal(Number(head.headers['content-length']), result.raw.length)
    assert.equal(head.headers['content-encoding'], encoding)
    assert.equal(head.raw.length, 0)
    const chunk = await get(script, { ...headers, Range: 'bytes=4-13' })
    assert.equal(chunk.status, 206)
    assert.deepEqual(chunk.raw, result.raw.subarray(4, 14))
    const geometry = await get('/distance.bin', headers)
    assert.equal(geometry.headers['content-type'], 'application/octet-stream')
    assert.equal(geometry.headers['content-encoding'], encoding)
    assert.deepEqual(decode(geometry.raw), indices)
    const sound = await get('/motor.mp3', { ...headers, Range: 'bytes=5-' })
    assert.equal(sound.body, '56789')
    assert.equal(sound.headers['content-encoding'], undefined)
  }
  assert.equal(tags.size, 3)
  assert.equal((await get(script, { 'Accept-Encoding': '*;q=0' })).status, 406)
  assert.equal((await get('/motor.mp3', { 'Accept-Encoding': 'identity;q=0,br' })).status, 406)
  const plain = await get(script)
  assert.equal(plain.body, source)
  assert.equal(
    (await get(script, { 'Accept-Encoding': 'br', 'If-None-Match': plain.headers.etag })).status,
    200
  )
})
