import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { pavement } from '../client/pavement.js'
import { TRACKS } from '../shared/track.js'

test('asphalt grain stays registered with the packed and normal maps on all three circuits', async t => {
  const previous = globalThis.document
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  // The first map is drawn into the lane texture. The shader samples the
  // other maps directly, so their repeat must match the grid of stamps.
  const stamps = new Set()
  const stamp = (_, x, y, w, h) => stamps.add([x, y, w, h].join())
  const brush = new Proxy({}, { get: (_, key) => (key === 'drawImage' ? stamp : () => brush) })
  globalThis.document = { createElement: () => ({ getContext: () => brush }) }
  const assets = new Set()
  t.mock.method(T.TextureLoader.prototype, 'load', (url, onLoad) => {
    assets.add(url)
    const map = new T.Texture()
    onLoad?.(map)
    return map
  })
  for (const track of Object.values(TRACKS)) {
    const wet = track.id === 'nami'
    const repeat = wet ? 2 : 8
    for (const light of [true, false]) {
      stamps.clear()
      assets.clear()
      const mat = pavement(track, light)
      const size = mat.map.image.width / repeat
      assert.equal(stamps.size, repeat ** 2)
      for (let x = 0; x < repeat; x++)
        for (let y = 0; y < repeat; y++) assert.ok(stamps.has([x * size, y * size, size, size].join()))
      assert.ok(assets.has(wet ? '/road/diff.webp' : '/road/aggregate.webp'))
      assert.ok(assets.has('/road/' + track.id + '-wear.webp'))
      if (light && !wet) {
        assert.ok(mat.isMeshLambertMaterial)
        assert.equal(assets.size, 2)
        continue
      }
      assert.equal(assets.size, 4)
      assert.equal(mat.roughnessMap === mat.aoMap, !wet)
      for (const map of [mat.normalMap, mat.aoMap]) {
        assert.deepEqual(map.repeat.toArray(), [repeat, repeat])
        assert.equal(map.wrapS, T.RepeatWrapping)
        assert.equal(map.wrapT, T.RepeatWrapping)
      }
      for (const url of assets) {
        const file = await readFile(new URL('../public' + url, import.meta.url))
        assert.equal(file.toString('ascii', 8, 12), 'WEBP')
      }
    }
  }
})
