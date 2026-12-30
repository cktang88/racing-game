import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { siegeSteps, armAngle } from '../client/vale-siege.js'
import { villageBatch } from '../client/hamlet.js'
import { finishBuild } from '../client/build-steps.js'
import { TRACKS } from '../shared/track.js'
import { armRelease, cues, cueClock, towerFlight } from '../client/course-cues.js'

test('the throwing arm reaches release without a jump and returns to its initial position', () => {
  assert.ok(armAngle(0.64) > armAngle(0.65))
  assert.ok(armAngle(0.65) > armAngle(0.66))
  assert.equal(armAngle(0), armAngle(7.6))
  for (let i = 1; i < 760; i++) assert.ok(Math.abs(armAngle(i / 100) - armAngle((i - 1) / 100)) < 0.06)
})

function battery(t) {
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
  return { group, effects, animate, camera: new T.PerspectiveCamera() }
}

test('Bellfort artillery is bounded, deterministic after a seek, and still with reduced motion', t => {
  const { group, effects, animate, camera } = battery(t)
  camera.position.set(540, 80, -327)
  const arm = group.getObjectByName('Costa · Bellfort · throwing arm')
  const flames = group.getObjectByName('Bellfort · burning pitch')
  const smoke = group.getObjectByName('Bellfort · smoke')
  const colours = [flames, smoke].map(mesh => {
    assert.equal(mesh.count, 0)
    assert.equal(mesh.instanceColor.count, mesh.instanceMatrix.count)
    assert.equal(mesh.instanceColor.usage, T.DynamicDrawUsage)
    return mesh.instanceColor
  })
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
  assert.equal(flames.instanceColor, colours[0])
  assert.equal(smoke.instanceColor, colours[1])
  assert.deepEqual(pose(1.7, false), pose(5.6, false))
  camera.position.set(-440, 20, 150)
  pose(2.6, true)
  assert.equal(smoke.count, 0)
  assert.equal(flames.count, 0)
})


test('each throwing arm and stone run once on the local clock, independent of the scenery phase', t => {
  const { group, effects, animate, camera } = battery(t)
  const arms = group.children.filter(m => m.name.endsWith('throwing arm'))
  const stones = group.getObjectByName('Bellfort · trebuchet missiles')
  const ages = new Float64Array(cues.vale.length).fill(-20)
  const me = { id: 'home', s: 0 }
  let machine = 0
  for (const [i, [kind, , station]] of cues.vale.entries()) {
    if (kind !== 'cast') continue
    const arm = arms[machine++]
    me.s = station - 120
    camera.position.copy(TRACKS.vale.sample(me.s))
    function pose(time, age, live = true) {
      ages[i] = age
      animate(time, 0, camera, 1, true, live, me, ages)
      effects(time, camera, live, me, null, ages)
      return [arm.rotation.z, ...stones.instanceMatrix.array.slice(0, stones.count * 16)]
    }
    assert.deepEqual(pose(1, -10), [armAngle(0)])
    function position(offset) {
      pose(1, armRelease + offset)
      return new T.Vector3().fromArray(stones.instanceMatrix.array, 12)
    }
    // The lit sling must meet the actual rendered arm. Check velocity
    // through release as well as position, then gravity in free flight.
    const seated = position(-0.2)
    const tip = new T.Vector3(14, 0, 0).applyQuaternion(arm.quaternion).add(arm.position)
    assert.ok(tip.distanceTo(seated) < 0.0001)
    const before = position(-0.001)
    const release = position(0)
    const after = position(0.001)
    const incoming = release.clone().sub(before).multiplyScalar(1000)
    const outgoing = after.sub(release).multiplyScalar(1000)
    assert.ok(incoming.distanceTo(outgoing) < 0.5)
    const drop = position(2).y - 2 * position(1).y + release.y
    assert.ok(Math.abs(drop + 9.81) < 0.0001)
    const frame = pose(1, armRelease + 0.16)
    assert.equal(stones.count, 1)
    assert.deepEqual(pose(8, armRelease + 0.16), frame)
    assert.deepEqual(pose(8, armRelease + 0.16, false), [armAngle(0)])
    assert.equal(pose(8, armRelease + towerFlight + 0.1).length, 1)
    assert.deepEqual(pose(8, armRelease + 7.6), [armAngle(0)])
    ages[i] = -20
  }
  assert.equal(machine, 4)
})

test('speed changes after release cannot rewind a trebuchet stone', () => {
  for (const [i, [kind, trigger]] of cues.vale.entries()) {
    if (kind !== 'cast') continue
    for (const v of [12, 18, 40, 71, 85]) {
      const clock = cueClock(TRACKS.vale)
      const me = { id: 'home', v }
      const release = trigger + armRelease * 40
      for (let frame = -60; frame <= 0; frame++) {
        me.s = release + v * frame / 60
        clock(me, 12 + frame / 60)
      }
      assert.ok(Math.abs(clock(me, 12)[i] - armRelease) < 1e-6)
      me.v = 0
      assert.ok(Math.abs(clock(me, 12.25)[i] - armRelease - 0.25) < 1e-6)
    }
  }
})
