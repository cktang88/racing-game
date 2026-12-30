import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { courser, readCoursers, strikes, chargeSpeed, stride } from '../client/courser.js'

const bytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
test('Bellfort shares canter frames between two independent, weighted mounts in either resolution', () => {
  assert.ok(bytes.byteLength < 350000)
  for (const compact of [true, false]) {
    const rig = readCoursers(bytes, compact)
    const a = courser(rig, false),
      b = courser(rig, true)
    assert.notEqual(a.bones[0], b.bones[0])
    assert.notEqual(a.body.geometry.attributes.color, b.body.geometry.attributes.color)
    assert.equal(a.body.geometry.attributes.position, b.body.geometry.attributes.position)
    const g = a.body.geometry,
      { position, skinIndex, skinWeight } = g.attributes
    assert.ok(g.index.count <= (compact ? 5200 : 14800) * 3)
    assert.ok(g.index.array.every(i => i < position.count))
    assert.ok(skinIndex.array.every(i => i < a.bones.length))
    for (let i = 0; i < skinWeight.count; i++) {
      const w = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i)
      assert.ok(Math.abs(w - 1) < 1e-6)
    }
    const before = b.seat.clone()
    a.gait(0.5)
    assert.ok(Math.abs(before.y - a.seat.y) > 0.06)
    assert.deepEqual(b.seat, before)
    a.gait(-1)
    assert.deepEqual(a.seat, before)
  }
})

test('each cantering hoof plants within 4 mm of one mark on the tilt, including between samples', () => {
  const rider = courser(readCoursers(bytes, false), false)
  for (const [i, phase] of strikes.entries()) {
    const support = i < 2 ? 0.245 : 0.275
    const z = [],
      y = []
    for (let j = 0; j <= 120; j++) {
      const elapsed = (support * j) / 120
      rider.gait(phase + elapsed)
      z.push(rider.toes[i].z - chargeSpeed * elapsed * stride)
      y.push(Math.abs(rider.toes[i].y))
    }
    assert.ok(Math.max(...z) - Math.min(...z) < 0.004, 'hoof slide ' + i)
    assert.ok(Math.max(...y) < 0.004, 'support height ' + i)
    rider.gait(phase + 0.51)
    assert.ok(rider.toes[i].y > 0.16, 'return swing ' + i)
  }
})
