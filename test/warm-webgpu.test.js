import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferAttribute, BufferGeometry, Mesh, Scene, PerspectiveCamera, RenderTarget } from 'three/webgpu'
import { pass } from 'three/tsl'
import { GridRenderer } from '../client/webgpu.js'
import { warmTiers } from '../client/warm-webgpu.js'

test('the Three pass hands off its grid callback and restores its target before yielding', async () => {
  const world = pass(new Scene(), new PerspectiveCamera())
  const output = new RenderTarget()
  const ready = Promise.withResolvers()
  const progress = () => {}
  class Probe extends GridRenderer {
    compileAsync() {
      assert.equal(this.getRenderTarget(), world.renderTarget)
      assert.equal(this.gridProgress, progress)
      return ready.promise
    }
  }
  const renderer = new Probe({ canvas: { width: 1, height: 1 } })
  renderer.setRenderTarget(output)
  const pending = renderer.compileGrid(world, progress)
  assert.equal(renderer.getRenderTarget(), output)
  assert.equal(renderer.gridProgress, undefined)
  ready.resolve()
  await pending
})

function grid(rich = true) {
  const scene = new Scene(), hidden = new Mesh()
  hidden.visible = false
  scene.add(hidden)
  const reports = [], draws = []
  const compiled = Promise.withResolvers(), submitted = Promise.withResolvers()
  const renderer = {
    shadowMap: { enabled: rich },
    frame: 0,
    updateFrame(dt) {
      assert.equal(dt, 0)
      this.frame++
    },
    compileGrid(world, progress) {
      assert.equal(world, rich ? 'rich' : 'fast')
      assert.equal(hidden.visible, true)
      this.progress = progress
      return compiled.promise
    },
    backend: { device: { queue: { onSubmittedWorkDone: () => submitted.promise } } }
  }
  let scale = 1
  const tier = world => ({
    world,
    render() {
      assert.equal(renderer.frame, draws.length + 1)
      draws.push([world, scale, renderer.shadowMap.enabled, hidden.visible])
    }
  })
  const options = {
    renderer, scene, prepare() {}, effects: rich && tier('rich'), fast: tier('fast'),
    paint(fraction, draw) {
      scale = fraction
      draw()
      scale = 1
    },
    wanted: () => true,
    report: (...args) => reports.push(args)
  }
  return { options, hidden, renderer, reports, draws, compiled, submitted }
}

test('grid reports completed shader work, primes both output paths and waits for submitted draws', async () => {
  const { options, hidden, renderer, reports, draws, compiled, submitted } = grid()
  let finished = false
  const pending = warmTiers(options).then(() => { finished = true })
  assert.equal(hidden.visible, false)
  renderer.progress({ loaded: 2, total: 7 })
  assert.deepEqual(reports, [['Compiling shaders'], ['Compiling shaders', 2, 7]])
  assert.deepEqual(draws, [])
  renderer.progress({ loaded: 7, total: 7 })
  compiled.resolve()
  await compiled.promise
  assert.deepEqual(reports.slice(2), [
    ['Compiling shaders', 7, 7], ['Preparing shadows'], ['Preparing adaptive shaders'], ['Finishing GPU work']
  ])
  assert.deepEqual(draws, [
    ['rich', 0.9375, true, true], ['rich', 1, true, false],
    ['fast', 2 / 3, false, true], ['fast', 1, false, false]
  ])
  assert.equal(renderer.shadowMap.enabled, true)
  assert.equal(finished, false)
  submitted.resolve()
  await pending
})

test('a grid starting on the fast tier primes upscaling without enabling shadows', async () => {
  const { options, renderer, reports, draws, compiled, submitted } = grid(false)
  compiled.resolve()
  submitted.resolve()
  await warmTiers(options)
  assert.deepEqual(reports, [['Compiling shaders'], ['Preparing upscaling'], ['Finishing GPU work']])
  assert.deepEqual(draws, [['fast', 2 / 3, false, true], ['fast', 1, false, false]])
  assert.equal(renderer.shadowMap.enabled, false)
})

test('each large buffer is submitted once even when its mesh shares a shader with another road section', async () => {
  const { options, renderer, hidden, draws, compiled, submitted } = grid(false)
  const section = (vertices, indices = 3) => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices * 3), 3))
    geometry.setIndex(new BufferAttribute(new Uint16Array(indices), 1))
    return new Mesh(geometry, hidden.material)
  }
  const first = section(3), small = section(6), hill = section(8000), bend = section(8000)
  const copy = hill.clone(), indexed = section(3, 36000)
  const sections = [first, small, hill, copy, bend, indexed]
  options.scene.add(...sections)
  for (const mesh of sections) mesh.layers.set(3)
  const layers = () => sections.map(mesh => mesh.layers.isEnabled(0))
  renderer.compileGrid = () => {
    assert.deepEqual(layers(), [true, false, true, false, true, true])
    return compiled.promise
  }
  options.fast.render = () => draws.push(layers())
  const pending = warmTiers(options)
  assert.ok(sections.every(mesh => mesh.layers.mask === 8))
  compiled.resolve()
  submitted.resolve()
  await pending
  assert.deepEqual(draws, [
    [true, false, false, false, false, false],
    [false, false, false, false, false, false]
  ])
})

test('solid paint cannot consume the UV upload needed by a second car with the same vinyl', async () => {
  const { options, renderer, compiled, submitted } = grid(false)
  const vinyl = new Mesh().material
  vinyl.map = {}
  const body = () => {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(27000), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(18000), 2))
    return geometry
  }
  const shell = body()
  const paint = new Mesh(shell), wrap = new Mesh(shell, vinyl), copy = wrap.clone()
  options.scene.add(new Mesh(body(), vinyl), paint, wrap, copy)
  renderer.compileGrid = () => {
    assert.ok(paint.layers.isEnabled(0))
    assert.ok(wrap.layers.isEnabled(0))
    assert.ok(!copy.layers.isEnabled(0))
    return compiled.promise
  }
  compiled.resolve()
  submitted.resolve()
  await warmTiers(options)
  assert.ok(copy.layers.isEnabled(0))
})

test('late callbacks and draws stay out of the next grid when a compile is superseded', async () => {
  const { options, renderer, reports, draws, compiled } = grid()
  let current = true
  const pending = warmTiers({ ...options, wanted: () => current })
  current = false
  renderer.progress({ loaded: 1, total: 1 })
  compiled.resolve()
  await pending
  assert.deepEqual(reports, [['Compiling shaders']])
  assert.deepEqual(draws, [])
})

test('a failed fast draw releases hidden meshes and restores the renderer shadow setting', async () => {
  const { options, renderer, hidden, compiled } = grid()
  compiled.resolve()
  options.fast.render = () => { throw new Error('draw failed') }
  await assert.rejects(warmTiers(options), /draw failed/)
  assert.equal(renderer.shadowMap.enabled, true)
  assert.equal(hidden.visible, false)
})
