import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { INLAND_STRIP } from '../client/daylight.js'

function asset(path) {
  return readFileSync(new URL('../public' + path, import.meta.url))
}

test('each inland skyline keeps its alpha and azimuth scale through the first upload', () => {
  const starter = JSON.parse(asset('/first/lido.json'))
  const { width, height, horizon } = INLAND_STRIP
  const paths = ['/rome/ranges.webp', '/vale/ranges.webp']
  assert.notEqual(starter[paths[0]], starter[paths[1]])
  for (const path of paths) {
    for (const [scale, image] of [[1, asset(path)], [1 / 16, Buffer.from(starter[path], 'base64')]]) {
      assert.equal(image.toString('ascii', 12, 16), 'VP8X')
      assert.ok(image[20] & 16, 'Keep transparent sky above the mountains')
      assert.equal(image.readUIntLE(24, 3) + 1, width * scale)
      assert.equal(image.readUIntLE(27, 3) + 1, height * scale)
      assert.ok(horizon * scale > 1, 'Leave cover below the horizon')
    }
  }
})
