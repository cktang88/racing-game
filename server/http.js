import { versions, selectVersion } from './encoding.js'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join } from 'node:path'

const mediaTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm'
}

// Vite emits an eight-character URL-safe hash under /assets. Files copied
// from public/ keep their original names and must revalidate.
const hashed = /^\/assets\/[^/]+-[\w-]{8}\.[a-z0-9]+$/i

function asset(filename, url) {
  const type = mediaTypes[extname(filename).toLowerCase()] ?? 'application/octet-stream'
  return {
    variants: versions(readFileSync(filename), type),
    modified: statSync(filename).mtime.toUTCString(),
    type,
    cache: hashed.test(url) ? 'public, max-age=31536000, immutable' : 'no-cache'
  }
}

// Load a single release before accepting players. The build fits in memory,
// including the music. Requests can only select keys from this snapshot.
// The simulation never waits for disk reads or fresh checksums during play.
export function staticFiles(root) {
  const files = new Map()
  function visit(dir, prefix) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name.endsWith('.map')) continue
      const path = join(dir, entry.name)
      const url = prefix + entry.name
      if (entry.isDirectory()) visit(path, url + '/')
      else if (entry.isFile()) files.set(url, asset(path, url))
    }
  }
  try {
    visit(root, '/')
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
    throw new Error('Missing production build. Run npm run build before npm start.', { cause: err })
  }
  const index = files.get('/index.html')
  if (!index) throw new Error('Missing dist/index.html. Run npm run build before npm start.')
  files.set('/', index)
  if (files.has('/benchmark.html')) files.set('/benchmark', files.get('/benchmark.html'))
  return function serve(req, res, path) {
    let url
    try {
      url = decodeURIComponent(path)
    } catch {
      return reply(res, 400)
    }
    const file = files.get(url)
    if (!file) return reply(res, 404)
    const { variants, type, modified, cache } = file
    if (variants.size > 1) res.setHeader('Vary', 'Accept-Encoding')
    const representation = selectVersion(variants, req.headers['accept-encoding'])
    if (!representation) return reply(res, 406)
    const { body, etag, encoding } = representation
    if (encoding !== 'identity') res.setHeader('Content-Encoding', encoding)
    res.setHeader('Content-Type', type)
    res.setHeader('Cache-Control', cache)
    res.setHeader('ETag', etag)
    res.setHeader('Last-Modified', modified)
    res.setHeader('Accept-Ranges', 'bytes')
    if (fresh(req.headers, etag, modified)) {
      res.writeHead(304)
      return res.end()
    }

    const match = req.headers['if-range']
    const range =
      req.method === 'GET' && (!match || match === etag || match === modified)
        ? byteRange(req.headers.range, body.length)
        : null
    if (range) {
      const [start, end] = range
      if (start > end) {
        res.setHeader('Content-Range', 'bytes */' + body.length)
        res.removeHeader('Content-Encoding')
        return reply(res, 416)
      }
      res.setHeader('Content-Range', `bytes ${start}-${end}/${body.length}`)
      res.writeHead(206, { 'Content-Length': end - start + 1 })
      return res.end(body.subarray(start, end + 1))
    }
    res.writeHead(200, { 'Content-Length': body.length })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
}

function fresh(headers, etag, modified) {
  const tags = headers['if-none-match']
  if (tags !== undefined) {
    return tags === '*' || tags.split(',').some(tag => tag.trim().replace(/^W\//, '') === etag)
  }
  return (
    headers['if-modified-since'] !== undefined &&
    Date.parse(headers['if-modified-since']) >= Date.parse(modified)
  )
}

// Music playback and seeking use single byte ranges. Ignore unsupported or
// multipart ranges and serve the full representation in that case.
function byteRange(value, size) {
  if (!value) return null
  const range = /^bytes=(\d*)-(\d*)$/i.exec(value)
  if (!range || !(range[1] || range[2])) return null
  if (!range[1]) return [Math.max(0, size - Number(range[2])), size - 1]
  return [Number(range[1]), range[2] ? Math.min(size - 1, Number(range[2])) : size - 1]
}

export function reply(res, code, text = '') {
  res.writeHead(code, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'Cache-Control': 'no-store'
  })
  res.end(text)
}

export function securityHeaders(req, res) {
  // Some browsers do not include WebSocket URLs in 'self'. Name the same
  // host and port explicitly, accepting only a hostname, IPv4 or [IPv6].
  const host = req.headers.host
  const socket =
    host && /^(?:[a-z\d._-]+|\[[a-f\d:.]+\])(?::\d{1,5})?$/i.test(host) ? ` ws://${host} wss://${host}` : ''
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "media-src 'self' blob:",
      "worker-src 'self' blob:",
      "connect-src 'self'" + socket
    ].join('; ')
  )
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
}
