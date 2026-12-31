import assert from 'node:assert/strict'
import test from 'node:test'
import { createRace, DT, predictCar, stepRace, updateDeficits } from '../shared/sim.js'
import { CAR_LENGTH, EDGE, resolveCars, resolveObstacle, resolveRail } from '../shared/contacts.js'
import { useItems } from '../shared/items.js'
import { TRACKS } from '../shared/track.js'
import { TUNE, topSpeed } from '../shared/tuning.js'
import { CARS } from '../shared/models.js'
import { traction } from '../shared/vehicle.js'

function field(gap, track = 'lido') {
  const race = createRace(
    ['front', 'rear'].map(id => ({ id, model: 'pack', power: 'aegis' })),
    track,
    'sport',
    0,
    false
  )
  const [front, rear] = race.cars
  Object.assign(rear, { s: 158, v: 36, x: 0, rank: 2 })
  Object.assign(front, { s: rear.s + gap, v: 36, x: 0, rank: 1 })
  updateDeficits(race.cars, 10000)
  return { race, front, rear }
}

test('relief samples total race distance and stops counting beyond the line', () => {
  const { race, front, rear } = field(400)
  for (const [gap, relief] of [
    [400, 0],
    [500, 0.8 * 2 / 27],
    [550, 0.125],
    [700, 0.4],
    [850, 0.675],
    [1000, 0.8],
    [3000, 0.8]
  ]) {
    front.s = rear.s + gap
    updateDeficits(race.cars, 10000)
    assert.equal(front.relief, 0)
    assert.ok(Math.abs(rear.relief - relief) < 1e-10, String(gap))
  }
  Object.assign(front, { s: 11200, finish: 187 })
  rear.s = 9620
  updateDeficits(race.cars, 10000)
  assert.equal(rear.deficit, 380)
  assert.equal(rear.relief, 0)
})

test('line trim reaches 35% at 750 m and caps at 50% at 1 km in both directions', () => {
  for (const [gap, trim] of [
    [500, 0.2],
    [750, 0.35],
    [1000, 0.5],
    [3000, 0.5]
  ]) {
    for (const sign of [-1, 1]) {
      const { rear } = field(gap)
      Object.assign(rear, { x: -6.5 * sign, steer: 0.35 })
      const expected = { ...rear }
      predictCar(rear, { steer: rear.steer }, DT, { obstacles: [], recovery: 1 })
      const setup = CARS[rear.model]
      const accel = (rear.v - expected.v) / DT
      expected.v = rear.v
      expected.drifting = rear.drifting
      traction(
        expected,
        TRACKS.lido.bend(158),
        accel,
        DT,
        TRACKS.lido.grip * setup.grip,
        0,
        setup,
        sign * trim
      )
      assert.ok(Math.abs(rear.vx - expected.vx) < 1e-9)
    }
  }
})

test('only a person steering into a bend starts an automatic slide, manual takeover preserves release', () => {
  for (const bot of [false, true]) {
    for (const [gap, steer, brake, slides] of [
      [999, 1, false, false],
      [1000, 1, false, true],
      [1500, 0, false, false],
      [1100, -1, false, false],
      [1200, 1, true, false]
    ]) {
      const drift = slides && !bot
      const { race, rear } = field(gap)
      const intent = { until: 1, route: 0, steer, brake, gas: true, pace: 1 }
      Object.assign(rear, { bot, intent, deficit: 0 })
      stepRace(race, { rear: intent })
      assert.equal(rear.drifting, drift)
      assert.equal(rear.autoDrift, drift)
      if (!drift) continue
      rear.driftTime = TUNE.driftReady
      const direct = structuredClone(rear)
      predictCar(direct, { gas: true })
      assert.ok(!direct.drifting && direct.turbo > 0)
      predictCar(rear, { steer, gas: true, drift: true })
      assert.ok(rear.drifting && !rear.autoDrift)
      predictCar(rear, { steer, gas: true })
      assert.ok(!rear.drifting && rear.turbo > 0)
    }
  }
})

test('only players get recovery at full throttle and during boost', () => {
  for (const boost of [false, true]) {
    const speeds = []
    for (const gap of [10, 510, 1400]) {
      for (const bot of [false, true]) {
        const { race, rear, front } = field(gap, 'spire')
        race.obstacles = []
        const intent = { until: 30, route: 0, steer: 0, gas: true, boost, pace: 1 }
        Object.assign(rear, { bot, intent })
        for (let i = 0; i < 170; i++) {
          Object.assign(front, { s: 30 + gap, x: -4 })
          Object.assign(rear, { s: 30, x: 0, boost: 100 })
          stepRace(race, { rear: intent })
        }
        speeds.push(rear.v)
      }
    }
    for (const [i, v] of speeds.entries())
      assert.ok(
        Math.abs(v - Math.min(topSpeed(CARS.pack), speeds[0] * (i < 2 || i % 2 ? 1 : 1.2))) < 1e-6,
        speeds.join()
      )
  }
})

test('barrier, prop, turbo loss and Pulse damage taper to one fifth without changing contact clearance', () => {
  const hits = [100, 700, 1000, 3000].map(gap => {
    const { race, rear, front } = field(gap)
    const wall = { ...rear, x: EDGE, vx: 15 }
    resolveRail(wall, DT)
    const loss = [36 - wall.v, wall.crash, -wall.vx]
    assert.ok(wall.x <= EDGE && wall.vx <= 0)
    for (const type of ['barrel', 'cone', 'break', 'tire', 'gate']) {
      const car = { ...rear }
      assert.ok(resolveObstacle(car, { type, radius: 1, x: 0.8, height: 2 }, 3))
      loss.push(36 - car.v, Math.abs(car.vx))
    }
    const shooter = { ...front, id: 'shooter', s: rear.s + 8 }
    rear.turbo = 2
    race.cars.push(shooter)
    useItems(race, [{ car: shooter, item: 'pulse' }], () => {}, TRACKS.lido)
    return [...loss, 36 - rear.v, 2 - rear.turbo, rear.hit, Math.abs(rear.vx)]
  })
  for (const [i, normal] of hits[0].entries()) {
    assert.ok(normal > 0, String(i))
    for (const [j, fraction] of [1, 0.6, 0.2, 0.2].entries())
      assert.ok(Math.abs(normal * fraction - hits[j][i]) < 1e-8, String(i))
  }
})

test('a rear-end collision softens without a faster shove or a second ram', () => {
  const both = [100, 1000].map(gap => {
    const { rear } = field(gap)
    const other = { ...rear, id: 'other', s: rear.s + CAR_LENGTH - 0.01, v: 14 }
    resolveCars([rear, other], DT)
    assert.ok(other.v >= rear.v && other.s - rear.s >= CAR_LENGTH - 1e-5)
    return [rear.v, other.v]
  })
  assert.ok(both[1][0] > both[0][0])
  assert.equal(both[1][1], both[0][1])
})
