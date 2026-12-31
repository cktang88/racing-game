import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, predictCar, DT } from '../shared/sim.js'
import { TUNE, topSpeed } from '../shared/tuning.js'
import { CARS } from '../shared/models.js'
import { TRACKS } from '../shared/track.js'
import { drivingTrait, onAttack, onLanding, onPickup, surroundings } from '../shared/powers.js'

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
  // The full burst goes on top of the thrust already running.
  assert.ok(Math.abs(events[0].burst - TUNE.sting.seconds) < 1e-9)
})

test('Sentinel and Skyhook report only the earned charge that fits', () => {
  for (const power of ['aegis', 'vault']) {
    const race = drivers(power)
    const [me] = race.cars
    me.boost = 96
    const events = []
    const notify = (_, e) => events.push(e)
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

test('Pack Leader and Tempo add their advertised speed even during Turbo', () => {
  for (const power of ['pack', 'clean']) {
    const run = active => {
      const race = createRace([{ id: 'me', model: 'pack', power }], 'lido', 'sport', 0, false)
      const [me] = race.cars
      for (let i = 0; i < 300; i++) {
        Object.assign(me, { s: 30, x: 0, vx: 0, turbo: 2, active, meter: active ? 4 : 0 })
        if (power === 'clean' && !active) me.railTime = 0.02
        predictCar(me, { gas: true })
      }
      return me.v
    }
    const top = topSpeed(CARS.pack)
    assert.ok(Math.abs(run(true) - top - TUNE[power]) < 0.05, power)
    if (power === 'pack') assert.ok(Math.abs(run(false) - top) < 0.05)
  }
})
