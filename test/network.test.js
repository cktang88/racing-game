import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { on, once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { connectRaces } from '../server/rooms.js'
import { GRID, LAPS } from '../shared/sim.js'
import { LENGTH } from '../shared/track.js'

const limit = { timeout: 8000 }

async function setup(t) {
  const server = createServer()
  const rooms = connectRaces(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())

  async function client() {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/race')
    // A restore can deliver three messages in a single data event.
    const packets = on(ws, 'message', { close: ['close'] })
    t.after(() => ws.terminate())
    async function next(type) {
      let packet
      do {
        const { value, done } = await packets.next()
        assert.ok(!done, 'Socket closed while waiting for ' + type)
        packet = JSON.parse(value[0])
      } while (type && type !== 'frame' && packet.type === 'frame')
      if (type) assert.equal(packet.type, type)
      return packet
    }
    const { id, token } = await next('hello')
    assert.match(token, /^[0-9a-f-]{36}$/)
    const send = (type, options) => ws.send(JSON.stringify({ ...options, type }))
    async function flush() {
      ws.ping()
      await once(ws, 'pong')
    }
    async function drop(room) {
      const peer = [...room.members].find(s => s.token === token)
      const closed = once(peer, 'close')
      ws.terminate()
      await closed
    }
    return { ws, id, token, next, send, flush, drop }
  }

  async function restore(old, host = old.id) {
    const fresh = await client()
    assert.notEqual(fresh.token, old.token)
    fresh.send('resume', { token: old.token })
    assert.deepEqual(await fresh.next(), { type: 'restored', id: old.id, host, token: fresh.token })
    return { ...fresh, id: old.id }
  }
  return { rooms, client, restore }
}

async function pair(t) {
  const api = await setup(t)
  const host = await api.client(),
    friend = await api.client()
  host.send('create', { name: 'Eva' })
  const { code } = await host.next('lobby')
  friend.send('join', { code: code.toLowerCase(), name: 'Jay', power: 'pursuit', decal: 'sun' })
  const lobby = await host.next('lobby')
  assert.deepEqual(lobby, await friend.next('lobby'))
  assert.equal(lobby.players.length, 2)
  for (const c of [host, friend]) assert.ok(!JSON.stringify(lobby).includes(c.token))
  return { ...api, host, friend, room: api.rooms.get(code) }
}

test('two clients share a grid, play under server authority and transfer ownership', limit, async t => {
  const { host, friend, room, client } = await pair(t)
  friend.send('start')
  await friend.flush()
  assert.equal(room.phase, 'lobby')
  friend.send('rename', { name: '  <Lúna> ', power: 'flow' })
  const lobby = await host.next('lobby')
  assert.deepEqual(lobby, await friend.next('lobby'))
  assert.equal(lobby.players[1].name, 'Lúna')
  assert.equal(lobby.players[1].power, 'pursuit')

  host.send('start')
  const grid = await host.next('grid')
  assert.deepEqual(grid, await friend.next('grid'))
  assert.equal(grid.race.cars.length, GRID)
  assert.equal(grid.race.cars[1].name, 'Lúna')
  assert.equal(grid.race.cars[1].decal, 'sun')
  assert.equal(grid.race.cars[0].decal, 'auto')
  for (const c of [host, friend]) assert.ok(!JSON.stringify(grid).includes(c.token))
  friend.send('input', { steer: 100, v: 500, s: 10000 })
  await friend.flush()
  room.ticks = 0
  let snap
  do {
    snap = await friend.next('frame')
  } while (snap.ticks < 3)
  assert.ok(snap.cars[1].s < 0)
  assert.ok(snap.cars[1].steer > 0 && snap.cars[1].steer <= 1)

  host.send('leave')
  assert.equal((await friend.next('host')).id, friend.id)
  assert.equal(room.away.size, 0)
  assert.ok(room.race.cars[0].bot)
  const other = await client()
  other.send('resume', { token: host.token })
  assert.ok((await other.next('error')).message)
  room.deadline = 0
  assert.equal((await friend.next('results')).remaining, 0)
  friend.send('again')
  const rematch = await friend.next('lobby')
  assert.equal(rematch.code, room.code)
  assert.equal(rematch.players.length, 1)
  friend.send('start')
  const again = await friend.next('grid')
  assert.equal(again.race.cars[0].name, 'Lúna')
  assert.equal(again.race.time, 0)
  assert.deepEqual(room.inputs, {})
})

test(
  'a disconnected host gets a moving AI car, one fresh token and no ownership rollback',
  limit,
  async t => {
    const { host, friend, room, client, restore } = await pair(t)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    host.send('input', { brake: true })
    await host.flush()
    assert.ok(room.inputs[host.id].brake)
    await host.drop(room)
    assert.equal((await friend.next('host')).id, friend.id)
    assert.equal(room.inputs[host.id], undefined)
    room.ticks = 0
    let packet
    do {
      packet = await friend.next('frame')
    } while (packet.ticks < 3)
    assert.ok(packet.cars[0].bot && packet.cars[0].v > 0)
    const back = await restore(host, friend.id)
    const grid = await back.next()
    assert.equal(grid.type, 'grid')
    assert.equal(grid.race.cars[0].id, host.id)
    assert.ok(!grid.race.cars[0].bot && grid.race.time >= packet.time)
    const current = await back.next()
    assert.equal(current.type, 'frame')
    assert.equal(current.time, grid.race.time)
    assert.equal(current.cars[0].bot, false)
    assert.equal(room.away.size, 0)

    const extra = await client()
    await back.drop(room)
    await friend.next('host')
    extra.send('resume', { token: host.token })
    await extra.next('error')
    const again = await restore(back, friend.id)
    await again.next('grid')
    await again.next('frame')
    again.send('input', { gas: true })
    await again.flush()
    assert.equal(room.inputs[host.id].gas, true)
  }
)

test('the last driver can resume during countdown, after AI driving and at results', limit, async t => {
  const { rooms, client, restore } = await setup(t)
  const first = await client()
  first.send('quick')
  const { code } = await first.next('lobby')
  const room = rooms.get(code)
  first.send('start')
  await first.next('grid')
  await first.drop(room)
  const back = await restore(first)
  await back.next('grid')
  assert.ok((await back.next('frame')).ticks < 0)
  await back.drop(room)
  room.ticks = 0
  while (room.ticks < 3 && room.phase !== 'done') await delay(10)
  assert.equal(room.phase, 'racing')
  assert.ok(room.race.cars[0].v > 0)
  Object.assign(room.race.cars[0], { s: LENGTH * LAPS - 0.01, v: 45 })
  while (room.phase !== 'done') await delay(10)
  const finished = await restore(back)
  await finished.next('grid')
  const results = await finished.next()
  assert.equal(results.type, 'results')
  assert.ok(results.cars[0].finish)
  assert.equal(results.cars[0].bot, false)
  await finished.drop(room)
  const returned = await restore(finished)
  await returned.next('grid')
  assert.deepEqual(await returned.next(), results)
  returned.send('leave')
  await returned.flush()
  assert.equal(rooms.size, 0)
})

test('finish grace counts down and a reservation survives an immediate rematch', limit, async t => {
  const { host, friend, room, restore } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  room.ticks = 0
  Object.assign(room.race.cars[0], { s: LENGTH * LAPS - 0.01, v: 45 })
  let frame
  do {
    frame = await host.next('frame')
  } while (!frame.cars[0].finish)
  assert.ok(frame.remaining > 14 && frame.remaining <= 15)
  assert.ok((await host.next('frame')).remaining < frame.remaining)
  room.deadline = 0
  await host.next('results')
  await friend.drop(room)
  await host.next('host')
  host.send('again')
  await host.next('lobby')
  host.send('start')
  const grid = await host.next('grid')
  assert.equal(grid.race.cars[1].id, friend.id)
  assert.equal(grid.race.cars[1].bot, true)
  const back = await restore(friend, host.id)
  assert.equal((await back.next('grid')).race.cars[1].bot, false)
  assert.ok((await back.next('frame')).ticks < 0)
})

test('a reserved quick-race seat counts toward capacity and starts a full grid on return', limit, async t => {
  const { rooms, client, restore } = await setup(t)
  const first = await client()
  first.send('quick')
  const { code } = await first.next('lobby')
  const room = rooms.get(code)
  await first.drop(room)
  let host
  for (let i = 1; i < GRID; i++) {
    const p = await client()
    host ??= p.id
    p.send('quick')
    assert.equal((await p.next('lobby')).code, code)
  }
  const extra = await client()
  extra.send('join', { code })
  assert.match((await extra.next('error')).message, /full/)
  extra.send('quick')
  assert.notEqual((await extra.next('lobby')).code, code)
  const back = await restore(first, host)
  assert.equal((await back.next('lobby')).players.length, GRID)
  const { race } = await back.next('grid')
  assert.ok(race.cars.every(car => !car.bot))
  assert.equal(race.cars.filter(car => car.id === first.id).length, 1)
})

test('a lobby seat can be reclaimed and a vacant room expires after twelve seconds', limit, async t => {
  const { rooms, client, restore } = await setup(t)
  const first = await client()
  first.send('create')
  const { code } = await first.next('lobby')
  const room = rooms.get(code)
  await first.drop(room)
  const back = await restore(first)
  assert.equal((await back.next('lobby')).code, code)
  back.send('start')
  await back.next('grid')
  const before = performance.now()
  await back.drop(room)
  const seat = room.away.get(first.id)
  assert.ok(seat.expires >= before + 12000 && seat.expires <= performance.now() + 12000)
  seat.expires = 0
  while (rooms.has(code)) await delay(10)
  const late = await client()
  late.send('resume', { token: back.token })
  assert.ok((await late.next('error')).message)
})

test(
  'malformed messages cannot set controls, queued item edges survive refresh, stale held input expires',
  limit,
  async t => {
    const { client, rooms } = await setup(t)
    const p = await client()
    for (const msg of ['{', 'null', '[]', '0', '{"type":[]}', Buffer.from('{"type":"quick"}')]) p.ws.send(msg)
    await p.flush()
    assert.equal(rooms.size, 0)
    p.send('create', { name: 42, power: {}, color: 'red', chassis: ['hover'] })
    const { players, code } = await p.next('lobby')
    assert.equal(players[0].name, 'Racer')
    assert.equal(players[0].power, 'pack')
    assert.equal(players[0].chassis, 'street')
    assert.match(players[0].color, /^#[0-9a-f]{6}$/i)
    p.send('rename', { name: [] })
    await p.next('error')
    p.send('start')
    await p.next('grid')
    const room = rooms.get(code)
    p.send('input', { gas: 'true', boost: 1, brake: 'false', steer: [1], drift: {}, use: [] })
    await p.flush()
    assert.equal(room.inputs[p.id].steer, 0)
    for (const key of ['gas', 'boost', 'brake', 'drift', 'use']) assert.equal(room.inputs[p.id][key], false)
    const before = performance.now()
    p.send('input', { use: true })
    p.send('input', { use: false, brake: true })
    await p.flush()
    const input = room.inputs[p.id]
    assert.ok(input.use && input.brake)
    assert.ok(input.expires >= before + 1500 && input.expires <= performance.now() + 1500)
    room.race.cars[0].item = 'shield'
    room.ticks = 0
    let frame
    do {
      frame = await p.next('frame')
    } while (frame.ticks < 3)
    assert.ok(frame.cars[0].shield > 0 && frame.cars[0].braking)
    assert.equal(input.use, false)
    input.expires = 0
    while (room.inputs[p.id]) await delay(10)
    assert.equal(room.race.cars[0].braking, false)
  }
)
