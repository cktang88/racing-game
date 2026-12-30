import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { chevalier } from '../client/chevalier.js'
import { chargeSpeed, stride, readCoursers, courser } from '../client/courser.js'

const bytes = readFileSync(new URL('../public/vale/coursers.bin', import.meta.url)).buffer

function mount(group, blue, compact) {
  const horse = courser(readCoursers(bytes, compact), blue)
  const rider = chevalier(group, blue, compact)
  const { root } = rider
  const [mesh] = root.children
  const bone = name => mesh.skeleton.getBoneByName(name)
  const world = v => v.clone().applyMatrix4(root.matrixWorld)
  function pose(t) {
    const phase = t / stride + (blue ? 0.87 : 0.35)
    horse.gait(phase)
    const { y, z } = horse.seat
    const sign = blue ? -1 : 1
    root.position.set(sign * 1.14, y, sign * (1.57 - t * chargeSpeed + z))
    root.rotation.y = blue ? Math.PI : 0
    rider.pose(t, phase, y - 1.58, z)
    root.updateMatrixWorld(true)
  }
  return { rider, mesh, bone, pose, world }
}

test('each pass lines up both stirrups, gauntlets and the front surface of the opposing shield', () => {
  for (const compact of [true, false]) {
    const group = new T.Group()
    const red = mount(group, false, compact),
      blue = mount(group, true, compact)
    assert.equal(red.mesh.material, blue.mesh.material)
    assert.notEqual(red.mesh.skeleton, blue.mesh.skeleton)
    for (const [a, b] of [
      [red, blue],
      [blue, red]
    ]) {
      const { rider, mesh, pose, bone, world } = a
      const { index, attributes } = mesh.geometry
      assert.equal(rider.root.children.length, 1)
      assert.ok(index.count <= 3 * (compact ? 4600 : 10000))
      assert.ok(index.array.every(i => i < attributes.position.count))
      assert.ok(attributes.normal.array.every(Number.isFinite))
      for (const t of [-3.2, -0.32, -0.19, -0.08, 0]) {
        pose(t)
        for (const side of ['left', 'right']) {
          const sole = bone(side + ' shin').localToWorld(new T.Vector3(0, -0.482, -0.081))
          const tread = bone(side + ' stirrup').getWorldPosition(new T.Vector3())
          assert.ok(sole.distanceTo(tread) < 0.001)
          const grip = bone(side + ' gauntlet').localToWorld(new T.Vector3(0, -0.324, 0))
          assert.ok(grip.distanceTo(world(side === 'left' ? rider.rein : rider.hand)) < 0.001)
        }
      }
      b.pose(0)
      const from = b.world(b.rider.hand),
        target = world(rider.target)
      const ray = new T.Raycaster(from, target.clone().sub(from).normalize())
      const hit = ray.intersectObject(mesh, false)[0]
      assert.equal(mesh.skeleton.bones[attributes.skinIndex.getX(hit.face.a)], bone('Targe'))
      assert.ok(hit.point.distanceTo(target) < 0.01)
    }
    blue.pose(0.28)
    assert.equal(blue.rider.released, false)
    assert.ok(blue.bone('Seat').position.z === 0)
  }
})

function clearance(mesh) {
  const { position, skinIndex } = mesh.geometry.attributes
  const v = new T.Vector3()
  const lows = {}
  for (let i = 0; i < position.count; i++) {
    const name = mesh.skeleton.bones[skinIndex.getX(i)].name
    const y = mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).y
    lows[name] = Math.min(lows[name] ?? Infinity, y)
  }
  return lows
}

test('red comes off the right side with momentum, rolls and remains on the dirt while the mount leaves', () => {
  for (const compact of [true, false]) {
    const { mesh, bone, pose, rider } = mount(new T.Group(), false, compact)
    const seat = () => bone('Seat').getWorldPosition(new T.Vector3())
    pose(0.12)
    assert.equal(rider.released, true)
    const release = seat()
    pose(0.55)
    const airborne = seat()
    assert.ok(airborne.x > release.x + 0.7 && airborne.z < release.z - 1.4)
    const sequence = Array.from({ length: 45 }, (_, i) => 0.4 + i * 0.025)
    let stopped, front
    for (const t of [...sequence, 1.85, 2.05, 3, 4.2]) {
      pose(t)
      const y = clearance(mesh)
      const low = Math.min(...Object.values(y))
      assert.ok(low >= 0, 'sank below the dirt at ' + t)
      if (t >= 0.75) assert.ok(low < 0.005, 'lost contact at ' + t)
      if (t >= 1.3) {
        for (const part of ['Seat', 'Breastplate', 'left shin', 'right shin'])
          assert.ok(y[part] < 0.015, part + ' floats')
        if (!stopped) {
          stopped = seat()
          front = bone('Helm').getWorldQuaternion(new T.Quaternion())
        }
        assert.ok(stopped.distanceTo(seat()) < 0.001)
        assert.ok(y['right stirrup'] > 0.78)
        if (t === 2.05) assert.ok(front.angleTo(bone('Helm').getWorldQuaternion(new T.Quaternion())) > 0.35)
      }
    }
    pose(-0.1)
    assert.equal(rider.released, false)
    pose(0.55)
    assert.deepEqual(seat(), airborne)
  }
})
