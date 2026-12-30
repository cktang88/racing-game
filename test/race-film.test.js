import assert from 'node:assert/strict'
import test from 'node:test'
import { carOverlap, HEIGHT } from '../shared/contacts.js'
import { ITEMS } from '../shared/items.js'
import { raceFilm } from '../client/race-film.js'
import { soloRace } from '../client/solo.js'
import { createRace, DT, stepRace } from '../shared/sim.js'
import { carFlags, carValues, readFrame, compactFrame } from '../shared/snapshot.js'
import { CUT_CENTER, TRACKS } from '../shared/track.js'
import { LAPS, RACE_LIMIT } from '../shared/tuning.js'

const pair = [{ id: 'a', power: 'swap' }, { id: 'b' }]
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.001, `${a} vs ${b}`)

test('server playback retains submitted poses, projectiles and masks, independent of local prediction', () => {
  const grid = createRace(pair)
  const film = raceFilm(grid)
  const c = grid.cars[0]
  const original = c.s
  for (let n = 0; n < 6; n++) stepRace(grid)
  Object.assign(c, { s: original + 2, x: 1.2, vx: 0.5, item: 'shield', tireS: 3.1, boosting: true })
  const shot = { id: 88, type: 'bolt', x: 1, s: 6, route: 0, life: 1 }
  const netFrame = () =>
    readFrame(
      compactFrame({
        type: 'frame',
        time: grid.time,
        cars: grid.cars,
        events: grid.events,
        hidden: 1 << 22,
        cleared: 4,
        projectiles: [shot]
      })
    )
  const frame = netFrame()
  film.record(frame)
  shot.s = 12
  grid.time = 0.15
  c.s += 3
  c.item = null
  film.record(netFrame())
  shot.s = 70
  c.s = 90
  frame.cars[0].s = 99
  const pose = film.read(0.1)
  assert.equal(pose.cars[0].id, 'a')
  assert.equal(pose.cars[0].item, 'shield')
  assert.equal(pose.pickups[22].cooldown, 1)
  assert.equal(pose.obstacles[2].cooldown, 1)
  assert.equal(pose.obstacles[1].cooldown, 0)
  for (const key of carFlags) assert.equal(pose.cars[0][key], c[key])
  for (const key of carValues) close(pose.cars[0][key], key === 's' ? original + 2 : c[key])
  close(pose.cars[0].tireS, 3.1)
  close(film.read(0.125).projectiles[0].s, 9)
  close(pose.cars[0].s, original + 3.5)
  assert.equal(film.read(0.15).cars[0].item, null)
  close(film.read(0.1).projectiles[0].s, 6)
  assert.equal(film.read(-12).cars[0].tireS, null)
  assert.equal(pose.projectiles.length, 0)
  assert.equal(c.s, 90)
})

test('all nine shortcut entries and exits stay on the intended side of the divider at every sub-frame', () => {
  for (const track of Object.values(TRACKS))
    for (const cut of track.cuts) {
      for (const entering of [true, false]) {
        const grid = createRace(pair, track.id)
        const c = grid.cars[0]
        const station = (entering ? cut.start : cut.end) + 3 * track.length
        const origin = cut.side * CUT_CENTER
        const place = (s, inside) =>
          Object.assign(c, { s, x: 0.45 + (inside ? 0 : origin), route: inside ? cut.route : 0 })
        place(station - 1.5, !entering)
        const film = raceFilm(grid)
        grid.time = 0.05
        place(station + 1.5, entering)
        film.record(grid)
        for (let i = 0; i <= 20; ++i) {
          const car = film.read(i * 0.0025).cars[0]
          close(car.s, station - 1.5 + (3 * i) / 20)
          close(car.x + (car.route ? origin : 0), 0.45 + origin)
          if (i !== 10) assert.equal(car.route, i > 10 === entering ? cut.route : 0)
        }
      }
    }
})

test('a Shiftgate crossing cuts both positions and the scorecard awards one pass', () => {
  const race = createRace(pair)
  race.cars.length = 2
  race.cars.forEach((car, i) => Object.assign(car, { x: 0, s: 17 + 18 * i, v: 50 }))
  const film = raceFilm(race)
  for (let i = 0; i < 90; i++) {
    stepRace(race, i === 0 ? { a: { swap: true } } : {})
    film.record(race)
  }
  const gate = film.events.find(e => e.type === 'gateCross')
  assert.ok(gate)
  for (let i = 0; i < 100; i++) {
    const [a, b] = film.read(gate.time - 0.1 + 0.002 * i).cars
    assert.ok(Math.abs(a.s - b.s) > 16)
  }
  const passes = film.events.filter(e => e.type === 'pass')
  assert.equal(passes.length, 1)
  assert.equal(passes[0].target, 'b')
  assert.equal(passes[0].rank, 1)
  assert.equal(race.cars[0].stats.passes, 1)
  assert.equal(race.cars[1].stats.passes, 0)
})

test('missing packets cut out the gap and duplicate or reversed frames never double-score', () => {
  const race = createRace()
  race.time = 46.5
  const film = raceFilm(race)
  const post = (time, s, id) => {
    race.time = time
    race.cars[0].s = s
    race.events.push({ id, time, type: 'pad', car: 'bot0' })
    film.record(race)
  }
  post(46.55, 105, 1)
  post(46.55, 106, 1)
  post(46.5, 101, 1)
  race.events.push({ time: 49.9, id: 1.5, car: 'bot0', type: 'pass' })
  post(50, 290, 2)
  post(50.05, 292, 3)
  assert.deepEqual(film.gaps, [{ from: 46.55, to: 50 }])
  assert.equal(film.events.length, 3)
  assert.equal(film.read(45).time, 46.5)
  assert.equal(film.read(46.55).cars[0].s, 105)
  assert.equal(film.read(47.95, true).time, 46.55)
  assert.equal(film.read(47.95).time, 50)
  assert.equal(film.read(47.95).cars[0].s, 290)
  assert.equal(film.read(99).time, 50.05)
  assert.equal(film.read(film.end - 3e-13).time, film.end)
  assert.equal(film.read(film.start + 3e-13).time, film.start)
  const at = []
  film.eachEvent(46.55, 50.05, e => at.push(e.time))
  assert.deepEqual(at, [50, 50.05])
})

test('a full six-minute recording is bounded and seeking backward works over page boundaries', () => {
  const race = createRace()
  const film = raceFilm(race)
  for (let i = 1; i <= RACE_LIMIT / DT + 500; i++) {
    race.time = i * DT
    race.cars[0].s = race.time * 40
    film.record(race)
  }
  assert.equal(film.samples, RACE_LIMIT * 20 + 1)
  assert.ok(film.carBytes < 3 * 1024 ** 2)
  for (let t = RACE_LIMIT; t > 0; t -= 0.731) close(film.read(t).cars[0].s, t * 40)
})

test('solo records the other drivers through the last flag without counting run-out twice', () => {
  let film
  const session = soloRace({ track: 'caldera', model: 'volt' }, 'tour', null, (race, force) =>
    film.record(race, force)
  )
  film = raceFilm(session.race)
  const [me, ...others] = session.race.cars
  const flag = LAPS * TRACKS.caldera.length
  for (const [i, c] of [me, ...others].entries()) {
    c.s = flag - 8 - 30 * i
    c.v = 54
  }
  for (let i = 0; i < 100 && !session.complete; i++) session.advance(0.25, { gas: true })
  assert.ok(session.complete)
  assert.ok(film.end > me.finish + 2)
  const final = film.read(film.end)
  const last = Math.max(...session.race.cars.map(c => c.finish))
  assert.equal(film.events.filter(e => e.type === 'finish').length, 8)
  assert.ok(film.end - last < DT)
  for (const [i, c] of final.cars.entries()) {
    const result = session.race.cars[i]
    assert.equal(c.finish, result.finish)
    assert.equal(c.rank, result.rank)
    close(c.s, result.s)
  }
  assert.equal(film.read(me.finish - 0.002).cars[0].finish, null)
  assert.equal(film.read(me.finish + 0.002).cars[0].finish, me.finish)
})

test('a photo finish changes both ranks at the first crossing, before the next network sample', () => {
  const live = createRace(pair, 'nami')
  live.time = 245
  const line = LAPS * TRACKS.nami.length
  const [a, b] = live.cars
  Object.assign(a, { x: 3, s: line - 0.43, v: 30, rank: 1 })
  Object.assign(b, { x: -3, s: line - 0.5, v: 77, rank: 2 })
  const film = raceFilm(live)
  for (let i = 0; i < 6; i++) {
    stepRace(live)
    film.record(live)
  }
  assert.ok(a.finish - b.finish > 0 && a.finish - b.finish < 0.01)
  const positions = t =>
    film
      .read(t)
      .cars.slice(0, 2)
      .map(c => [c.rank, c.finish])
  assert.deepEqual(positions(245), [
    [1, null],
    [2, null]
  ])
  assert.deepEqual(positions(b.finish), [
    [2, null],
    [1, b.finish]
  ])
  for (const t of [a.finish, 245 + DT, 245.04999, 245.05]) {
    assert.deepEqual(positions(t), [
      [2, a.finish],
      [1, b.finish]
    ])
  }
})

test('the same clock drives animated landmarks on the grid, live and after a replay cut', async () => {
  const { sceneTime } = await import('../client/stage.js')
  assert.equal(sceneTime(null, 12.25, 0.25), 12.5)
  assert.equal(sceneTime({ time: 0 }, 12.5, 0.1), 0)
  assert.equal(sceneTime({ time: 0, gridTicks: -60 }, 12.75, 0.1), 2)
  assert.equal(sceneTime({ time: 0, gridTicks: 0 }, 0.5, 0.1), 3)
  const race = createRace()
  const film = raceFilm(race)
  race.time = 36.25
  film.record(race)
  assert.equal(sceneTime(race, 37, 1 / 60), sceneTime(film.read(36.25), 301, 1 / 30))
  assert.equal(sceneTime(film.read(0), 312, 1 / 30), 3)
})

test('packed flags, items and all simultaneous effects survive arbitrary seeks across page boundaries', () => {
  assert.deepEqual(carValues.slice(0, 12), [
    's',
    'x',
    'v',
    'vx',
    'yaw',
    'yawRate',
    'lat',
    'long',
    'steer',
    'boost',
    'rank',
    'route'
  ])
  assert.ok(carFlags.length + 10 <= 24)
  assert.ok(carValues.length - 12 + 2 <= 24) // padCharge and tireS
  assert.ok(Object.keys(ITEMS).length < 16)
  for (const track of Object.values(TRACKS)) assert.ok(track.cuts.every(c => c.route <= 3))
  const race = createRace([], 'lido')
  const film = raceFilm(race)
  const names = [null, ...Object.keys(ITEMS)]
  const apply = (c, t, n) => {
    const index = t * 8 + n
    c.item = names[index % names.length]
    c.rank = 8 - n
    for (const [k, name] of carFlags.entries()) c[name] = t % 3 === 0 || (index & (1 << k)) !== 0
    for (const [k, name] of carValues.slice(12).entries())
      c[name] = t % 3 === 0 || (index + n * k) % 5 === 0 ? (index + k) / 4 : 0
    c.padCharge = t % 3 === 0 ? 1 : n / 8
    c.tireS = n % 3 === 0 ? 0 : n % 3 === 1 ? null : -t
  }
  for (let t = 1; t <= 500; ++t) {
    race.time = t / 20
    race.cars.forEach((c, n) => apply(c, t, n))
    film.record(race)
  }
  for (let j = 0; j < 500; ++j) {
    const t = 1 + ((j * 117) % 500)
    const cars = film.read(t / 20).cars
    for (let n = 0; n < 8; ++n) {
      const expected = {}
      apply(expected, t, n)
      for (const key of Object.keys(expected))
        assert.equal(cars[n][key], expected[key], key + ' at ' + t + ' / ' + n)
    }
  }
})

test('a replay skims a rear corner without cutting through it or changing either sample', () => {
  const race = createRace(pair)
  race.cars.length = 2
  const [a, b] = race.cars
  Object.assign(a, { s: 45, x: 0, v: 70 })
  Object.assign(b, { s: 50.1, x: 1.2, v: 46 })
  const film = raceFilm(race)
  race.time = 0.1
  Object.assign(a, { s: 52, x: -1 })
  Object.assign(b, { s: 54.7, x: 1.5 })
  film.record(race)
  let last = 0
  for (let i = 0; i <= 20; ++i) {
    const t = (0.1 * i) / 20
    const [p, q] = film.read(t).cars
    assert.ok(carOverlap(p, q) < 0.002, 'replay at ' + t)
    assert.ok(Math.abs(p.x - last) < 0.14, 'rear corner jumped sideways')
    last = p.x
    assert.ok(p.s >= 45 && p.s <= 52)
    assert.ok(q.s >= 50.099 && q.s <= 54.701)
    assert.equal(p.v, 70)
    assert.equal(q.v, 46)
  }
  const mid = structuredClone(film.read(0.05).cars)
  close(film.read(0.1).cars[1].s, 54.7)
  close(film.read(0.1).cars[0].x, -1)
  close(film.read(0).cars[0].s, 45)
  close(film.read(0).cars[1].x, 1.2)
  assert.deepEqual(film.read(0.05, true).cars, mid)
  assert.equal(film.events.length, 0)
})

test('a replay follows a roof until clear without jolting either car sideways', () => {
  const race = createRace(pair)
  race.cars.length = 2
  const [a, b] = race.cars
  Object.assign(a, { s: 45, x: 0, v: 60 })
  Object.assign(b, { s: 45, x: 1.65, v: 60, air: 0.4, lift: HEIGHT + 0.00001 })
  const film = raceFilm(race)
  race.time = 0.05
  a.s = b.s = 48
  b.x = 2.45
  b.lift = HEIGHT - 0.015
  film.record(race)
  const [p, q] = film.read(0.025).cars
  close(p.x, 0)
  close(q.x, 2.05)
  close(q.s, 46.5)
  assert.ok(carOverlap(p, q) < 0.002)
  close(film.read(0.05).cars[1].lift, b.lift)
})
