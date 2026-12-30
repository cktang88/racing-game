import test from 'node:test'
import assert from 'node:assert/strict'
import { createRace } from '../shared/sim.js'
import { createAudio } from '../client/audio.js'
import { cues, driverShow, joustContact } from '../client/course-cues.js'
import { raceFilm } from '../client/race-film.js'
import { renderBridge } from '../client/render-bridge.js'
import { replayCuts } from '../client/replay-cuts.js'

function session(encounters = driverShow(car => car.id === 'me')) {
  const sent = [],
    failures = [],
    placed = []
  let stopped = false
  const worker = {
    postMessage: data => sent.push(structuredClone(data)),
    terminate() {
      stopped = true
    }
  }
  let resize
  const display = {
    onResize(listener) {
      resize = listener
    },
    showNames: true,
    grid() {},
    place: data => placed.push(data)
  }
  const world = renderBridge(worker, true, encounters, e => failures.push(e), display)
  const answer = data => worker.onmessage({ data })
  const reply = (packet, extra = {}) =>
    answer({ op: 'frame', sequence: packet.sequence, drawn: true, ...extra })
  return { world, sent, answer, reply, failures, placed, resize, stopped: () => stopped }
}

test('one pending frame can never queue seconds of old input or acknowledge a superseded grid', () => {
  const { world, sent, reply, placed, answer } = session()
  const race = { time: 0, cars: [{ id: 'me', s: 0 }], track: 'vale' }
  const draw = () => world.render(1 / 60, race, race.cars[0])
  world.setup(race, 'me', true)
  assert.equal(draw(), false)
  const packet = sent.at(-1)
  assert.equal(packet.op, 'frame')
  for (let n = 0; n < 100; n++) assert.equal(draw(), false)
  assert.equal(sent.at(-1), packet)
  world.setup(race, 'me', true)
  reply(packet, { labels: [{}] })
  assert.equal(placed.length, 0)
  assert.equal(draw(), false)
  const current = sent.at(-1)
  assert.notEqual(current.sequence, packet.sequence)
  reply(current, { drawn: false, status: ['Loading textures', 65] })
  assert.deepEqual(world.loadingStatus('race'), ['Loading textures', 65])
  assert.equal(draw(), false)
  const next = sent.at(-1)
  assert.equal(next.args[1].cars[0], next.args[2])
  answer({ op: 'loading', sequence: next.sequence, status: ['Lighting the grid', 84] })
  answer({ op: 'loading', sequence: packet.sequence, status: ['Opening garage', 4] })
  reply(next, { labels: [{ visible: false }] })
  assert.deepEqual(world.loadingStatus('race'), ['Lighting the grid', 84])
  assert.equal(draw(), true)
  assert.equal(placed.length, 1)
  assert.equal(world.drawComplete(), true)
  assert.equal(sent.at(-1), next)
  assert.equal(draw(), false)
  assert.notEqual(sent.at(-1), next)
})

test('only an acknowledged, held software grid can finish warmup without another picture', () => {
  const { world, sent, reply, placed } = session()
  const me = { id: 'me', s: -11 }
  const race = { time: 0, track: 'lido', cars: [me] }
  const draw = (hold = true) => world.render(0.016, race, me, false, 0.016, hold)
  world.setup(race, 'me', true)
  assert.equal(draw(), false)
  assert.equal(sent.at(-1).args[5], undefined)
  reply(sent.at(-1), { stale: false, labels: [{ visible: true }] })
  assert.equal(draw(), true)
  assert.equal(draw(false), false)
  assert.equal(sent.at(-1).args[5], undefined)
  reply(sent.at(-1), { drawn: false, stale: false })
  assert.equal(draw(), false)
  const held = sent.at(-1)
  assert.equal(held.args[5], true)
  assert.equal(world.drawComplete(), false)
  reply(held, { drawn: false, gridReady: true, stale: false })
  assert.equal(draw(), true)
  assert.equal(world.drawComplete(), true)
  assert.equal(sent.at(-1), held)
  assert.equal(placed.length, 1)
  for (const tick of [-120, 0, 12]) {
    race.gridTicks = tick
    draw()
    assert.equal(sent.at(-1).args[5], undefined)
    assert.equal(sent.at(-1).args[1].gridTicks, tick)
    reply(sent.at(-1))
  }
})

test('a resize, camera change or late scenery invalidates a held grid before countdown', () => {
  for (const event of ['resize', 'camera', 'scenery', 'after']) {
    const { world, sent, reply, resize } = session()
    const me = { id: 'me', s: -11 }
    const race = { time: 0, track: 'lido', cars: [me] }
    const draw = () => world.render(0.016, race, me, false, 0.016, true)
    draw()
    reply(sent.at(-1), { stale: false })
    assert.equal(draw(), true)
    draw()
    const held = sent.at(-1)
    assert.equal(held.args[5], true)
    if (event === 'resize') resize({ width: 820, height: 540 })
    if (event === 'camera') world.configure({ camera: 'wide' })
    reply(held, { drawn: false, gridReady: true, stale: event === 'scenery' })
    if (event === 'after') world.configure({ camera: 'wide' })
    assert.equal(draw(), false)
    assert.equal(sent.at(-1).op, 'frame')
    assert.equal(sent.at(-1).args[5], undefined)
    reply(sent.at(-1), { stale: false })
    assert.equal(draw(), true)
  }
})

test('a cached start view wakes for a camera setting even if the previous picture was fresh', () => {
  const { world, sent, reply } = session()
  const race = { time: 0, track: 'vale', cars: [{ id: 'me', s: -11 }] }
  const draw = () => world.render(1 / 60, race, race.cars[0])
  draw()
  reply(sent.at(-1), { stale: false })
  assert.equal(draw(), true)
  assert.equal(world.stale, false)
  world.configure({ camera: 'wide' })
  assert.equal(world.stale, true)
  race.gridTicks = -93
  draw()
  assert.equal(sent.at(-1).args[1].gridTicks, -93)
  reply(sent.at(-1), { stale: false })
  assert.equal(world.stale, false)
})

test('a busy renderer reports the sent tick across input updates and clears it on restart', () => {
  const { world, sent, reply } = session()
  const race = { time: 1, gridTicks: 60, cars: [{ id: 'me', s: 32 }], track: 'lido' }
  const draw = () => world.render(1 / 60, race, race.cars[0])
  world.setup(race, 'me', true)
  draw()
  assert.equal(world.renderTick, 60)
  const old = sent.at(-1)
  for (let i = 0; i < 200; i++) {
    race.gridTicks++
    draw()
  }
  assert.equal(world.renderTick, 60)
  reply(old)
  draw()
  assert.equal(world.renderTick, 260)
  const last = sent.at(-1)
  world.setup(race, 'me', true)
  reply(last)
  assert.equal(world.renderTick, 0)
})

test('a late live draw immediately hands off only the newest requested pose and driver', () => {
  const { world, sent, reply } = session()
  const me = { id: 'me', s: 1255, v: 40 }
  const rival = { id: 'guest', s: 130, v: 40 }
  const race = { track: 'lido', cars: [me, rival] }
  function draw(tick, focus) {
    race.gridTicks = tick
    race.time = tick / 60
    return world.render(1 / 120, race, focus, false, 1 / 60)
  }
  draw(60, me)
  reply(sent[0])
  assert.equal(draw(61, me), true)
  draw(62, me)
  draw(63, rival)
  assert.equal(sent.length, 2)
  assert.equal(world.renderTick, 61)
  reply(sent[1])
  assert.equal(sent.length, 3)
  assert.equal(world.renderTick, 63)
  const latest = sent[2]
  assert.equal(latest.first, false)
  assert.equal(latest.args[0], 2 / 120)
  assert.equal(latest.args[4], 2 / 60)
  assert.equal(latest.args[2], latest.args[1].cars[1])
  assert.equal(latest.ages, null)
  assert.equal(latest.scoop, undefined)
  assert.equal(draw(64, me), true)
  reply(latest)
  assert.ok(Math.abs(sent[3].scoop - sent[0].scoop - 4 / 60) < 1e-9)
  assert.equal(sent[3].args[0], 1 / 120)
  reply(sent[3])
  assert.equal(sent.length, 4)
  assert.equal(world.drawComplete(), true)
})

test('a late reply cannot submit a half-updated race, a superseded pose or a replay', () => {
  for (const change of ['timer', 'tick', 'resize', 'rewind', 'pause', 'replay', 'exit', 'lost']) {
    const { world, sent, reply, resize, answer } = session()
    const me = { id: 'me', s: 2912, v: 40 }
    const race = { track: 'vale', time: 1, gridTicks: 60, cars: [me], replay: change === 'replay' }
    const draw = () => world.render(1 / 60, race, me)
    draw()
    reply(sent[0])
    draw()
    draw()
    if (change === 'timer') race.time += 1 / 60
    if (change === 'tick') race.gridTicks++
    if (change === 'resize') resize({ width: 640, height: 360 })
    if (change === 'rewind') world.rewind()
    if (change === 'pause') world.render(0, race, me)
    if (change === 'exit') world.render(1 / 60)
    if (change === 'lost') answer({ op: 'lost' })
    reply(sent[1])
    assert.equal(sent.filter(p => p.op === 'frame').length, 2, change)
  }
})

test('only the local driver transfers visual cues and both flight clocks across the render boundary', () => {
  const { world, sent, reply } = session()
  const race = {
    time: 23,
    track: 'lido',
    cars: [
      { id: 'me', s: 130, v: 40 },
      { id: 'guest', s: 615, v: 40 }
    ]
  }
  world.render(0.016, race, race.cars[0])
  const first = sent.at(-1)
  assert.ok(first.ages instanceof Float64Array)
  assert.ok(Number.isFinite(first.faro))
  assert.equal(first.scoop, null)
  race.cars[0].s = 1255
  assert.equal(first.args[2].s, 130)
  reply(first)
  world.render(0.016, race, race.cars[0])
  const ramp = sent.at(-1)
  assert.equal(ramp.ages.scoop, undefined)
  assert.equal(ramp.scoop, 2.21)
  reply(ramp)
  world.render(0.016, race, race.cars[1])
  assert.equal(sent.at(-1).ages, null)
  assert.equal(sent.at(-1).faro, undefined)
  assert.equal(sent.at(-1).scoop, undefined)
})

for (const tilt of cues.vale.filter(([kind]) => kind === 'joust')) {
  test('only the muted local driver keeps the strike at ' + tilt[2] + ' between slow draws', () =>
    checkTilt(tilt))
}

function checkTilt(tilt) {
  const start = joustContact(40, 0, tilt[2]) - 8
  for (const focus of ['me', 'guest']) {
    const race = createRace([{ id: 'me' }, { id: 'guest' }], 'vale')
    const car = race.cars.find(c => c.id === focus)
    Object.assign(car, { s: start, v: 40 })
    race.time = 10
    const film = raceFilm(race)
    const read = driverShow(c => c.id === 'me')
    function encounters(track, driver, time) {
      const ages = read(track, driver, time)
      if (race.replay) return film.course.play(driver, race, ages)
      if (ages) film.course.record(driver, race.time, ages)
      return ages
    }
    const audio = createAudio(encounters)
    audio.mute(true)
    const { world, sent, reply } = session(encounters)
    // Hold one worker frame across a full second of 20 Hz race snapshots.
    for (let i = 0; i <= 20; i++) {
      if (i === 20) reply(sent[0])
      race.time = 10 + i / 20
      car.s = start + 2 * i
      film.record(race)
      const drawn = world.render(0.05, race, car)
      audio.update(car, race, 50 * i)
      if (!drawn) film.course.catchUp(car, race, read)
    }
    assert.equal(sent.length, 2)
    assert.equal(film.samples, 21)
    assert.deepEqual(film.gaps, [])
    const { cuts } = replayCuts(film, focus)
    if (focus === 'guest') assert.deepEqual(film.course.marks, [])
    else {
      assert.equal(cuts.length, 1)
      assert.equal(cuts[0].source.key, cues.vale.indexOf(tilt))
      assert.ok(Math.abs(cuts[0].time - 10.2) < 1e-6)
      reply(sent.at(-1))
      Object.assign(race, { replay: true, time: cuts[0].time, watchScene: cuts[0].source })
      world.render(0.05, race, car)
      const frame = sent.at(-1)
      const mark = frame.args[1].watchScene
      assert.equal(mark.key, cues.vale.indexOf(tilt))
      assert.equal(frame.ages[mark.key], mark.at)
    }
  }
}

test('loss of a render worker resolves any pending photograph once', async () => {
  const { world, answer, stopped, failures } = session()
  const picture = world.photograph()
  answer({ op: 'lost' })
  answer({ op: 'lost' })
  assert.ok(stopped())
  assert.equal(await picture, null)
  assert.deepEqual(failures, ['device'])
})

test('home and solo share one finished preview when the track has not changed', () => {
  const { world, sent, reply } = session()
  world.customize({ track: 'lido' })
  assert.equal(world.render(0.016), false)
  reply(sent.at(-1))
  const count = sent.length
  world.select('lido')
  assert.equal(sent.length, count)
  assert.equal(world.render(0.016), true)
  world.select('spire')
  assert.equal(sent.at(-1).name, 'select')
  assert.equal(world.render(0.016), false)
  assert.deepEqual(world.loadingStatus('garage'), ['Opening garage', 4])
})

test('a settled still polls slowly and a drag, photograph or race wakes it on the very next frame', async () => {
  const { world, sent, reply, answer } = session()
  const draw = () => world.render(1 / 60, null, null, true)
  const count = () => sent.filter(p => p.op === 'frame').length
  const settle = () => reply(sent.at(-1), { settled: true })
  assert.equal(draw(), false)
  settle()
  assert.equal(draw(), true)
  for (let frame = 1; frame < 60; frame++) {
    const before = count()
    draw()
    if (count() > before) settle()
  }
  assert.ok(count() >= 4 && count() <= 5)
  const still = count()
  world.rotate(0.2)
  draw()
  assert.equal(count(), still + 1)
  const old = sent.at(-1)
  world.zoom(1.04)
  reply(old, { settled: true })
  draw()
  assert.equal(count(), still + 2)
  settle()
  const photo = world.photograph()
  const { key } = sent.at(-1)
  draw()
  assert.equal(count(), still + 3)
  answer({ op: 'photo', key, value: 'photo' })
  assert.equal(await photo, 'photo')
  settle()
  const race = { time: 1, cars: [{ id: 'me', s: 0 }], track: 'vale' }
  world.setup(race, 'me', false)
  for (let i = 0; i < 10; i++) {
    world.render(1 / 60, race, race.cars[0])
    assert.equal(count(), still + 4 + i)
    settle()
  }
})

test('a late landscape frame cannot leave a paused replay stretched on a phone', () => {
  const { world, sent, reply, placed, resize } = session()
  const car = { id: 'me', s: 2912, v: 40 }
  const race = { track: 'vale', time: 72, cars: [car], replay: true, watchScene: { kind: 'joust' } }
  const draw = () => world.render(0, race, car)
  draw()
  reply(sent.at(-1), { stale: false })
  assert.equal(draw(), true)
  const landscape = sent.at(-1)
  resize({ width: 390, height: 844 })
  assert.equal(sent.at(-1).op, 'resize')
  reply(landscape, { stale: false, labels: [{}] })
  assert.equal(placed.length, 0)
  assert.equal(world.stale, true)
  assert.equal(world.drawComplete(), false)
  assert.equal(draw(), false)
  const portrait = sent.at(-1)
  assert.equal(portrait.op, 'frame')
  assert.equal(portrait.args[1].watchScene.kind, 'joust')
  reply(portrait, { stale: false })
  assert.equal(world.drawComplete(), true)
  assert.equal(world.stale, false)
})
