import test from 'node:test'
import assert from 'node:assert/strict'
import { renderBridge } from '../client/render-bridge.js'
import { driverShow } from '../client/course-cues.js'

function session() {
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
  const display = { onResize() {}, showNames: true, grid() {}, place: data => placed.push(data) }
  const world = renderBridge(
    worker,
    true,
    driverShow(car => car.id === 'me'),
    e => failures.push(e),
    display
  )
  const answer = data => worker.onmessage({ data })
  const reply = (packet, extra = {}) =>
    answer({ op: 'frame', sequence: packet.sequence, drawn: true, ...extra })
  return { world, sent, answer, reply, failures, placed, stopped: () => stopped }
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

test('only the local driver transfers visual cues and Faro clock across the render boundary', () => {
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
  race.cars[0].s = 673
  assert.equal(first.args[2].s, 130)
  reply(first)
  world.render(0.016, race, race.cars[1])
  assert.equal(sent.at(-1).ages, null)
  assert.equal(sent.at(-1).faro, undefined)
})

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
