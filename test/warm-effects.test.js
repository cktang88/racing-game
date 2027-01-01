import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { endFrame, finishBuild } from '../client/build-steps.js'
import { warmEffects } from '../client/warm-grid.js'
import { gridStatus, shaderStatus } from '../client/load-progress.js'

function fixture() {
  const scene = new T.Scene(), camera = new T.Camera()
  const target = new T.WebGLRenderTarget(80, 40)
  const previous = new T.WebGLRenderTarget()
  const geometry = new T.BoxGeometry()
  geometry.setDrawRange(12, 0)
  const programs = [], reports = []
  let current = previous
  const renderer = {
    properties: { get: material => ({ currentProgram: material.userData.program }) },
    info: { programs },
    shadowMap: { enabled: false },
    getRenderTarget: () => current,
    setRenderTarget: v => { current = v }
  }
  function kit() {
    const material = new T.MeshBasicMaterial()
    material.userData.program = {}
    programs.push(material.userData.program)
    const mesh = new T.InstancedMesh(geometry, material, 2)
    mesh.count = 0
    mesh.visible = false
    return mesh
  }
  function restored() {
    assert.equal(current, previous)
    assert.deepEqual(target.viewport.toArray(), [0, 0, 80, 40])
    assert.deepEqual(target.scissor.toArray(), [0, 0, 80, 40])
    assert.equal(target.scissorTest, false)
    assert.deepEqual(geometry.drawRange, { start: 12, count: 0 })
    scene.traverse(o => {
      if (!o.isMesh) return
      assert.equal(o.count, 0)
      assert.equal(o.visible, false)
      assert.equal(o.frustumCulled, true)
      assert.equal(o.layers.mask, 1)
    })
  }
  const prepare = linked =>
    warmEffects(renderer, target, scene, camera, linked, label => reports.push(label))
  return { scene, camera, target, geometry, programs, reports, renderer, kit, prepare, restored }
}

test('hidden effect draws use one triangle per fresh program and restore the grid between slices', () => {
  const { scene, camera, target, geometry, programs, renderer, kit, prepare, restored, reports } = fixture()
  const visible = kit()
  scene.add(visible)
  const linked = new Set(programs)
  const samples = Array.from({ length: 21 }, kit)
  scene.add(...samples)
  const duplicate = new T.InstancedMesh(geometry, samples[0].material, 2)
  duplicate.visible = false
  duplicate.count = 0
  scene.add(duplicate)
  let calls = 0
  const used = []
  renderer.render = (s, c) => {
    calls++
    assert.equal(renderer.getRenderTarget(), target)
    assert.equal(s, scene)
    assert.equal(c, camera)
    assert.deepEqual(target.viewport.toArray(), [0, 0, 2, 2])
    assert.deepEqual(target.scissor.toArray(), [0, 0, 2, 2])
    assert.equal(target.scissorTest, true)
    assert.deepEqual(geometry.drawRange, { start: 0, count: 3 })
    assert.equal(visible.layers.mask, 0)
    assert.equal(duplicate.layers.mask, 0)
    const batch = s.children.filter(o => o.layers.mask)
    assert.ok(batch.length > 0 && batch.length <= 10)
    for (const o of batch) {
      assert.equal(o.count, 1)
      assert.equal(o.visible, true)
      assert.equal(o.frustumCulled, false)
      used.push(o)
    }
  }
  const work = prepare(linked)
  for (let step = work.next(); !step.done; step = work.next()) {
    assert.equal(step.value, endFrame)
    restored()
  }
  restored()
  assert.deepEqual(used, samples)
  assert.equal(calls, 3)
  assert.deepEqual(reports, ['Preparing effects'])
  const status = shaderStatus(true, reports[0])
  assert.ok(status[1] > shaderStatus(true, 'Preparing shaders', 85, 85)[1])
  assert.equal(gridStatus(status, true, 1, false), status)
})

test('a rematch skips old programs, a changed car primes only the new spare, and failure restores it', () => {
  const { scene, programs, renderer, kit, prepare, restored, reports } = fixture()
  const old = kit()
  scene.add(old)
  const linked = new Set(programs)
  renderer.render = () => assert.fail('unexpected warm draw')
  finishBuild(prepare(linked))
  const spare = kit()
  old.userData.spares = [spare]
  renderer.shadowMap.enabled = true
  finishBuild(prepare(linked))
  assert.deepEqual(reports, [])
  renderer.shadowMap.enabled = false
  renderer.render = () => {
    assert.equal(old.layers.mask, 0)
    assert.equal(spare.parent, old)
    assert.equal(spare.count, 1)
    throw new Error('driver failure')
  }
  assert.throws(() => finishBuild(prepare(linked)), /driver failure/)
  assert.equal(spare.parent, null)
  assert.equal(spare.count, 0)
  assert.equal(spare.visible, false)
  restored()
})

test('the stationary cliff cannot stand in for moving rocks sharing the same finish', () => {
  const { scene, programs, renderer, kit, prepare } = fixture()
  const cliff = { getAttributes: () => ({ position: {} }) }
  programs.push(cliff)
  const rocks = kit()
  const falling = rocks.material.userData.program
  falling.getAttributes = () => ({ position: {}, instanceMatrix: {} })
  const face = new T.Mesh(rocks.geometry, rocks.material)
  scene.add(face, rocks)
  renderer.properties.get = () => ({
    currentProgram: falling, programs: new Map([['plain', cliff], ['instances', falling]])
  })
  let draws = 0
  renderer.render = () => {
    draws++
    assert.equal(face.layers.mask, 0)
    assert.equal(rocks.layers.mask, 1)
    assert.equal(rocks.count, 1)
  }
  finishBuild(prepare(new Set([cliff])))
  assert.equal(draws, 1)
  assert.equal(face.layers.mask, 1)
  assert.equal(rocks.visible, false)
})
