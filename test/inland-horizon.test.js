import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, TextureLoader, Texture, RepeatWrapping } from 'three'
import { INLAND_STRIP } from '../client/daylight.js'
import { buildCourseSteps } from '../client/coast.js'
import { TRACKS } from '../shared/track.js'

function asset(path) {
  return readFileSync(new URL('../public' + path, import.meta.url))
}

test('each inland skyline keeps its alpha and azimuth scale through the first upload', () => {
  const rome = JSON.parse(asset('/first/delta.json'))
  const vale = JSON.parse(asset('/first/vale.json'))
  const { width, height, horizon } = INLAND_STRIP
  assert.notEqual(rome['/rome/ranges.webp'], vale['/vale/ranges.webp'])
  for (const [path, starter] of [['/rome/ranges.webp', rome], ['/vale/ranges.webp', vale]]) {
    for (const [scale, image] of [[1, asset(path)], [1 / 16, Buffer.from(starter[path], 'base64')]]) {
      assert.equal(image.toString('ascii', 12, 16), 'VP8X')
      assert.ok(image[20] & 16, 'Keep transparent sky above the mountains')
      assert.equal(image.readUIntLE(24, 3) + 1, width * scale)
      assert.equal(image.readUIntLE(27, 3) + 1, height * scale)
      assert.ok(horizon * scale > 1, 'Leave cover below the horizon')
    }
  }
})

test('only inland skies load a matching full-turn range, with their own fog below the skyline', t => {
  t.mock.method(TextureLoader.prototype, 'load', url => new Texture({ src: url }))
  for (const track of Object.values(TRACKS)) {
    const group = new Group()
    buildCourseSteps(group, null, track).next()
    const sky = group.children.find(m => m.material.name === 'sky').material.uniforms
    const map = sky.ranges.value
    const place = { delta: 'rome', vale: 'vale' }[track.id]
    if (!place) {
      assert.equal(map, null)
      continue
    }
    assert.equal(map.image.src, '/' + place + '/ranges.webp')
    assert.equal(map.wrapS, RepeatWrapping)
    assert.ok(Math.abs(sky.azimuth.value * Math.PI * 2 - 1) < 1e-6)
    assert.equal(sky.basin.value, group.fog.color)
    assert.equal(sky.sea.value, 0)
    assert.ok(sky.offset.value > 0.32, 'The shoreline should remain below the crop')
    assert.equal(sky.strip.value.y, INLAND_STRIP.horizon / INLAND_STRIP.height)
  }
})
