import test from 'node:test'
import assert from 'node:assert/strict'
import { trainingRace } from '../client/training.js'
import { boostControl } from '../client/preferences.js'
import { SOLO_ID } from '../client/solo.js'
import { CARS, MODELS } from '../shared/models.js'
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

test('learning to turn requires the correct input and a real charged drift', () => {
  const lesson = trainingRace({ model: 'flow' })
  const { me, training, race } = lesson
  reach(lesson, 'steer', gas)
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
  assert.ok(training.reward > 0)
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
  reach(lesson, 'boost', gas)
  assert.ok(me.boost >= banked)
  assert.equal(training.cut, 1)
  assert.equal(training.retries, 0)
  assert.equal(me.turbo, 0)
  assert.equal(me.s, -12)
  const speed = me.v
  assert.ok(speed > CARS.flow.cruise * 0.8)
  const charge = me.boost
  wait(lesson, gas)
  assert.equal(me.boost, charge)
  reach(lesson, 'done', { boost: true })
  assert.ok(me.manualBurn && me.v > speed + 13)
  assert.ok(me.boost < charge - 15)
  assert.equal(training.progress, 1)
  assert.equal(lesson.complete, false)
  assert.equal(me.finish, null)
  const ended = race.time
  wait(lesson, { boost: true })
  assert.equal(race.time, ended)
})

test('a stall restarts the launch and a missed slide restores the turn checkpoint', () => {
  const lesson = trainingRace({ model: 'pack' })
  const { race, me, training } = lesson
  until(lesson, gas, () => me.v > 12)
  wait(lesson)
  assert.equal(training.retries, 1)
  assert.equal(me.v, 0)
  reach(lesson, 'steer', gas)
  const s = me.s
  reach(lesson, 'drift', right)
  until(lesson, slide, () => me.drifting)
  lesson.pause(true)
  const frozen = structuredClone(race)
  wait(lesson, slide)
  assert.deepEqual(race, frozen)
  lesson.pause(false)
  until(lesson, { ...slide, brake: true }, () => training.retries === 2)
  assert.equal(me.s, s)
  assert.equal(training.step, 'steer')
  assert.equal(lesson.me, me)
  assert.equal(lesson.race, race)
  assert.equal(me.driftTime, 0)
  assert.equal(race.events.length, 0)
  assert.ok(training.retry)
  reach(lesson, 'drift', right)
  assert.equal(training.retry, '')
  until(lesson, slide, () => me.driftTime > 0.2)
  lesson.advance(0.005, right)
  assert.equal(training.retries, 3)
  assert.equal(training.step, 'steer')
  assert.equal(me.driftTime, 0)
  assert.equal(me.stats.drifts, 0)
  reach(lesson, 'drift', right)
  reach(lesson, 'release', slide)
  reach(lesson, 'boost', gas)
  lesson.retry()
  assert.equal(training.step, 'boost')
  reach(lesson, 'done', { boost: true })
  lesson.retry()
  assert.equal(training.step, 'gas')
  assert.equal(training.progress, 0)
})

for (const model of MODELS) {
  test(model + ' can complete the lesson with delayed two-thumb controls or an analog stick', () => {
    for (const [steer, hz] of [
      [1, 10],
      [0.24, 60],
      [0.55, 144]
    ]) {
      const lesson = trainingRace({ model })
      reach(lesson, 'steer', gas, hz)
      wait(lesson, gas)
      reach(lesson, 'drift', { steer, gas: true }, hz)
      wait(lesson, { steer })
      reach(lesson, 'release', { steer, drift: true }, hz)
      wait(lesson, { steer, drift: true })
      reach(lesson, 'boost', gas, hz)
      reach(lesson, 'done', { boost: true }, hz)
      assert.equal(lesson.training.retries, 0)
      assert.equal(lesson.me.onPad, false)
    }
  })
}

test('paired tap can start and release a drift, then spend stored boost with a separate press', () => {
  const lesson = trainingRace({ model: 'pack' })
  const { training } = lesson
  const pair = boostControl({ tapBoost: true, pairDrift: true }, () => {})
  reach(lesson, 'steer', gas)
  reach(lesson, 'drift', right)
  pair.read({ ...right, boost: true })
  reach(lesson, 'release', pair.read(right))
  assert.equal(lesson.me.manualBurn, false)
  until(lesson, pair.read({ ...gas, boost: true }), () => training.burst)
  pair.read(gas)
  reach(lesson, 'boost', pair.read({ ...gas, boost: true }))
  assert.equal(training.releaseBoost, true)
  wait(lesson, pair.read(gas))
  assert.equal(training.step, 'boost')
  lesson.advance(0.05, pair.read({ ...gas, boost: true }))
  assert.equal(training.releaseBoost, false)
  pair.read(gas)
  reach(lesson, 'done', pair.read({ ...gas, boost: true }))
  assert.equal(training.retries, 0)
})
