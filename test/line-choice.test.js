import assert from 'node:assert/strict'
import test from 'node:test'
import { TRACKS } from '../shared/track.js'
import { padSpan } from '../shared/surfaces.js'
import { CARS } from '../shared/models.js'
import { makePickups } from '../shared/items.js'
import { approach, drive, merge, sequence } from '../scripts/lane-probe.mjs'

const drivers = Object.keys(CARS)
const hard = result => result.impacts.filter(event => event.hard)
const hits = (result, pad) => result.pads.some(at => Math.abs(at - pad.s) <= padSpan(pad) + 1.6)
const context = (track, s, run) => `${track.id} at ${s} m, ${run.model} at ${run.v} m/s`

for (const track of Object.values(TRACKS)) {
  test(track.name + ' keeps aimed launches and both fork approaches free of severe impacts', () => {
    for (const ramp of track.ramps) {
      const cut = track.cuts.find(c => c.start > ramp.s && c.start <= ramp.s + 165)
      for (const model of drivers) {
        for (const style of cut ? ['main', 'cut'] : ['center', 'hold']) {
          const run = approach(track, ramp, { model, v: 77, dx: 0, style })
          const at = context(track, ramp.s, run)
          assert.equal(run.air.length, 1, at)
          assert.ok(run.landing > ramp.s, at)
          assert.deepEqual(hard(run), [], at)
        }
      }
    }
  })

  test(track.name + ' allows both roads to merge at speed without a crash', () => {
    for (const cut of track.cuts) {
      for (const route of [0, cut.route]) {
        for (const model of drivers) {
          for (const style of ['center', 'outer']) {
            const run = merge(track, cut, { model, v: 84, dx: 0, route, style })
            const at = context(track, cut.end, run)
            assert.deepEqual(hard(run), [], at)
            assert.equal(run.crossings.includes('merge'), !!route, at)
          }
        }
      }
    }
  })

  test(track.name + ' gives a boosted jumper time to land before the next item row', () => {
    const rows = makePickups(track)
    for (const ramp of track.ramps) {
      const next = rows.find(p => p.s > ramp.s && p.s < ramp.s + 165 && p.x === 0)
      if (!next) continue
      for (const model of drivers) {
        const run = sequence(track, ramp, next, { model, v: 84 })
        const at = context(track, ramp.s, run)
        assert.ok(run.landing && run.landing <= next.s - 1, at)
        assert.equal(run.pickup?.type, next.type, at)
        assert.deepEqual(hard(run), [], at)
      }
    }
  })
}

test('The 746 m Caldera jump and inside boost strip are distinct clean choices', () => {
  const track = TRACKS.caldera
  const start = track.pads.find(p => p.s === 648)
  const ramp = track.ramps.find(p => p.s === 746)
  const pad = track.pads.find(p => p.s > ramp.s)
  const pickup = makePickups(track).find(p => p.s > pad.s && p.x === 0)
  for (const target of [pad, ramp]) {
    for (const model of drivers) {
      for (const v of [47, 84]) {
        for (const driftUntil of [0, 780]) {
          const run = drive(track, {
            model,
            v,
            driftUntil,
            x: start.x,
            s: start.s - 10,
            end: pickup.s + 10,
            aim: car => (car.s < 650 ? start.x : car.s < target.s ? target.x : 0)
          })
          const at = context(track, target.s, run)
          assert.ok(hits(run, start), at)
          assert.equal(hits(run, pad), target === pad, at)
          assert.equal(run.air.length, Number(target === ramp), at)
          assert.equal(run.pickup?.type, pickup.type, at)
          assert.equal(run.mud || run.rail, false, at)
          assert.deepEqual(run.impacts, [], at)
        }
      }
    }
  }
})

test('Flat pickup and boost lanes clear the nearest tire stack', () => {
  // Local coordinates in metres. The primary lane can stay grounded even
  // when a ramp on the opposite side would clear the same stack in flight.
  const lines = [
    ['lido', 155, 199, -5.25],
    ['lido', 1302, 1462, 5.25],
    ['nami', 244, 384, -5.25],
    ['nami', 498, 548, -5.25],
    ['nami', 1238, 1288, -5.25],
    ['nami', 2616, 2662, 5.25],
    ['caldera', 454, 624, 5.25],
    ['caldera', 1653, 1800, -5.25]
  ]
  for (const [id, s, end, x] of lines) {
    const track = TRACKS[id]
    for (const model of drivers) {
      for (const v of [47, 65, 84]) {
        const run = drive(track, { model, v, s, end, x, aim: () => x })
        assert.deepEqual(hard(run), [], context(track, s, run))
      }
    }
  }
})

test('the Caldera start offers a clean jump from any pickup and a second strip past the left edge', () => {
  const track = TRACKS.caldera
  const first = makePickups(track).slice(0, 3)
  const jump = track.ramps[0]
  const strip = track.pads[1]
  assert.ok(first.every(p => p.s < jump.s && jump.s < strip.s))
  for (const pickup of first) {
    for (const model of drivers) {
      for (const v of [47, 55, 65, 77, 84]) {
        for (const dx of [-0.9, 0, 0.9]) {
          for (const target of pickup.x <= 0 ? [jump, strip] : [jump]) {
            const run = sequence(track, pickup, target, { model, v, dx })
            const at = context(track, target.s, run) + ' from ' + pickup.type + ' at ' + dx + ' m'
            assert.equal(run.pickup?.type, pickup.type, at)
            assert.equal(run.air.length, Number(target === jump), at)
            assert.equal(hits(run, strip), target === strip, at)
            assert.equal(run.mud || run.rail, false, at)
            assert.deepEqual(run.impacts, [], at)
          }
        }
      }
    }
  }
})

test('following the left pickup lane clears the barrel after the Caldera boost strip', () => {
  const track = TRACKS.caldera
  const [left] = makePickups(track)
  const strip = track.pads[1]
  for (const model of drivers) {
    for (const v of [47, 55, 65, 77, 84]) {
      for (const target of [left.x - 0.5, left.x, -5, -4.75, -4.5, strip.x]) {
        const run = drive(track, {
          model,
          v,
          x: left.x,
          s: left.s - 14,
          end: strip.s + 30,
          aim: c => (c.s < left.s ? left.x : target)
        })
        const at = context(track, strip.s, run) + ' aiming for ' + target + ' m'
        assert.equal(run.pickup?.type, left.type, at)
        assert.equal(hits(run, strip), true, at)
        assert.equal(run.mud || run.rail, false, at)
        assert.deepEqual(run.impacts, [], at)
      }
    }
  }
})
