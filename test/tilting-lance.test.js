import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { tiltingLance } from '../client/tilting-lance.js'
import { chevalier } from '../client/chevalier.js'
import { chargeSpeed, courser, readCoursers, stride } from '../client/courser.js'

const bytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer
function joust(compact) {
  const lists = new T.Group(),
    rig = readCoursers(bytes, compact)
  const mounts = [false, true].map(blue => {
    const rider = chevalier(lists, blue, compact),
      mount = courser(rig, blue)
    const hand = new T.Vector3(),
      target = new T.Vector3()
    const sign = blue ? -1 : 1
    function pose(t) {
      const phase = t / stride + (blue ? 0.06 : 0.48)
      mount.gait(phase)
      const { y, z } = mount.seat
      const root = rider.root
      root.position.set(sign * 1.14, y, sign * (1.57 - t * chargeSpeed + z))
      root.rotation.y = blue ? Math.PI : 0
      rider.pose(t, phase, y - 1.58, z)
      root.updateMatrixWorld(true)
      hand.copy(rider.hand).applyMatrix4(root.matrixWorld)
      target.copy(rider.target).applyMatrix4(root.matrixWorld)
    }
    pose(0)
    return { blue, hand, target, pose, rider }
  })
  const [red] = mounts
  red.pose(0.116)
  const release = red.hand.clone()
  red.pose(0)
  const draw = mounts.map((m, i) => {
    const other = mounts[1 - i]
    const pose = tiltingLance(lists, m.blue, compact, m.hand, other.target, release)
    return t => pose(t, m.hand, other.target)
  })
  function frame(t) {
    for (const m of mounts) m.pose(t)
    for (const pose of draw) pose(t)
    lists.updateMatrixWorld(true)
  }
  return { mounts, frame, lances: lists.children }
}

const forward = bone => new T.Vector3(0, 1, 0).applyQuaternion(bone.quaternion)
test('each crown reaches the opposing targe and the dipping spirals pass over one another', () => {
  for (const compact of [true, false]) {
    const { mounts, frame, lances } = joust(compact)
    assert.equal(lances.length, 2)
    const lengths = mounts.map((m, i) => m.hand.distanceTo(mounts[1 - i].target))
    for (const [i, mesh] of lances.entries()) {
      assert.ok(mesh.geometry.index.count <= 3 * (compact ? 845 : 1850))
      assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
      assert.ok(lengths[i] > 3.16 && lengths[i] < 3.53)
    }
    for (let j = -50; j <= 0; j++) {
      frame(j / 500)
      const [a, b] = mounts.map((m, i) => new T.Ray(m.hand.clone(), forward(lances[i].skeleton.bones[0])))
      const gap = a.distanceSqToSegment(b.origin, b.at(lengths[1], new T.Vector3()))
      assert.ok(gap > 0.077 ** 2)
    }
    for (const [i, mesh] of lances.entries()) {
      const enemy = mounts[1 - i]
      const from = mounts[i].hand
      const axis = forward(mesh.skeleton.bones[0])
      const crown = from.clone().addScaledVector(axis, lengths[i])
      assert.ok(crown.distanceTo(enemy.target) < 1e-5)
      const v = new T.Vector3()
      let far = 0
      const index = mesh.geometry.index
      for (let j = 0; j < mesh.geometry.drawRange.count; j++) {
        mesh.getVertexPosition(index.getX(j), v)
        far = Math.max(far, v.sub(from).dot(axis))
      }
      assert.ok(Math.abs(far - lengths[i]) < 1e-5)
      const target = enemy.rider.root.children[0]
      const hit = new T.Raycaster(from, axis).intersectObject(target, false)[0]
      assert.ok(hit.point.distanceTo(crown) < 0.01)
    }
  }
})

test('the broken shafts follow gravity, bounce, then settle on the timber or guard after a seek', () => {
  for (const compact of [true, false]) {
    const { lances, frame } = joust(compact)
    const [red, blue] = lances
    const intact = red.geometry.drawRange.count
    const shiver = red.skeleton.bones[1],
      butt = red.skeleton.bones[0]
    const heights = []
    for (const t of [0.15, 0.25, 0.35]) {
      frame(t)
      heights.push(shiver.position.y)
    }
    assert.ok(Math.abs((heights[2] - 2 * heights[1] + heights[0]) / 0.1 ** 2 + 9.81) < 0.001)
    assert.ok(intact < red.geometry.drawRange.count)
    const first = shiver.matrix.clone()
    frame(0.116)
    const released = butt.position.clone()
    frame(0.11601)
    assert.ok(butt.position.distanceTo(released) < 0.001)
    const v = new T.Vector3()
    for (const t of [0.6, 0.9, 1, 1.17, 1.49, 1.93, 2.38, 3]) {
      frame(t)
      for (const mesh of lances) {
        const { position, skinIndex } = mesh.geometry.attributes
        const low = new Float64Array(mesh.skeleton.bones.length).fill(Infinity)
        for (let i = 0; i < position.count; i++) {
          const j = skinIndex.getX(i)
          mesh.getVertexPosition(i, v)
          low[j] = Math.min(low[j], v.y)
          assert.ok(v.y > -0.001 && Math.abs(v.x) < 4.2)
        }
        if (t === 3) {
          if (mesh === blue) assert.ok(low[0] > 0.9)
          assert.ok(low.slice(mesh === blue ? 1 : 0).every(y => Math.abs(y) < 0.001))
        }
      }
    }
    frame(-1)
    assert.equal(red.geometry.drawRange.count, intact)
    frame(0.35)
    assert.deepEqual(shiver.matrix, first)
  }
})

test('the vamplate and counterweight clear the rider while lowering the tip and recoiling', () => {
  const { mounts, lances, frame } = joust(false)
  const v = new T.Vector3()
  for (const t of [
    -2.72, -2.61, -2.1, -1.7, -1.29, -0.8, -0.37, -0.08, 0, 0.04, 0.07, 0.11, 0.17, 0.59, 1.2
  ]) {
    frame(t)
    for (const [i, { rider, hand }] of mounts.entries()) {
      if (rider.released) continue
      const mesh = rider.root.children[0]
      const { position, skinIndex } = mesh.geometry.attributes
      const axis = forward(lances[i].skeleton.bones[0])
      for (let n = 0; n < position.count; n++) {
        mesh.getVertexPosition(n, v).applyMatrix4(mesh.matrixWorld).sub(hand)
        const h = v.dot(axis)
        if (h < -0.65 || h > 0.22) continue
        const bone = mesh.skeleton.bones[skinIndex.getX(n)]
        if (bone.name === 'right gauntlet' && h > -0.11 && h < 0.072) continue
        const r = h < -0.15 ? 0.038 : h < 0.072 ? 0.021 : h < 0.098 ? 0.128 : 0.128 - 0.7 * (h - 0.098)
        if (v.lengthSq() - h * h < r * r) assert.fail(bone.name + ' intersects the shaft at ' + t)
      }
    }
  }
})
