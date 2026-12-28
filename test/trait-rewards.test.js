import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, predictCar, DT } from '../shared/sim.js'
import { TUNE } from '../shared/tuning.js'
import { TRACKS } from '../shared/track.js'
import { drivingTrait, onAttack, onLanding, onPickup, onUse, surroundings } from '../shared/powers.js'

function drivers(power, other = 'pack') {
  const race = createRace([
    { id: 'me', model: 'flow', power },
    { id: 'rival', model: 'flow', power: other }
  ])
  race.cars.length = 2
  race.cars.forEach((c, i) => Object.assign(c, { x: 0, s: 30 - 4 * i, v: 45 }))
  return race
}

test('Live Wire gains more beside an active boost and never stacks with a second car', () => {
  const [me, rival] = drivers('relay').cars
  rival.boosting = true
  function charge(distance, duplicate = false) {
    Object.assign(me, { s: 30, x: 0, boost: 0, v: 45 })
    rival.s = me.s - distance
    const cars = duplicate ? [me, rival, { ...rival, id: 'extra' }] : [me, rival]
    surroundings(me, cars, me.s, TRACKS.lido, DT)
    predictCar(me, { gas: true })
    return me.boost
  }
  const far = charge(18)
  const close = charge(5)
  assert.ok(close > far)
  assert.equal(charge(5, true), close)
  assert.equal(charge(20), TUNE.baseRecharge * DT)
  assert.equal(me.meter, 0)
  rival.boosting = false
  assert.equal(charge(5), TUNE.baseRecharge * DT)
  rival.boosting = true
  rival.route = 1
  assert.equal(charge(5), TUNE.baseRecharge * DT)
})

test('Tempo loses progress on loose ground and starts over after a wall strike', () => {
  const [me] = drivers('clean').cars
  const drive = () => drivingTrait(me, 0, DT)
  for (let i = 0; i < 242; i++) drive()
  assert.equal(drive(), TUNE.clean)
  me.muddy = true
  assert.equal(drive(), 0)
  assert.ok(me.meter < 4 && me.meter > 3.9)
  me.muddy = false
  for (let i = 0; i < 5; i++) drive()
  assert.equal(drive(), TUNE.clean)
  me.railTime = 0.2
  assert.equal(drive(), 0)
  assert.equal(me.meter, 0)
})

test('Apex rewards the inside line only while the tyres have clean contact', () => {
  const [me] = drivers('apex').cars
  const drive = () => drivingTrait(me, 0.012, DT)
  const before = me.boost
  me.x = -3
  assert.equal(drive(), 0)
  me.x = 3
  me.air = 0.5
  assert.equal(drive(), 0)
  assert.equal(me.boost, before)
  me.air = 0
  assert.equal(drive(), TUNE.apex)
  assert.equal(me.boost, before + DT * TUNE.apexCharge)
})

test('Bullseye pays once per salvo and reports only the charge and burst actually added', () => {
  const [me] = drivers('sting').cars
  Object.assign(me, { boost: 97, turbo: 1 })
  const events = []
  const attack = () => onAttack(me, (_, e) => events.push(e))
  attack()
  attack()
  assert.equal(me.stats.hits, 2)
  assert.equal(events.length, 1)
  assert.equal(events[0].gain, 3)
  assert.equal(events[0].burst, me.turbo - 1)
  assert.equal(me.boost, 100)
  assert.ok(events[0].burst > 0 && events[0].burst < TUNE.sting.seconds)
})

test('Copycat, Sentinel and Skyhook report only the earned charge that fits', () => {
  for (const power of ['mimic', 'aegis', 'vault']) {
    const race = drivers(power)
    const [me, other] = race.cars
    me.boost = 96
    const events = []
    const notify = (_, e) => events.push(e)
    if (power === 'mimic') onUse(race, [{ car: other, item: 'pulse' }], notify, TRACKS.lido)
    if (power === 'aegis') {
      onPickup(me, notify)
      onPickup(me, notify)
    }
    if (power === 'vault') {
      me.rampFlight = true
      onLanding(me, notify)
    }
    assert.equal(events.length, 1, power)
    assert.equal(events[0].gain, 4, power)
    assert.equal(me.boost, 100, power)
    assert.equal(events[0].burst ?? 0, me.turbo, power)
  }
})
