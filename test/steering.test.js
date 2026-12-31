import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createRace, predictCar } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { traction } from '../shared/vehicle.js'

function lateral(x, steer, { k = 0, drifting = false, route = 0, bot = false, rank = 1 } = {}) {
  const state = {
    steer,
    x,
    v: 52,
    vx: 0,
    yaw: 0,
    yawRate: 0,
    lat: 0,
    long: 0,
    drifting,
    route,
    bot,
    rank,
    air: 0,
    muddy: false,
    oil: 0
  }
  // Compare settled steering commands after the tyres have left peak slip.
  for (let i = 0; i < 30; i++) traction(state, k, 0, 1 / 60)
  return state.vx
}

test('steering softens only the outward approach to the shoulder', () => {
  for (const sign of [-1, 1]) {
    const center = lateral(0, sign)
    assert.equal(lateral(5 * sign, sign), center)
    assert.equal(lateral(7.5 * sign, -sign), -center)
    assert.equal(lateral(1.8 * sign, sign, { route: 1 }), center)
    const middle = lateral(6 * sign, sign) * sign
    const edge = lateral(7.5 * sign, sign) * sign
    assert.ok(middle < center * sign && edge < middle && edge > 0)
  }
})

test('the shoulder cannot reverse steering on a fast apex or a partial controller turn', () => {
  for (const sign of [-1, 1]) {
    const turn = sign * 0.025
    assert.ok(sign * lateral(sign * 7.5, sign, { k: turn, drifting: true }) > 0)
    assert.ok(sign * lateral(sign * 7.5, sign * 0.35) > 0)
  }
})

test('shoulder response is the same for a leading player and a trailing bot', () => {
  for (const x of [-7.7, -6, 5.9, 7.7]) {
    for (const steer of [-1, -0.4, 0.35, 1]) {
      assert.equal(lateral(x, steer), lateral(x, steer, { bot: true, rank: 8 }))
    }
  }
})

function atSpeed(s, x, bot = false) {
  const car = createRace([{ id: 'me', model: 'pack' }], 'lido').cars[0]
  return Object.assign(car, { s, x, v: 55, boost: 0, bot, rank: bot ? 8 : 1 })
}

test('a controlled partial turn can charge both broad bends, then finish on release', () => {
  for (const [s, direction] of [
    [76, 1],
    [1440, -1]
  ]) {
    for (const bot of [false, true]) {
      for (const ending of [
        { drift: false, steer: direction * 0.375 },
        { drift: true, steer: 0 }
      ]) {
        const car = atSpeed(s, direction * 1.8, bot)
        for (let i = 0; i < 27; i++) {
          const bend = TRACKS.lido.bend(car.s) * direction
          assert.ok(bend > 0.004 && bend < 0.008)
          predictCar(car, { gas: true, drift: true, steer: direction * 0.375 })
          assert.ok(car.drifting)
        }
        assert.ok(car.driftTime >= 0.35)
        assert.equal(predictCar(car, ending), 'drift')
        assert.equal(car.drifting, false)
        assert.equal(car.driftTime, 0)
        assert.ok(car.turbo > 0)
        assert.notEqual(predictCar(car, ending), 'drift')
      }
    }
  }
})

test('drift requires intent, preserves tight turns, and cannot charge down a straight', () => {
  const active = (s, steer, extra) => {
    const car = atSpeed(s, 0)
    predictCar(car, { gas: true, drift: true, steer, ...extra })
    return car.drifting
  }
  assert.equal(active(76, 0.234375), false)
  assert.equal(active(76, 0.25), true)
  assert.equal(active(76, -1), false)
  assert.equal(active(76, 0.375, { brake: true }), false)
  assert.equal(active(76, 0.375, { drift: false }), false)
  assert.equal(active(76, 0), false)
  assert.equal(active(2174, 1), false)
  assert.equal(active(1669, 0.25), true)
})

test('drift entry at 60 km/h, feathering and a clean short release', () => {
  const car = atSpeed(76, 0)
  const drive = steer => predictCar(car, { gas: true, drift: true, steer })
  car.v = 16.5
  drive(0.5)
  assert.equal(car.drifting, false)
  car.v = 16.8
  drive(0.25)
  assert.ok(car.drifting)
  for (let i = 0; i < 21; i++) drive(0.15)
  assert.ok(car.drifting)
  assert.equal(drive(0), 'drift')
  assert.ok(car.turbo > 0.39)
  assert.equal(car.drifting, false)
})
