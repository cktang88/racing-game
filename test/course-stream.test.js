import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { test } from 'node:test'
import { DefaultLoadingManager, FileLoader, Group, Material, Texture } from 'three'
import { courseProbe } from '../client/course-kit.js'
import { courseStream, loadDetail } from '../client/course-stream.js'
import { endFrame } from '../client/build-steps.js'

const flush = () => new Promise(resolve => setImmediate(resolve))

function figureSetup(t) {
  const group = new Group(), downloads = [], frames = []
  const stream = courseStream(group, 'vale', async () => ({}))
  t.mock.method(FileLoader.prototype, 'load', (_, ready) => downloads.push(ready))
  globalThis.requestAnimationFrame = fn => frames.push(fn)
  t.after(() => delete globalThis.requestAnimationFrame)
  function* build() {
    yield endFrame
    group.add(new Group())
  }
  return { group, stream, downloads, frames, build }
}

test('only ready figure builds share a bounded pause before grid compilation', t => {
  const { group, stream, downloads, frames, build } = figureSetup(t)
  let now = 1
  t.mock.method(performance, 'now', () => now)
  loadDetail(group, '/people/gallery.bin', build)
  loadDetail(group, '/vale/coursers.bin', build)
  assert.equal(stream.detailPending, false)
  now += 5000 // Downloads do not compete with the texture or assembly deadline.
  downloads[0]()
  assert.equal(stream.pending, false)
  assert.equal(stream.detailPending, true)
  now += 80
  downloads[1]()
  frames.shift()()
  assert.equal(group.userData.sceneryRevision, 1)
  assert.equal(stream.detailPending, true)
  now += 21
  assert.equal(stream.detailPending, false)
  frames.shift()()
  assert.equal(group.userData.sceneryRevision, 2)
  assert.equal(group.children.length, 2)
})

test('abandoned or failed figure jobs always release the grid and bake manager', t => {
  const { group, stream, downloads, frames, build } = figureSetup(t)
  const material = new Material()
  const end = t.mock.method(DefaultLoadingManager, 'itemEnd')
  loadDetail(group, '/people/gallery.bin', build, material)
  downloads[0]()
  assert.equal(stream.detailPending, true)
  material.dispose()
  frames.shift()()
  assert.equal(stream.detailPending, false)
  loadDetail(group, '/bad.bin', function* () { throw Error('bad rig') })
  assert.throws(downloads[1], /bad rig/)
  assert.equal(stream.detailPending, false)
  loadDetail(group, '/vale/coursers.bin', build)
  downloads[2]()
  group.userData.retired = true
  stream.close()
  assert.equal(stream.detailPending, false)
  frames.shift()()
  assert.equal(end.mock.callCount(), 3)
  assert.equal(group.children.length, 0)
  assert.equal(group.userData.sceneryRevision, undefined)
})

const horizons = {
  lido: '/lido/sky.webp',
  delta: '/lido/sky.webp',
  vale: '/lido/sky.webp',
  spire: '/spire/sunset.webp',
  caldera: '/caldera.webp',
  nami: '/nami.webp'
}
for (const [id, sky] of Object.entries(horizons)) {
  test(id + ' has lightweight horizon, pavement and scenery bundled together', () => {
    const bytes = readFileSync(new URL('../public/first/' + id + '.json', import.meta.url))
    const index = JSON.parse(bytes)
    assert.ok(bytes.length < 300000)
    assert.ok(index['/road/' + id + '-wear.webp'])
    assert.ok(index[sky])
    const probe = courseProbe(id)
    if (probe) {
      const bytes = Buffer.from(index[probe], 'base64')
      assert.ok(bytes.length < 8000, id + ' compact lighting')
      assert.equal(bytes.toString('ascii', 12, 16), 'VP8X')
      assert.equal(bytes.readUIntLE(24, 3) + 1, 6 * 48)
      assert.equal(bytes.readUIntLE(27, 3) + 1, 200)
    } else assert.ok(!Object.keys(index).some(url => /^\/light\/\w+\.webp$/.test(url)))
    for (const other of Object.keys(horizons)) {
      if (id !== other) assert.ok(!index['/road/' + other + '-wear.webp'])
    }
    if (id === 'spire') {
      for (const key of ['redwood', 'redwood-n', 'fern', 'duff']) assert.ok(index['/spire/' + key + '.webp'])
    }
    if (id === 'delta') assert.ok(index['/faces.webp'] && index['/people/circus.webp'])
    for (const [url, encoded] of Object.entries(index)) {
      const file = new URL('../public' + url, import.meta.url)
      assert.ok(existsSync(file), url)
      const raw = Buffer.from(encoded, 'base64')
      assert.equal(raw.toString('ascii', 0, 4), 'RIFF')
      assert.equal(raw.toString('ascii', 8, 12), 'WEBP')
      assert.equal(raw.length, raw.readUInt32LE(4) + 8)
    }
  })
}
test('sharp maps win a load race and the smaller upload is retired before changing dimensions', async () => {
  const group = new Group()
  const items = { wall: 'brick', dirt: 'earth', groves: 'pine' }
  const stream = courseStream(
    group,
    'lido',
    async () => items,
    async label => ({ label })
  )
  const wall = new Texture(),
    dirt = new Texture(),
    leaf = new Texture()
  let disposed = 0
  for (const map of [wall, dirt, leaf]) map.addEventListener('dispose', () => disposed++)
  stream.watch(wall, 'wall')
  stream.watch(dirt, 'dirt')
  stream.watch(leaf, 'groves')
  assert.equal(stream.pending, true)
  wall.image = { label: 'high resolution' }
  stream.upgrade(wall)
  await flush()
  assert.equal(stream.pending, false)
  assert.equal(wall.image.label, 'high resolution')
  assert.equal(dirt.image.label, 'earth')
  assert.equal(leaf.image.label, 'pine')
  assert.equal(disposed, 0)
  assert.equal(group.userData.sceneryRevision, 1)
  dirt.image = { label: 'large' }
  stream.upgrade(dirt)
  assert.equal(disposed, 1)
  assert.equal(group.userData.sceneryRevision, 2)
  assert.equal(dirt.image.label, 'large')
  assert.ok(dirt.pmremVersion > 0)
})

test('late starter images cannot overwrite a full texture or a different circuit', async () => {
  const group = new Group()
  let release
  const waiting = new Promise(resolve => (release = resolve))
  const stream = courseStream(
    group,
    'caldera',
    async () => ({ rock: 'o', fault: 'v' }),
    async () => waiting
  )
  const rock = new Texture(),
    fault = new Texture()
  stream.watch(rock, 'rock')
  stream.watch(fault, 'fault')
  await flush()
  rock.image = { label: 'sharp' }
  stream.upgrade(rock)
  stream.close()
  release({ label: 'low' })
  await flush()
  assert.equal(rock.image.label, 'sharp')
  assert.equal(fault.image, null)
  assert.equal(stream.pending, false)
  assert.equal(group.userData.sceneryRevision, undefined)
})

test('an unavailable starter cannot prevent normal textures from drawing or hold a grid open', async t => {
  let now = 35
  t.mock.method(performance, 'now', () => now)
  const stream = courseStream(new Group(), 'nami', async () => {
    throw Error('offline')
  })
  const sky = new Texture(),
    road = new Texture()
  stream.watch(sky, 'sky')
  stream.watch(road, 'road')
  await flush()
  assert.equal(stream.pending, true)
  stream.upgrade(sky)
  assert.equal(stream.pending, true)
  now += 3300
  assert.equal(stream.pending, false)
  stream.upgrade(road)
  assert.equal(stream.pending, false)
})

test('a later scenery batch can still use an already decoded starter pack', async () => {
  const group = new Group()
  const stream = courseStream(group, 'lido', async () => ({ road: 'a', tower: 'b' }), async id => ({ id }))
  const road = new Texture()
  stream.watch(road, 'road')
  await flush()
  assert.equal(road.image.id, 'a')
  assert.equal(stream.pending, false)
  const tower = new Texture()
  stream.watch(tower, 'tower')
  assert.equal(stream.pending, true)
  await flush()
  assert.equal(tower.image.id, 'b')
  assert.equal(stream.pending, false)
})
