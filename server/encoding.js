import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'

const brotli = {
  params: {
    [constants.BROTLI_PARAM_QUALITY]: 6,
    [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT
  }
}

// Representations are immutable until the next process starts. Precompute
// bytes and a strong ETag per representation outside the timing loop.
export function versions(body, type) {
  const variants = new Map()
  function add(encoding, buffer) {
    if (encoding !== 'identity' && buffer.length >= body.length) return
    const etag = '"' + createHash('sha256').update(buffer).digest('base64url') + '"'
    variants.set(encoding, { body: buffer, etag, encoding })
  }
  if (body.length >= 900 && /^(?:text\/|application\/(?:json|octet-stream)|image\/svg)/.test(type)) {
    add('br', brotliCompressSync(body, brotli))
    add('gzip', gzipSync(body, { level: 6 }))
  }
  add('identity', body)
  return variants
}

export function selectVersion(variants, accept) {
  const identity = variants.get('identity')
  if (!accept) return identity
  const choices = new Map()
  for (const token of accept.toLowerCase().split(',')) {
    const match = /^\s*(br|gzip|identity|\*)\s*(?:;\s*q\s*=\s*(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?\s*$/.exec(
      token
    )
    if (match) choices.set(match[1], Number(match[2] ?? 1))
  }
  let best,
    quality = 0
  for (const [name, version] of variants) {
    const q = choices.get(name) ?? (name === 'identity' ? 0 : (choices.get('*') ?? 0))
    if (q > quality) {
      best = version
      quality = q
    }
  }
  if (best) return best
  // Identity is implicit when no acceptable coding is available, except
  // when explicitly excluded by identity;q=0 or the wildcard.
  if ((choices.get('identity') ?? choices.get('*')) !== 0) return identity
}
