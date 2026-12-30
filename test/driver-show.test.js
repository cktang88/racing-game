import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, MeshLambertMaterial, PerspectiveCamera } from 'three'
import { TRACKS } from '../shared/track.js'
import { driverShow, cues, joustCue, joustStrike, joustContact } from '../client/course-cues.js'
import { actionAudio } from '../client/action-audio.js'
import { breachEffects } from '../client/breach.js'
import { finishDirector } from '../client/finish-camera.js'

function client(id) {
  const read = driverShow(car => car.id === id)
  const sounds = []
  let stopped = 0
  const audio = actionAudio(
    (...args) => sounds.push(args),
    () => stopped++,
    read
  )
  return { read, audio, sounds, stops: () => stopped }
}

test('a rival cannot spend a local cue, even with both cars in the same race snapshot', () => {
  for (const [id, list] of Object.entries(cues)) {
    const track = TRACKS[id]
    for (const [index, [kind, trigger]] of list.entries()) {
      const a = client('leader'),
        b = client('chasing')
      const lead = { id: 'leader', v: 40 },
        behind = { id: 'chasing', v: 40 }
      const race = { track: id, cars: [lead, behind] }
      const offset = 7
      const first = [],
        second = []
      for (let tick = -60; tick <= 60 * (offset + 3); tick++) {
        const t = tick / 60
        race.time = 20 + t
        lead.s = trigger + t * 40
        behind.s = trigger + (t - offset) * 40
        assert.equal(a.read(track, behind, 3 + race.time), null)
        assert.equal(b.read(track, lead, 3 + race.time), null)
        const u = a.audio(lead, race)[index]
        const v = b.audio(behind, race)[index]
        if (t < 3) first.push(u)
        if (t >= offset - 1 && t < offset + 3) second.push(v)
        if (t === 0) {
          assert.ok(Math.abs(u) < 1e-6, kind)
          assert.ok(v < -6, kind)
        }
        if (t === offset) {
          // The leader may already have crossed Via's finish line.
          assert.ok(lead.s >= track.length ? u < 0 : u > 6, kind)
          assert.ok(Math.abs(v) < 1e-6, kind)
        }
      }
      assert.equal(first.length, second.length)
      assert.ok(
        first.every((age, j) => Math.abs(age - second[j]) < 1e-5),
        kind
      )
    }
  }
})

test('the charge uses the local screen and keeps one sound clock across rotation and replay', () => {
  let aspect = 390 / 844
  const read = driverShow(c => c.id === 'mine', () => aspect)
  const me = { id: 'mine', s: joustContact(40, 1), v: 40 }
  const race = { track: 'vale', cars: [me], time: 10 }
  const audio = actionAudio(() => {}, () => {}, read)
  const cue = cues.vale.indexOf(joustCue)
  const hear = () => audio(me, race)[cue]
  const see = () => read(TRACKS.vale, me, race.time + 3)[cue]
  assert.ok(Math.abs(see() - joustStrike) < 1e-6)
  assert.equal(see(), hear())
  aspect = 16 / 9
  for (let i = 1; i <= 60; i++) {
    race.time += 1 / 60
    me.s += me.v / 60
    assert.equal(read(TRACKS.vale, { ...me, id: 'visitor' }, race.time + 3), null)
    assert.ok(Math.abs(hear() - (joustStrike + i / 60)) < 1e-6)
    assert.equal(see(), hear())
  }
  race.time = 2
  me.s = joustContact(40)
  assert.ok(Math.abs(see() - joustStrike) < 1e-6)
  assert.equal(see(), hear())
})

test('the finish camera leaves the rival’s siege wall intact and stops the local sound tail', () => {
  const track = TRACKS.vale
  const director = finishDirector()
  const { read, audio, sounds, stops } = client('home')
  const me = { id: 'home', s: 940, v: 40 }
  const other = { id: 'visitor', s: 900, v: 40 }
  const race = { track: 'vale', time: 3, cars: [me, other] }
  const group = new Group(),
    camera = new PerspectiveCamera()
  const draw = breachEffects(group, track, new MeshLambertMaterial(), null, true)
  const [, stones] = group.children
  function frame() {
    const focus = director.follow(race, me, 50)
    const ages = read(track, focus, 3 + race.time)
    camera.position.copy(track.sample(focus.s))
    draw(3 + race.time, camera, !!ages, focus, null, ages)
    assert.equal(audio(focus, race), ages)
  }
  frame()
  assert.ok(stones.visible)
  race.time += 0.125
  me.s += 5
  frame()
  assert.ok(sounds.length > 0)
  const n = sounds.length
  me.finish = race.time
  race.time += 2
  for (let i = 0; i < 170; i++) {
    other.s += other.v / 60
    race.time += 1 / 60
    frame()
    assert.equal(director.subject, other)
    assert.equal(stones.visible, false)
    assert.equal(sounds.length, n)
  }
  assert.equal(stops(), 1)
})

test('each client hears just its own four harbour reports, seven seconds apart', () => {
  const a = client(1),
    b = client(2)
  const race = {
    track: 'nami',
    cars: [
      { id: 1, v: 40 },
      { id: 2, v: 40 }
    ]
  }
  const reports = [[], []]
  for (let i = 0; i < 11 * 60; i++) {
    race.time = 1 + i / 60
    for (const [j, listener] of [a, b].entries()) {
      const driver = race.cars[j]
      driver.s = 42 + 40 * (i / 60 - 1 - j * 7)
      listener.audio(driver, race)
      if (listener.sounds.splice(0).some(([type]) => type === 'sine')) reports[j].push(i)
    }
  }
  assert.equal(reports[0].length, 4)
  assert.equal(reports[1].length, 4)
  for (const [i, tick] of reports[0].entries()) assert.ok(Math.abs(reports[1][i] - tick - 420) <= 1)
})

test('a gap in frame submission does not uncouple sound and motion during a boost', () => {
  const { read, audio } = client('driver')
  const track = TRACKS.spire
  const car = { id: 'driver', s: 1800, v: 35 }
  const race = { track: 'spire', time: 11 }
  const i = cues.spire.findIndex(c => c[0] === 'flypast')
  let start
  for (let n = 0; n < 210; n++) {
    car.v = Math.min(85, 35 + n * 0.3)
    car.s += car.v / 60
    race.time += 1 / 60
    const ages = audio(car, race)
    if (ages[i] > 0) start ??= race.time - ages[i]
    if (n % 20 === 0) {
      const visible = read(track, car, race.time + 3)
      assert.equal(visible, ages)
      if (start) assert.ok(Math.abs(visible[i] - (race.time - start)) < 1e-6)
    }
  }
  assert.ok(start)
  const fresh = read(track, { ...car, s: track.length + car.s }, 3 + race.time)
  assert.notEqual(fresh[i], race.time - start)
})

test('a spectator cut cannot rearm a heard report after a same-lap correction', () => {
  const { audio, sounds, stops } = client('home')
  const me = { id: 'home', v: 40 }
  const rival = { id: 'rival', v: 40, s: 2050 }
  const race = { track: 'nami', time: 1, cars: [me, rival] }
  function pass(start, frames) {
    for (let i = 0; i < frames; i++) {
      me.s = start + (40 * i) / 60
      race.time += 1 / 60
      audio(me, race)
    }
  }
  const reports = () => sounds.filter(([type, , end]) => type === 'noise' && end === 172).length
  pass(1880, 80)
  assert.equal(reports(), 2)
  for (let i = 0; i < 42; i++) {
    race.time += 1 / 60
    assert.equal(audio(rival, race), null)
  }
  assert.equal(stops(), 1)
  pass(1880, 80)
  assert.equal(reports(), 2)
  pass(1934, 95)
  assert.equal(reports(), 4)
  pass(TRACKS.nami.length + 1880, 80)
  assert.equal(reports(), 6)
})
