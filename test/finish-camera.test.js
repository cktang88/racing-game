import { test } from 'node:test'
import assert from 'node:assert/strict'
import { finishDirector } from '../client/finish-camera.js'

function field() {
  const me = { id: 'driver', rank: 1, finish: 201.92 }
  const car = { id: 'rival', rank: 2, finish: null, bot: true }
  const guest = { id: 'friend', rank: 3, finish: null }
  const last = { id: 'other', rank: 4, finish: null }
  const race = { time: 204, cars: [me, car, guest, last] }
  const cam = finishDirector()
  const follow = (timeLeft = 39) => cam.follow(race, me, timeLeft)
  return { race, me, car, guest, last, cam, follow }
}

test('wait for a local finish and leave the finish shot on screen, including a close race', () => {
  const { race, me, cam, follow } = field()
  me.finish = null
  assert.equal(follow(), me)
  assert.equal(cam.active, false)
  me.finish = race.time - 1.5
  assert.equal(follow(), me)
  race.time += 0.6
  assert.equal(follow(0.9), me)
  assert.equal(cam.active, false)
})

test('follow the next human through a pass, then cut to another live driver on finish', () => {
  const { race, me, car, guest, last, cam, follow } = field()
  assert.equal(follow(), guest)
  assert.equal(cam.active, true)
  assert.equal(cam.subject, guest)
  guest.rank = 4
  last.rank = 3
  assert.equal(follow(), guest)
  guest.finish = race.time
  assert.equal(follow(), last)
  last.finish = race.time + 0.3
  assert.equal(follow(), car)
  car.finish = race.time + 1
  assert.equal(follow(), me)
  assert.equal(cam.active, false)
  assert.deepEqual(race.cars, [me, car, guest, last])
})

test('cycle by running order in both directions and clear old requests on a reconnect', () => {
  const { race, me, guest, car, last, cam, follow } = field()
  const snapshot = structuredClone(race)
  assert.equal(follow(), guest)
  cam.cycle(-1)
  assert.equal(follow(), car)
  cam.cycle(-1)
  assert.equal(follow(), last)
  cam.cycle(1)
  assert.equal(follow(), car)
  cam.cycle(-11)
  assert.equal(follow(), guest)
  cam.cycle(-1)
  cam.reset()
  assert.equal(cam.active, false)
  assert.equal(follow(), guest)
  assert.deepEqual(race, snapshot)
  assert.equal(me.rank, 1)
})
