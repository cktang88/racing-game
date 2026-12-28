import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, ImageLoader } from 'three'
import { skyMap } from '../client/sky-map.js'
import { courseStream } from '../client/course-stream.js'

const flush = () => new Promise(resolve => setImmediate(resolve))
function fixture(t, id = 'nami', compact = true) {
  const group = new Group()
  group.compactSky = compact
  const image = { width: 576 }
  const path = id === 'lido' ? '/lido/sky.webp' : '/' + id + '.webp'
  group.courseStream = courseStream(
    group,
    id,
    async () => ({ [path]: image }),
    async x => x
  )
  const pending = []
  t.mock.method(ImageLoader.prototype, 'load', (url, ok, _, fail) => pending.push({ url, ok, fail }))
  const map = skyMap(group, { load: p => p }, id, path)
  let disposals = 0
  map.addEventListener?.('dispose', () => disposals++)
  return { group, map, pending, disposals: () => disposals }
}

for (const id of ['nami', 'lido', 'caldera']) {
  test(id + ' uses the normal starter and promotes the compact map once', async t => {
    const { group, map, pending, disposals } = fixture(t, id)
    await flush()
    assert.equal(map.image.width, 576)
    assert.ok(!group.courseStream.pending)
    assert.equal(pending.length, 1)
    const file = '/light/' + id + '-horizon.webp'
    assert.equal(pending[0].url, file)
    assert.equal(readFileSync(new URL('../public' + file, import.meta.url)).toString('ascii', 8, 12), 'WEBP')
    pending[0].ok({ width: 2048 })
    assert.equal(map.image.width, 2048)
    group.promoteSky()
    group.promoteSky()
    assert.equal(pending.length, 2)
    assert.equal(pending[1].url, id === 'lido' ? '/lido/sky.webp' : '/' + id + '.webp')
    pending[1].ok({ width: 4096 })
    assert.equal(map.image.width, 4096)
    assert.equal(disposals(), 2)
    assert.equal(group.promoteSky, undefined)
  })
}
test('a late compact image cannot replace the maximum setting', async t => {
  const { group, map, pending } = fixture(t)
  group.promoteSky()
  pending[1].ok({ width: 4096 })
  pending[0].ok({ width: 2048 })
  await flush()
  assert.equal(map.image.width, 4096)
})
test('missing compact files fall back to the large map and ignore abandoned requests', async t => {
  const { group, map, pending } = fixture(t)
  pending[0].fail()
  assert.equal(pending[1].url, '/nami.webp')
  await flush()
  assert.equal(map.image.width, 576)
  group.promoteSky = undefined
  group.courseStream.close()
  pending[1].ok({ width: 4096 })
  assert.equal(map.image.width, 576)
})
test('the normal graphics path only requests the large image', t => {
  const { group, map, pending } = fixture(t, 'lido', false)
  assert.equal(group.promoteSky, undefined)
  assert.equal(map, '/lido/sky.webp')
  assert.equal(pending.length, 0)
})
