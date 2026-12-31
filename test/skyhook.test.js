import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, DT, predictCar, stepRace } from '../shared/sim.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'
import { linedUp, onLanding } from '../shared/powers.js'
import { TUNE } from '../shared/tuning.js'
import { itemCue, powerCue } from '../client/race-cues.js'
import { guide } from '../client/power-guide.js'

function landing(values = {}) {
  const race = createRace([{ id: 'driver', model: 'flow', power: 'vault' }])
  const [car] = race.cars
  race.cars.length = 1
  Object.assign(car, { s: 336, v: 52, boost: 0, rampFlight: true, air: DT / 2, lift: 0.04, vy: -8 }, values)
  return { race, car }
}

test('Skyhook rewards the direction of the car and its motion at landing', () => {
  const { vault } = TUNE
  assert.ok(vault.straight > vault.seconds)
  for (const [override, straight] of [
    [{}, true],
    [{ vx: -2.7, yaw: 0.065 }, true],
    [{ vx: 2.7, yaw: -0.065 }, true],
    [{ vx: 2.81 }, false],
    [{ vx: -2.81 }, false],
    [{ yaw: 0.071 }, false],
    [{ yaw: -0.071 }, false],
    [{ railTime: 0.1 }, false],
    [{ hit: 0.1 }, false],
    [{ crash: 0.1 }, false],
    [{ braking: true }, false]
  ]) {
    const { car } = landing(override)
    assert.equal(linedUp(car), straight)
    const cues = []
    const notify = (_, event) => cues.push(event)
    onLanding(car, notify)
    onLanding(car, notify)
    assert.equal(cues.length, 1)
    assert.equal(cues[0].source === 'straight', straight)
    assert.equal(car.turbo, straight ? vault.straight : vault.seconds)
    assert.equal(car.boost, vault.charge)
    assert.equal(car.powerTimer, car.turbo)
    assert.equal(car.powerCooldown, vault.cooldown)
    assert.ok(!car.rampFlight)
  }
})

test('A stand-alone jump cannot earn Skyhook and an earlier burst limits the extra thrust', () => {
  const { car } = landing({ rampFlight: false, hopFlight: true })
  let award
  const notify = (_, event) => (award = event)
  onLanding(car, notify)
  assert.equal(award, undefined)
  assert.equal(car.turbo, TUNE.hop)
  Object.assign(car, { rampFlight: true, turbo: TUNE.bank, boost: 99 })
  onLanding(car, notify)
  assert.equal(car.turbo, TUNE.bank)
  assert.equal(award.gain, 1)
  assert.equal(award.burst, 0)
  assert.equal(itemCue(award).text, '+1 boost')
})

test('Skyhook feedback agrees with prediction, server and compact event replay', () => {
  assert.ok(guide.vault[1].includes(TUNE.vault.straight + ' s'))
  for (const vx of [0, 6]) {
    const { race, car } = landing({ vx })
    const expected = structuredClone(car)
    const cue = powerCue()
    assert.equal(cue.update(car, 0).label, vx ? 'Straighten up' : 'Hold the line')
    predictCar(expected, { gas: true })
    stepRace(race, { driver: { gas: true } })
    assert.equal(car.turbo, expected.turbo)
    assert.equal(car.powerTimer, expected.powerTimer)
    assert.equal(car.boost, expected.boost)
    const event = race.events.find(e => e.type === 'power')
    const packed = compactFrame({ ...race, type: 'frame' })
    assert.ok(packed.events.every(Array.isArray))
    const restored = readFrame(JSON.parse(JSON.stringify(packed)))
    assert.equal(restored.events[0].source, event.source)
    assert.equal(itemCue(event).source, vx ? 'Skyhook' : 'Clean landing')
  }
})
