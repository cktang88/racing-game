import assert from 'node:assert/strict'
import test from 'node:test'
import { EDGE } from '../shared/contacts.js'
import { traction } from '../shared/vehicle.js'
import { CARS, MODELS } from '../shared/models.js'
import { lapsFor, RACE_LIMIT, TUNE, topSpeed } from '../shared/tuning.js'
import { createRace, DT, predictCar, recoveryFactors, recoveryRoom, stepRace } from '../shared/sim.js'
import { TRACKS } from '../shared/track.js'
import { padSpan } from '../shared/surfaces.js'
import { surroundings } from '../shared/powers.js'

function bench(model = 'pack', power = 'aegis') {
  const [car] = createRace([{ id: 'one', model, power }]).cars
  return Object.assign(car, { x: 0, s: 30, v: CARS[model].cruise, boost: 100 })
}

// Re-sample the straight at 30 m so that the same path, curvature and
// surface are available for long pulls on every model.
function rolling(car, input, ticks = 1) {
  let distance = 0
  for (let i = 0; i < ticks; i++) {
    car.s = 30
    car.x = 0
    predictCar(car, input)
    distance += car.s - 30
  }
  return distance
}

test('an equal car cannot recapture a clean lead by cruising in the next lane', () => {
  const a = bench(),
    b = bench()
  a.id = 'lead'
  b.boost = 0
  for (let i = 0; i < 30 / DT; i++) {
    a.s = 65
    b.s = 30
    a.x = 1.4
    b.x = -1.4
    for (const car of [a, b]) {
      surroundings(car, [b, a], a.s, TRACKS.lido, DT)
      assert.equal(car.drafting, false)
      assert.equal(car.wake, 0)
      predictCar(car, { gas: true })
    }
    assert.equal(b.v, a.v)
    // The two lanes at these stations have different corner radii.
    for (const [car, from] of [
      [a, 65],
      [b, 30]
    ]) {
      const turn = 1 - TRACKS.lido.sample(from, 0, 0).curvature * car.x
      assert.ok(Math.abs((car.s - from) * turn - a.v * DT) < 1e-8)
    }
  }
  assert.ok(Math.abs(b.boost - 30 * TUNE.baseRecharge) < 1e-7)
})

test('an aligned tow earns charge, then the driver can pull out and spend it to pass', () => {
  const a = bench(),
    b = bench()
  b.boost = 0
  for (let i = 0; i < 180; i++) {
    a.s = 50
    b.s = 30
    a.x = b.x = 0
    surroundings(b, [a, b], 50, TRACKS.lido, DT)
    assert.ok(b.drafting)
    predictCar(b, { gas: true })
    predictCar(a, { gas: true })
    assert.equal(a.v, b.v)
  }
  assert.ok(b.boost >= 37)
  b.x = -3
  b.s = 30
  surroundings(b, [a, b], 50, TRACKS.lido, DT)
  assert.equal(b.wake, 0)
  const passed = rolling(b, { boost: true }, 180) - rolling(a, { gas: true }, 180)
  assert.ok(passed > 24)
})

test('manual boost lasts the specified tank time and requires enough charge to start again', () => {
  for (const model of MODELS) {
    const car = bench(model)
    const ticks = Math.ceil(CARS[model].tank / DT)
    rolling(car, { boost: true }, ticks - 1)
    assert.ok(car.boosting && car.boost <= 0.55, model)
    rolling(car, { boost: true }, 2)
    assert.ok(!car.boosting && car.boost < TUNE.ignite)
    car.turbo = 0.2
    rolling(car, { boost: true }, 14)
    assert.ok(!car.boosting)
    car.boost = TUNE.ignite
    rolling(car, { boost: true })
    assert.ok(car.boosting)
  }
})

test('a pad, jump or Turbo can outrun manual boost on the same car', () => {
  for (const model of MODELS) {
    for (const seconds of [TUNE.pad, TUNE.ramp, TUNE.turbo]) {
      const manual = bench(model),
        free = bench(model)
      free.turbo = seconds
      const ticks = Math.floor(seconds / DT)
      const distance = rolling(free, { boost: true }, ticks) - rolling(manual, { boost: true }, ticks)
      // Even a cold start gains distance and saves the tank. Turbo gains a full car.
      assert.ok(distance > (seconds === TUNE.turbo ? 3.5 : 0.9), model + ' ' + seconds)
      assert.ok(free.boost >= 99.9)
    }
  }
})

test('every model builds charge gradually on all strips during manual boost or Turbo', () => {
  for (const track of Object.values(TRACKS)) {
    for (const model of MODELS) {
      const car = bench(model)
      const setup = CARS[model]
      for (const pad of track.pads) {
        for (const turbo of [0, 2.3]) {
          const v = setup.cruise + TUNE.push + setup.pull + (turbo ? setup.overdrive : 0)
          const start = pad.s - padSpan(pad)
          const entry = { ...car, track: track.id, s: start - 0.1, x: pad.x, v, turbo }
          const input = { gas: true, boost: !turbo }
          assert.equal(predictCar(entry, input), 'pad', track.id + ' at ' + pad.s)
          const first = entry.padCharge
          assert.ok(first > 0 && first <= DT / TUNE.padTime)
          assert.ok(entry.turbo >= Math.max(first * TUNE.pad, turbo - DT))
          const tank = entry.boost
          assert.notEqual(predictCar(entry, input), 'pad')
          assert.ok(entry.padCharge > first)
          assert.equal(entry.boost, tank)
        }
      }
    }
  }
})

test('full throttle and boost alone cannot win the Sport set', () => {
  for (const track of Object.values(TRACKS)) {
    const race = createRace([{ id: 'me', model: 'pack' }], track.id, 'sport')
    const car = race.cars[0]
    for (let t = 0; t < RACE_LIMIT / DT && !car.finish; t++)
      stepRace(race, { me: { gas: true, boost: true, drift: true, use: t % 80 === 0 } })
    assert.ok(car.rank > 1 && race.cars.some(c => c.rank === 1 && c.finish), track.name)
    // Grinding the walls on long circuits can exhaust the six-minute clock.
    // The driver should still reach the final lap, never get stuck on a barrier.
    if (['spire', 'delta', 'vale'].includes(track.id) && car.finish == null) {
      assert.ok(race.time >= RACE_LIMIT - 1e-7)
      assert.ok(car.s > (lapsFor(track) - 1) * track.length)
    } else assert.ok(car.finish, track.name)
  }
})

test('even on Tour no factory setup wins a race by holding throttle, boost and drift without steering', () => {
  for (const track of Object.values(TRACKS))
    for (const model of MODELS) {
      const race = createRace([{ id: 'me', model, power: 'factory' }], track.id, 'tour')
      const car = race.cars[0]
      for (let t = 0; t < RACE_LIMIT / DT && !car.finish; t++) {
        stepRace(race, { me: { gas: true, boost: true, drift: true, use: t % 80 === 0 } })
        if (race.cars.some(c => c !== car && c.finish)) break
      }
      assert.ok(
        race.cars.some(c => c !== car && c.rank === 1 && c.finish),
        track.name + ' ' + model
      )
    }
})

test('the lifted wagon and Mudlark cannot clear Nami on held buttons on the opening grid or a rematch', () => {
  for (const plan of [0, 3, 7]) {
    const race = createRace(
      [{ id: 'me', model: 'estate', chassis: 'lift', power: 'trail' }],
      'nami',
      'tour',
      plan
    )
    const car = race.cars[0]
    for (let t = 0; t < RACE_LIMIT / DT && !race.cars.some(c => c.finish); t++) {
      stepRace(race, { me: { gas: true, boost: true, drift: true, use: t % 80 === 0 } })
    }
    assert.ok(
      race.cars.some(c => c !== car && c.rank === 1 && c.finish),
      'plan ' + plan
    )
  }
})

test('each model has distinct sustained gas and boost speeds on the same straight', () => {
  for (const input of [{ gas: true }, { gas: true, boost: true }]) {
    const speeds = MODELS.map(model => {
      const car = bench(model)
      // Accelerate normally first. A full tank need not last long enough
      // to hit boosted top speed all the way from a standing start.
      car.v = input.boost ? CARS[model].cruise : 0
      rolling(car, input, input.boost ? 125 : 390)
      const setup = CARS[model]
      const expected = setup.cruise + (input.gas ? TUNE.push : 0) + (input.boost ? setup.pull : 0)
      assert.ok(Math.abs(car.v - expected) < 0.01, model)
      return car.v * 3.6
    }).sort((a, b) => a - b)
    for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] - speeds[i - 1] > (input.boost ? 1 : 5.5))
  }
})

test('Nami hairpin rewards braking and rotating the car before the apex', () => {
  function drive(braking, boost, rotate) {
    const [car] = createRace([{ id: 'p', model: 'pack', power: 'pursuit' }], 'nami').cars
    const apex = 577.5
    Object.assign(car, { s: apex - 42, v: 53, x: 0, boost: 100 })
    let peak = 0,
      ticks = 0,
      wall = false,
      held = 0
    while (car.s < apex + 51 && ticks++ < 300) {
      const d = car.s - apex
      const brake = braking && d >= -27 && held < 15
      if (brake) held++
      const drift = rotate && !brake && d >= -23 && d <= 8
      predictCar(car, { steer: d >= -31 && d < 8 ? -1 : d >= 8 ? -0.26 : 0, gas: !brake, brake, drift, boost }, DT, {
        obstacles: []
      })
      // Measure this hairpin, before the release burst reaches the next bend.
      if (d <= 20) peak = Math.max(peak, car.understeer)
      wall ||= car.railTime > 0
    }
    assert.ok(ticks < 300)
    return { peak, ticks, wall }
  }
  const flat = drive(false, false, false),
    burn = drive(false, true, false)
  const slow = drive(true, false, false),
    drift = drive(true, false, true)
  assert.ok(flat.peak === 1 && burn.wall)
  assert.ok(!slow.wall && !drift.wall)
  assert.ok(drift.peak < flat.peak)
  assert.ok(drift.ticks < slow.ticks && slow.ticks < flat.ticks)
  assert.ok(drift.ticks < burn.ticks)
})

test('no bot can exceed human pace even if a planner sends an oversized multiplier', () => {
  for (const model of MODELS) {
    const human = bench(model)
    const bot = { ...human, bot: true }
    for (let tick = 0; tick < 600; tick++) {
      const input = { gas: true, boost: tick > 240, steer: Math.sin(tick / 45), drift: true }
      predictCar(human, input)
      predictCar(bot, { ...input, pace: 1.5 })
      for (const key of ['s', 'x', 'v', 'boost']) assert.equal(bot[key], human[key], model + ' ' + key)
    }
  }
})

test('parked players stay still through every grid launch with no controls', () => {
  for (const track of Object.values(TRACKS)) {
    for (const difficulty of ['tour', 'sport', 'pro', 'legend']) {
      const race = createRace([{ id: 'me' }], track.id, difficulty)
      const car = race.cars[0]
      const start = car.s
      for (let i = 0; i < 300; i++) {
        stepRace(race)
        assert.equal(car.s, start)
        assert.equal(car.v, 0)
        assert.equal(car.x, 0)
        assert.equal(car.steer, 0)
      }
    }
  }
})

test('recovery scales with rank and blended gap and never drives an idle car', () => {
  const cars = Array.from({ length: 8 }, (_, i) => ({ ...bench(), rank: i + 1, s: 1300 - 150 * i }))
  const factors = recoveryFactors(cars, [])
  assert.equal(factors[0], 0)
  assert.equal(factors[7], 1)
  for (let i = 1; i < 8; i++) assert.ok(factors[i] > factors[i - 1])
  const last = cars[7]
  const duel = [cars[0], { ...last, rank: 2 }]
  for (const [gap, expected] of [[12, 0], [181, 0.6], [350, 1]]) {
    duel[1].s = duel[0].s - gap
    assert.ok(Math.abs(recoveryFactors(duel, [])[1] - expected) < 1e-10)
  }
  // A relay loses its own allowance without changing anyone else's.
  const expected = [...factors]
  for (const [i, car] of cars.entries()) {
    car.bot = true
    expected[i] = 0
    assert.deepEqual(recoveryFactors(cars, factors), expected)
  }
  for (const model of MODELS) {
    const base = bench(model)
    const aided = { ...base }
    for (let i = 0; i < 180; i++) {
      for (const car of [base, aided]) {
        car.s = 30
        car.x = 0
        predictCar(car, { gas: true }, DT, { obstacles: [], recovery: Number(car === aided) })
      }
    }
    assert.ok(Math.abs(aided.v / base.v - 1.2) < 1e-6)
    for (const steer of [0, 0.45]) {
      const a = Object.assign(bench(model), { v: 36, s: 158, turbo: 2 })
      const b = { ...a }
      for (let i = 0; i < 15; i++) {
        predictCar(a, { steer })
        predictCar(b, { steer }, DT, { obstacles: [], recovery: 1 })
      }
      assert.ok(b.v < 36)
      if (steer) assert.ok(b.x > a.x)
      else assert.deepEqual(a, b)
    }
  }
})

test('normal and boosted acceleration scale together without spending extra charge', () => {
  for (const model of MODELS) {
    for (const input of [{ gas: true }, { gas: true, boost: true }, { boost: true }]) {
      const start = { ...bench(model), v: 15 }
      const base = { ...start }
      predictCar(base, input)
      assert.ok(base.v > start.v)
      for (const recovery of [0.25, 0.5, 1]) {
        const aided = { ...start }
        predictCar(aided, input, DT, { obstacles: [], recovery })
        const gain = (aided.v - start.v) / (base.v - start.v)
        assert.ok(Math.abs(gain - (1 + 0.15 * recovery)) < 1e-9, model)
        assert.equal(aided.boost, base.boost)
      }
    }
  }
})

test('line assistance eases an overshoot and helps a wide turn without touching countersteer', () => {
  for (const [track, left, right] of [['lido', 695, 150], ['caldera', 570, 690], ['nami', 555, 175]]) {
    for (const side of [-1, 1]) {
      for (const model of MODELS) {
        const car = { ...bench(model), track, s: side < 0 ? left : right, v: 36, steer: side * 0.6 }
        const drive = (x, vx, recovery, steer = side * 0.6) => {
          const c = { ...car, x: x * side, vx: vx * side }
          predictCar(c, { steer }, DT, { obstacles: [], recovery })
          return side * c.vx
        }
        assert.ok(drive(-3, 0, 1) > drive(-3, 0, 0))
        assert.ok(drive(3, 5, 1) < drive(3, 5, 0))
        assert.ok(drive(3, 5, 1) > 0)
        for (const steer of [0, -side]) assert.equal(drive(3, 5, 1, steer), drive(3, 5, 0, steer))
      }
    }
  }
})

test('two players five metres apart can both chase a distant leader', () => {
  const leader = { ...bench(), rank: 1, s: 1500 }
  const second = { ...bench(), rank: 2, s: 1005 }
  const third = { ...bench(), rank: 3, s: 1000 }
  const grid = [third, leader, second]
  assert.deepEqual(recoveryFactors(grid, []), [1, 0, 0.925])
  leader.s = 1495
  const [almost] = recoveryFactors(grid, [])
  assert.ok(almost > 0.999 && almost < 1)
  leader.s = 1350
  assert.equal(recoveryFactors(grid, [])[0], 0.95)
  leader.s = 1200
  const [far] = recoveryFactors(grid, [])
  const gap = (200 - 12) / 338
  assert.equal(far, (80 * (gap * gap * (3 - 2 * gap)) + 15) / 100)
  leader.s = 1012
  assert.deepEqual(recoveryFactors(grid, []), [0, 0, 0])
})

test('the standard recovery allowance trims a committed turn by at most twenty percent', () => {
  const track = TRACKS.lido
  for (const direction of [-1, 1]) {
    const car = { ...bench(), s: 158, x: -6.5 * direction, v: 36, steer: 0.35 }
    const expected = { ...car }
    predictCar(car, { steer: car.steer }, DT, { obstacles: [], recovery: 1 })
    const setup = CARS[car.model]
    const accel = (car.v - expected.v) / DT
    expected.v = car.v
    traction(expected, track.bend(158), accel, DT, track.grip * setup.grip, 0, setup, direction * 0.2)
    assert.ok(Math.abs(car.vx - expected.vx) < 1e-9)
  }
})

test('distant groups keep full recovery through a leader finish, including boost-only and Turbo', () => {
  const leader = { ...bench(), rank: 1, s: 3000 }
  const pair = [1, 0].map((s, i) => ({ ...bench(), s, rank: i + 2 }))
  assert.deepEqual(recoveryFactors([leader, ...pair], []), [0, 1, 1])
  leader.finish = 210
  pair[0].finish = 245
  assert.deepEqual(recoveryFactors([leader, ...pair], []), [0, 0, 1])
  for (const model of MODELS) {
    for (const gas of [false, true]) {
      for (const turbo of [0, 4]) {
        // Spire's opening straight has clear runway for a full turbo.
        // At this speed Lido's first turn is already in the preview.
        const base = { ...bench(model), track: 'spire', turbo }
        const aided = { ...base }
        for (let i = 0; i < 145; i++) {
          for (const car of [base, aided]) {
            car.s = 30
            car.x = 0
            car.boost = 100
            predictCar(car, { gas, boost: true }, DT, { obstacles: [], recovery: Number(car === aided) })
          }
        }
        assert.ok(base.boosting && aided.boosting)
        assert.ok(Math.abs(aided.v - Math.min(topSpeed(CARS[model]), base.v * 1.2)) < 1e-6, model)
      }
    }
  }
})

test('two seconds of rail grinding lose distance even with boost, on either side', () => {
  for (const model of MODELS) {
    for (const boost of [false, true]) {
      const setup = CARS[model]
      const speed = setup.cruise + TUNE.push + (boost ? setup.pull : 0)
      const clean = rolling({ ...bench(model), v: speed }, { gas: true, boost }, 120)
      for (const steer of [-1, 1]) {
        const car = { ...bench(model), x: steer * EDGE, v: speed }
        let distance = 0
        for (let i = 0; i < 120; i++) {
          car.s = 30
          predictCar(car, { gas: true, steer, boost }, DT, { obstacles: [] })
          distance += car.s - 30
        }
        assert.ok((clean - distance) / clean > 0.4, model)
        assert.ok(car.v > 20 && car.v < speed * 0.55, model)
        const exit = car.v
        predictCar(car, { gas: true, steer: -steer }, DT, { obstacles: [] })
        assert.ok(car.v > exit, model)
      }
    }
  }
})

test('a rotated corner grinding the rail slows more than a brush, ramp rub or near miss', () => {
  function speed(railTime, scrape, steer, lift = 0) {
    const car = { ...bench(), x: EDGE - 0.35, v: 45, railTime, scrape, lift }
    predictCar(car, { gas: true, steer }, DT, { obstacles: [] })
    return car.v
  }
  const grind = speed(0.32, 0.6, 1)
  assert.ok(grind < 44)
  assert.ok(speed(0.32, 0.6, -1) > grind)
  assert.ok(speed(0.32, 0, 1) > grind)
  assert.ok(speed(0.22, 0.6, 1) > grind)
  assert.ok(speed(0.32, 0.6, 1, 1) > grind)
})

test('Falco keeps its straight-line advantage on Via Imperia but needs to lift for the sweeper', () => {
  const run = (s, v) => {
    const [car] = createRace([{ id: 'p', model: 'pursuit', power: 'aegis' }], 'delta').cars
    Object.assign(car, { s, x: 0, v })
    predictCar(car, { gas: true }, DT, { obstacles: [] })
    return car
  }
  const top = CARS.pursuit.cruise + TUNE.push
  assert.equal(run(30, top).v, top)
  assert.ok(run(641.5, top).understeer > 0.8)
  assert.equal(run(641.5, 40).understeer, 0)
})

test('recovery backs out before a corner, retains a clear exit and follows a shortcut', () => {
  const car = { s: 60, route: 0 }
  // Same driver and car, full throttle at 60 m/s on a straight. A
  // tightening corner starts 20 metres ahead on the main carriageway.
  const track = { bend: s => s >= 80 && s < 110 ? 0.014 : 0, sample: () => ({ curvature: 0 }) }
  assert.equal(recoveryRoom(track, car, 60, 44, 0), 0)
  assert.ok(recoveryRoom(track, car, 40, 44, 0) > 0.99)
  assert.ok(recoveryRoom(track, { ...car, route: 1 }, 60, 44, 0, 0.84) > 0.99)
  assert.ok(recoveryRoom(track, { ...car, s: 110 }, 60, 44, 0) > 0.99)
  const partial = recoveryRoom(track, car, 60, 65, 0)
  assert.ok(partial > 0 && partial < 1)
})

test('over-speed recovery gives up only the bonus and never applies brakes or steering', () => {
  for (const model of MODELS) {
    const c = { ...bench(model), track: 'delta', s: 40, v: 76, steer: 0 }
    const control = { ...c }
    predictCar(c, { gas: true }, DT, { obstacles: [], recovery: 1 })
    predictCar(control, { gas: true }, DT, { obstacles: [], recovery: 0 })
    assert.ok(c.v >= control.v)
    assert.equal(c.steer, 0)
    assert.equal(c.braking, false)
  }
})
