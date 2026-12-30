import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Texture } from 'three'
import { courseFilter } from '../client/course-filter.js'

const scan = (anisotropy, image = { width: 64, height: 64 }) =>
  Object.assign(new Texture(image), { anisotropy })

test('quality changes preserve the WebGPU placeholder until the scan has pixels', () => {
  const filter = courseFilter(false, false)
  const normalMap = scan(4, null)
  filter.add({ normalMap })
  for (const quality of ['speed', 'ultra', 'speed']) {
    filter.graphics(quality)
    assert.equal(normalMap.anisotropy, quality === 'speed' ? 1 : 4)
    assert.equal(normalMap.version, 0)
    assert.equal(normalMap.source.version, 0)
  }
  normalMap.image = { width: 512, height: 512 }
  normalMap.needsUpdate = true
  assert.equal(normalMap.anisotropy, 1)
  assert.equal(normalMap.version, 1)
  filter.graphics('ultra')
  assert.equal(normalMap.anisotropy, 4)
  assert.equal(normalMap.version, 2)
})

test('a small device keeps the colour, cutout and tyre scans sharp and restores packed channels once', () => {
  const map = scan(8),
    alphaMap = scan(4),
    wearMap = scan(4)
  const normalMap = scan(4),
    packed = scan(8)
  const material = { map, alphaMap, wearMap, normalMap, roughnessMap: packed, aoMap: packed }
  const filter = courseFilter(false, true)
  filter.add(material)
  filter.add({ normalMap, metalnessMap: packed, bumpMap: map, map })
  const widths = () => [map, alphaMap, wearMap, normalMap, packed].map(t => t.anisotropy)
  assert.deepEqual(widths(), [8, 4, 4, 1, 1])
  filter.graphics('speed')
  filter.graphics('auto')
  assert.equal(packed.version, 0)
  filter.graphics('ultra')
  assert.deepEqual(widths(), [8, 4, 4, 4, 8])
  assert.equal(packed.version, 1)
  filter.graphics('ultra')
  assert.equal(packed.version, 1)
  filter.graphics('auto')
  assert.deepEqual(widths(), [8, 4, 4, 1, 1])
  assert.equal(packed.version, 2)
  assert.ok([map, alphaMap, wearMap].every(t => t.version === 0))
  filter.clear()
  filter.graphics('ultra')
  assert.equal(packed.version, 2)
})

test('desktop and software devices retain their default filters when changing tracks', () => {
  for (const software of [true, false]) {
    const filter = courseFilter(software, false)
    for (const mode of ['auto', 'speed', 'ultra']) {
      filter.clear()
      filter.graphics(mode)
      const normalMap = scan(6),
        map = scan(8)
      filter.add({ map, normalMap })
      assert.equal(map.anisotropy, software ? 1 : 8)
      assert.equal(normalMap.anisotropy, software || mode === 'speed' ? 1 : 6)
    }
  }
})
