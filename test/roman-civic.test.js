import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { senator, gatheredArm, salutingArm } from '../client/roman-civic.js'

const weights = t => [Math.max(0, -t), Math.max(0, t)]

test('the collar, folds and fingertips keep the same silhouette at both distances', () => {
  const point = new T.Vector3()
  for (const cut of [senator, gatheredArm, salutingArm]) {
    const pair = [false, true].map(small => new T.Mesh(cut(small)))
    assert.ok(pair[1].geometry.index.count < pair[0].geometry.index.count * 0.4)
    for (const gather of [-1, -0.5, 0, 0.5, 1]) {
      for (const lift of [-1, 0, 1]) {
        const boxes = pair.map(mesh => {
          const pose = [...weights(gather), ...weights(lift)]
          mesh.morphTargetInfluences = pose.slice(0, mesh.morphTargetInfluences.length)
          const box = new T.Box3()
          for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
            box.expandByPoint(mesh.getVertexPosition(i, point))
          }
          return box
        })
        for (const corner of ['min', 'max'])
          assert.ok(boxes[0][corner].distanceTo(boxes[1][corner]) < 0.021, cut.name)
      }
    }
  }
})

test('the supporting fingers touch the drape and the neck stays visible above the collar', () => {
  const point = new T.Vector3()
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 0, -1))
  const front = (mesh, x, y) => {
    ray.ray.origin.set(x, y, 1)
    return ray.intersectObject(mesh)[0]?.point.z ?? -Infinity
  }
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide })
  for (const small of [false, true]) {
    const cloth = new T.Mesh(senator(small), material)
    const arm = new T.Mesh(gatheredArm(small), material)
    for (const gather of [-1, -0.6, -0.2, 0, 0.5, 0.7, 1]) {
      arm.morphTargetInfluences = weights(gather)
      cloth.morphTargetInfluences = [...weights(gather), 0, 0]
      for (const y of [1.462, 1.49, 1.53]) {
        assert.ok(front(arm, 0, y) > front(cloth, 0, y))
      }
      let contact = Infinity
      for (let i = 0; i < arm.geometry.attributes.position.count; i++) {
        arm.getVertexPosition(i, point)
        if (point.x > 0.1 || point.y > 1.38) continue
        contact = Math.min(contact, point.z - front(cloth, point.x, point.y))
      }
      assert.ok(contact > -0.011 && contact < 0.017, 'hand to cloth distance ' + contact)
    }
  }
})
