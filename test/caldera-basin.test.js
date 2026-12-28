import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { basin, basinMap } from '../client/caldera-basin.js'
import { Batch } from '../client/caldera-batch.js'

test('the basin light map follows the mesh across world-space UV seams and ignores late loads', async t => {
  const n = basin.pixels
  const previous = globalThis.document
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  let offset = 0
  const ctx = {
    drawImage(image, x, y, w, h, dx, dy, dw, dh) {
      assert.equal(y, offset)
      assert.deepEqual([x, w, dx, dy, dw, dh], [0, n, 0, 0, n, h])
      assert.ok(h > 0 && h <= 128)
    },
    getImageData(x, y, w, h) {
      assert.deepEqual([x, y, w], [0, 0, n])
      const data = new Uint8ClampedArray(w * h * 4)
      if (offset === 0) {
        data[0] = 17
        data[(n + 1) * 4] = 211
      }
      offset += h
      if (offset === n) data[data.length - 4] = 93
      return { data }
    }
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  let callback, path
  const loader = {
    load(url, paint) {
      callback = paint
      path = url
    }
  }
  const light = basinMap(loader)
  const file = await readFile(new URL('../public' + path, import.meta.url))
  assert.equal(file.toString('ascii', 8, 16), 'WEBPVP8 ')
  assert.equal(file.readUInt16LE(26) & 0x3fff, n)
  assert.equal(file.readUInt16LE(28) & 0x3fff, n)
  assert.equal(light.image.data.length, n * n)
  assert.equal(light.image.data[0], 255)
  const source = () => new T.Texture({ width: n, height: n })
  callback(source())
  assert.equal(light.image.data[0], 17)
  assert.equal(light.image.data[n + 1], 211)
  const late = basinMap(loader)
  late.dispose()
  const skipped = source()
  let released = false
  skipped.addEventListener('dispose', () => {
    released = true
  })
  callback(skipped)
  assert.equal(released, true)
  assert.equal(offset, n)
  assert.equal(light.image.data.at(-1), 93)
  assert.equal(late.image.data[0], 255)
  const face = new Batch()
  const { x, z, size } = basin
  face.face(
    [
      [x, 0, z],
      [x + size, 0, z],
      [x, 0, z + size]
    ],
    0xffffff
  )
  const { geometry } = face.build(new T.Group(), new T.MeshStandardMaterial({ aoMap: light }), 'earth', false)
  assert.deepEqual(Array.from(geometry.attributes.uv1.array), [0, 0, 1, 0, 0, 1])
})
