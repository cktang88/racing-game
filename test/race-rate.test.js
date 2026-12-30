import test from 'node:test'
import assert from 'node:assert/strict'
import { raceRate } from '../client/race-rate.js'
import { preferences, preferencesPanel } from '../client/preferences.js'

test('the last drive counts accepted pictures and includes the cost of missed refreshes', () => {
  const rate = raceRate()
  for (let i = 0; i < 240; i++) {
    rate.frame((1000 * i) / 120, [true, undefined, false, undefined][i % 4], 'auto')
  }
  assert.equal(rate.latest, undefined)
  rate.frame(2000, true, 'auto')
  assert.deepEqual(rate.latest, { fps: 30, quality: 'auto' })
  for (let i = 1; i <= 120; i++) rate.frame(2000 + (1000 * i) / 60, true, 'auto')
  assert.deepEqual(rate.latest, { fps: 60, quality: 'auto' })
})

test('a pause, tab switch or graphics change starts a fresh interval and keeps the last full one available', () => {
  const rate = raceRate()
  const panel = () =>
    preferencesPanel({ ...preferences(null), quality: 'speed' }, false, 'webgl', 'cpu', rate.latest)
  assert.doesNotMatch(panel(), /FPS/)
  for (const now of [0, 500, 1000, 1500, 2000, 2120]) rate.frame(now, true, 'auto')
  rate.reset()
  rate.frame(97500, true, 'auto')
  assert.match(panel(), /Last drive · Adaptive · <b>2 FPS/)
  rate.frame(97750, true, 'speed')
  rate.frame(99500, true, 'speed')
  assert.equal(rate.latest.quality, 'auto')
  rate.frame(99750, true, 'speed')
  assert.match(panel(), /Last drive · Performance · <b>1 FPS/)
  rate.frame(103000, true, 'speed')
  assert.match(panel(), /&lt;1 FPS/)
})
