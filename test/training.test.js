import test from 'node:test'
import assert from 'node:assert/strict'
import { trainingRace } from '../client/training.js'
import { boostControl } from '../client/preferences.js'
import { SOLO_ID } from '../client/solo.js'
import { MODELS } from '../shared/models.js'
import { TUNE } from '../shared/tuning.js'

const gas = { gas: true }
const right = { ...gas, steer: 1 }
const slide = { ...right, drift: true }

function until(session, input, check, hz = 60) {
  for (let i = 0; i < hz * 10; i++) {
    if (check()) return
    session.advance(1 / hz, input)
  }
  assert.fail('stuck at ' + JSON.stringify(session.training))
}

function reach(session, step, input, hz) {
  until(session, input, () => session.training.step === step, hz)
}

function wait(session, input = {}) {
  for (let i = 0; i < 30; i++) session.advance(0.2, input)
}

test('the lesson starts in an isolated car with no countdown, traffic, finish or idle assist', () => {
  const entry = { id: 'online', name: 'Mila', track: 'nami', model: 'flow', chassis: 'hover' }
  const lesson = trainingRace(entry)
  assert.equal(entry.track, 'nami')
  const { race, me, training } = lesson
  assert.equal(race.track, 'lido')
  assert.deepEqual(race.cars, [me])
  assert.equal(me.id, SOLO_ID)
  assert.equal(me.name, 'Mila')
  assert.equal(me.chassis, 'hover')
  assert.equal(me.bot, false)
  assert.deepEqual([...race.pickups, ...race.obstacles], [])
  lesson.fire()
  lesson.swap()
  lesson.skipFinish()
  wait(lesson, { steer: 1, boost: true })
  assert.equal(lesson.ticks, 0)
  assert.equal(training.step, 'gas')
  assert.equal(me.v, 0)
  assert.equal(lesson.complete, false)
  assert.equal(me.finish, null)
  assert.equal(lesson.cup, null)
})

function launch(lesson, hz) {
  reach(lesson, 'boost', gas, hz)
  const { me, training } = lesson
  const charge = me.boost
  const speed = me.v
  until(lesson, { boost: true }, () => training.releaseBoost, hz)
  assert.ok(me.boost < charge - 9)
  assert.ok(me.v > speed)
  wait(lesson, { boost: true })
  assert.equal(training.scale, 0)
  reach(lesson, 'steer', gas, hz)
}

test('learning to turn requires the correct input and a real charged drift', () => {
  const lesson = trainingRace({ model: 'flow' })
  const { me, training, race } = lesson
  launch(lesson)
  wait(lesson, { ...gas, steer: -1 })
  assert.equal(training.step, 'steer')
  assert.equal(training.scale, 0)
  const at = race.time
  wait(lesson, gas)
  assert.equal(race.time, at)
  reach(lesson, 'drift', right)
  wait(lesson, right)
  assert.equal(training.step, 'drift')
  assert.equal(me.driftTime, 0)
  assert.equal(me.stats.drifts, 0)
  reach(lesson, 'release', slide)
  wait(lesson, slide)
  assert.ok(me.drifting && me.driftTime >= TUNE.driftReady)
  wait(lesson, right)
  wait(lesson, { drift: true })
  assert.equal(me.stats.drifts, 0)
  until(lesson, {}, () => training.burst)
  assert.equal(me.stats.drifts, 1)
  assert.equal(training.reward, race.events.find(e => e.type === 'drift').burst)
  const remaining = me.turbo
  wait(lesson, {})
  assert.ok(remaining > 0 && me.turbo === remaining)
  const banked = me.boost
  reach(lesson, 'done', gas)
  assert.ok(me.boost >= banked)
  assert.equal(me.turbo, 0)
  assert.ok(me.s > 100)
  assert.equal(training.progress, 1)
  assert.equal(lesson.complete, false)
  assert.equal(me.finish, null)
  const ended = race.time
  wait(lesson, { boost: true })
  assert.equal(race.time, ended)
})

test('interrupting any input holds the same car in place, including a partial slide', () => {
  const lesson = trainingRace({ model: 'pack' })
  const { race, me } = lesson
  until(lesson, gas, () => me.v > 12)
  const initial = structuredClone(race)
  wait(lesson)
  assert.deepEqual(race, initial)
  launch(lesson)
  reach(lesson, 'drift', right)
  until(lesson, slide, () => me.driftTime > 0.2)
  lesson.pause(true)
  const frozen = structuredClone(race)
  wait(lesson, slide)
  lesson.pause(false)
  wait(lesson, right)
  wait(lesson, { ...slide, brake: true })
  wait(lesson, { drift: true })
  assert.deepEqual(race, frozen)
  assert.equal(lesson.me, me)
  assert.equal(lesson.race, race)
  reach(lesson, 'release', slide)
  reach(lesson, 'done', gas)
})

for (const model of MODELS) {
  test(model + ' can complete the lesson with delayed two-thumb controls or an analog stick', () => {
    for (const [steer, hz] of [
      [1, 10],
      [0.24, 60],
      [0.55, 144]
    ]) {
      for (const power of ['flow', 'pack', 'clean', 'apex']) {
        const lesson = trainingRace({ model, power })
        launch(lesson, hz)
        wait(lesson, gas)
        reach(lesson, 'drift', { steer, gas: true }, hz)
        wait(lesson, { steer })
        reach(lesson, 'release', { steer, drift: true }, hz)
        wait(lesson, { steer, drift: true })
        reach(lesson, 'done', gas, hz)
        assert.equal(lesson.me.stats.drifts, 1)
        assert.equal(lesson.me.onPad, false)
        assert.equal(lesson.me.railTime, 0)
      }
    }
  })
}

test('interpolated slow motion advances between physics ticks and never steps backwards', () => {
  const lesson = trainingRace({ model: 'pack' })
  const { training } = lesson
  let s = lesson.me.s,
    time = 0,
    samples = 0
  for (let i = 0; i < 2500 && training.step !== 'done'; i++) {
    const input =
      training.step === 'boost' && !training.releaseBoost
        ? { boost: true }
        : training.step === 'steer'
          ? right
          : training.step === 'drift'
            ? slide
            : gas
    const tick = lesson.ticks
    lesson.advance(1 / 144, i % 53 === 0 ? {} : input)
    const view = lesson.presentation()
    assert.ok(view.cars[0].s >= s && view.time >= time)
    if (view.cars[0].s > s && lesson.ticks === tick && training.scale < 1) samples++
    s = view.cars[0].s
    time = view.time
  }
  assert.equal(training.step, 'done')
  assert.ok(samples > 150)
})

test('paired tap spends stored boost and then controls the drift separately', () => {
  const lesson = trainingRace({ model: 'pack' })
  const { training } = lesson
  const pair = boostControl({ tapBoost: true, pairDrift: true }, () => {})
  reach(lesson, 'boost', gas)
  pair.read({ ...gas, boost: true })
  until(lesson, pair.read(gas), () => training.releaseBoost)
  pair.read({ ...gas, boost: true })
  reach(lesson, 'steer', pair.read(gas))
  reach(lesson, 'drift', right)
  pair.read({ ...right, boost: true })
  reach(lesson, 'release', pair.read(right))
  assert.equal(lesson.me.manualBurn, false)
  until(lesson, pair.read({ ...gas, boost: true }), () => training.burst)
  reach(lesson, 'done', pair.read(gas))
})
