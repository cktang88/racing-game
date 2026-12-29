import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EDGE,
  CAR_WIDTH,
  CAR_LENGTH,
  HEIGHT,
  carContact,
  carOverlap,
  applyImpulse,
  reportContact,
  resolveCars,
  resolveRail,
  resolveObstacle
} from '../shared/contacts.js'
import { LAPS } from '../shared/tuning.js'
import { LENGTH, trackFor } from '../shared/track.js'

const dt = 1 / 60
const driver = (id, options = {}) => ({
  id,
  x: 0,
  s: 0,
  v: 50,
  vx: 0,
  yaw: 0,
  yawRate: 0,
  lift: 0,
  air: 0,
  finish: null,
  lat: 0,
  long: 0,
  railTime: 0,
  crash: 0,
  scrape: 0,
  ...options
})
const close = (a, b, tolerance = 1e-6) =>
  assert.ok(Math.abs(a - b) <= tolerance, a + ' should be close to ' + b)
function resolve(a, b, length) {
  const events = []
  resolveCars([a, b], dt, (car, e) => events.push({ id: car.id, ...e }), undefined, length)
  return events
}

test('a centred rear-end collision transfers momentum and never pushes a rival across the finish', () => {
  const line = LAPS * LENGTH
  const rear = driver('a', { s: line - 4.1, v: 70 }),
    lead = driver('b', { s: line - 0.1, v: 30 })
  const events = resolve(rear, lead)
  assert.equal(events.length, 2)
  assert.deepEqual(
    events.map(e => [e.type, e.source, e.other, e.speed, e.side, e.end]),
    [
      ['impact', 'car', 'b', 40, 0, 1],
      ['impact', 'car', 'a', 40, 0, -1]
    ]
  )
  close(rear.v + lead.v, 100)
  assert.ok(rear.v > 40 && rear.v < lead.v)
  close(lead.s, line - 0.1)
  close(lead.s - rear.s, CAR_LENGTH)
  for (const car of [lead, rear]) {
    assert.ok(car.crash > 0 && car.crash <= 0.45 && car.finish === null)
    assert.equal(car.x, 0)
    assert.equal(car.yawRate, 0)
  }
  assert.ok(rear.long < 0 && lead.long > 0)
})

test('a boost-speed impact with a stopped vehicle clears the bumpers within one step of travel', () => {
  const rear = driver('a', { v: 75 }),
    lead = driver('b', { s: CAR_LENGTH - 1.15, v: 0 })
  resolve(rear, lead)
  assert.ok(rear.v > 0 && lead.v > rear.v)
  close(lead.s - rear.s, CAR_LENGTH)
  assert.ok(rear.s >= -75 * dt)
  assert.equal(lead.s, CAR_LENGTH - 1.15)
})

test('off-centre hits kick the chassis and mirror left to right', () => {
  function hit(side) {
    const rear = driver('a', { v: 57 }),
      lead = driver('b', { x: side * 1.1, s: 4.35, v: 40 })
    const [event] = resolve(rear, lead)
    assert.equal(event.side, side)
    assert.ok(rear.yawRate * side > 0 && lead.yawRate * side > 0)
    return rear
  }
  const left = hit(-1),
    right = hit(1)
  close(left.v, right.v)
  close(left.yawRate, -right.yawRate)
  close(left.vx, -right.vx)
})

test('a side strike reverses closing speed and reduces relative sliding by friction', () => {
  const a = driver('a', { x: 1, v: 50, vx: 8 }),
    b = driver('b', { x: 2.8, v: 48, vx: -7 })
  const [left, right] = resolve(a, b)
  assert.equal(left.side, 1)
  assert.equal(right.side, -1)
  assert.ok(a.vx < b.vx && a.lat < 0 && b.lat > 0)
  close(a.vx + b.vx, 1)
  close(a.v + b.v, 98)
  close(b.x - a.x, CAR_WIDTH)
  assert.ok(Math.abs(a.v - b.v) < 2)
  assert.equal(left.speed, 15)
  assert.equal(left.end, 0)
})

test('a glancing rub sounds once and separating cars get no velocity kick', () => {
  const a = driver('a', { x: -1, v: 58, vx: 0.6 }),
    b = driver('b', { x: 1, v: 42, vx: -0.3 })
  const events = resolve(a, b)
  assert.ok(events.length === 2 && events.every(e => e.type === 'scrape' && e.strength < 0.6))
  assert.equal(a.crash, 0)
  Object.assign(a, { x: -1, vx: 0.6, yawRate: 0 })
  Object.assign(b, { x: 1, vx: -0.3, yawRate: 0 })
  assert.deepEqual(resolve(a, b), [])
  const c = driver('c', { x: -1, vx: -7 }),
    d = driver('d', { x: 1, vx: 8 })
  assert.deepEqual(resolve(c, d), [])
  assert.equal(c.vx, -7)
  assert.equal(d.vx, 8)
  close(d.x - c.x, CAR_WIDTH)
})

test('a rounded corner gives clearance and a sideways drifting nose can still clip a rival', () => {
  const a = driver('a', { v: 62 }),
    b = driver('b', { x: CAR_WIDTH - 0.04, s: CAR_LENGTH - 0.05 })
  assert.deepEqual(resolve(a, b), [])
  assert.equal(b.x, CAR_WIDTH - 0.04)
  const lateral = driver('c', { x: 2.4, s: 1.8, vx: -7 })
  assert.deepEqual(resolve(a, lateral), [])
  a.yaw = 0.4
  assert.ok(resolve(a, lateral).length > 0)
})

test('cars pass above one another but still collide on matching jump arcs', () => {
  const a = driver('a', { v: 63, lift: 2.8, air: 0.4 }),
    b = driver('b', { s: 4.25 })
  assert.deepEqual(resolve(a, b), [])
  assert.equal(a.v, 63)
  Object.assign(b, { lift: 3, air: 0.35 })
  assert.equal(resolve(a, b).length, 2)
  assert.ok(a.v < 63 && b.v > 50)
  assert.equal(b.lift, 3)
  assert.equal(a.air, 0.4)
})

test('route and finish isolation survive the lap seam of a custom circuit', () => {
  const length = 2017
  const a = driver('a', { s: length - 2, v: 58, route: 1 }),
    b = driver('b', { s: 2.2 })
  assert.deepEqual(resolve(a, b, length), [])
  b.route = 1
  b.finish = 51
  assert.deepEqual(resolve(a, b, length), [])
  b.finish = null
  assert.deepEqual(resolve(a, b), [])
  assert.equal(resolve(a, b, length).length, 2)
  assert.ok(a.s <= length - 2 && b.s === 2.2)
  close(b.s + length - a.s, CAR_LENGTH)
})

test('wall response scales with incidence speed and cancels a charged drift', () => {
  const hit = vx => {
    const car = driver('wall', { x: EDGE + 0.05, vx, driftTime: 0.53, drifting: true })
    const events = []
    resolveRail(car, dt, (_, e) => events.push(e))
    assert.equal(events.length, 1)
    assert.equal(events[0].source, 'rail')
    assert.equal(events[0].side, 1)
    assert.equal(car.driftTime, 0)
    assert.equal(car.drifting, false)
    close(car.x, EDGE)
    return { car, contact: events[0] }
  }
  const brush = hit(1.4),
    glance = hit(4),
    slam = hit(10)
  assert.equal(brush.contact.type, 'scrape')
  assert.equal(glance.contact.type, 'impact')
  assert.equal(slam.contact.type, 'impact')
  assert.ok(brush.car.v > 49 && brush.car.v > glance.car.v && glance.car.v > slam.car.v)
  assert.ok(slam.car.v > 38 && slam.car.v < 40 && slam.car.vx < 0 && slam.car.lat < 0)
  assert.ok(!brush.car.crash && !glance.car.crash && slam.car.crash > 0)
  assert.ok(
    brush.contact.strength < glance.contact.strength && glance.contact.strength < slam.contact.strength
  )
})

test('holding a wall gives continuous signed scrape without firing a crash every frame', () => {
  for (const side of [1, -1]) {
    const car = driver('wall', { x: side * EDGE })
    let events = 0
    for (let i = 0; i < 60; i++) {
      car.vx = 1.2 * side
      car.railTime = Math.max(0, car.railTime - dt)
      resolveRail(car, dt, () => events++)
      resolveCars([car], dt)
      assert.ok(car.scrape * side > 0 && Math.abs(car.scrape) <= 1)
      assert.equal(car.crash, 0)
    }
    assert.equal(events, 1)
    assert.ok(car.v > 35 && car.v < 50)
    car.x = 0
    resolveRail(car, dt)
    assert.equal(car.scrape, 0)
  }
})

test('an airborne car stays in bounds without grinding a rail below the wheels', () => {
  const car = driver('fly', { x: -EDGE - 0.3, lift: 2.3, air: 0.7, vx: -10 })
  resolveRail(car, dt, () => assert.fail('phantom air impact'))
  close(car.x, -EDGE)
  close(car.vx, 0)
  close(car.v, 50)
  assert.equal(car.scrape, 0)
  assert.equal(car.railTime, 0)
})

test('sloped walls use approach speed relative to the barrier and account for front overhang', () => {
  const car = driver('slope', { x: 6.5, vx: 0 })
  const limits = { right: 6.5, rightSlope: -0.16 }
  let event
  resolveRail(car, dt, (_, e) => (event = e), limits)
  close(event.speed, 8 / Math.hypot(1, 0.16))
  assert.ok(car.vx < car.v * limits.rightSlope && car.v < 50)
  assert.ok(car.x < limits.right)
  assert.equal(event.end, 1)
  const rotated = driver('drift', { x: EDGE - 0.1, yaw: 0.39, vx: 8 })
  resolveRail(rotated, dt)
  assert.ok(rotated.x < EDGE - 0.45 && rotated.yawRate < 0)
  const sideways = driver('crosswise', { x: EDGE - 1.1, yaw: Math.PI / 2, vx: 6 })
  resolveRail(sideways, dt)
  close(sideways.x, EDGE - (CAR_LENGTH - CAR_WIDTH) / 2)
})

test('rail pinning passes the unavailable share of correction to the inner car', () => {
  const a = driver('a', { x: 2.77, vx: 9 }),
    b = driver('b', { x: 4.8 })
  resolveCars([a, b], dt, null, () => ({ left: -6, right: 4.8 }))
  close(b.x, 4.8)
  close(b.x - a.x, CAR_WIDTH)
  assert.ok(b.vx <= 0 && a.vx < 9)
})

test('an eight-car wall pile-up and a stopped tandem recover without awarding forward distance', () => {
  for (const spacing of [0, 3.9]) {
    const cars = Array.from({ length: 8 }, (_, i) => driver(i, { s: i * spacing, x: EDGE, v: 0 }))
    for (let tick = 0; tick < 90; tick++) resolveCars(cars, dt)
    for (let i = 0; i < cars.length; i++) {
      const a = cars[i]
      close(a.s, i * spacing)
      assert.ok(Math.abs(a.x) <= EDGE)
      for (let j = i + 1; j < cars.length; j++) {
        const b = cars[j]
        if (Math.abs(a.s - b.s) < 4) assert.ok(Math.abs(a.x - b.x) > 2)
      }
    }
  }
})

test('an obstacle impulse uses point leverage and an impact can interrupt a quiet scrape', () => {
  const car = driver('impact')
  const actions = []
  applyImpulse(car, -3, -8, 1, 2)
  close(car.vx, -3)
  close(car.v, 42)
  assert.ok(car.yawRate > 0 && car.lat < 0 && car.long < 0)
  const record = (_, e) => actions.push(e.type)
  reportContact(car, record, { type: 'scrape', source: 'rail', strength: 0.1 })
  reportContact(car, record, { type: 'impact', source: 'tyre', strength: 0.8 })
  reportContact(car, record, { type: 'impact', source: 'tyre', strength: 0.8 })
  assert.deepEqual(actions, ['scrape', 'impact'])
  assert.ok(car.crash > 0 && car.crash <= 0.45)
})

test('seeded contact sweep keeps kinetic energy bounded over rotated and offset collisions', () => {
  let seed = 937
  const random = (lo, hi) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return lo + ((hi - lo) * seed) / 4294967296
  }
  const state = id =>
    driver(id, { v: random(0, 80), vx: random(-17, 17), yaw: random(-0.49, 0.49), yawRate: random(-4, 4) })
  const energy = c => c.v ** 2 + c.vx ** 2 + c.yawRate ** 2 / 0.31
  let hits = 0
  for (let i = 0; i < 3000; i++) {
    const a = state('a'),
      b = state('b')
    b.s = random(-5, 5)
    b.x = random(-4, 4)
    const before = energy(a) + energy(b)
    if (resolve(a, b).length) hits++
    assert.ok(energy(a) + energy(b) <= before + 1e-7)
    assert.ok(a.v >= 0 && b.v >= 0)
  }
  assert.ok(hits > 500)
})

test('a car descending onto a roof arrests its drop and separates before the road', () => {
  const high = driver('high', { air: 0.14, lift: HEIGHT - 0.13, vy: -10, x: EDGE })
  const low = driver('low', { x: EDGE })
  const contacts = resolve(high, low)
  assert.ok(high.lift > 1.1 && high.air > 0.25)
  assert.equal(high.vy, 0)
  assert.equal(contacts.length, 2)
  assert.equal(contacts[0].speed, 10)
  for (let i = 0; i < 15; i++) {
    high.x += high.vx * dt
    high.lift += (high.vy - 11 * dt) * dt
    high.vy -= 22 * dt
    high.air -= dt
    resolve(high, low)
  }
  assert.ok(high.lift > 0.8 && Math.abs(high.x - low.x) > 2)
})

test('a tire stack redirects even a tight outside line, once, without trapping the driver', () => {
  for (const side of [-1, 1]) {
    const car = driver('a', { s: 50, x: side * EDGE })
    const tire = { id: 3, x: side * 7.45, s: 56, radius: 1.12, height: 1.45, type: 'tire' }
    const events = []
    let touches = 0
    for (let i = 0; i < 45; i++) {
      car.x += car.vx * dt
      car.s += car.v * dt
      car.railTime = Math.max(0, car.railTime - dt)
      resolveRail(car, dt)
      if (resolveObstacle(car, tire, tire.s - car.s, (_, e) => events.push(e))) touches++
      assert.ok(Math.abs(car.x) <= EDGE)
      if (Math.abs(tire.s - car.s) < 1.5) assert.ok(car.x * side < 6.2)
    }
    assert.equal(touches, 1)
    assert.equal(events.length, 1)
    assert.equal(events[0].source, 'tire')
    assert.equal(events[0].other, 3)
    assert.equal(events[0].side, side)
    assert.ok(car.s > 63 && car.v > 26 && car.v < 28 && car.vx * side < 0)
    assert.equal(car.tireS, null)
  }
})

test('loose obstacles yield different speed losses and respect route, altitude and clearance', () => {
  let previous = 50
  for (const [type, radius, height] of [
    ['cone', 0.35, 0.84],
    ['barrel', 0.53, 1.1],
    ['break', 1.21, 1.1]
  ]) {
    const obstacle = { type, id: 4, x: 0.6, radius, height, route: 0 }
    const driverA = driver('a')
    const events = []
    assert.equal(
      resolveObstacle(driverA, obstacle, 2, (_, e) => events.push(e)),
      true
    )
    assert.equal(events.length, 1)
    assert.equal(events[0].source, type)
    assert.equal(events[0].other, 4)
    assert.equal(events[0].strength >= 0.6, type !== 'cone')
    assert.equal(driverA.crash > 0, type !== 'cone')
    close(driverA.v, { cone: 47.25, barrel: 38, break: 32 }[type])
    assert.ok(driverA.v < previous && driverA.vx < 0)
    previous = driverA.v
    assert.equal(resolveObstacle(driver('b', { lift: 1.5, air: 0.2 }), obstacle, 1), false)
    assert.equal(resolveObstacle(driver('c', { x: -3 }), obstacle, 1), false)
    assert.equal(resolveObstacle(driver('d', { route: 2 }), obstacle, 1), false)
    assert.equal(resolveObstacle(driver('e', { finish: 1 }), obstacle, 1), false)
    assert.equal(resolveObstacle(driver('f'), obstacle, 6), false)
    assert.equal(resolveObstacle(driver('g', { v: 0 }), obstacle, 1), false)
  }
})

test('branch contact gaps and setbacks are measured in physical metres on either lap', () => {
  const track = trackFor('caldera')
  const cut = track.cuts[1]
  for (const lap of [0, 1]) {
    const s = lap * track.length + (cut.start + cut.end) / 2
    const rate = track.sample(s, 0, cut.route).rate
    const options = { track: track.id, route: cut.route }
    const a = driver('a', { ...options, s, v: 65 })
    const b = driver('b', { ...options, s: s + 4.1 / rate })
    assert.ok(b.s - a.s > 4.7)
    const events = lap ? resolve(b, a, track.length) : resolve(a, b, track.length)
    assert.equal(events.length, 2)
    assert.ok((s - a.s) * rate > 0.7 && (s - a.s) * rate < 0.95)
    assert.ok(carOverlap(a, b, track.length) < 1e-4)
    const p = track.sample(a.s, a.x, a.route),
      q = track.sample(b.s, b.x, b.route)
    const metres = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z)
    assert.ok(metres >= CAR_LENGTH - 0.005 && metres < CAR_LENGTH + 0.15)
    assert.ok(carContact({ ...a, s: a.s + 0.02 }, b, track.length))
  }
})

test('a contact cannot rewind a split, merge or previous simulation tick', () => {
  const track = trackFor('lido')
  const cut = track.cuts[0]
  for (const [floor, route] of [
    [cut.start, cut.route],
    [cut.end, 0],
    [cut.end + 40, 0]
  ]) {
    const s = track.length + floor
    const previousS = floor > cut.end ? s : s - 0.3
    const a = driver('a', { s: s + 0.03, v: 65, previousS, route })
    const b = driver('b', { s: s + 3, route })
    resolve(a, b)
    close(a.s, s)
  }
})

test('cars already scored make silent contact with each other, isolated from all unfinished drivers', () => {
  const first = driver('a', { finish: 185, x: 0, vx: 3 })
  const next = driver('b', { finish: 185.01, x: 2, vx: -3 })
  assert.deepEqual(resolve(first, next), [])
  close(next.x - first.x, CAR_WIDTH)
  assert.ok(first.vx < next.vx)
  const lapDown = driver('c', { x: next.x, s: next.s - LENGTH })
  const rival = driver('d', { x: next.x, s: next.s })
  const retired = driver('e', { x: next.x, s: next.s + LENGTH, finish: 90 })
  for (const other of [lapDown, rival, retired]) {
    const pair = structuredClone([next, other])
    assert.deepEqual(resolve(next, other), [])
    assert.deepEqual([next, other], pair)
  }
})

test('a shattering panel costs more than a clipped end and interrupts drift at racing speed', () => {
  for (const side of [-1, 1]) {
    const panel = { type: 'break', x: 0, radius: 1.21, height: 1.1, route: 0 }
    const middle = driver('full', { v: 75, driftTime: 1, drifting: true })
    const edge = driver('clip', { v: 75, x: 2.2 * side })
    assert.ok(resolveObstacle(middle, panel, 2))
    assert.ok(resolveObstacle(edge, panel, 2))
    close(middle.v, 48)
    assert.equal(middle.driftTime, 0)
    assert.equal(middle.drifting, false)
    assert.ok(edge.v > 65 && edge.v < 75 && edge.vx * side > 0)
  }
})

test('rail impact loses more speed at racing pace for the same lateral approach', () => {
  for (const side of [-1, 1]) {
    const hit = v => {
      const c = driver('rail', { v, x: EDGE * side, vx: 11 * side })
      resolveRail(c, dt)
      const loss = v - c.v
      c.vx = side
      resolveRail(c, dt)
      assert.ok(v - c.v - loss < 0.2)
      return loss
    }
    assert.ok(hit(75) > 18)
    assert.ok(hit(25) < 7)
  }
})
