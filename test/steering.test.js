import assert from 'node:assert/strict'
import { test } from 'node:test'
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
