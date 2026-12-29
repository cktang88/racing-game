import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { headMesh, faceUV, skinTones } from '../client/faces.js'

test('Meridian actors retain their head pivots and occupy one texture tile at either level', () => {
  assert.equal(new Set(skinTones).size, 8)
  for (let slot = 0; slot < skinTones.length; slot++) {
    for (const compact of [true, false]) {
      const geometry = headMesh(slot, compact)
      const { positions, indices, uv, normals, skin } = geometry
      assert.equal(geometry, headMesh(slot, compact))
      assert.equal(uv.length * 3, positions.length * 2)
      assert.equal(positions.length, normals.length)
      assert.ok(normals.every(Number.isFinite))
      assert.ok(positions.every(c => Math.abs(c) < 0.33))
      const y = positions.filter((_, i) => i % 3 === 1)
      assert.ok(Math.min(...y) < -0.04 && Math.max(...y) > 0.16)
      assert.ok(indices.every(i => 3 * i < positions.length))
      assert.ok(skin >= 3 * 176 && skin <= indices.length && skin % 3 === 0)
      assert.ok(indices.length <= 3 * (compact ? 190 : 1060))
      for (let i = 0; i < uv.length; i += 2) {
        const [u, v] = faceUV(slot, uv[i], uv[i + 1])
        assert.equal(Math.floor(u * 4), slot % 4)
        assert.equal(Math.floor((1 - v) * 2), slot >> 2)
      }
    }
  }
  const texture = readFileSync('public/faces.webp')
  assert.equal(texture.toString('ascii', 8, 12), 'WEBP')
  assert.ok(texture.length < 150000)
})
