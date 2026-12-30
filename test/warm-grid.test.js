import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { advanceBuild, endFrame, finishBuild, visitSteps } from '../client/build-steps.js'
import { gridWarmer, warmShaders } from '../client/warm-grid.js'
import { textureSteps } from '../client/textures.js'

test('the worker primes only ready, live shader programs, including across loading slices', async () => {
  const ready = Promise.withResolvers()
  const primed = []
  const programs = ['road', 'car', 'dust', 'glare'].map(name => ({
    program: {},
    isReady: () => name !== 'glare',
    getUniforms: () => primed.push(name)
  }))
  const steps = warmShaders({ info: { programs } }, ready.promise, true)
  assert.equal(steps.next().value, endFrame)
  assert.deepEqual(primed, [])
  ready.resolve()
  await ready.promise
  steps.next()
  assert.deepEqual(primed, ['road'])
  programs.splice(1, 1)[0].program = undefined
  assert.equal(finishBuild(steps), false)
  assert.deepEqual(primed, ['road', 'dust'])
})

test('a held grid requires a successful prime of every live program', async () => {
  const program = { program: {}, isReady: () => true, getUniforms() {} }
  for (const success of [true, false]) {
    const ready = Promise.withResolvers()
    const steps = warmShaders({ info: { programs: [program] } }, ready.promise, true)
    assert.equal(steps.next().value, endFrame)
    if (success) ready.resolve()
    else ready.reject(new Error('compile failed'))
    await Promise.resolve()
    assert.equal(finishBuild(steps) === true, success)
  }
})

test('shader checks stay off the controls thread and stop after timeout, failure or cancellation', async () => {
  for (const mode of ['local', 'timeout', 'failure', 'cancel']) {
    let time = 0
    const ready = Promise.withResolvers()
    const renderer = { get info() { assert.fail('queried shader state') } }
    const steps = warmShaders(renderer, ready.promise, mode !== 'local', () => time)
    assert.equal(advanceBuild(steps), false)
    if (mode === 'timeout') {
      time = 2200
      assert.equal(advanceBuild(steps), true)
    }
    if (mode === 'cancel') steps.return()
    if (mode === 'failure') ready.reject(new Error('driver unavailable'))
    else ready.resolve()
    await Promise.resolve()
    assert.equal(advanceBuild(steps), true)
  }
})

test('batch boundaries stop interactive work even with spare CPU time', () => {
  function* work() {
    yield endFrame
    return 'done'
  }
  const steps = work()
  assert.equal(advanceBuild(steps), false)
  assert.equal(advanceBuild(steps), true)
  assert.equal(finishBuild(work()), 'done')
})

test('interruptible scene walks preserve child order through hidden subtrees', () => {
  const scene = new T.Scene()
  for (let i = 0; i < 80; i++) scene.add(new T.Group().add(new T.Group()))
  scene.visible = false
  const actual = [],
    expected = []
  scene.traverse(o => expected.push(o.id))
  const steps = visitSteps(scene, o => actual.push(o.id))
  assert.equal(steps.next().done, false)
  assert.ok(actual.length < expected.length)
  finishBuild(steps)
  assert.deepEqual(actual, expected)
})

test('grid upload limits include hidden uniforms, share rematches, and respect upgrades and disposal', () => {
  const images = []
  const warm = gridWarmer({ initTexture: map => images.push(map) })
  const scan = new T.CanvasTexture({ width: 3072, height: 3072 })
  const icon = new T.CanvasTexture({ width: 64, height: 64 })
  const late = new T.CanvasTexture({ complete: false })
  const target = new T.WebGLRenderTarget(16, 16)
  const mat = { map: scan, uniforms: { icon: { value: icon } }, late, reflection: target.texture }
  const scene = new T.Group()
  scene.visible = false
  scene.material = [mat, mat]
  const steps = warm(scene)
  assert.deepEqual([...steps], [undefined, endFrame, undefined])
  assert.deepEqual(images, [scan, icon])
  finishBuild(warm(scene))
  assert.equal(images.length, 2)
  scan.needsUpdate = true
  icon.dispose()
  late.image.complete = true
  finishBuild(warm(scene))
  assert.deepEqual(images, [scan, icon, scan, late, icon])
})

test('interrupted canvas painting never poisons later maps, rematches reuse only pixels', t => {
  const old = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => ({}) }) }
  t.after(() => {
    if (old) globalThis.document = old
    else delete globalThis.document
  })
  let count = 0
  function* draw() {
    count++
    yield
  }
  const paint = () => textureSteps(8, 8, draw, 'test-pixels')
  paint().next()
  const original = finishBuild(paint())
  original.dispose()
  const next = finishBuild(paint())
  assert.equal(count, 2)
  assert.notEqual(original, next)
  assert.equal(original.image, next.image)
})
