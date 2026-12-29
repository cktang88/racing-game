import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { readGallery, poseBody, motions, stride, handUV } from '../client/gallery-data.js'
import { headMesh } from '../client/faces.js'

const data = readFileSync(new URL('../public/people/gallery.bin', import.meta.url))
const bytes = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)

test('the eight Meridian actors retain detailed and distant clothing, hands and heads', () => {
  const cast = readGallery(bytes)
  assert.equal(cast.length, 8)
  assert.ok(bytes.byteLength < 300000)
  for (const [slot, actor] of cast.entries()) {
    const n = headMesh(slot, true).positions.length / 3
    assert.ok(actor.head.every(index => index >= 0 && index < n))
    assert.ok(actor.head.length <= 84 * 3)
    assert.ok(actor.far.length <= 154 * 3)
    for (const front of [false, true]) {
      const { a, indices } = poseBody(actor, 'watch', front)
      for (const surface of [indices, actor.far])
        assert.ok(surface.every(index => index >= 0 && index < a.length / 3))
      assert.ok(indices.length > (front ? 1100 : 480) * 3)
    }
  }
  assert.throws(() => readGallery(bytes.slice(0, 1300)))
})

test('period linen keeps the original fingers on both hands of every actor', () => {
  for (const [slot, actor] of readGallery(bytes).entries()) {
    const { vertices } = actor
    const jacket = poseBody(actor, 'clap', true)
    const tunic = poseBody(actor, 'clap', true, true)
    assert.notDeepEqual(tunic.a, jacket.a)
    const hands = [0, 0]
    for (let j = 0; j < vertices.length; j += stride) {
      if (vertices[j + 5] !== 0) continue
      if (!handUV(slot >= 5, vertices[j + 3] / 16384, vertices[j + 4] / 16384)) continue
      assert.ok(Math.abs(vertices[j]) > 5000)
      const p = (3 * j) / stride
      for (const key of ['a', 'b'])
        assert.deepEqual(tunic[key].subarray(p, p + 3), jacket[key].subarray(p, p + 3))
      hands[Number(vertices[j] > 0)]++
    }
    assert.ok(Math.min(...hands) > 40)
  }
})

test('all nine gestures keep heels and toes planted at both geometry tiers', () => {
  for (const actor of readGallery(bytes))
    for (const role of motions)
      for (const front of [false, true]) {
        const { a, b, floor } = poseBody(actor, role, front)
        assert.ok(Math.abs(floor) < 0.06)
        const top = actor.rig[role][0][7] - floor
        assert.ok(top > 1.36 && top < 1.71)
        let hand = -Infinity,
          soles = 0
        for (let i = 0; i < a.length; i += 3) {
          const y = a[i + 1] - floor
          if (y < 0.13) soles++
          hand = Math.max(hand, y)
          const distance = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2])
          if (y < 0.44) assert.equal(distance, 0)
          assert.ok(distance < 0.33)
          assert.ok(Math.abs(a[i]) < 0.66 && Math.abs(a[i + 2]) < 0.7)
        }
        assert.ok(soles >= 5)
        if (role === 'wave') assert.ok(hand > top + 0.165)
      }
})

test('the sunshade gesture clears the brow throughout the animation', () => {
  for (const actor of readGallery(bytes)) {
    const v = actor.vertices
    for (const front of [true, false]) {
      const { a, b } = poseBody(actor, 'shade', front)
      for (const [t, xyz] of [a, b].entries()) {
        const head = actor.rig.shade[t]
        let found = false
        for (let i = 0; i < xyz.length / 3; i++) {
          const j = i * stride
          if (v[j + 5] !== 0 || v[j] > -4500 || !handUV(actor.slot >= 5, v[j + 3] / 16384, v[j + 4] / 16384))
            continue
          assert.ok(xyz[3 * i + 1] > head[7] + 0.096)
          assert.ok(xyz[3 * i + 2] > head[11] + 0.16)
          found = true
        }
        assert.ok(found)
      }
    }
  }
})
