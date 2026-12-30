import test from 'node:test'
import assert from 'node:assert/strict'
import { trackFor } from '../shared/track.js'
import { createRace } from '../shared/sim.js'
import { courseHighlights } from '../client/course-highlights.js'
import { cues, cueClock, driverShow, joustContact, joustStrike } from '../client/course-cues.js'
import { raceFilm } from '../client/race-film.js'
import { actionAudio } from '../client/action-audio.js'
import { nextCut, replayCuts } from '../client/replay-cuts.js'

const tilts = cues.vale.filter(([kind]) => kind === 'joust').sort((a, b) => a[2] - b[2])

test('sound and picture leave distinct personal highlights on each lap of every circuit', () => {
  for (const id of Object.keys(cues)) {
    const track = trackFor(id)
    const cuts = courseHighlights(track)
    const show = driverShow(c => c.id === 'me')
    const me = { id: 'me', s: -8, v: 40 }
    const rival = { id: 'rival', v: 60 }
    for (let i = 0; me.s < 2 * track.length; i++) {
      const time = i * 0.2
      rival.s = me.s + 28
      assert.equal(show(track, rival, time), null)
      for (let tick = 0; tick < 2; ++tick) cuts.record(me, time, show(track, me, time))
      me.s += me.v * 0.2
    }
    const labels = cuts.marks.map(m => m.text)
    const perLap = id === 'vale' ? 3 : 2
    assert.equal(labels.length, 2 * perLap, id)
    assert.equal(new Set(labels.slice(0, perLap)).size, perLap, id)
    assert.deepEqual(labels.slice(perLap), labels.slice(0, perLap), id)
    assert.ok(cuts.marks.every((m, i) => m.car === 'me' && (!i || cuts.marks[i - 1].time < m.time)))
  }
})

for (const [i, tilt] of tilts.entries()) {
  const title = ['Lance strike', 'Return tilt'][i]
  test(title + ' records the actual impact time, even in portrait', () => checkContact(tilt, title))
  test(title + ' keeps picture and sound on the recorded beat after braking', () => checkPlayback(tilt))
}

function checkContact(tilt, title) {
  const track = trackFor('vale')
  for (const narrow of [0, 1]) {
    const shots = courseHighlights(track)
    const clock = cueClock(track)
    const me = { id: 'me', v: 48 }
    for (let i = 0; i <= 60; i++) {
      const t = i / 10
      me.s = joustContact(me.v, narrow, tilt[2]) + (t - 3.42) * me.v
      shots.record(me, t, clock(me, t, narrow ? 0.5 : 2))
    }
    assert.equal(shots.marks.length, 1)
    assert.equal(shots.marks[0].text, title)
    assert.equal(shots.marks[0].key, cues.vale.indexOf(tilt))
    assert.ok(Math.abs(shots.marks[0].time - 3.42) < 0.001)
  }
}

test('a nearby pass survives, gaps and other drivers have no private markers', () => {
  const grid = createRace(
    [
      { id: 'a', name: 'Ada' },
      { id: 'b', name: 'Ben' }
    ],
    'vale'
  )
  const film = raceFilm(grid)
  grid.time = 0
  film.record(grid)
  for (let i = 1; i <= 40; i++) {
    if (i === 17) i = 24
    grid.time = i / 10
    film.record(grid)
  }
  const a = grid.cars[0]
  const ages = cues.vale.map(cue => (cue === tilts[0] ? joustStrike + 0.1 : -1))
  a.s = joustContact(40, 0, tilts[0][2])
  film.course.record(a, 1.1, ages)
  film.events.push({ type: 'pass', time: 1.12, car: 'a', target: 'b', rank: 1 })
  for (const time of [-1, 2, 5]) film.course.marks.push({ car: 'a', time, text: 'Missing' })
  const { cuts } = replayCuts(film, 'a')
  assert.deepEqual(
    cuts.map(c => c.text),
    ['Lance strike', 'Took the lead · Ben']
  )
  assert.equal(nextCut(cuts, 0, 1, cuts[0]), cuts[1])
  assert.deepEqual(
    replayCuts(film, 'b').cuts.map(c => c.type),
    ['pass']
  )
  assert.deepEqual(
    replayCuts(film, 'a', null, false).cuts.map(c => c.type),
    ['pass']
  )
  assert.equal(film.events.length, 1)
  assert.equal(film.race.course, undefined)
})

test('seeking to one tilt suppresses the other without mutating the live clock', () => {
  const course = courseHighlights(trackFor('vale'))
  const car = { id: 'me', s: 0 }
  const live = cues.vale.map(cue => (cue === tilts[0] ? joustStrike : -1))
  course.record(car, 8, live)
  const race = { time: 8, watchScene: course.marks[0] }
  const other = cues.vale.indexOf(tilts[1])
  live[other] = joustStrike
  const ages = course.play(car, race, live)
  assert.equal(ages[race.watchScene.key], joustStrike)
  assert.equal(ages[other], -1)
  assert.equal(live[other], joustStrike)
})

function checkPlayback(tilt) {
  const track = trackFor('vale')
  const car = { id: 'me', s: joustContact(39, 1, tilt[2]) - 130, v: 39 }
  const index = cues.vale.indexOf(tilt)
  const course = courseHighlights(track)
  const live = cues.vale.map(() => -10)
  live[index] = joustStrike
  course.record(car, 4.13, live)
  const race = { track: track.id, time: 1.53, replay: true, watchScene: course.marks[0] }
  const view = driverShow(
    c => c.id === car.id,
    () => 390 / 844
  )
  const read = (track, c, t) => course.play(c, race, view(track, c, t))
  let cracks = 0
  const hear = actionAudio(
    (...args) => {
      if (args[1] !== 4270) return
      cracks++
      assert.equal(Math.sign(args[6]), tilt[3])
    },
    () => {},
    read
  )
  // Brake to a stop before the camera sees another launch. The new
  // screen shape and position alone would predict a later charge.
  for (let i = 0; i <= 32; i++) {
    race.time = 1.53 + i * 0.1
    car.v = Math.max(0, car.v - 4)
    car.s += car.v * 0.1
    const ages = hear(car, race)
    const visual = read(track, car, race.time + 3)
    assert.ok(Math.abs(ages[index] - (joustStrike + i * 0.1 - 2.6)) < 1e-6)
    assert.equal(visual[index], ages[index])
    assert.ok(view(track, car, race.time + 3)[index] < 0)
  }
  assert.equal(cracks, 1)
  assert.equal(hear({ ...car, id: 'guest' }, race), null)
  assert.equal(hear(car, race, true), null)
  race.watchScene = null
  assert.equal(hear(car, race), null)
}

test('Marea 7 replay uses the selected takeoff clock without spending a live pass', () => {
  const track = trackFor('lido')
  const car = { id: 'me', s: 1255, v: 40 }
  const shots = courseHighlights(track)
  const clock = cueClock(track)
  shots.record(car, 32, clock(car, 32))
  const [watchScene] = shots.marks
  const race = { time: 32, replay: true, watchScene }
  car.s = 860
  const original = clock(car, 12)
  const heard = shots.play(car, race, original)
  assert.equal(heard.scoop, 2.21)
  assert.equal(heard.faro, original.faro)
  assert.equal(original.scoop, null)
  assert.equal(shots.play({ id: 'rival' }, race, original).scoop, null)
  assert.equal(shots.play(car, race, null), null)
})
