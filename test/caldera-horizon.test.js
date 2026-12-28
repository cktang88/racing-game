import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { CALDERA_SUN, CALDERA_LENS as lens } from '../client/daylight.js'

function size(name) {
  const bytes = readFileSync(new URL('../public/' + name + '.webp', import.meta.url))
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8 ')
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff]
}

test('Caldera sky is independent of lighting and retains its projection in Performance', () => {
  const starter = JSON.parse(readFileSync(new URL('../public/first/caldera.json', import.meta.url)))
  assert.ok(starter['/light/caldera-sky.webp'])
  assert.ok(starter['/caldera.webp'])
  assert.deepEqual(size('caldera'), [4096, 1152])
  assert.deepEqual(size('light/caldera-horizon'), [2048, 576])
  assert.deepEqual(size('light/caldera-sky'), [1024, 512])
})

test('Caldera wraps once with the same solar direction for shadows and reflection', () => {
  const [x, y, z] = CALDERA_SUN
  const u = Math.atan2(x, -z) * lens.azimuth + lens.rotation
  const e = Math.atan2(y, Math.hypot(x, z))
  assert.ok(Math.abs(u * 4096 - 468.5) < 0.5)
  assert.ok(Math.abs((1 - lens.offset - e * lens.elevation) * 1152 - 489.5) < 0.5)
  assert.ok(Math.abs(u - (0.5 + Math.atan2(z, x) / (2 * Math.PI))) < 1e-6)
  assert.ok(Math.abs(2 * Math.PI * lens.azimuth - 1) < 1e-6)
})
