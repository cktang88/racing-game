import test from 'node:test'
import assert from 'node:assert/strict'
import { LAPS } from '../shared/tuning.js'
import { raceHighlight } from '../client/race-highlights.js'

const driver = (rank, finish, stats = {}) => ({
  rank,
  finish,
  s: 3000,
  stats: { laps: [30, 30], passes: 0, hits: 0, cuts: 0, drifts: 0, jumps: 0, blocks: 0, ...stats }
})
const highlight = (me, others, record = {}) => raceHighlight(me, [me, ...others], record, 1500)

test('margins match the displayed finish times at the podium boundary', () => {
  const third = driver(3, 59.9937)
  const fourth = driver(4, 60.1112)
  assert.equal(highlight(fourth, [third]), '0.117 s off the podium')
  const winner = driver(1, 52.601),
    runner = driver(2, 52.619)
  assert.equal(highlight(winner, [runner]), 'Won by 0.018 s')
  assert.equal(highlight(runner, [winner]), '0.018 s off the win')
  assert.equal(highlight(winner, [driver(2, 52.6014)]), 'Photo finish')
})

test('the highlight can belong to the last driver and respects ties', () => {
  const me = driver(8, 67, { passes: 7, laps: [35, 32] })
  const other = driver(7, 60, { passes: 6 })
  assert.equal(highlight(me, [other]), 'Most passes · 7')
  other.stats.passes = 7
  assert.equal(highlight(me, [other]), 'Lap 2 · 3.000 s quicker')
  me.stats.laps = [45, 45, 44, 41, 42]
  assert.equal(highlight(me, [other]), 'Lap 4 · 4.000 s quicker')
  me.stats.laps = [38, 29]
  assert.equal(highlight(me, [other]), 'Fastest lap · 0:29.000')
  assert.equal(
    highlight(me, [other, driver(6, 58, { laps: [29, 29] })], { improved: true, races: 2 }),
    'New personal best'
  )
})

test('wide gaps praise real moves without claiming a category win on a tie', () => {
  const me = driver(7, 75, { passes: 6, jumps: 4, laps: [37, 38] })
  const other = driver(6, 71, { passes: 7, jumps: 4 })
  assert.equal(highlight(me, [other]), '6 passes · 4 jumps')
  me.stats.passes = 1
  assert.equal(highlight(me, [other]), '4 jumps')
  me.stats.jumps = 0
  assert.equal(highlight(me, [other]), 'Best lap · 0:37.000')
})

test('a timed-out driver gets the remaining distance and unfinished rivals never count as a margin', () => {
  const me = { ...driver(1, null), s: 1500 * LAPS - 116.4 }
  assert.equal(highlight(me, []), '117 m to the finish')
  assert.equal(highlight(driver(1, 60), [driver(2, null, { laps: [] })]), 'Best lap · 0:30.000')
})

test('a car with an AI stand-in explains why there is no personal record', () => {
  assert.equal(
    highlight({ ...driver(1, 211), assisted: true }, [driver(2, 211.003)], { improved: true }),
    'AI relay · No personal record'
  )
})
