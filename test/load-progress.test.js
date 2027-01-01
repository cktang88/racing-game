import test from 'node:test'
import assert from 'node:assert/strict'
import { buildProgress, estimateLoad, gridFrames, gridStatus, shaderStatus } from '../client/load-progress.js'
import { advanceBuild, endFrame } from '../client/build-steps.js'

test('course progress follows completed generator steps and waits for a real phase change', () => {
  const stats = buildProgress('spire')
  function* sections() {
    for (let i = 0; i < 60; i++) yield
    yield endFrame
    stats.start('scenery')
    yield endFrame
  }
  const work = sections(),
    initial = stats.value
  while (stats.value === initial) assert.equal(advanceBuild(work, stats), false)
  assert.ok(stats.value > initial)
  while (stats.label === 'Building road') advanceBuild(work, stats)
  assert.equal(stats.label, 'Building scenery')
  for (let i = 0; i < 6000; i++) stats.step()
  assert.equal(stats.value, 45)
  stats.start('cast')
  assert.equal(stats.value, 46)
  assert.equal(advanceBuild(work, stats), true)
})
test('each actual grid frame advances the meter without reporting readiness before its fence', () => {
  const pending = ['Preparing textures', 83]
  assert.equal(gridStatus(pending, false, 0, false), pending)
  for (const [software, count] of [[true, 2], [false, 3]]) {
    assert.equal(gridFrames(software), count)
    let previous = 83
    for (let i = 0; i < count; i++) {
      for (const submitted of [false, true]) {
        const [label, progress] = gridStatus(['Lighting the grid', 84], software, i, submitted)
        assert.equal(label, (submitted ? 'Finishing' : 'Rendering') + ' grid ' + (i + 1) + '/' + count)
        assert.ok(progress > previous && progress < 100)
        previous = progress
      }
    }
  }
})

test('load estimates use observed throughput and switch to elapsed time on a stall', () => {
  const t = estimateLoad()
  assert.equal(t(0, 3), '')
  assert.equal(t(400, 12), '')
  assert.equal(t(2000, 23), 'About 8 s left')
  assert.equal(t(5000, 23), '5 s elapsed')
  assert.ok(t(5400, 66).includes('left'))
  const warm = estimateLoad()
  assert.equal(warm(3000, 70), '')
  assert.equal(warm(4900, 70), '1 s elapsed')
  assert.equal(warm(5200, 96), '2 s elapsed')
})

test('late software adapter detection reserves time after the last texture upload', () => {
  const t = estimateLoad()
  assert.equal(t(0, 2, 1.4), '')
  // 41 percentage points in four seconds, then four more to the first
  // submission and six seconds for the newly detected software adapter.
  assert.equal(t(4000, 43, 6), 'About 10 s left')
  assert.equal(t(8000, 84, 6), 'About 6 s left')
  assert.equal(t(10800, 84, 6), '10 s elapsed')
  assert.equal(t(13100, 87, 6), 'About 2 s left')
  assert.equal(t(16000, 93, 6), '16 s elapsed')
})

test('compiling after a real first picture never masquerades as another grid draw', () => {
  const first = ['Lighting the grid', 84, 'first']
  const checking = ['Checking grid', 98, 'held']
  for (const software of [true, false]) {
    const [draw, start] = gridStatus(first, software, 0, false)
    assert.equal(draw, 'Rendering grid 1/' + gridFrames(software))
    const [, submitted] = gridStatus(first, software, 0, true)
    const [stage, waiting] = gridStatus(first, software, 1, false)
    assert.ok(start < submitted && submitted < waiting)
    assert.equal(stage, 'Preparing shaders')
    const partial = shaderStatus(true, 'Compiling shaders', 37, 80)
    assert.equal(partial[0], 'Compiling shaders 37/80')
    assert.ok(partial[1] > waiting && partial[1] < 94)
    assert.equal(gridStatus(partial, software, 1, false), partial)
    assert.equal(gridStatus(partial, software, 1, true), partial)
    assert.equal(gridStatus(checking, software, 1, true), checking)
    const pending = shaderStatus(true, 'Finishing GPU work')
    assert.equal(gridStatus(pending, software, 1, false), pending)
    assert.ok(pending[1] < gridStatus(['Lighting the grid', 84], software, 1, false)[1])
  }
})

test('pre-grid program counts are bounded and replace stale scenery estimates', () => {
  const start = shaderStatus(false, 'Compiling shaders')
  const half = shaderStatus(false, 'Preparing shaders', 15, 30)
  const finish = shaderStatus(false, 'Preparing shaders', 30, 30)
  assert.ok(start[1] < half[1] && half[1] < finish[1] && finish[1] < 84)
  assert.equal(half[0], 'Preparing shaders 15/30')
  assert.deepEqual(shaderStatus(false, 'Preparing shaders', 31, 30), finish)
  assert.equal(shaderStatus(true, 'Preparing shadows', 0, 0)[0], 'Preparing shadows')
  const estimate = estimateLoad(1.5)
  estimate(0, 5)
  assert.match(estimate(3000, 74), /left/)
  assert.equal(estimate(3100, start[1], 1.5, true), '3 s elapsed')
  assert.equal(estimate(5100, half[1], 1.5, true), '5 s elapsed')
})

test('a cold garage measures concurrent body and room setup separately from the first car draw', () => {
  const estimate = estimateLoad(0.9, true)
  assert.equal(estimate(0, 1), '')
  assert.equal(estimate(1650, 12, 2.5), '1 s elapsed')
  assert.equal(estimate(1850, 43, 2.5), '1 s elapsed')
  assert.equal(estimate(2020, 64, 2.5), '2 s elapsed')
  assert.equal(estimate(2080, 84, 2.5), 'About 3 s left')
  assert.equal(estimate(5120, 84, 2.5), '5 s elapsed')
})
