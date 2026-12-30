import test from 'node:test'
import assert from 'node:assert/strict'
import { buildProgress, estimateLoad, gridFrames, gridStatus } from '../client/load-progress.js'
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
