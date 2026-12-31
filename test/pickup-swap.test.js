import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace, stepRace } from '../shared/sim.js'
import { collect } from '../shared/items.js'
import { itemCue } from '../client/race-cues.js'

function at(type, held, extra = {}) {
  const race = createRace([{ id: 'me', ...extra }], 'lido', 'tour', 0, false)
  const [car] = race.cars
  const pickup = race.pickups.find(p => p.type === type)
  Object.assign(car, { s: pickup.s, x: pickup.x, item: held })
  collect(race, race.cars, () => {})
  return { race, car, pickup, event: race.events.find(e => e.type === 'pickup') }
}

test('the pickup you drive into is always the one you hold', () => {
  for (const type of ['bolt', 'mine', 'shield', 'turbo', 'pulse', 'hop'])
    for (const held of [null, 'bolt', 'turbo', 'hop']) {
      const { car, pickup, event } = at(type, held)
      assert.equal(car.item, type)
      if (held === type) {
        assert.equal(event, undefined)
        assert.equal(pickup.cooldown, 0)
        continue
      }
      assert.ok(pickup.cooldown > 0)
      assert.equal(event.item, type)
      assert.equal(event.from, held ?? undefined)
      assert.equal(itemCue(event)?.source, held ? itemCue({ ...event, type: 'use' }).source : undefined)
    }
})

test('every pickup charges the power, a swap included, but a magnet never grabs a swap from the next lane', () => {
  const filled = at('mine', null, { power: 'magnet' })
  assert.equal(filled.car.stats.pickups, 1)
  assert.ok(filled.car.powerTimer > 0)
  const swapped = at('mine', 'bolt', { power: 'magnet' })
  assert.equal(swapped.car.stats.pickups, 1)
  assert.ok(swapped.car.powerTimer > 0)
  const race = createRace([{ id: 'me', power: 'magnet' }], 'lido', 'tour', 0, false)
  const [car] = race.cars
  const p = race.pickups.find(p => p.type === 'mine')
  Object.assign(car, { s: p.s, x: p.x + 2.4, item: 'bolt' })
  stepRace(race, {})
  assert.equal(car.item, 'bolt')
})
