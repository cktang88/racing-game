import test from 'node:test'
import assert from 'node:assert/strict'
import { createFilm } from '../client/film.js'
import { frameBudget } from '../client/frame-budget.js'

test('the grid can warm its cheaper lighting without changing the active menu or garage', async () => {
  const budget = frameBudget(false, false, true)
  budget.reset('auto')
  const sun = { castShadow: budget.shadows(false) }
  const preview = {}
  let current = preview
  const done = Promise.withResolvers()
  const renderer = {
    extensions: { has: () => true },
    capabilities: { maxSamples: 4 },
    info: {},
    shadowMap: { enabled: true },
    getRenderTarget: () => current,
    setRenderTarget(target) {
      current = target
    },
    compileAsync() {
      assert.ok(current.depthTexture)
      assert.equal(sun.castShadow, false)
      assert.equal(this.shadowMap.enabled, false)
      return done.promise
    }
  }
  const film = createFilm(renderer, false)
  const pending = film.compile({}, {}, sun, budget.shadows(true))
  assert.equal(current, preview)
  assert.equal(sun.castShadow, true)
  assert.equal(renderer.shadowMap.enabled, true)
  done.resolve()
  await pending
  const linked = []
  renderer.compile = (...args) => {
    linked.push(args)
    assert.ok(current.depthTexture)
    assert.equal(sun.castShadow, false)
    assert.equal(renderer.shadowMap.enabled, false)
  }
  const scene = { name: 'grid' }, view = { name: 'camera' }, mattePanel = { name: 'paint' }
  await film.compile(scene, view, sun, false, { parallel: false })
  assert.deepEqual(linked, [[scene, view]])
  linked.length = 0
  await film.compile(scene, view, sun, false, { parallel: false, mattePanel })
  assert.deepEqual(linked, [[mattePanel, view, scene], [scene, view]])
  assert.equal(current, preview)
  assert.equal(sun.castShadow, true)
  assert.equal(renderer.shadowMap.enabled, true)
  const passes = []
  renderer.compile = subject => {
    if (subject === scene) {
      assert.ok(current.depthTexture)
      passes.push('scene')
    } else {
      const { uniforms, defines } = subject.children[0].material
      if (uniforms.extent) {
        assert.equal(current, null)
        passes.push('upscale')
      } else if (current) {
        assert.equal(current.depthBuffer, false)
        passes.push(defines.RACE_FAST ? 'small fast' : 'small full')
      } else {
        assert.equal(defines.RACE_FAST, 1)
        passes.push('fast')
      }
    }
  }
  await film.compile(scene, {}, sun, true, { parallel: false, upscaling: budget.canUpscale() })
  assert.deepEqual(passes, ['upscale', 'fast', 'small fast', 'small full', 'scene'])
  assert.equal(current, preview)
  // At 1080p Performance starts with a 720p scene and a final upscale.
  // A slow countdown can turn it off, then a fast straight can re-enable it.
  const screen = { width: 1920, height: 1080, ratio: 1 }
  budget.reset('speed')
  assert.ok(budget.output(screen, true) > budget.ratio(screen, true))
  for (let i = 0; i < 16; i++) budget.frame(0.05, true)
  assert.equal(budget.lean, true)
  assert.equal(budget.output(screen, true), budget.ratio(screen, true))
  passes.length = 0
  await film.compile(scene, view, sun, budget.shadows(true), { worker: true, upscaling: budget.canUpscale() })
  assert.deepEqual(passes, ['upscale', 'fast', 'small fast', 'scene'])
  assert.equal(current, preview)
  budget.reset('ultra')
  assert.equal(budget.canUpscale(), false)
  assert.equal(frameBudget(true).canUpscale(), false)
  assert.equal(frameBudget(false, true).canUpscale(), false)
  renderer.compileAsync = () => { throw new Error('Driver unavailable') }
  await assert.rejects(film.compile({}, {}, sun, false), /Driver unavailable/)
  assert.equal(current, preview)
  assert.equal(sun.castShadow, true)
  assert.equal(renderer.shadowMap.enabled, true)
})

test('grid lighting follows quality and device limits, including a mid-race drop and recovery', () => {
  for (const software of [false, true]) for (const limited of [false, true]) {
    const budget = frameBudget(software, false, limited)
    for (const mode of ['auto', 'speed', 'ultra', 'auto']) {
      budget.reset(mode)
      const rich = mode === 'ultra' || (!software && mode === 'auto')
      assert.equal(budget.shadows(false), rich)
      assert.equal(budget.shadows(true), rich && (!limited || mode === 'ultra'))
      for (let i = 0; i < 4; i++) budget.frame(0.08, true)
      assert.equal(budget.shadows(true), mode === 'ultra')
      for (let i = 0; i < 360; i++) budget.frame(0.012, true)
      assert.equal(budget.shadows(true), rich && (!limited || mode === 'ultra'))
    }
  }
})

test('a sustained 20 fps switches lighting early and recovers pixels before costly passes', () => {
  const budget = frameBudget(false)
  budget.reset('auto')
  for (let i = 0; i < 7; i++) assert.equal(budget.frame(0.05, true), 1)
  assert.equal(budget.frame(0.05, true), 0.6875)
  assert.equal(budget.shadows(true), false)
  let scale
  for (let window = 0; window < 4; window++) {
    for (let i = 0; i < 88; i++) scale = budget.frame(1 / 60, true)
    assert.equal(scale, 0.75 + window * 0.0625)
    assert.equal(budget.shadows(true), window === 3)
  }
  // A single slow frame or a skipped callback between good ones should
  // never trigger an emergency change on its own.
  budget.reset()
  for (let i = 0; i < 7; i++) budget.frame(0.05, true)
  budget.frame(0.016, true)
  budget.frame(0.034, false)
  assert.equal(budget.frame(0.016, true), 1)
  assert.equal(budget.shadows(true), true)
})

test('a weak GPU with many CPU cores reaches the rescue tier, and one that recovers leaves it', () => {
  const screen = { width: 1920, height: 1080, ratio: 1 }
  const area = budget => 1920 * 1080 * budget.ratio(screen, true) ** 2
  for (const mode of ['auto', 'speed']) for (const limited of [false, true]) {
    const budget = frameBudget(false, false, limited)
    budget.reset(mode)
    let last = area(budget)
    for (let i = 0; i < 200; i++) {
      budget.frame(0.05, true)
      assert.ok(area(budget) <= last + 1, 'the picture grew while slow')
      last = area(budget)
    }
    assert.ok(Math.abs(last - 1280 * 720) < 1)
    assert.ok(budget.lean && budget.detail(true) < 0.5 && !budget.shadows(true))
    // The browser stretches the picture for free.
    assert.equal(budget.output(screen, true), budget.ratio(screen, true))
    for (let i = 0; i < 3000; i++) budget.frame(1 / 60, true)
    assert.equal(budget.lean, false)
    assert.ok(budget.detail(true) > 0.5)
    assert.equal(budget.output(screen, true), 1)
  }
  const maximum = frameBudget(false)
  maximum.reset('ultra')
  for (let i = 0; i < 200; i++) maximum.frame(0.05, true)
  assert.equal(maximum.ratio(screen, true), 1)
})

test('a size that keeps proving too slow is retried less and less often', () => {
  const budget = frameBudget(false)
  budget.reset('auto')
  const raises = []
  let previous = 1
  for (let t = 0; t < 120; ) {
    const dt = previous > 0.8 ? 1 / 30 : 1 / 60
    const scale = budget.frame(dt, true)
    t += dt
    if (scale > previous) raises.push(t)
    previous = scale
  }
  const gaps = raises.slice(1).map((t, i) => t - raises[i])
  assert.ok(raises.length < 12, raises.length + ' raises')
  assert.ok(gaps.at(-1) > 4 * gaps[0])
})

test('HDR multisampling follows the race and is restored for the showroom and maximum quality', () => {
  for (const software of [true, false]) {
    const samples = [],
      fast = []
    const film = createFilm(
      {
        extensions: { has: () => true },
        capabilities: { maxSamples: 4 },
        info: { reset() {} },
        getDrawingBufferSize: v => v.set(360, 180),
        setRenderTarget(target) {
          if (target?.depthTexture) samples.push(target.samples)
        },
        render(scene) {
          const shader = scene.children?.[0].material
          if (shader) fast.push(!!shader.defines.RACE_FAST)
        }
      },
      software
    )
    film({}, {}, {}, 0.69, null, true)
    film({}, {}, {}, 1, null, false)
    film({}, {}, {}, 1, null, true)
    assert.deepEqual(samples, [0, software ? 0 : 2, 0])
    assert.deepEqual(fast, software ? [true, false, true] : [true, false, false, false, false])
  }
})

test('a smaller race picture is developed first and then upscaled onto the canvas', () => {
  const targets = []
  let current
  const film = createFilm(
    {
      extensions: { has: () => true },
      capabilities: { maxSamples: 4 },
      info: { reset() {} },
      getDrawingBufferSize: v => v.set(1920, 1080),
      setRenderTarget(target) {
        current = target
      },
      render(scene) {
        const { extent } = scene.children?.[0].material.uniforms ?? {}
        targets.push([current?.width ?? 'canvas', !!extent, extent?.value.toArray()])
      }
    },
    false
  )
  film({}, {}, {}, 0.6, null, true, null, 2 / 3)
  assert.deepEqual(targets, [
    [1280, false, undefined],
    [1280, false, undefined],
    ['canvas', true, [1280, 720]]
  ])
  targets.length = 0
  film({}, {}, {}, 0.6, null, true, null, 1)
  assert.deepEqual(targets.map(t => t[0]), [1920, 'canvas'])
})
