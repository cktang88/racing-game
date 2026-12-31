import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRace, DT, predictCar, stepRace } from '../shared/sim.js'
import { rivalPace } from '../shared/rivals.js'
import { carOverlap } from '../shared/contacts.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { readFrame, compactFrame, applySnapshot } from '../shared/snapshot.js'
import { raceClock, racePrediction } from '../client/prediction.js'

const close = (a, b, tol = 0.00001) => assert.ok(Math.abs(a - b) < tol, a + ' and ' + b)
const frameFor = (race, ticks = 15) =>
  readFrame(
    compactFrame({
      type: 'frame',
      ticks,
      cars: race.cars,
      time: Math.max(0, ticks * DT),
      projectiles: race.projectiles
    })
  )
const roster = [
  { id: 'local', model: 'pack' },
  { id: 'rival', model: 'pursuit' }
]
function raceAt(track = 'lido') {
  const race = createRace(roster, track)
  race.cars.length = 2
  race.obstacles = []
  const [me, other] = race.cars
  Object.assign(me, { s: 45, v: 52, x: -1 })
  Object.assign(other, { s: 76, v: 52, x: 0 })
  return race
}

test('one clock filters network jitter, corrects local queuing and resets on a new grid', () => {
  const lead = raceClock()
  close(lead(60, 10.02, 0.02, 80), 0.06)
  // This snapshot arrived 30 ms late. Do not run three ticks or stall for two.
  close(lead(63, 10.08, 0, 80), 0.0664)
  close(lead(63, 10.1, 0.02, 80), 0.0864)
  close(lead(63, 30, 19.92, 80), 0.18)
  close(lead(180, 30, 0, 80), 0.04)
  close(lead(-180, 50, 0, 60), 0.03)
  close(lead(-177, 50.05, 0, 1500), 0.15)
})

test('a hopping rival travels through intermediate poses without changing the packet or paying a local bonus', () => {
  const race = raceAt(),
    update = racePrediction()
  const [me, other] = race.cars
  Object.assign(other, { lift: 1.1, air: 0.7, vy: 6, hopFlight: true, yaw: 0.21, yawRate: 0.62 })
  const packet = frameFor(race),
    unchanged = structuredClone(packet)
  const truth = { ...other }
  for (let t = 1; t <= 5; t++) {
    predictCar(truth, { gas: true })
    update(race, me, packet, {}, DT, 3 + t * DT, t * DT, 0)
    for (const key of ['vy', 'air', 'lift', 'tilt', 'yaw', 'yawRate']) close(other[key], truth[key])
  }
  assert.deepEqual(packet, unchanged)
  assert.equal(other.stats.jumps, 0)
  assert.deepEqual(race.events, [])
})

test('remote ramp launches and fork transitions use the same steps as the driver on all circuits', () => {
  for (const track of Object.values(TRACKS)) {
    const race = raceAt(track.id),
      [me, other] = race.cars
    for (const ramp of track.ramps) {
      Object.assign(other, { s: ramp.s - 0.16, x: ramp.x, v: 52, lift: 1.67, air: 0 })
      const truth = { ...other }
      const update = racePrediction()
      const frame = frameFor(race)
      for (let n = 1; n <= 3; n++) {
        predictCar(truth, { gas: true, steer: truth.steer })
        update(race, me, frame, {}, DT, 5 + n * DT, n * DT, 0)
        assert.ok(other.rampFlight && other.air > 0)
        close(other.lift, truth.lift)
        close(other.tilt, truth.tilt)
      }
      assert.equal(other.stats.jumps, 0)
      Object.assign(other, raceAt(track.id).cars[1])
    }
    for (const cut of track.cuts) {
      Object.assign(other, { s: cut.start - 0.06, x: cut.side * 5.75, v: 52 })
      racePrediction()(race, me, frameFor(race), {}, DT, 1, DT, 0)
      assert.equal(other.route, cut.route)
      assert.ok(Math.abs(other.x) < 0.1)
      Object.assign(other, { s: cut.end - 0.06, x: 0, v: 52 })
      racePrediction()(race, me, frameFor(race, 24), {}, DT, 1.15, DT, 0)
      assert.equal(other.route, 0)
      assert.ok(Math.abs(other.x - cut.side * 5.75) < 0.1)
    }
  }
})

test('a silent server cannot cause repeated rewinds and the first fresh frame replaces the stale pose', () => {
  const race = raceAt(),
    [me, other] = race.cars,
    update = racePrediction()
  const packet = frameFor(race)
  const keys = { gas: true, steer: 0.2 }
  for (let i = 0; i <= 20; i++) update(race, me, packet, keys, DT, i * DT, i * DT, 120)
  const paused = structuredClone(race)
  for (let i = 21; i <= 360; i++) update(race, me, packet, keys, DT, i * DT, i * DT, 120)
  assert.deepEqual(race, paused)
  const fresh = raceAt()
  fresh.cars[0].s = 347
  fresh.cars[1].s = 365
  update(race, me, frameFor(fresh, 375), {}, DT, 6, 0, 120)
  assert.ok(me.s > 347 && other.s > 365)
})

test('the prediction step resolves a pending impact without fabricating hits or clearing server objects', () => {
  const race = raceAt(),
    [me, other] = race.cars
  Object.assign(me, { v: 66, x: 0 })
  Object.assign(other, { s: me.s + 4.53, v: 36 })
  const truth = structuredClone(race)
  stepRace(truth, { local: { gas: true }, rival: { gas: true } })
  const frame = frameFor(race)
  racePrediction()(race, me, frame, { gas: true }, DT, 3, DT, 0)
  assert.ok(me.v < 64 && other.v > 38)
  close(me.v, truth.cars[0].v)
  close(other.v, truth.cars[1].v)
  assert.ok(carOverlap(me, other) <= carOverlap(...truth.cars) + 0.002)
  assert.deepEqual(race.events, [])
  assert.equal(me.stats.hits, 0)
  assert.equal(frame.cars[0].v, 66)
  const field = createRace(roster)
  const cone = field.obstacles.find(p => p.route === 0 && p.type !== 'tire')
  assert.ok(cone)
  Object.assign(field.cars[0], { v: 45, s: cone.s - 2.6, x: cone.x })
  const initial = structuredClone(field.obstacles)
  racePrediction()(field, field.cars[0], frameFor(field), {}, DT, 1, 0.06, 100)
  assert.deepEqual(field.obstacles, initial)
})

test('a countdown has no movement, regardless of estimated latency', () => {
  const race = raceAt()
  const update = racePrediction(),
    packet = frameFor(race, -120)
  const [me, other] = race.cars
  update(race, me, packet, { steer: 1, boost: true }, DT, 10, 0.03, 180)
  assert.equal(me.s, 45)
  assert.equal(other.s, 76)
  assert.equal(me.vx, 0)
})

test('a stopped rival settles onto the true braking point after a short prediction error', () => {
  const race = raceAt()
  const [me, other] = race.cars
  const update = racePrediction()
  const packet = frameFor(race)
  Object.assign(packet.cars[1], { v: 0, vx: 0, braking: true, s: other.s - 1.7 })
  update(race, me, packet, {}, DT, 4, 0.04, 65)
  close(other.s, packet.cars[1].s)
})

test('every transmitted property restores from an independent snapshot without replacing the grid', () => {
  const race = createRace(roster)
  const row = frameFor(race).cars[0]
  const car = race.cars[0]
  for (let i = 0; i < 3; i++) {
    const state = Object.fromEntries(
      Object.entries(row).map(([key, value], j) => [
        key,
        i === 0 ? j + 1 : i === 1 ? (typeof value === 'boolean' ? j % 2 === 1 : j * -7) : value
      ])
    )
    const expected = { ...car, ...state }
    applySnapshot(car, Object.freeze(state))
    assert.deepEqual(car, expected)
  }
})

test('a remote lift, fixed Tour pace and an expiring free boost survive a compact packet', () => {
  for (const bot of [false, true]) {
    const race = raceAt(),
      [me, other] = race.cars
    race.difficulty = 'tour'
    Object.assign(other, { bot, s: 33, v: 51.8, turbo: DT, lifting: true, boostHeld: false, boosting: true })
    me.s = -40
    const truth = { ...other }
    for (let i = 0; i < 7; i++)
      predictCar(truth, { gas: false, boost: false, partial: bot, pace: bot ? rivalPace('tour', 1) : 1 })
    racePrediction()(race, me, frameFor(race), {}, DT, 3, DT * 7, 0)
    for (const key of ['boost', 'turbo', 'v']) close(other[key], truth[key])
    assert.equal(other.boosting, false)
  }
})

test('a trailing bot gets no recovery in a compact forecast or a server step', () => {
  for (const difficulty of ['tour', 'legend']) {
    const race = raceAt()
    race.difficulty = difficulty
    const [me, other] = race.cars
    Object.assign(me, { rank: 1, s: 550 })
    Object.assign(other, { rank: 2, s: 30, v: 10, bot: true, power: 'aegis' })
    // Keep a known decision across the 50 ms between server snapshots.
    const intent = { until: 1, route: 0, steer: 0, gas: true, partial: true, pace: rivalPace(difficulty, 1) }
    const truth = structuredClone(race)
    truth.cars[1].intent = intent
    const unaided = { ...other }
    const gas = { gas: true }
    for (let i = 0; i < 3; i++) {
      stepRace(truth, { local: gas })
      predictCar(unaided, intent)
    }
    const start = other.v
    racePrediction()(race, me, frameFor(race), gas, DT, 3, 3 * DT, 0)
    close(other.v, truth.cars[1].v)
    close(other.v - start, unaided.v - start)
  }
})

test('a forecast clears each prop once, without mutating it or leaking a clear across packets', () => {
  for (const track of Object.values(TRACKS)) {
    const race = createRace(
      roster.map(d => ({ ...d, power: 'aegis' })),
      track.id
    )
    race.cars.length = 2
    const [me, other] = race.cars
    const cone = race.obstacles.find(o => o.route === 0 && ['cone', 'barrel'].includes(o.type))
    Object.assign(me, { s: cone.s - 2.4, x: cone.x, v: 56 })
    Object.assign(other, { s: cone.s - 8.7, x: cone.x, v: 56 })
    const shadow = structuredClone(race)
    const initial = structuredClone(race.obstacles)
    const update = racePrediction()
    const packet = frameFor(race)
    for (let i = 0; i < 15; i++) stepRace(shadow, { local: { gas: true }, rival: { gas: true } })
    for (let frame = 0; frame < 2; frame++) {
      update(race, me, packet, { gas: true }, DT, 5, 0.05, 200)
      assert.ok(shadow.obstacles[cone.id].cooldown > 0)
      assert.deepEqual(race.obstacles, initial)
      for (const key of ['v', 'vx', 'yaw', 'hit'])
        for (let i = 0; i < 2; i++) close(race.cars[i][key], shadow.cars[i][key], 0.001)
    }
  }
})

test('a silent server never flashes GO or starts the race clock before green', () => {
  const race = raceAt(),
    me = race.cars[0],
    update = racePrediction()
  const first = frameFor(race, -12)
  const last = frameFor(race, -9)
  const present = (frame, now, age) => update(race, me, frame, { gas: true }, DT, now, age, 120)
  let ticks = -180
  for (const [frame, now, age] of [
    [first, 9.85, 0],
    [first, 10.12, 0.27],
    [last, 10.24, 0.11],
    [last, 10.66, 0.53]
  ]) {
    const next = present(frame, now, age)
    assert.ok(next >= ticks && next < 0)
    assert.equal(race.time, 0)
    assert.equal(me.s, 45)
    ticks = next
  }
  assert.ok(present(frameFor(race, 0), 10.68, 0) >= 0)
  assert.ok(present(frameFor(race, 3), 10.73, 0) > 0)
  assert.ok(race.time > 0)
})

// Server ticks, snapshots every third tick and both directions of the link.
function online(rtt, control, { start = 0, seconds = 1.2, v = 50 } = {}) {
  const server = raceAt('spire')
  server.cars.length = 1
  Object.assign(server.cars[0], { s: 30, x: 0, v })
  const race = structuredClone(server), me = race.cars[0], update = racePrediction()
  const up = [], down = [], states = [], shown = []
  let held = {}, packet
  for (let i = 0; i <= seconds / DT; i++) {
    const now = 10 + i * DT, ticks = start + i
    while (up[0]?.at <= now) held = up.shift().input
    if (ticks > 0) stepRace(server, { local: held })
    states.push({ ...server.cars[0] })
    if (ticks % 3 === 0) down.push({ at: now + rtt / 2000, frame: frameFor(server, ticks) })
    while (down[0]?.at <= now) packet = down.shift()
    if (!packet) continue
    const input = control(i * DT)
    up.push({ at: now + rtt / 2000 + DT / 2, input })
    const clock = update(race, me, packet.frame, input, DT, now, now - packet.at, rtt)
    shown.push({ i, clock, ...me })
  }
  return { shown, states }
}

test('our own car answers at once and matches the server when that input lands at any ping', () => {
  const press = t => ({ gas: true, steer: t >= 0.6 ? 0.6 : 0 })
  const local = online(0, press).shown
  for (const rtt of [40, 100, 200, 300]) {
    const { shown, states } = online(rtt, press)
    const delay = rtt / 2000 / DT
    for (const pose of shown) {
      const landed = states[Math.round(pose.i + delay)]
      if (!landed || pose.i < 30) continue
      assert.ok(Math.abs(pose.s - landed.s) < 1.8, rtt + ' ms along the road')
      assert.ok(Math.abs(pose.x - landed.x) < 0.12, rtt + ' ms across the road')
    }
    for (const t of [0.7, 0.8]) {
      const at = list => list.find(p => p.i >= Math.round(t / DT)).steer
      assert.ok(at(shown) > at(local) * 0.93, rtt + ' ms steering lag')
    }
  }
})

test('a launch on the displayed GO reaches the server at green for every ping', () => {
  for (const rtt of [20, 60, 120, 200, 300]) {
    const { shown } = online(rtt, () => ({ gas: true }), { start: -60, v: 0 })
    const go = shown.find(p => p.clock >= 0)
    assert.ok(Math.abs(go.i * DT + rtt / 2000 - 1) < 0.03, rtt + ' ms')
    assert.ok(shown.every(p => p.clock >= 0 || p.s === 30))
  }
})

test('the displayed clock absorbs a late update and holds at most six ticks past the ping', () => {
  const race = raceAt(),
    me = race.cars[0],
    update = racePrediction()
  let lastTime = 0
  for (const [tick, now, age] of [
    [60, 1, 0],
    [60, 1.095, 0.095],
    [63, 1.1, 0],
    [66, 1.105, 0],
    [69, 1.15, 0],
    [69, 2, 0.85],
    [69, 8, 6.85],
    [480, 8.02, 0]
  ]) {
    const packet = frameFor(race, tick)
    const shown = update(race, me, packet, {}, DT, now, age, 140)
    assert.ok(shown >= tick && shown <= tick + 6 + 0.14 / DT)
    assert.ok(race.time >= lastTime)
    close(race.time, shown * DT)
    lastTime = race.time
  }
  assert.ok(update(race, me, frameFor(race, -180), {}, DT, 20, 0, 140) < 0)
  assert.equal(race.time, 0)
})

test('recent steering, boost and brake affect this frame without rewriting past driving', () => {
  const race = raceAt(),
    me = Object.assign(race.cars[0], { v: 46.8 }),
    packet = frameFor(race, 30),
    update = racePrediction()
  const original = structuredClone(packet)
  // The same input object is mutated between paints. A reference retained
  // by the predictor would turn the whole forecast into a boost or brake.
  const buttons = { gas: true, steer: 0, boost: false, brake: false }
  const truth = { ...me }
  for (let i = 0; i < 12; i++) predictCar(truth, buttons)
  update(race, me, packet, buttons, DT, 4, 0, 200)
  close(me.v, truth.v)
  Object.assign(buttons, { steer: 1, boost: true })
  predictCar(truth, buttons)
  update(race, me, packet, buttons, DT, 4 + DT, DT, 200)
  assert.ok(me.boosting && me.steer > 0 && me.v > original.cars[0].v)
  for (const key of ['v', 'boost', 'steer', 'yaw', 'vx']) close(me[key], truth[key])
  Object.assign(buttons, { steer: -1, boost: false, brake: true })
  predictCar(truth, buttons)
  update(race, me, packet, buttons, DT, 4 + 2 * DT, 2 * DT, 200)
  assert.ok(!me.boosting && me.braking && me.steer < 0)
  for (const key of ['v', 'boost', 'steer', 'yaw', 'vx']) close(me[key], truth[key])
  assert.deepEqual(packet, original)
})

test('a wrapped control buffer and a new grid both discard stale steering', () => {
  const race = raceAt(),
    me = race.cars[0],
    update = racePrediction(),
    neutral = frameFor(race, 30)
  // Exercise changing analog values faster than the simulation frequency.
  for (let i = 0; i < 500; i++) {
    const ticks = 30 + 3 * Math.floor(i / 12)
    const packet = { ...neutral, ticks, time: ticks * DT }
    const steer = i < 350 ? Math.sin(i) : -1
    update(race, me, packet, { gas: true, steer }, DT / 4, 4 + (i * DT) / 4, ((i % 12) * DT) / 4, 200)
  }
  assert.ok(me.steer < -0.75)
  const keys = { gas: true, steer: 1 }
  update(race, me, neutral, keys, DT, 6.1, 0, 200)
  const truth = { ...raceAt().cars[0] }
  for (let i = 0; i < 12; i++) predictCar(truth, keys)
  close(me.steer, truth.steer)
  update(race, me, neutral, { gas: true, steer: -1 }, DT, 11, 0, 200)
  assert.ok(me.steer < -0.75)
})

test('a late crash correction within three metres of the visible pose avoids a rewind', () => {
  const update = racePrediction(),
    race = raceAt(),
    [me, other] = race.cars
  other.v = 72
  const frame = frameFor(race, 30)
  Object.assign(frame.cars[1], { s: other.s - 2.2, v: 42 })
  const before = other.s
  // At 72 m/s the extrapolated position would add 1.2 m. The discrepancy
  // from the last rendered pose is only 2.2 m, small enough to coast.
  update(race, me, frame, {}, DT, 3, 0, 0)
  assert.ok(other.s >= before && other.s < before + 0.5)
  close(other.v, 42)
  const stale = frameFor(race, 33)
  stale.cars[1].s = other.s - 5
  update(race, me, stale, {}, DT, 3.05, 0, 0)
  close(other.s, stale.cars[1].s)
})

test('a sender pause and a queued early frame do not rewind the race or cause a second freeze', () => {
  const truth = raceAt(),
    keys = { gas: true, steer: 0 },
    packets = []
  truth.cars[0].v = 71
  truth.cars[0].rank = 2
  truth.cars[1].rank = 1
  truth.cars[0].turbo = 2
  for (let tick = 0; tick <= 54; tick++) {
    if (tick) stepRace(truth, { local: keys, rival: keys })
    if (tick % 3 === 0) packets.push(frameFor(truth, 600 + tick))
  }
  // The server holds 250 ms before sending, makes up 150 ms and sends
  // four frames together. Sometimes the first frame reaches the UI one
  // paint before the worker can post the latest on acknowledgement.
  for (const queued of [false, true]) {
    const race = raceAt(),
      me = race.cars[0],
      update = racePrediction()
    let lastTime = 0
    for (let tick = 0; tick <= 60; tick++) {
      const next = tick < 18 ? 0 : queued && tick === 18 ? 1 : Math.floor((tick - 6) / 3)
      const packet = packets[next]
      const sent = next ? Math.max(18, next * 3 + 6) : 0
      const s = me.s
      update(race, me, packet, keys, DT, 4 + tick * DT, (tick - sent) * DT, 120)
      assert.ok(race.time >= lastTime)
      assert.equal(me.rank, packet.cars[0].rank)
      lastTime = race.time
      if (tick < 18) continue
      assert.ok(me.s >= s, 'oldest catch-up packet moved the camera backwards')
      assert.ok(me.s - s < 3.7, 'camera jumped several frames at once')
      if (tick > 21) assert.ok(me.s - s > 0.5, 'second freeze')
    }
    const expected = truth.cars[0].s + truth.cars[0].v * 0.12
    assert.ok(Math.abs(me.s - expected) < 0.5)
  }
})

test('a post-stall pass, gate and finish use the full fresh forecast and exact classification', () => {
  const keys = { gas: true, steer: 1 }
  for (const change of ['pass', 'gate', 'finish', 'battle', 'lapping']) {
    const race = raceAt(),
      [me, rival] = race.cars,
      update = racePrediction()
    Object.assign(me, { v: 71, rank: 2 })
    rival.rank = 1
    const packet = frameFor(race, 60)
    for (let i = 0; i < 18; i++) update(race, me, packet, keys, DT, 6 + i * DT, i * DT, 120)
    const before = me.s
    const fresh = frameFor(raceAt(), 72)
    const [a, b] = fresh.cars
    Object.assign(a, { rank: 2, v: 71, s: before + 6 })
    Object.assign(b, { rank: 1, v: 69, s: a.s + 27 })
    if (change === 'pass') {
      a.rank = 1
      b.rank = 2
      b.s = a.s - 20
    } else if (change === 'finish') a.finish = 1.2
    else if (change === 'gate') a.gateGuard = b.gateGuard = 2.5
    else Object.assign(b, { s: a.s + (change === 'lapping' ? TRACKS.lido.length : 0) + 0.6, x: 5 })
    const truth = raceAt()
    racePrediction()(truth, truth.cars[0], fresh, keys, DT, 6.3, 0, 120)
    update(race, me, fresh, keys, DT, 6.3, 0, 120)
    close(me.s, truth.cars[0].s)
    close(me.v, truth.cars[0].v)
    assert.equal(me.rank, a.rank)
    assert.equal(me.finish, a.finish)
  }
})

test('a fresh pack correction preserves solved spacing without rewinding the chase camera', () => {
  const race = createRace(roster)
  race.obstacles = []
  race.cars.length = 3
  const [me, other, third] = race.cars
  for (const [i, car] of race.cars.entries()) Object.assign(car, { x: 0, s: 45 + 5 * i, v: 48 })
  const frame = frameFor(race)
  // A late braking update. Returning only the rear pair to their
  // solved spacing would put the middle car inside the front one.
  Object.assign(me, { s: 47.25, v: 112 })
  Object.assign(other, { s: 52.25, v: 26 })
  Object.assign(third, { s: 57.25, v: 36 })
  const before = me.s
  racePrediction()(race, me, frame, {}, DT, 3, 0, 0)
  assert.ok(me.s >= before)
  close(other.s - me.s, 5)
  close(third.s - other.s, 5)
  for (const [i, car] of race.cars.entries()) {
    close(car.v, frame.cars[i].v)
    assert.equal(car.rank, frame.cars[i].rank)
  }
})

test('a shared impact correction cannot carry a solved car past a divider', () => {
  for (const track of Object.values(TRACKS))
    for (const cut of track.cuts) {
      const race = raceAt(track.id)
      const [me, other] = race.cars
      Object.assign(me, { x: cut.side * CUT_CENTER, s: cut.start - 5.4, v: 110 })
      Object.assign(other, { x: cut.side * CUT_CENTER, s: cut.start - 0.02, v: 19 })
      const frame = frameFor(race)
      me.s -= 0.4
      other.s -= 0.7
      racePrediction()(race, me, frame, {}, DT, 3, 0, 0)
      close(me.s, frame.cars[0].s)
      close(other.s, frame.cars[1].s)
      assert.equal(other.route, 0)
      assert.ok(other.s < cut.start)
    }
})

test('a hop landing clears a rival when the tyres start dropping below the roof', () => {
  const truth = createRace(
    [
      { id: 'local', model: 'estate', power: 'trail' },
      { id: 'rival', model: 'estate', power: 'trail' }
    ],
    'caldera'
  )
  truth.cars.length = 2
  Object.assign(truth.cars[0], { s: 14, x: 0, v: 74.5, item: 'hop' })
  Object.assign(truth.cars[1], { s: 34, x: 0.6, v: 54.7 })
  const race = structuredClone(truth),
    update = racePrediction()
  const keys = { gas: true, boost: true, steer: 0 }
  let frame,
    touched = false
  for (let tick = 0; tick < 90; tick++) {
    if (tick) stepRace(truth, { local: { ...keys, use: tick === 1 }, rival: { gas: true } })
    if (tick % 3 === 0) frame = frameFor(truth, tick)
    update(race, race.cars[0], frame, keys, DT, 5 + tick * DT, (tick % 3) * DT, 0)
    if (truth.events.some(e => e.source === 'car')) touched = true
    assert.ok(carOverlap(...race.cars) <= carOverlap(...truth.cars) + 0.002, 'landing at tick ' + tick)
  }
  assert.ok(touched)
})

test('finished rivals coast without the last held controls or a difficulty cap', () => {
  const race = raceAt()
  const [me, other] = race.cars
  race.difficulty = 'tour'
  me.s = -40
  Object.assign(other, { bot: true, finish: 210, s: 33, v: 50, lifting: false, boostHeld: true, boost: 80 })
  const truth = { ...other }
  for (let i = 0; i < 7; i++) predictCar(truth, {})
  racePrediction()(race, me, frameFor(race), {}, DT, 3, DT * 7, 0)
  for (const key of ['boost', 'v']) close(other[key], truth[key])
})

test('a distant trailing player gets the same recovery in prediction and live physics', () => {
  const race = raceAt()
  const [me, other] = race.cars
  Object.assign(me, { rank: 2, s: 158, v: 53.6, x: 0, power: 'magnet' })
  Object.assign(other, { rank: 1, s: 310, v: 40 })
  const truth = structuredClone(race)
  const buttons = { gas: true, steer: 0.6 }
  for (let i = 0; i < 5; i++) stepRace(truth, { local: buttons, rival: { gas: true } })
  racePrediction()(race, me, frameFor(race), buttons, DT, 3, DT * 5, 0)
  for (const key of ['v', 'vx', 'steer', 'yaw']) close(me[key], truth.cars[0][key])
})

test('compact forecasts preserve an assisted slide, manual takeover and early payout', () => {
  const race = raceAt()
  const [me, leader] = race.cars
  Object.assign(leader, { s: 1300, rank: 1 })
  Object.assign(me, { s: 158, x: 0, steer: 0.5, v: 34, rank: 2, drifting: true, autoDrift: true, driftTime: 0.4 })
  for (const drift of [false, true, false]) {
    const command = { gas: true, steer: 0.5, drift }
    const frame = frameFor(race)
    assert.equal(frame.cars[0].autoDrift, me.autoDrift)
    const truth = structuredClone(race)
    stepRace(truth, { local: command })
    racePrediction()(race, me, frame, command, DT, 3, DT, 0)
    for (const key of ['vx', 'v', 'driftTime', 'turbo']) close(me[key], truth.cars[0][key])
    assert.equal(me.autoDrift, truth.cars[0].autoDrift)
    assert.equal(me.drifting, truth.cars[0].drifting)
  }
  assert.ok(me.turbo > 0 && !me.drifting)
})

test('a wall strike receives the same relief in a forecast as on the server', () => {
  const race = raceAt()
  const [me, leader] = race.cars
  Object.assign(leader, { s: 650, rank: 1 })
  Object.assign(me, { s: 30, x: 7.84, vx: 16, rank: 2 })
  const gas = { gas: true }
  const truth = structuredClone(race)
  for (let i = 0; i < 3; i++) stepRace(truth, { local: gas })
  racePrediction()(race, me, frameFor(race), gas, DT, 3, 3 * DT, 0)
  for (const key of ['v', 'vx', 'crash', 'railTime']) close(me[key], truth.cars[0][key])
  assert.ok(me.crash > 0)
})
