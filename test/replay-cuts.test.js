import assert from 'node:assert/strict'
import test from 'node:test'
import {
  nextCut,
  replayCuts,
  drivingState,
  liveCut,
  replayDriver,
  driverStep
} from '../client/replay-cuts.js'
import { createRace } from '../shared/sim.js'

function recording(events) {
  const race = createRace([
    { id: 'a', name: 'Ada', power: 'swap' },
    { id: 'b', name: 'Bay' },
    { id: 'c', name: 'Cleo' }
  ])
  return { race, events: events.map(([time, type, extra]) => ({ time, type, car: 'a', ...extra })) }
}

test('replay markers describe both sides of a pass, prioritize the lead and retain separate lap ticks', () => {
  const film = recording([
    [1.5, 'pass', { target: 'c', rank: 3 }],
    [14, 'use', { item: 'bolt' }],
    [15, 'hit', { car: 'b', attacker: 'a', item: 'bolt' }],
    [15.2, 'lap', { lap: 2 }],
    [15.4, 'pass', { target: 'b', rank: 1 }],
    [21, 'pass', { car: 'c', target: 'b', rank: 2 }],
    [27, 'jump'],
    [43, 'finish']
  ])
  const { cuts, laps } = replayCuts(film, 'a')
  assert.deepEqual(
    cuts.map(c => c.text),
    ['Passed Cleo', 'Took the lead · Bay', 'Air boost', 'Finish line']
  )
  assert.equal(cuts[1].other, 'b')
  assert.equal(laps[0].lap, 2)
  const rival = replayCuts(film, 'b').cuts
  assert.equal(rival[0].other, 'a')
  assert.deepEqual(
    rival.map(c => c.text),
    ['Passed by Ada', 'Passed by Cleo']
  )
})

test('the shift and its scored pass share one highlight from either camera', () => {
  const film = recording([
    [17, 'gateCross', { target: 'b' }],
    [17.02, 'pass', { target: 'b', rank: 2 }],
    [18, 'pass', { car: 'b', target: 'a', rank: 2 }]
  ])
  assert.deepEqual(
    replayCuts(film, 'a').cuts.map(c => c.text),
    ['Shiftgate · Bay', 'Passed by Bay']
  )
  assert.deepEqual(
    replayCuts(film, 'b').cuts.map(c => c.other),
    ['a', 'a']
  )
})

test('stepping repeatedly on approach, while paused and at the flag cycles distinct moments', () => {
  const first = { time: 0.75 },
    second = { time: 4 },
    last = { time: 8 }
  const cuts = [first, second, last]
  assert.equal(nextCut(cuts, 0, 1), first)
  assert.equal(nextCut(cuts, 0, 1, first), second)
  assert.equal(nextCut(cuts, 1.4, -1, second), first)
  assert.equal(nextCut(cuts, 3.25, 1, second), last)
  assert.equal(nextCut(cuts, 8, 1), first)
  assert.equal(nextCut(cuts, 0, -1), last)
  assert.equal(nextCut([], 4, 1), null)
})

test('instruments distinguish saved boost spent by a driver from an earned free burn', () => {
  assert.equal(drivingState({ boosting: true, manualBurn: true }), 'Boost')
  assert.equal(drivingState({ boosting: true }), 'Turbo')
  assert.equal(drivingState({ hit: 1, drifting: true }), 'Hit')
  assert.equal(drivingState({ drafting: true }), 'Slipstream')
  assert.equal(drivingState({ gate: 2 }), 'Shiftgate')
  assert.equal(drivingState({ finish: 185.01 }), 'Finished')
})

test('a selected pass stays on the same pair across a nearby incident and two point-of-view changes', () => {
  const film = recording([
    [3.8, 'pass', { car: 'b', target: 'c', rank: 2 }],
    [5.9, 'pass', { target: 'b', rank: 1 }],
    [6, 'pass', { car: 'a', target: 'c', rank: 1 }]
  ])
  const first = replayCuts(film, 'a').cuts[0]
  assert.equal(first.other, 'b')
  const { cuts } = replayCuts(film, 'b', first.source)
  const pinned = cuts.find(c => c.source === first.source)
  assert.equal(liveCut(cuts, 3.4, pinned).other, 'a')
  assert.equal(liveCut(cuts, 5.75, pinned).other, 'a')
  assert.equal(liveCut(cuts, 7.01, pinned).other, 'a')
  const original = replayCuts(film, 'a', pinned.source)
  assert.equal(original.cuts.find(c => c.source === first.source).other, 'b')
})

test('watch a photo finish through the flag and follow the leader still racing after the run-out', () => {
  const [a, b, c, d] = [
    { finish: 183, rank: 1 },
    { finish: 183.085, rank: 2 },
    { finish: null, rank: 4 },
    { finish: null, rank: 3 }
  ]
  const field = [a, b, c, d]
  assert.equal(replayDriver(field, a, 184.7), a)
  assert.equal(replayDriver(field, a, 185), d)
  assert.equal(driverStep(field, d, 185, 1), c)
  assert.equal(driverStep(field, c, 185, -1), d)
  assert.equal(replayDriver(field, a, 183.33), a, 'rewinding restores the original choice')
  d.finish = 212.25
  assert.equal(replayDriver(field, a, 212.32), c)
  assert.equal(driverStep(field, c, 212.32, 1), d)
  assert.equal(driverStep(field, c, 218.51, 1), c)
  c.finish = 221
  assert.equal(replayDriver(field, a, 221.03), c)
  assert.equal(driverStep(field, c, 221.03, -1), c)
  assert.equal(replayDriver(field, c, 226), c)
})
