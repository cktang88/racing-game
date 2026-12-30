import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three'
import { courseStream } from '../client/course-stream.js'
import { courseTextures } from '../client/textures.js'

const flush = () => new Promise(resolve => setImmediate(resolve))

function requests(t) {
  const jobs = []
  t.mock.method(TextureLoader.prototype, 'load', (url, ready, _, fail) => {
    const map = new Texture()
    jobs.push({
      url,
      fail,
      finish(image) {
        map.image = image
        map.needsUpdate = true
        ready(map)
      }
    })
    return map
  })
  return jobs
}

function circuit(unpack = async label => ({ label })) {
  const group = new Group()
  group.courseStream = courseStream(group, 'spire', async () => ({ sand: 'starter' }), unpack)
  return group
}

test('the banks and road share a scan after retiring their own starter uploads', async t => {
  const jobs = requests(t)
  let decodes = 0
  const group = circuit(async () => ({ preview: ++decodes }))
  const road = courseTextures(group).load('sand')
  const bank = courseTextures(group).load('sand')
  road.repeat.set(8, 2)
  road.wrapS = RepeatWrapping
  road.colorSpace = SRGBColorSpace
  bank.offset.set(0.5, 0.7)
  bank.anisotropy = 4
  await flush()
  assert.equal(jobs.length, 1)
  assert.notEqual(road, bank)
  assert.notEqual(road.source, bank.source)
  assert.ok(road.image.preview && bank.image.preview)
  const previewCount = decodes
  const previous = [road.source, bank.source]
  const retired = []
  for (const view of [road, bank]) view.addEventListener('dispose', () => retired.push(view.source))
  const image = { width: 1024 }
  jobs[0].finish(image)
  assert.deepEqual(retired, previous)
  assert.ok(road.pmremVersion && bank.pmremVersion)
  assert.equal(bank.source, road.source)
  assert.equal(bank.image, image)
  assert.equal(road.repeat.x, 8)
  assert.equal(bank.repeat.x, 1)
  assert.equal(bank.offset.x, 0.5)
  assert.equal(road.offset.x, 0)
  assert.notEqual(bank.wrapS, road.wrapS)
  assert.notEqual(bank.colorSpace, road.colorSpace)
  assert.notEqual(bank.anisotropy, road.anisotropy)

  const version = road.source.version
  const late = courseTextures(group).load('sand')
  await flush()
  assert.equal(jobs.length, 1)
  assert.equal(decodes, previewCount)
  assert.equal(late.source, road.source)
  assert.equal(road.source.version, version)
  assert.ok(late.version > 0)
  assert.equal(group.courseStream.fraction, 1)
  bank.dispose()
  assert.equal(road.image, image)
  assert.equal(late.image, image)
})

test('late starter decodes cannot replace a sharp shared scan or delay another batch', async t => {
  const jobs = requests(t)
  const { promise, resolve } = Promise.withResolvers()
  const group = circuit(() => promise)
  const road = courseTextures(group)
  const a = road.load('sand')
  const b = courseTextures(group).load('sand')
  road.load('gravel')
  await flush()
  assert.equal(jobs.length, 2)
  const image = { width: 1024 }
  jobs[0].finish(image)
  assert.equal(group.userData.sceneryRevision, 1)
  assert.equal(group.courseStream.fraction, 2 / 3)
  jobs[1].finish({ width: 512 })
  assert.equal(group.userData.sceneryRevision, 2)
  assert.equal(group.courseStream.pending, false)
  resolve({ width: 64 })
  await flush()
  assert.equal(a.image, image)
  assert.equal(b.image, image)
  assert.equal(b.pmremVersion, 0)
  assert.equal(group.userData.sceneryRevision, 2)
})

test('paint callbacks and other circuits get independent, disposable inputs', async t => {
  const jobs = requests(t)
  const group = circuit()
  const batch = courseTextures(group)
  const road = batch.load('sand')
  let painted
  const overlay = batch.load('sand', map => {
    painted = map.image
    map.dispose()
  })
  const other = courseTextures(circuit()).load('sand')
  assert.equal(jobs.length, 3)
  await flush()
  assert.equal(overlay.image, null)
  jobs.forEach((job, index) => job.finish({ index }))
  assert.equal(painted.index, 1)
  assert.equal(road.image.index, 0)
  assert.equal(other.image.index, 2)
  assert.notEqual(other.source, road.source)
  assert.notEqual(overlay.source, road.source)
})

test('a failed scan completes both batches, preserves the fallback and permits a retry', async t => {
  const jobs = requests(t)
  const group = circuit()
  const a = courseTextures(group).load('sand')
  const b = courseTextures(group).load('sand')
  await flush()
  const revision = group.userData.sceneryRevision
  jobs[0].fail(new Error('offline'))
  assert.equal(group.userData.sceneryRevision, revision + 2)
  assert.equal(group.courseStream.pending, false)
  const retry = courseTextures(group).load('sand')
  const copy = courseTextures(group).load('sand')
  assert.equal(jobs.length, 2)
  jobs[1].finish({ label: 'full' })
  await flush()
  assert.equal(a.image.label, 'starter')
  assert.equal(b.image.label, 'starter')
  assert.equal(copy.source, retry.source)
  assert.equal(copy.image.label, 'full')
})

test('retiring a circuit cancels pending and cached deliveries without disposing a view twice', async t => {
  const jobs = requests(t)
  const group = circuit()
  const batch = courseTextures(group)
  const a = batch.load('sand')
  const b = batch.load('sand')
  batch.load('gravel')
  await flush()
  jobs[1].finish({ label: 'gravel' })
  const late = batch.load('gravel')
  const revision = group.userData.sceneryRevision
  let disposals = 0
  group.courseStream.close()
  for (const view of [a, b, late]) {
    view.addEventListener('dispose', () => disposals++)
    view.dispose()
  }
  jobs[0].finish({ label: 'sand' })
  await flush()
  assert.equal(group.courseStream.pending, false)
  assert.equal(disposals, 3)
  assert.equal(group.userData.sceneryRevision, revision)
  assert.equal(b.image.label, 'starter')
  assert.equal(late.image, null)
})
