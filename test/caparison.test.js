import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { caparison } from '../client/caparison.js'
import { chevalier } from '../client/chevalier.js'
import { tiltingLance } from '../client/tilting-lance.js'
import { courser, readCoursers, stride } from '../client/courser.js'

const data = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer

function harness(blue, compact) {
  const horse = courser(readCoursers(data, compact), blue)
  const rider = chevalier(new T.Group(), blue, compact)
  const update = caparison(horse, rider, blue, compact)
  const [, cloth, reins] = horse.root.children
  function pose(t) {
    const phase = t / stride + (blue ? 0.06 : 0.48)
    horse.gait(phase)
    rider.root.position.copy(horse.seat)
    rider.pose(t, phase, horse.seat.y - 1.58, horse.seat.z)
    update(t, phase)
    horse.root.updateMatrixWorld(true)
    rider.root.updateMatrixWorld(true)
  }
  return { horse, rider, cloth, reins, pose }
}

test('the barding follows the existing courser skeleton and streams at the hem', () => {
  for (const compact of [true, false])
    for (const blue of [true, false]) {
      const { horse, rider, cloth, pose } = harness(blue, compact)
      assert.equal(horse.root.children.length, 3)
      assert.equal(cloth.skeleton, horse.body.skeleton)
      assert.equal(cloth.material, rider.root.children[0].material)
      assert.equal(cloth.castShadow, !compact)
      const { index, attributes } = cloth.geometry
      const { position, skinIndex, skinWeight } = attributes
      assert.ok(index.count <= 3 * (compact ? 2400 : 8200))
      assert.ok(index.array.every(i => i < position.count))
      for (const attr of Object.values(attributes)) assert.ok(attr.array.every(Number.isFinite))
      assert.ok(skinIndex.array.every(j => j < horse.bones.length))
      pose(-0.42)
      const p = new T.Vector3()
      let hem = 0
      for (let i = 0; i < position.count; i++) {
        const w = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i)
        assert.ok(Math.abs(1 - w) < 1e-6)
        if (skinIndex.getX(i) > 1 || position.getY(i) >= 0.7) continue
        cloth.getVertexPosition(i, p)
        assert.ok(p.y > 0.25)
        if (Math.abs(p.x) > 0.27) hem++
      }
      assert.ok(hem > 50)
      const initial = cloth.morphTargetInfluences.slice()
      pose(-0.32)
      assert.notDeepEqual(cloth.morphTargetInfluences, initial)
      pose(-0.42)
      assert.deepEqual(cloth.morphTargetInfluences, initial)
    }
})

test('both reins meet the moving bit and gauntlet, then fall onto the bay alone', () => {
  for (const compact of [true, false])
    for (const blue of [true, false]) {
      const { horse, rider, reins, pose } = harness(blue, compact)
      const { position } = reins.geometry.attributes
      const halfway = position.count / 2
      const endpoint = i =>
        new T.Vector3()
          .fromBufferAttribute(position, i)
          .lerp(new T.Vector3().fromBufferAttribute(position, i + 1), 0.5)
      const gauntlet = rider.root.children[0].skeleton.getBoneByName('left gauntlet')
      for (const t of [-1.42, -0.63, 0, 0.116, 0.51, 1.4, 3.1]) {
        pose(t)
        const grip = gauntlet.localToWorld(new T.Vector3(0, -0.324, 0))
        const neck = new T.Vector3(0, 1.619, -0.513).applyMatrix4(horse.bones[2].matrix)
        for (const side of [-1, 1]) {
          const start = side === -1 ? 0 : halfway
          const bit = new T.Vector3(side * 0.083, 1.187, -1.359).applyMatrix4(horse.bones[5].matrix)
          assert.ok(endpoint(start).distanceTo(bit) < 0.001)
          const held = blue || t <= 0.116
          assert.ok(endpoint(start + halfway - 2).distanceTo(held ? grip : neck) < 0.001)
        }
      }
      pose(0.26)
      const released = position.array.slice()
      pose(-0.12)
      pose(0.26)
      assert.deepEqual(position.array, released)
    }
})

test('the grey’s crest clears the dipping shaft as the rider lowers his aim', () => {
  for (const compact of [true, false]) {
    const blue = harness(true, compact),
      red = harness(false, compact)
    // Rotate the near horse into the tilt frame. The lance takes its
    // length and yaw from the separation at the instant of impact.
    const facing = new T.Vector3(-1, 1, -1)
    const separation = new T.Vector3(2.28, 0, 3.14)
    const shaft = new T.Ray(),
      target = new T.Vector3()
    function sample(t) {
      blue.pose(t)
      red.pose(t)
      shaft.origin.copy(blue.rider.hand).add(blue.horse.seat).multiply(facing)
      target.copy(red.rider.target).add(red.horse.seat).add(separation)
    }
    sample(0)
    const lists = new T.Group()
    const aim = tiltingLance(lists, true, compact, shaft.origin, target)
    const butt = lists.children[0].skeleton.bones[0]
    const p = new T.Vector3()
    for (const t of [-1.2, -0.452, -0.24, -0.11, -0.074, -0.064, 0]) {
      sample(t)
      aim(t, shaft.origin, target)
      shaft.direction.set(0, 1, 0).applyQuaternion(butt.quaternion)
      for (let i = 0; i < blue.cloth.geometry.attributes.position.count; i++) {
        blue.cloth.getVertexPosition(i, p).multiply(facing)
        assert.ok(shaft.distanceSqToPoint(p) > 0.039 ** 2)
      }
    }
  }
})
