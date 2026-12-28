import test from 'node:test'
import assert from 'node:assert/strict'
import { TRACKS } from '../shared/track.js'
import { showPeriod } from '../client/formation.js'
import { oreLine, oreTravel, shuttle } from '../client/rail.js'
import { passSound } from '../client/track-audio.js'

const pass = (track, s, t, v = 65, ear = track.sample(s, 0)) => {
  const p = {}
  return passSound(p, track, t, { s, v }, ear) && p
}

test('the turbine approaches, crosses the seaward view and falls from earshot', () => {
  const track = TRACKS.lido
  const entry = pass(track, 35, 4.5),
    closest = pass(track, 142, 6),
    exit = pass(track, 232, 7.5)
  assert.ok(entry.rate > closest.rate && closest.rate > exit.rate)
  assert.ok(closest.level > entry.level && closest.level > exit.level)
  assert.ok(entry.pan < -0.5 && closest.pan > entry.pan)
  const next = pass(track, 142 + track.length, 6 + showPeriod)
  for (const field of ['pan', 'rate', 'level']) assert.ok(Math.abs(next[field] - closest[field]) < 1e-9)
  assert.equal(pass(track, 142, 17), false)
  assert.equal(pass(track, 840, 5.33), false)
})

test('steel bogies and the electric shuttle follow the visible carriages on every lap', () => {
  const { caldera, nami } = TRACKS
  const { station, spacing, speed } = oreLine
  const t = (spacing - 3.19) / speed
  const wheel = pass(caldera, station, t)
  assert.ok(wheel.level > pass(caldera, station, 0).level * 1.5)
  assert.ok(
    Math.abs(pass(caldera, station + 2 * caldera.length, t + spacing / speed).level - wheel.level) < 1e-10
  )
  assert.ok(pass(caldera, station - 35, 1).rate > pass(caldera, station + 35, 1).rate)
  assert.equal(pass(caldera, station + 270, t), false)
  const p = {},
    a = {},
    b = {}
  let moving = 0,
    stopped = 0
  for (let i = 1; i < 60 * 50; i++) {
    const s = i / 60
    shuttle(p, s)
    shuttle(a, s - 0.0001)
    shuttle(b, s + 0.0001)
    if (p.speed === 0) stopped++
    else moving++
    assert.ok(Math.abs(p.speed - (b.surge - a.surge) / 0.0002) < 0.001)
    const sample = pass(nami, 2701, s)
    assert.ok(sample)
    assert.equal(p.speed, sample.vz)
    assert.ok(sample.level >= 0 && sample.level < 1)
    assert.ok(Math.abs(oreTravel(s)) <= spacing)
  }
  assert.ok(moving > 600 && stopped > 600)
  assert.equal(pass(nami, 1228, 43), false)
})

test('left and right motion stay finite and bounded under braking and during jumps', () => {
  for (const track of Object.values(TRACKS)) {
    let any = false
    for (let s = -15; s < track.length; s += 2) {
      const ear = track.sample(s, 7)
      const time = 3.3 + s / 70
      const p = {}
      if (!passSound(p, track, time, { s, v: 92, vx: -14, vy: 25, lift: 3 }, ear)) continue
      any = true
      assert.ok(p.rate > 0.4 && p.rate < 1.65)
      assert.ok(Math.abs(p.pan) < 0.88)
      assert.ok(p.level >= 0 && p.level <= 1)
    }
    assert.ok(any)
  }
})
