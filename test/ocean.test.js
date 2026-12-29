import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping } from 'three'
import { finishBuild } from '../client/build-steps.js'
import { waveChart } from '../client/ocean.js'

test('moving wave texture belongs to each stage and preserves the same world field on replay', () => {
  const steps = waveChart()
  assert.equal(steps.next().done, false, 'yield to input while baking the first sea')
  const first = finishBuild(steps)
  const next = finishBuild(waveChart())
  assert.notEqual(first, next)
  assert.equal(first.image.data, next.image.data)
  assert.ok(first.image.data.byteLength <= 65536)
  assert.equal(first.wrapS, RepeatWrapping)
  assert.equal(first.wrapT, RepeatWrapping)
  assert.equal(first.minFilter, LinearMipmapLinearFilter)
  assert.equal(first.generateMipmaps, true)
  assert.equal(first.colorSpace, NoColorSpace)
})

test('ocean slopes follow the same height field across both texture boundaries', () => {
  const { width, height, data } = finishBuild(waveChart()).image
  const h = (x, y) => data[4 * (((y + height) % height) * width + (x + width) % width) + 2]
  let valid = 0,
    matched = 0,
    head = 0,
    cross = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const k = 4 * (y * width + x)
      head += Math.abs(data[k] - 127.5)
      cross += Math.abs(data[k + 1] - 127.5)
      const dx = h(x - 1, y) - h(x + 1, y)
      const dy = h(x, y - 1) - h(x, y + 1)
      for (const [diff, slope] of [[dx, data[k]], [dy, data[k + 1]]]) {
        if (Math.abs(diff) < 4) continue
        valid++
        if (diff * (slope - 127.5) > 0) matched++
      }
    }
  }
  assert.ok(valid > width * height)
  assert.ok(matched > valid * 0.98)
  assert.ok(head > cross * 1.5 && cross > width * height * 6, 'directional swell with visible cross chop')
})
