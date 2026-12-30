import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { stitchHand } from '../client/roman-hand.js'
import { tailor } from '../client/tailor.js'
import { legionary, pilumGrip, shieldGrip } from '../client/roman-costume.js'

test('both cuts of each Meridian hand share the wrist, fingertip reach and sampled palm shading', () => {
  for (const pose of ['open', 'relaxed', 'closed']) {
    const cuts = [false, true].map(small => {
      const cut = tailor()
      stitchHand(cut, pose, small, (x, y, z) => [x, y, z])
      const hand = cut.finish()
      const { position, color } = hand.attributes
      assert.ok(hand.index.array.every(i => i < position.count))
      assert.ok(hand.index.count <= 3 * (small ? 90 : 250))
      assert.ok(color.array.every(Number.isFinite))
      assert.ok(new Set(color.array).size > 4)
      hand.computeBoundingBox()
      const { min, max } = hand.boundingBox
      assert.ok(min.y < 0.012 && min.y > -0.02)
      assert.ok(max.y > (pose === 'closed' ? 0.09 : 0.15) && max.y < 0.19)
      return hand
    })
    assert.ok(cuts[1].boundingBox.max.distanceTo(cuts[0].boundingBox.max) < 0.016)
  }
})

test('fingers curl down the outside of the curved shield at both distances', () => {
  for (const small of [true, false]) {
    const p = shieldGrip(small).attributes.position
    let fingertips = 0,
      thumb = 0
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      if (x > -0.02 || p.getY(i) >= 0.5) continue
      const clearance = p.getZ(i) + 0.96 * x * x
      if (clearance < 0) {
        assert.ok(clearance < -0.01 && x < -0.13, 'thumb behind the binding')
        thumb++
      } else {
        assert.ok(clearance > 0.001 && clearance < 0.045, 'finger clearance ' + clearance)
        fingertips++
      }
    }
    assert.ok(fingertips >= 6)
    if (!small) assert.ok(thumb > 0)
  }
})

test('the spear passes between the curled fingers and the palm throughout the salute', () => {
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  const ray = new T.Raycaster(new T.Vector3(-0.344, 1.32, 1), new T.Vector3(0, 0, -1))
  for (const small of [false, true]) {
    const guard = new T.Mesh(legionary(small), material)
    const fist = new T.Mesh(pilumGrip(small), material)
    for (const height of [1.3, 1.32, 1.325]) {
      ray.ray.origin.y = height
      const hand = ray.intersectObject(fist)
      for (const salute of [0, 0.5, 1]) {
        guard.morphTargetInfluences = [salute, 1]
        const shaft = ray.intersectObject(guard)
        assert.equal(shaft.length, 2)
        const thickness = shaft[0].distance - hand[0].distance
        assert.ok(thickness > 0.003 && thickness < 0.03)
        assert.ok(hand.at(-1).distance > shaft[1].distance)
      }
    }
  }
})
