import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { advanceBuild, endFrame, finishBuild, visitSteps } from '../client/build-steps.js'
import { gridWarmer, revealShaders, warmShaders } from '../client/warm-grid.js'
import { bothSides } from '../client/both-sides.js'
import { createFilm } from '../client/film.js'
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

test('worker counts linked programs, revisits outstanding shaders and stops on a driver timeout', async () => {
  for (const timeout of [true, false]) {
    let waiting = true, clock = 0
    const reports = [], primed = []
    const renderer = {
      extensions: { has: key => key === 'KHR_parallel_shader_compile' },
      info: { programs: ['late', 'ready'].map(name => ({
        program: {}, isReady: () => name === 'ready' || !waiting, getUniforms: () => primed.push(name)
      })) }
    }
    const steps = warmShaders(renderer, Promise.resolve(), true, () => clock, 10, (...args) => reports.push(args))
    assert.equal(steps.next().value, endFrame)
    await Promise.resolve()
    let result
    do result = steps.next()
    while (!result.done && result.value !== endFrame)
    assert.equal(result.value, endFrame)
    assert.deepEqual(primed, ['ready'])
    assert.deepEqual(reports.at(-1), ['Preparing shaders', 1, 2])
    if (timeout) clock = 10
    else waiting = false
    assert.equal(finishBuild(steps), !timeout)
    assert.deepEqual(primed, timeout ? ['ready'] : ['ready', 'late'])
    assert.deepEqual(reports.at(-1), ['Preparing shaders', timeout ? 1 : 2, 2])
  }
})

test('grid prepares shared detached traffic textures and shaders without keeping the model in the scene', async () => {
  const scene = new T.Scene(), a = new T.Group(), b = new T.Group()
  scene.add(a, b)
  const image = new T.CanvasTexture({ width: 32, height: 32 })
  const close = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial({ map: image }))
  a.userData.spares = [close, null]
  b.userData.spares = [close]
  const uploads = [], stages = []
  const renderer = {
    initTexture: map => uploads.push(map),
    extensions: { has: () => true },
    capabilities: { maxSamples: 4 }, info: {}, shadowMap: { enabled: false },
    getRenderTarget: () => null, setRenderTarget() {},
    compile(root) {
      assert.deepEqual(root.children, [a, b, close])
    }
  }
  finishBuild(gridWarmer(renderer)(scene))
  assert.deepEqual(uploads, [image])
  const film = createFilm(renderer, true)
  const options = { worker: true, report: label => stages.push(label) }
  await film.compile(scene, {}, {}, false, options)
  assert.deepEqual(stages, ['Compiling shaders'])
  assert.deepEqual(scene.children, [a, b])
  assert.equal(close.parent, null)
  renderer.compile = () => { throw new Error('link failed') }
  await assert.rejects(film.compile(scene, {}, {}, false, options), /link failed/)
  assert.equal(close.parent, null)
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

test('WebGPU warm-up reveals one hidden example per shader, leaves lights alone and restores the scene', () => {
  const scene = new T.Scene(), hidden = new T.Group()
  hidden.visible = false
  const paint = new T.MeshBasicMaterial(), glow = new T.MeshBasicMaterial()
  const box = new T.BoxGeometry(), bare = new T.BoxGeometry().deleteAttribute('uv')
  const a = new T.Mesh(box, paint), b = new T.Mesh(box.clone(), paint), c = new T.Mesh(bare, paint)
  const batch = new T.InstancedMesh(box, paint, 2)
  const effect = new T.Mesh(box, glow), child = new T.Mesh(bare, glow)
  const off = new T.PointLight(), on = new T.PointLight()
  b.add(child)
  hidden.add(effect, off)
  scene.add(a, b, c, batch, hidden, on)
  const state = () => {
    const list = []
    scene.traverse(o => list.push([o.visible, o.frustumCulled, o.layers.mask]))
    return list
  }
  const before = state()
  const undo = revealShaders(scene)
  for (const mesh of [a, c, batch, effect, child]) assert.ok(mesh.layers.mask && !mesh.frustumCulled)
  assert.equal(b.layers.mask, 0)
  assert.ok(hidden.visible && b.visible && on.visible)
  assert.equal(off.visible, false)
  undo()
  assert.deepEqual(state(), before)
})

test('WebGPU warm-up covers everything Three writes into a shader, distant scenery and parts fitted later', () => {
  const scene = new T.Scene(), paint = new T.MeshBasicMaterial(), box = new T.BoxGeometry()
  const crowd = new T.InstancedMesh(box, paint, 12), larger = new T.InstancedMesh(box, paint, 40)
  const twin = new T.InstancedMesh(box, paint, 12)
  const mirrored = new T.Group()
  mirrored.scale.x = -1
  const flipped = new T.Mesh(box, paint)
  mirrored.add(flipped)
  const walker = size => {
    const shape = new T.PlaneGeometry(1, 1, size)
    shape.morphAttributes.position = [shape.attributes.position.clone()]
    return new T.Mesh(shape, paint)
  }
  const near = walker(2), tall = walker(5)
  const far = new T.Mesh(box, new T.MeshBasicMaterial())
  far.layers.set(1)
  const car = new T.Group(), body = new T.Mesh(box, new T.MeshBasicMaterial())
  car.userData.spares = [body, null]
  // A party that mirrors itself holds on to both windings, even as repeats.
  const party = new T.Mesh(box, paint)
  party.userData.spares = bothSides(party)
  const [upright, reversed] = party.userData.spares
  scene.add(new T.Mesh(box, paint), crowd, larger, twin, mirrored, near, tall, far, car, party)
  const undo = revealShaders(scene)
  const camera = new T.Camera()
  for (const mesh of [crowd, larger, flipped, near, tall, far, body, upright, reversed]) assert.ok(mesh.layers.test(camera.layers))
  assert.equal(twin.layers.mask, 0)
  assert.equal(body.parent, car)
  undo()
  assert.equal(body.parent, null)
  assert.equal(far.layers.mask, 2)
})

test('completed GPU stages extend only the active wait, with an absolute cap', () => {
  for (const progress of [0, 7, 16]) {
    let time = 0, last = 0
    const job = warmShaders({}, new Promise(() => {}), false, () => time, 10, undefined, () => last)
    assert.equal(job.next().value, endFrame)
    time = 10
    last = Math.min(7, progress)
    assert.equal(job.next().done, progress === 0)
    if (progress === 0) continue
    time = 17
    last = progress
    assert.equal(job.next().done, progress === 7)
    time = 20
    assert.equal(job.next().done, true)
  }
})
