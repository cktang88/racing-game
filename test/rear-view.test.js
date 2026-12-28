import assert from 'node:assert/strict'
import test from 'node:test'
import { rearTracker, rearView } from '../client/rear-view.js'
import { blindSides } from '../client/instruments.js'
import { trackFor } from '../shared/track.js'

const track = trackFor('nami')
const car = (id, rank, patch = {}) => ({
  id,
  rank,
  x: 0,
  s: 415,
  route: 0,
  lift: 0,
  v: 50,
  ...patch
})

test('a clear lead measures the next position over the line, even a lap down', () => {
  const me = car('me', 1, { s: track.length + 15 })
  const far = car('p2', 2, { s: 14, x: 2.8, boosting: true })
  const field = [me, far]
  const before = structuredClone(field)
  const v = rearView(field, me, track)
  assert.equal(v.kind, 'Lead')
  assert.equal(v.gap, Math.round(track.length + 1))
  assert.equal(v.reason, '')
  assert.equal(v.sides, 0)
  assert.equal(v.urgent, false)
  assert.equal(blindSides(field, me, track), 2)
  assert.deepEqual(field, before)
})

test('at P1 the panel stays on P2 while both flanks cover the whole pack', () => {
  const me = car('me', 1)
  const next = car('p2', 2, { s: 401, v: 59, x: 3, drafting: true })
  const fast = car('p3', 3, { s: 400, v: 69, x: -3, boosting: true })
  const v = rearView([me, fast, next], me, track)
  assert.equal(v.driver, next)
  assert.equal(v.kind, 'Lead')
  assert.equal(v.reason, 'Draft')
  assert.equal(v.urgent, true)
  assert.equal(v.gap, 14)
  assert.equal(v.side, 1)
  assert.equal(v.sides, 3)
  assert.equal(blindSides([me, next, fast], me, track), 0)
})

test('a car on the faster bend of Container Row closes even at equal road speed', () => {
  const me = car('me', 1)
  const other = car('rival', 2, { s: 400 })
  const read = () => rearView([me, other], me, track)
  assert.equal(read().urgent, false)
  other.route = 1
  assert.equal(read().urgent, true)
  assert.equal(read().side, 1)
  assert.equal(read().reason, 'Cut')
  assert.equal(blindSides([me, other], me, track), 0)
  me.route = 1
  other.route = 0
  other.s = 412
  assert.equal(read().side, -1)
  assert.equal(read().reason, 'Main')
  me.s = 1160
  other.s = 1157
  me.route = 0
  other.route = 2
  assert.equal(read().side, -1)
})

test('middle of the field prioritizes the early arrival and preserves straight ahead and behind', () => {
  const me = car('me', 4)
  const ahead = car('front', 3, { s: 440 })
  const slow = car('slow', 5, { s: 409, v: 46, x: 4 })
  const quick = car('quick', 6, { s: 398, v: 71, boosting: true })
  const pack = [ahead, me, slow, quick]
  const read = () => rearView(pack, me, track)
  assert.equal(read().driver, quick)
  assert.equal(read().side, 0)
  assert.equal(read().kind, 'Rear')
  assert.equal(read().sides, 2)
  assert.equal(read().reason, 'Boost')
  quick.air = 1
  assert.equal(read().reason, 'Jump')
  quick.phase = 1
  assert.equal(read().reason, 'Phase')
  slow.finish = quick.finish = 42
  assert.equal(read().kind, 'Ahead')
  assert.equal(read().gap, 25)
  assert.equal(read().side, 0)
  ahead.finish = 41
  assert.equal(read(), null)
})

test('a forecast crossing cannot claim a position before the official rank changes', () => {
  const me = car('me', 1)
  const other = car('other', 2, { s: 416.7, boosting: true })
  const pack = [me, other]
  assert.equal(rearView(pack, me, track).kind, 'Lead')
  assert.equal(rearView(pack, me, track).gap, 0)
  me.rank = 2
  other.rank = 1
  other.s = 413
  assert.equal(rearView(pack, me, track).kind, 'Ahead')
  assert.equal(rearView(pack, me, track).gap, 0)
})

test('confirm a pass immediately and keep the next flank warning live at the merge', () => {
  const me = car('me', 1)
  const first = car('first', 2, { s: 412, route: 1 })
  const second = car('second', 3, { s: 408, x: -4, v: 61 })
  const cars = [me, first, second]
  const tracker = rearTracker()
  const frame = time => tracker.update({ cars, time }, me, track)
  const opening = frame(10)
  assert.equal(opening.kind, 'Lead')
  assert.equal(frame(10.02), opening)
  first.s = 415.8
  first.rank = 1
  me.rank = 2
  const swap = frame(10.04)
  assert.equal(swap.kind, 'Ahead')
  assert.equal(swap.driver, first)
  assert.equal(swap.reason, 'Cut')
  assert.equal(swap.sides, 1)
  assert.equal(frame(10.52).kind, 'Ahead')
  assert.equal(frame(10.76).kind, 'Rear')
  assert.equal(frame(10.76).driver, second)
  me.rank = 1
  first.rank = 2
  first.s = 414
  assert.equal(frame(10.78).kind, 'Lead')
})

test('replay rewind, reset, standing grid and finish clear the old driver', () => {
  const me = car('me', 2)
  const other = car('other', 1, { s: 452 })
  const tracker = rearTracker()
  const read = time => tracker.update({ time, cars: [me, other] }, me, track)
  assert.equal(read(27).gap, 37)
  other.s = 425
  assert.equal(read(0.1).gap, 10)
  tracker.reset()
  other.s = 435
  assert.equal(read(0.1).gap, 20)
  me.v = 0
  assert.equal(read(0.11), null)
  me.v = 50
  assert.equal(read(0.12).gap, 20)
  me.finish = 1
  assert.equal(read(0.13), null)
})

test('a brief boost release does not strobe the name, and a pass still takes priority', () => {
  const me = car('me', 2)
  const front = car('leader', 1, { s: 443 })
  const back = car('charger', 3, { s: 400, v: 68 })
  const tracker = rearTracker()
  const read = time => tracker.update({ time, cars: [me, front, back] }, me, track)
  assert.equal(read(5).driver, back)
  back.v = 40
  const off = read(5.25)
  assert.equal(off.urgent, false)
  assert.equal(off.driver, back)
  assert.equal(read(5.4).driver, front)
  back.v = 68
  assert.equal(read(5.5).driver, back)
  me.rank = 3
  back.rank = 2
  back.s = 415.5
  assert.equal(read(5.51).kind, 'Ahead')
})

test('a new second place replaces the old name even while the lead remains intact', () => {
  const me = car('me', 1)
  const first = car('rival', 2, { s: 406 })
  const faster = car('faster', 3, { s: 405 })
  const tracker = rearTracker()
  const read = time => tracker.update({ time, cars: [me, first, faster] }, me, track)
  assert.equal(read(5).driver, first)
  first.rank = 3
  faster.rank = 2
  faster.s = 408
  assert.equal(read(5.025).driver, faster)
  faster.finish = 5.028
  assert.equal(read(5.03), null)
})

test('small clock corrections from a fresh network packet still confirm a pass', () => {
  const me = car('me', 1)
  const first = car('new leader', 2, { s: 414 })
  const next = car('next', 3, { s: 412 })
  const tracker = rearTracker()
  const read = time => tracker.update({ time, cars: [me, first, next] }, me, track)
  assert.equal(read(5).kind, 'Lead')
  me.rank = 2
  first.rank = 1
  first.s = 416
  assert.equal(read(4.993).kind, 'Ahead')
  assert.equal(read(5.44).driver, first)
  assert.equal(read(5.69).driver, next)
})
