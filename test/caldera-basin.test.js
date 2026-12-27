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
  let read = 0
  const pixels = new Uint8Array(n * n * 4)
  pixels[0] = 17
  pixels[(n + 1) * 4] = 211
  const ctx = {
    drawImage() {},
    getImageData() {
      read++
      return { data: pixels }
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
  assert.equal(file.toString('ascii', 8, 12), 'WEBP')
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
  assert.equal(read, 1)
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
