import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { harborMaps } from '../client/nami-paint.js'
import { sans, serif } from '../client/nami-lettering.js'

test('Japanese signs, shop panels and cargo need no installed CJK fonts', t => {
  // Exercise the same entry point as the scene. Missing paths can otherwise
  // disappear silently because an empty Path2D still accepts fill().
  const required = new Set([...Object.values(sans), ...Object.values(serif)])
  const drawn = new Set()
  let latin = 0
  const brush = new Proxy(
    {},
    {
      get(target, key) {
        if (key === 'fillText')
          return text => {
            assert.doesNotMatch(text, /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u)
            latin++
          }
        if (key === 'fill')
          return path => {
            if (required.has(path?.outline)) drawn.add(path.outline)
          }
        return () => brush
      }
    }
  )
  const { document, Path2D } = globalThis
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  globalThis.Path2D = class {
    constructor(outline) {
      assert.equal(typeof outline, 'string')
      this.outline = outline
    }
  }
  t.after(() => {
    if (document) globalThis.document = document
    else delete globalThis.document
    if (Path2D) globalThis.Path2D = Path2D
    else delete globalThis.Path2D
  })
  const sheets = harborMaps()
  for (const texture of Object.values(sheets)) texture.dispose()
  assert.ok(latin > 50)
  assert.ok(drawn.size > 0)
  assert.equal(drawn.size, required.size)
  assert.ok(gzipSync(JSON.stringify([sans, serif])).byteLength < 25 * 1024)
})
