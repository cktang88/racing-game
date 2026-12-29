import { courseKit } from '../client/course-kit.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { courseTextures } from '../client/textures.js'
import { pavement } from '../client/pavement.js'
import { TRACKS } from '../shared/track.js'

test('asphalt grain stays registered with the packed and normal maps on all circuits', async t => {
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
    const repeat = wet ? 8 : 4
    for (const light of [true, false]) {
      stamps.clear()
      assets.clear()
      const mat = pavement(track, light)
      const size = mat.map.image.width / repeat
      assert.equal(stamps.size, repeat ** 2)
      for (let x = 0; x < repeat; x++)
        for (let y = 0; y < repeat; y++) assert.ok(stamps.has([x * size, y * size, size, size].join()))
      assert.ok(assets.has(wet ? '/road/diff.webp' : '/road/aggregate.webp'))
      assert.ok(assets.has('/road/' + courseKit(track.id) + '-wear.webp'))
      if (light && !wet) {
        assert.ok(mat.isMeshLambertMaterial)
        assert.equal(assets.size, 2)
        continue
      }
      assert.equal(assets.size, 4)
      assert.ok(mat.isMeshPhysicalMaterial)
      assert.equal(mat.metalness, 0)
      assert.ok(mat.diffuseRoughness > 0 && mat.diffuseRoughness < mat.roughness)
      assert.equal(mat.emissive.getHex(), 0)
      if (wet) {
        assert.ok(mat.clearcoat > 0)
        assert.equal(mat.clearcoatMap, mat.roughnessMap)
        assert.equal(mat.clearcoatRoughnessMap, mat.roughnessMap)
        assert.deepEqual(mat.roughnessMap.repeat.toArray(), [1, 2])
      } else {
        assert.equal(mat.clearcoat, 0)
        assert.equal(mat.absorption, undefined)
      }
      assert.equal(mat.roughnessMap === mat.aoMap, !wet)
      for (const map of [mat.normalMap, mat.aoMap]) {
        assert.deepEqual(map.repeat.toArray(), [repeat, repeat])
        assert.equal(map.wrapS, T.RepeatWrapping)
        assert.equal(map.wrapT, T.RepeatWrapping)
      }
      for (const url of assets) {
        const file = await readFile(new URL('../public' + url, import.meta.url))
        assert.equal(file.toString('ascii', 8, 12), 'WEBP')
        if (url.endsWith('-wear.webp')) continue
        const diffuse = url === (wet ? '/road/diff.webp' : '/road/aggregate.webp')
        const side = diffuse ? size : 512
        assert.equal(file.toString('ascii', 12, 16), 'VP8 ')
        assert.equal(file.readUInt16LE(26), side, url)
        assert.equal(file.readUInt16LE(28), side, url)
      }
    }
  }
})

test('a parked camera refreshes after each batch, including a late or missing road texture', t => {
  const group = new T.Group()
  const tasks = []
  t.mock.method(T.TextureLoader.prototype, 'load', (url, ok, _, fail) => {
    tasks.push({ url, ok, fail })
  })
  const road = courseTextures(group)
  const scenery = courseTextures(group)
  let painted = false
  road.load('asphalt', () => {
    assert.equal(group.userData.sceneryRevision, 1)
    painted = true
  })
  road.load('roughness')
  scenery.load('pier')
  road.load('mud')
  tasks[1].ok()
  tasks[3].fail()
  assert.equal(group.userData.sceneryRevision, undefined)
  tasks[2].ok()
  assert.equal(group.userData.sceneryRevision, 1)
  tasks[0].ok()
  assert.ok(painted)
  assert.equal(group.userData.sceneryRevision, 2)
  road.load('gravel')
  tasks[4].fail()
  assert.equal(group.userData.sceneryRevision, 3)
})
