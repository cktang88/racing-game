import test from 'node:test'
import assert from 'node:assert/strict'
import { actionAudio } from '../client/action-audio.js'
import { cues, joustContact } from '../client/course-cues.js'
import { TRACKS } from '../shared/track.js'

function fixture(track) {
  let tails = 0
  const events = []
  const me = { id: 'driver', s: 0 }
  const race = { track }
  const audio = actionAudio(
    (...args) => events.push(args),
    () => tails++
  )
  function tick(s, time, calm = false) {
    me.s = s
    race.time = time
    audio(me, race, calm)
    return events.splice(0)
  }
  return { tick, audio, race, me, stops: () => tails }
}

test('every course encounter has bounded stereo effects on both laps', () => {
  for (const [id, list] of Object.entries(cues)) {
    for (const [kind, trigger] of list) {
      const { tick } = fixture(id)
      let previous
      for (let lap = 0; lap < 2; lap++) {
        const mix = []
        for (let f = -120; f < 180; f++) {
          const sounds = tick(lap * TRACKS[id].length + trigger + (f * 40) / 60, 20 + lap * 100 + f / 60)
          for (const [type, from, to, seconds, level, delay, pan, attack = 0.008] of sounds) {
            assert.ok(['sine', 'triangle', 'noise'].includes(type))
            assert.ok(from > 0 && to > 0 && from < 9000 && to < 9000)
            assert.ok(seconds > attack && seconds < 2)
            assert.ok(level > 0 && level < 0.6)
            assert.ok(delay >= 0 && delay < 0.1)
            assert.ok(Math.abs(pan) <= 1)
          }
          mix.push(...sounds)
        }
        assert.ok(mix.length >= 1, kind)
        if (previous) assert.equal(mix.length, previous.length, kind)
        previous = mix
      }
    }
  }
})

test('a passing shell whistles across the car, then the breach falls while the driver brakes', () => {
  const { tick } = fixture('vale')
  const notes = []
  for (let f = 0; f < 180; f++) {
    const t = f / 60
    for (const args of tick(884, 10 + t)) notes.push({ t, args })
  }
  const whistles = notes.filter(({ args }) => args[0] === 'sine' && args[1] > 800)
  assert.equal(whistles.length, 2)
  assert.ok(whistles[0].args[6] < 0 && whistles[1].args[6] > 0)
  const boom = notes.find(({ args }) => args[2] === 32)
  assert.ok(Math.abs(boom.t - 1.5) < 0.02)
  assert.ok(notes.some(({ t, args }) => t > 2.5 && args[0] === 'noise'))
})

test('each gallery gets one lance crack on its own side of the road', () => {
  const { tick } = fixture('vale')
  const strikes = []
  for (let s = 0; s < TRACKS.vale.length; s += 4) {
    for (const [, hz, , , , , pan] of tick(s, 1 + s / 40))
      if (hz === 4270) strikes.push({ s, side: Math.sign(pan) })
  }
  const tilts = cues.vale.filter(([kind]) => kind === 'joust').sort((a, b) => a[2] - b[2])
  assert.equal(strikes.length, 2)
  for (const [i, tilt] of tilts.entries()) {
    assert.equal(strikes[i].side, tilt[3])
    assert.ok(Math.abs(strikes[i].s - joustContact(40, 0, tilt[2])) <= 4)
  }
})

test('the joust keeps the crack, gallery and landing across a full twelve-tick frame', () => {
  const sounds = [
    ['strike', 4270, 5],
    ['gallery', 446, 2],
    ['landing', 129, 3]
  ]
  // Shift the starting pose through every possible tick of a busy frame.
  // A hoofbeat and the shaft can land on the same frame as the impact.
  for (const step of [6, 12]) {
    for (let phase = 0; phase < step; phase++) {
      const { tick } = fixture('vale')
      const heard = []
      for (let frame = -120 + phase; frame < 90; frame += step) {
        const t = (frame - 0.1) / 60
        const notes = tick(joustContact(40) + 40 * t, 20 + t)
        // One cue may layer several voices, but never add an extra hoofbeat.
        for (const [kind, hz, voices] of sounds) {
          if (!notes.some(n => n[1] === hz)) continue
          heard.push(kind)
          assert.equal(notes.length, voices, kind)
        }
      }
      assert.deepEqual(heard, ['strike', 'gallery', 'landing'], step + ' ticks, phase ' + phase)
    }
  }
})

test('a jump or network stall across the lance strike never dumps missed sounds', () => {
  for (const [distance, seconds] of [
    [65, 0.1],
    [4, 0.65]
  ]) {
    const { tick } = fixture('vale')
    const station = joustContact(40) + 1
    tick(station - distance, 10)
    assert.deepEqual(tick(station, 10 + seconds), [])
    assert.deepEqual(tick(station, 10 + seconds), [])
  }
  // A shorter gap can still catch the gallery, after the strike has expired.
  const { tick } = fixture('vale')
  tick(joustContact(40) - 0.8, 10)
  const sounds = tick(joustContact(40) + 15.2, 10.4)
  assert.deepEqual(sounds.map(n => n[1]), [446, 1210])
})

test('harbour reports follow all four flashes on the scenery clock', () => {
  const { tick } = fixture('nami')
  const reports = []
  for (let f = 0; f < 180; f++) {
    const age = f / 60
    if (tick(42 + 40 * age, 1 + age).some(([type]) => type === 'sine')) reports.push(age)
  }
  assert.equal(reports.length, 4)
  for (const [n, t] of [0.43, 0.86, 1.48, 2.12].entries()) assert.ok(Math.abs(reports[n] - t) < 0.02)
})

test('a seek, pause, camera switch, replay or reduced motion never dumps missed beats', () => {
  const { tick, audio, me, race, stops } = fixture('caldera')
  assert.deepEqual(tick(580, 1), [])
  assert.ok(tick(588, 1.2).length)
  assert.deepEqual(tick(588, 1.2), [])
  assert.deepEqual(tick(583, 1.1), [])
  assert.deepEqual(tick(588, 1.2), [])
  assert.deepEqual(tick(1210, 2), [])
  me.id = 'other'
  assert.deepEqual(tick(1217, 2.18), [])
  assert.deepEqual(tick(1228, 2.5, true), [])
  race.replay = true
  assert.deepEqual(tick(1229, 2.56), [])
  assert.deepEqual(tick(1252, 3.05), [])
  race.replay = false
  assert.deepEqual(tick(1252, 3.06), [])
  audio(null)
  const count = stops()
  assert.ok(count >= 4)
  audio(null)
  assert.equal(stops(), count)
})

test('each Lido crest hits the wall and washes towards the near lane', () => {
  for (const [kind, trigger] of cues.lido) {
    if (kind !== 'surf') continue
    const { tick } = fixture('lido')
    const hits = []
    for (let i = 0; i <= 200; i++) {
      const notes = tick(trigger + 0.4 * i, 16 + i * 0.01)
      if (notes.length) hits.push([i, notes])
    }
    assert.equal(hits.length, 4)
    for (const [i, [t]] of hits.entries()) assert.ok(Math.abs(t - [32, 74, 118, 172][i]) <= 1)
    assert.deepEqual(
      hits.map(([, notes]) => notes[0][6]),
      [-0.86, -0.75, -0.65, -0.24]
    )
    assert.ok(hits[2][1].some(n => n[0] === 'sine' && n[2] < 40))
    assert.ok(hits[3][1].some(n => n[0] === 'noise' && n[3] > 1.6))
  }
})

test('stopping on Hibana saves the far banks and a rewind cannot repeat their reports', () => {
  const { tick, me } = fixture('nami')
  const reports = []
  let frame = 0
  function move(s, v) {
    me.v = v
    for (const [type, , to, , , , pan] of tick(s, 10 + frame++ / 60))
      if (type === 'noise' && to === 172) reports.push([s, Math.sign(pan)])
  }
  for (let i = 0; i <= 120; i++) move(1900 + i * 0.3, 18)
  for (let i = 0; i < 420; i++) move(1936, 0)
  assert.equal(reports.length, 2)
  for (let i = 1; i <= 300; i++) move(1936 + i * 0.3, 18)
  for (let i = 0; i < 420; i++) move(2026, 0)
  assert.equal(reports.length, 4)
  for (let i = 1; i <= 300; i++) move(2026 + i * 0.3, 18)
  assert.deepEqual(reports.map(([, side]) => side), [-1, 1, -1, 1, -1, 1, -1])
  assert.ok(reports[4][0] > 2050 && reports[6][0] < 2072)
  for (let i = 0; i < 450; i++) move(1980 + i * 0.3, 18)
  assert.equal(reports.length, 7)
})
