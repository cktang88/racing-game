import assert from 'node:assert/strict'
import test from 'node:test'
import { TRACKS } from '../shared/track.js'
import { createRace, DT, predictCar } from '../shared/sim.js'
import { compactFrame, readFrame } from '../shared/snapshot.js'
import { JUMP } from '../shared/surfaces.js'
import { stepHeight } from '../shared/launch.js'

const carAt = (track, values) =>
  Object.assign(createRace([{ id: 'line', model: 'pack', power: 'vault' }], track.id).cars[0], values)
const slope = JUMP.height / JUMP.run

test('Caldera second lap at 942 m catches a raised edge without lifting 1.566 m in a tick', () => {
  const car = carAt(TRACKS.caldera, {
    s: 2906.099303185593,
    x: -1.4850978874046112,
    v: 57.4,
    vx: -1.4152824109411672,
    yaw: -0.028583860613129813,
    yawRate: 0.04288193210552273,
    steer: 0.0000012404916495604537
  })
  const events = []
  const ctx = { obstacles: [], notify: (_, event) => events.push(event) }
  for (let i = 0; i < 7; i++) {
    const x = car.x
    predictCar(car, {}, DT, ctx)
    assert.ok(Math.abs(car.x - x) < 0.28)
    assert.equal(car.lift, 0)
    assert.equal(car.air, 0)
    assert.equal(car.turbo, 0)
    if (!i) assert.ok(car.scrape < 0 && car.v > 56 && car.vx >= 0)
  }
  assert.deepEqual(
    events.map(e => [e.type, e.source, e.side]),
    [['scrape', 'rail', -1]]
  )
})

test('both flanks of every ramp deflect a strike, including a shove from another driver', () => {
  for (const track of Object.values(TRACKS))
    for (const ramp of track.ramps)
      for (const dir of [-1, 1]) {
        for (const shove of [0, 0.383]) {
          const car = carAt(track, {
            s: ramp.s - 4,
            x: ramp.x + dir * (JUMP.half + 0.04 - shove),
            v: 57,
            vx: -dir * 11,
            driftTime: 0.3
          })
          const wire = readFrame(compactFrame({ type: 'frame', cars: [car] })).cars[0]
          const remote = { ...carAt(track, {}), ...wire }
          const events = []
          predictCar(car, { steer: -dir }, DT, { obstacles: [], notify: (_, event) => events.push(event) })
          predictCar(remote, { steer: -dir })
          assert.equal(events.length, 1)
          assert.equal(events[0].type, 'impact')
          assert.equal(events[0].side, -dir)
          assert.ok(car.vx * dir > 0 && car.v > 52 && car.v < 57)
          assert.equal(car.driftTime, 0)
          assert.equal(car.lift, 0)
          for (const key of ['vx', 'v', 'yawRate', 'lift', 'air', 'x', 's', 'driftTime', 'scrape'])
            assert.equal(remote[key], car[key], track.id + ' ' + ramp.s + ' ' + key)
        }
      }
})

test('a clipped launch loses contact, drops under gravity and pays no Skyhook bonus', () => {
  for (const track of Object.values(TRACKS))
    for (const ramp of track.ramps) {
      const car = carAt(track, {
        s: ramp.s - 5,
        x: ramp.x + JUMP.half - 0.07,
        v: 52,
        vx: 10,
        lift: slope * 7,
        tilt: Math.atan(slope)
      })
      predictCar(car, { steer: 1 })
      assert.ok(car.air > 0 && !car.rampFlight)
      for (let i = 0; i < 50 && car.air; i++) {
        const prior = car.lift
        predictCar(car, {})
        assert.ok(car.lift <= prior + 1e-5)
      }
      assert.equal(car.lift, 0)
      assert.equal(car.turbo, 0)
      assert.equal(car.powerTimer, 0)
    }
})

test('an item hop can land on the sloped deck, then launch cleanly from the lip', () => {
  for (const track of Object.values(TRACKS))
    for (const ramp of track.ramps) {
      const car = carAt(track, {
        s: ramp.s - 6,
        x: ramp.x,
        v: 52,
        vy: -10,
        lift: slope * 6 + 0.06,
        air: 0.085,
        hopFlight: true
      })
      predictCar(car, {})
      assert.equal(car.air, 0)
      assert.equal(car.hopFlight, false)
      assert.equal(car.vy, 0)
      assert.ok(Math.abs(car.lift - (JUMP.run + car.s - ramp.s) * slope) < 1e-7)
      assert.ok(car.turbo > 0 && !car.rampFlight)
      for (let i = 0; i < 10 && !car.air; i++) predictCar(car, {})
      assert.ok(car.air > 0 && car.rampFlight)
    }
})

test('crossing the lip above the deck on a hop stays airborne', () => {
  const track = TRACKS.lido,
    ramp = track.ramps[0]
  const c = carAt(track, {
    s: ramp.s + 0.86,
    x: ramp.x,
    v: 54,
    vy: -9,
    lift: JUMP.height + 0.1,
    air: 0.17,
    hopFlight: true
  })
  stepHeight(c, ramp.s - 0.04, c.x, DT, track)
  assert.ok(c.air > 0 && !c.rampFlight && c.hopFlight && !c.turbo)
})

test('a car that lands just beyond the lip stays on its line', () => {
  const track = TRACKS.lido
  const ramp = track.ramps[0]
  const c = carAt(track, { s: ramp.s + 0.4, x: ramp.x, v: 15, vy: -8, lift: 0.08, air: 0.01 })
  for (let i = 0; i < 5; i++) {
    const last = c.s
    c.s += c.v * DT
    stepHeight(c, last, c.x, DT, track)
    assert.equal(c.x, ramp.x)
    assert.equal(c.air, 0)
    assert.equal(c.lift, 0)
  }
})
