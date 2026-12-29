import test from 'node:test'
import assert from 'node:assert/strict'
import { driftCoach, driftReward } from '../client/drift-coach.js'
import { RAMP_RUB_TIME } from '../shared/launch.js'
import { TUNE, burst, driftBurst } from '../shared/tuning.js'

const track = { bend: s => (s < 35 ? 0.01 : s >= 112 && s < 185 ? -0.02 : s >= 263 ? 0.01 : 0) }
function lap(override) {
  const coach = driftCoach()
  const tips = []
  for (let s = 0; s < 330; s += 2) {
    const car = { id: 'me', s, x: 0, v: 40, railTime: s === 16 ? 0.32 : 0, ...override(s) }
    if (coach.update(track, car, s / 40)) tips.push(s)
  }
  return tips
}

test('a missed corner prompts just before the next turn, clears after entry or on drift', () => {
  const tips = lap(() => ({}))
  assert.ok(tips[0] >= 68 && tips[0] < 80)
  assert.ok(tips.includes(112))
  assert.ok(tips.at(-1) < 154)
  const started = lap(s => ({ drifting: s === 114 }))
  assert.equal(started.at(-1), 112)
  for (const action of [
    s => ({ drifting: s === 12 }),
    s => ({ drifting: s === 24 }),
    s => ({ railTime: s === 16 ? RAMP_RUB_TIME : 0 }),
    s => ({ railTime: s === 60 ? 0.32 : 0 }),
    s => ({ railTime: 0, crash: 0.3 }),
    s => ({ id: s < 50 ? 'old' : 'new' }),
    s => ({ finish: s > 50 ? 1 : null })
  ])
    assert.deepEqual(lap(action), [])
})
test('a reversal is a new corner, a brief dip in curvature is not', () => {
  const coach = driftCoach()
  const sBend = { bend: s => (s < 10 ? 0.01 : s < 16 ? 0 : s < 28 ? 0.01 : -0.01) }
  for (let s = 0; s < 40; s += 2)
    assert.equal(coach.update(sBend, { id: 'a', v: 40, s, railTime: s === 2 ? 0.32 : 0 }, s / 40), s >= 28)
  coach.reset()
  assert.equal(coach.update(sBend, { id: 'a', v: 40, s: 31 }, 1), false)
})
test('release preview includes the Flow multiplier, excludes existing burst and warns about outside line', () => {
  const car = { drifting: true, driftTime: 0.25, x: 0, turbo: 0 }
  assert.equal(driftReward(car), 'Keep sliding')
  for (const power of ['pack', 'flow'])
    for (const driftTime of [0.28, 0.5, 1.2, 1.8])
      for (const turbo of [0, 0.3, 1, 3]) {
        Object.assign(car, { power, driftTime, turbo })
        const expected = { ...car }
        burst(expected, driftBurst(driftTime) * (power === 'flow' ? TUNE.flow : 1))
        const gained = expected.turbo - turbo
        assert.equal(
          driftReward(car),
          gained < 0.01 ? 'Boost active' : 'Release +' + gained.toFixed(2) + ' s boost'
        )
        assert.equal(car.turbo, turbo)
      }
  car.x = 7
  assert.equal(driftReward(car), 'Move inside')
})
