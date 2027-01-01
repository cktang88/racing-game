import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import test from 'node:test'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { createRace, DT, predictCar, RAMPS } from '../shared/sim.js'
import { CARS } from '../shared/models.js'
import { sample } from '../shared/track.js'
import { solveChassis, steeringDemand, suspension, traction, wheelMotion } from '../shared/vehicle.js'

function driver(overrides = {}) {
  const car = createRace([{ id: 'local' }]).cars[0]
  return Object.assign(car, { s: 20, x: 0, v: 50 }, overrides)
}

function close(actual, expected, tolerance = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected} ± ${tolerance}, got ${actual}`)
}

test('the wheel droops only as it clears the road and reaches full extension in flight', () => {
  const car = driver({ air: 1 })
  const state = suspension()
  solveChassis(state, car, 0, DT)
  const travel = lift => {
    car.lift = lift
    return wheelMotion(state, car, 1, 1.41, 0.35).travel
  }
  close(travel(0), 0)
  assert.ok(travel(0.045) < 0 && travel(0.045) > -0.045)
  close(travel(2.5), -0.048)
})

test('rolling speed follows tyre radius, braking reduces spin and a drift spins up the rear axle', () => {
  const car = driver({ v: 28 })
  const state = suspension()
  solveChassis(state, car, 0, DT)
  const wheel = (z, r = 0.35) => wheelMotion(state, car, 1, z, r)
  const cruise = wheel(-1.4).omega
  close(cruise * 0.35, car.v)
  close(wheel(1.4, 0.465).omega * 0.465, car.v)
  car.braking = true
  assert.ok(wheel(-1.4).omega < cruise && wheel(-1.4).omega > 0)
  car.braking = false
  car.drifting = true
  close(wheel(-1.4).omega, cruise)
  assert.ok(wheel(1.4).omega > cruise)
  car.v = 0
  close(wheel(1.4).omega, 0)
})

test('inside front wheel turns tighter and travels a shorter arc on both left and right bends', () => {
  for (const sign of [-1, 1]) {
    const car = driver({ steer: sign * 0.35 })
    const state = suspension()
    solveChassis(state, car, sign * 0.02, DT)
    const inside = wheelMotion(state, car, sign, -1.4, 0.35)
    const outside = wheelMotion(state, car, -sign, -1.4, 0.35)
    assert.ok(inside.steering * sign > outside.steering * sign)
    assert.ok(outside.steering * sign > 0)
    assert.ok(inside.omega < outside.omega)
    close(wheelMotion(state, car, sign, 1.4, 0.35).steering, 0)
  }
})

test('tyres lose lateral authority in mud and in the air under heavy slip', () => {
  const response = options => {
    const car = driver({ steer: -1, ...options })
    traction(car, 0.022, 0, DT)
    assert.ok(car.vx < 0)
    return Math.abs(car.vx)
  }
  const dry = response({})
  const mud = response({ muddy: true })
  const air = response({ air: 0.6 })
  assert.ok(dry > mud && mud > air)
})

test('cornering pushes an unsteered car outward, drifting produces countersteer and damped return', () => {
  const free = driver()
  traction(free, 0.012, 0, DT)
  assert.ok(free.vx < 0)
  const car = driver({ steer: 1, drifting: true })
  const state = suspension()
  for (let i = 0; i < 24; i++) traction(car, 0.012, 0, DT)
  solveChassis(state, car, 0.012, DT)
  assert.ok(car.vx > 0 && car.yaw > 0.2)
  assert.ok(wheelMotion(state, car, 1, -1.4, 0.35).steering < 0)
  car.steer = 0
  car.drifting = false
  traction(car, 0, 0, DT)
  assert.ok(car.yaw > 0.1)
  for (let i = 0; i < 60; i++) traction(car, 0, 0, DT)
  solveChassis(state, car, 0, DT)
  for (const value of [car.yaw, car.yawRate, car.vx, state.steer]) close(value, 0, 0.002)
})

test('lateral tyre drag damps a small slide consistently across prediction substeps', () => {
  const results = []
  for (const hz of [60, 120, 240]) {
    const car = driver({ vx: 1.5 })
    for (let i = 0; i < hz / 5; i++) {
      const before = car.vx
      traction(car, 0, 0, 1 / hz)
      assert.ok(car.vx > 0 && car.vx < before)
    }
    assert.ok(car.vx < 0.3)
    results.push(car.vx)
  }
  for (const speed of results) close(speed, results[0], 0.005)
})

test('post-boost speed falls to zero and braking slows the car faster', () => {
  const coast = driver({ v: 65 })
  const brake = driver({ v: 65 })
  for (let i = 0; i < 15; i++) {
    predictCar(coast)
    predictCar(brake, { brake: true })
  }
  assert.ok(brake.v < coast.v && coast.v < 65)
  assert.ok(brake.long < coast.long && coast.long < 0)
  for (let i = 0; i < 120; i++) {
    predictCar(coast)
    predictCar(brake, { brake: true })
    assert.ok(brake.v >= 0)
  }
  assert.ok(coast.v > 0 && coast.v < CARS[coast.model].cruise)
  for (let i = 0; i < 420; i++) predictCar(coast)
  close(coast.v, 0)
  close(brake.v, 0)
  assert.ok(brake.s < coast.s)
})

test('suspension pitches under acceleration and braking, rolls under side load and settles', () => {
  const state = suspension()
  const car = driver()
  function settle(long, lat) {
    car.long = long
    car.lat = lat
    for (let i = 0; i < 60; i++) solveChassis(state, car, 0, DT)
  }
  settle(15, 0)
  assert.ok(state.pitch > 0)
  assert.ok(state.corners[0].height > 0 && state.corners[2].height < 0)
  close(state.roll, 0)
  settle(-25, 0)
  assert.ok(state.pitch < 0 && state.corners[0].height < 0)
  settle(0, 15)
  assert.ok(state.roll > 0 && state.corners[0].height < state.corners[1].height)
  settle(0, -15)
  assert.ok(state.roll < 0)
  settle(0, 0)
  for (const corner of state.corners) {
    close(corner.height, 0, 0.0001)
    close(corner.velocity, 0, 0.001)
  }
})

test('riding one kerb lifts only that side of the car', () => {
  const state = suspension()
  const car = driver({ x: 7.8 })
  for (let i = 0; i < 10; i++) solveChassis(state, car, 0, DT)
  assert.ok(state.roll > 0 && state.heave > 0)
  for (const z of [-1.4, 1.4]) {
    close(wheelMotion(state, car, -1, z, 0.35).travel, 0)
    assert.ok(wheelMotion(state, car, 1, z, 0.35).travel > 0)
  }
})

test('chassis substeps reproduce the same load changes and landing at 10 to 120 Hz', () => {
  function run(hz) {
    const state = suspension()
    const car = driver()
    const samples = []
    for (const [air, long, lat] of [
      [0, 40, -20],
      [1, 0, 0],
      [0, -36, 20],
      [0, 0, 0]
    ]) {
      Object.assign(car, { air, long, lat })
      for (let i = 0; i < hz / 5; i++) {
        solveChassis(state, car, 0.014, 1 / hz)
        for (const corner of state.corners) assert.ok(Math.abs(corner.height) < 0.1)
      }
      samples.push(state.heave, state.roll, state.pitch)
    }
    return samples
  }
  const reference = run(120)
  for (const hz of [60, 30, 15, 10]) run(hz).forEach((value, i) => close(value, reference[i]))
})

test('each ramp unloads the wheels, compresses the chassis once on landing and recovers', () => {
  for (const ramp of RAMPS) {
    const car = driver({ x: ramp.x, s: ramp.s - 13 })
    const state = suspension()
    let peak = 0,
      lowest = 0,
      landings = 0
    for (let i = 0; i < 100; i++) {
      const wasFlying = state.air
      predictCar(car)
      solveChassis(state, car, sample(car.s).curvature, DT)
      if (state.air) {
        peak = Math.max(car.lift, peak)
        assert.ok(wheelMotion(state, car, 1, -1.4, 0.35).travel < 0)
      }
      if (wasFlying && !state.air) landings++
      if (landings) lowest = Math.min(lowest, state.heave)
    }
    assert.ok(peak > 2 && lowest < -0.01 && landings === 1)
    assert.ok(Math.abs(state.heave) < 0.03)
    close(car.lift, 0)
  }
})

test('steering input relaxes over successive prediction steps without reversing', () => {
  const car = driver()
  for (let i = 0; i < 12; i++) predictCar(car, { steer: 1 })
  assert.ok(car.steer > 0.8 && car.vx > 0)
  for (let i = 0; i < 30; i++) {
    const previous = car.steer
    predictCar(car, {})
    assert.ok(car.steer >= 0 && car.steer <= previous)
  }
  close(car.steer, 0, 0.005)
})

test(
  'a server snapshot carries the yaw and load state needed for local prediction',
  { timeout: 8000 },
  async t => {
    const server = createServer()
    const rooms = connectRaces(server)
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/race')
    t.after(() => {
      ws.terminate()
      server.close()
    })
    const next = async () => JSON.parse((await once(ws, 'message'))[0])
    await next()
    ws.send(JSON.stringify({ type: 'create', power: 'flow' }))
    const { code } = await next()
    ws.send(JSON.stringify({ type: 'start' }))
    const grid = await next()
    const input = { gas: true, steer: 0.8 }
    ws.send(JSON.stringify({ type: 'input', ...input, yaw: -999, long: -999 }))
    // Wait until the server has consumed the input before skipping the countdown.
    ws.ping()
    await once(ws, 'pong')
    const room = rooms.get(code)
    room.ticks = 0
    // Separate the player from other cars to avoid contacts and drafting.
    const truth = { ...Object.assign(room.race.cars[0], { s: 150, x: -1, v: 32 }) }
    let packet
    do {
      packet = await next()
    } while (packet.ticks <= 0)
    const snapshot = packet.cars[0]
    for (let i = 0; i < packet.ticks; i++) predictCar(truth, input)
    for (const key of ['yaw', 'yawRate', 'lat', 'long', 'vx']) {
      assert.ok(Math.abs(snapshot[key]) > 0)
      close(snapshot[key], truth[key], 0.00051)
    }
    const predicted = { ...grid.race.cars[0], ...snapshot }
    for (let i = 0; i < 6; i++) {
      predictCar(predicted, input)
      predictCar(truth, input)
    }
    for (const key of ['s', 'x', 'yaw', 'yawRate', 'lat', 'long', 'vx']) {
      close(predicted[key], truth[key], 0.005)
    }
  }
)

test('Falco and Ruggito lose steering in loaded bends and regain it under braking', () => {
  const loaded = { pursuit: 0.78, drag: 0.74 }
  for (const [model, setup] of Object.entries(CARS)) {
    for (const steer of [1, -1]) {
      const car = driver({ model, steer, v: 60 })
      const k = 0.018 * steer
      const straight = steeringDemand(car, 0, setup)
      close(straight, steer * setup.turn)
      close(steeringDemand(car, k, setup), (loaded[model] ?? 1) * straight)
      close(steeringDemand({ ...car, braking: true }, k, setup), straight)
      close(steeringDemand({ ...car, v: 42 }, k, setup), straight)
    }
  }
})
