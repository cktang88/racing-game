import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { siegeSteps, armAngle } from '../client/vale-siege.js'
import { villageBatch } from '../client/hamlet.js'
import { finishBuild } from '../client/build-steps.js'
import { TRACKS } from '../shared/track.js'

test('the throwing arm reaches release without a jump and returns to its initial position', () => {
  assert.ok(armAngle(0.64) > armAngle(0.65))
  assert.ok(armAngle(0.65) > armAngle(0.66))
  assert.equal(armAngle(0), armAngle(7.6))
  for (let i = 1; i < 760; i++) assert.ok(Math.abs(armAngle(i / 100) - armAngle((i - 1) / 100)) < 0.06)
})

test('Bellfort artillery is bounded, deterministic after a seek, and still with reduced motion', t => {
  const gradient = { addColorStop() {} }
  const ctx = { createRadialGradient: () => gradient, fillRect() {} }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    delete globalThis.document
  })
  t.mock.method(T.TextureLoader.prototype, 'load', () => new T.Texture())
  const group = new T.Group()
  const b = villageBatch(group, false)
  const effects = finishBuild(siegeSteps(group, TRACKS.vale, b, false))
  const animate = b.finish(TRACKS.vale)
  const camera = new T.PerspectiveCamera()
  camera.position.set(540, 80, -327)
  const arm = group.getObjectByName('Costa · Bellfort · throwing arm')
  const flames = group.getObjectByName('Bellfort · burning pitch')
  const smoke = group.getObjectByName('Bellfort · smoke')
  function pose(time, live) {
    animate(time, 0, camera, 1, true, live)
    effects(time, camera, live)
    for (const mesh of [flames, smoke]) assert.ok(mesh.count <= mesh.instanceMatrix.count)
    return [arm.rotation.z, flames.count, smoke.count, ...flames.instanceMatrix.array.slice(0, 16)]
  }
  const before = pose(1.7, true)
  assert.notDeepEqual(pose(3.55, true), before)
  for (let i = 0; i < 480; i++) pose(i / 60, true)
  assert.deepEqual(pose(1.7, true), before)
  assert.deepEqual(pose(1.7, false), pose(5.6, false))
  camera.position.set(-440, 20, 150)
  pose(2.6, true)
  assert.equal(smoke.count, 0)
  assert.equal(flames.count, 0)
})
