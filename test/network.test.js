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

async function setup(t, options) {
  const server = createServer()
  const rooms = connectRaces(server, options)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())

  async function client(options) {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/race', options)
    // A restore can deliver three messages in a single data event.
    const packets = on(ws, 'message', { close: ['close'] })
    t.after(() => ws.terminate())
    async function next(type) {
      let packet
      do {
        const { value, done } = await packets.next()
        assert.ok(!done, 'Socket closed while waiting for ' + type)
        assert.equal(value[1], false, 'browser WebSockets require text frames')
        packet = JSON.parse(value[0])
      } while (type && type !== 'frame' && packet.type === 'frame')
      if (type) assert.equal(packet.type, type)
      return packet
    }
    const { id, token, guardedLeave } = await next('hello')
    assert.equal(guardedLeave, true)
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

async function pair(t, hostReceipts, guestReceipts) {
  const api = await setup(t)
  const host = await api.client(),
    friend = await api.client()
  host.send('create', { name: 'Eva', receipts: hostReceipts })
  const { code } = await host.next('lobby')
  friend.send('join', {
    code: code.toLowerCase(),
    name: 'Jay',
    receipts: guestReceipts,
    power: 'pursuit',
    decal: 'sun',
    wheelStyle: 'sabre',
    rims: '#f1CC22',
    livery: 'circuit',
    accent: '#1234DF'
  })
  const lobby = await host.next('lobby')
  assert.deepEqual(lobby, await friend.next('lobby'))
  assert.equal(lobby.players.length, 2)
  assert.equal(lobby.players[1].model, 'pursuit')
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
  assert.equal(grid.race.plan, 0)
  assert.equal(grid.race.cars[1].name, 'Lúna')
  assert.equal(grid.race.cars[1].decal, 'sun')
  assert.equal(grid.race.cars[0].decal, 'auto')
  assert.equal(grid.race.cars[1].accent, '#1234df')
  assert.equal(grid.race.cars[1].rims, '#f1cc22')
  assert.equal(grid.race.cars[1].wheelStyle, 'sabre')
  assert.equal(grid.race.cars[1].livery, 'circuit')
  assert.equal(grid.race.cars[0].wheelStyle, 'factory')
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
  assert.equal(again.race.plan, 1)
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

// A busy server can send a countdown frame while the clients load the grid.
async function winningFrame(host) {
  let packet
  do {
    packet = await host.next('frame')
  } while (!packet.cars[0].finish)
  return packet
}

test('the room gives a final-lap driver 60 seconds from the flag and records a late finish', limit, async t => {
  const { host, friend, room } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  const [winner, rival] = room.race.cars
  const end = LENGTH * LAPS
  Object.assign(winner, { s: end - 0.1, v: 45 })
  Object.assign(rival, { s: end - 450, v: 51 })
  winner.stats.laps = Array(LAPS - 1).fill(44)
  rival.stats.laps = Array(LAPS - 1).fill(46)
  room.race.time = 221
  room.ticks = 221 * 60
  const flag = await winningFrame(host)
  assert.ok(flag.remaining > 59 && flag.remaining <= 60)
  assert.ok(winner.finish !== null)
  assert.equal(room.deadline, winner.finish + 60)
  const time = room.deadline
  room.race.time = winner.finish + 18
  room.ticks += 18 * 60
  let late
  do {
    late = await host.next('frame')
  } while (late.time < winner.finish + 18)
  assert.ok(late.remaining > 41 && late.remaining <= 42)
  assert.equal(room.deadline, time)
  rival.s = end - 0.1
  const result = await host.next('results')
  assert.deepEqual(await friend.next('results'), result)
  assert.equal(result.cars[0].finish, winner.finish)
  assert.ok(result.cars[1].finish > winner.finish + 18)
  assert.equal(result.cars[1].rank, 2)
  assert.equal(result.remaining, 0)
})

test('a stopped guest on the last straight cannot hold the full finish window', limit, async t => {
  const { host, friend, room } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  const [winner, rival] = room.race.cars
  const end = LENGTH * LAPS
  Object.assign(winner, { s: end - 0.1, v: 45 })
  Object.assign(rival, { s: end - 120, v: 0 })
  winner.stats.laps = Array(LAPS - 1).fill(44)
  rival.stats.laps = Array(LAPS - 1).fill(46)
  room.race.time = 221
  room.ticks = 221 * 60
  room.inputs[rival.id] = { brake: true, expires: Infinity }
  await winningFrame(host)
  assert.equal(room.deadline, winner.finish + 60)
  async function after(seconds) {
    room.race.time = winner.finish + seconds
    room.ticks = Math.ceil(room.race.time * 60)
    let frame
    do {
      frame = await host.next('frame')
    } while (frame.time < winner.finish + seconds)
    return frame
  }
  const recover = await after(8)
  assert.ok(recover.remaining > 51)
  const last = await after(13)
  assert.ok(last.remaining <= 2)
  assert.equal(room.deadline, winner.finish + 15)
  // A late restart cannot increase the time shown to the other players.
  rival.v = 39
  delete room.inputs[rival.id]
  await after(14)
  assert.equal(room.deadline, winner.finish + 15)
  room.race.time = room.deadline
  const result = await host.next('results')
  assert.deepEqual(await friend.next('results'), result)
  assert.equal(result.cars[1].finish, null)
})

test('a reserved final lap keeps its window until the substitute crosses', limit, async t => {
  const { host, friend, room } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  await friend.drop(room)
  await host.next('host')
  const [winner, rival] = room.race.cars
  const end = LENGTH * LAPS
  Object.assign(winner, { s: end - 0.1, v: 45 })
  Object.assign(rival, { s: end - 280, v: 50 })
  winner.stats.laps = Array(LAPS - 1).fill(44)
  rival.stats.laps = Array(LAPS - 1).fill(46)
  room.race.time = 221
  room.ticks = 221 * 60
  const flag = await winningFrame(host)
  assert.ok(flag.remaining > 59 && flag.remaining <= 60)
  assert.ok(flag.cars[1].bot)
  rival.s = end - 0.1
  const results = await host.next('results')
  assert.ok(results.cars[1].finish)
  assert.equal(results.cars[1].bot, false)
  assert.ok(results.time < winner.finish + 1)
})

test('the last final-lap finish can end the wait for a parked guest', limit, async t => {
  const { host, friend, room, client } = await pair(t)
  const parked = await client()
  parked.send('join', { code: room.code, name: 'Sam' })
  await host.next('lobby')
  await friend.next('lobby')
  await parked.next('lobby')
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  await parked.next('grid')
  const [winner, rival] = room.race.cars
  const end = LENGTH * LAPS
  Object.assign(winner, { s: end - 0.1, v: 45 })
  Object.assign(rival, { s: end - 520, v: 50 })
  winner.stats.laps = Array(LAPS - 1).fill(44)
  rival.stats.laps = Array(LAPS - 1).fill(46)
  room.race.time = 221
  room.ticks = 221 * 60
  const flag = await winningFrame(host)
  assert.ok(flag.remaining > 59 && flag.remaining <= 60)
  room.race.time = winner.finish + 18
  room.ticks += 18 * 60
  rival.s = end - 0.1
  const results = await host.next('results')
  assert.equal(results.cars[2].finish, null)
  assert.ok(results.cars[1].finish > winner.finish + 18)
  assert.ok(results.time < winner.finish + 18.1)
})

test('an unfinished final lap cannot extend the original room deadline', limit, async t => {
  const { host, friend, room } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  const [winner, rival] = room.race.cars
  Object.assign(winner, { s: LENGTH * LAPS - 0.1, v: 45 })
  winner.stats.laps = Array(LAPS - 1).fill(68)
  Object.assign(rival, { s: LENGTH * LAPS - 810, v: 43 })
  rival.stats.laps = Array(LAPS - 1).fill(74)
  room.race.time = 359.5
  room.ticks = 359.5 * 60
  const flag = await winningFrame(host)
  assert.ok(flag.remaining > 0 && flag.remaining < 0.5)
  assert.equal(room.deadline, 360)
  const results = await host.next('results')
  assert.ok(results.time >= 360 && results.time < 360.02)
  assert.equal(results.cars[1].finish, null)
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
    p.send('create', {
      name: 42,
      power: {},
      color: 'red',
      chassis: ['hover'],
      wheelStyle: 'constructor',
      rims: ['#aabbcc'],
      accent: '#123456;opacity:0',
      livery: '__proto__',
      decal: 'toString'
    })
    const { players, code } = await p.next('lobby')
    assert.equal(players[0].name, 'Racer')
    assert.equal(players[0].power, 'pack')
    assert.equal(players[0].model, 'pack')
    assert.equal(players[0].chassis, 'street')
    assert.equal(players[0].wheelStyle, 'factory')
    assert.equal(players[0].rims, 'factory')
    assert.equal(players[0].accent, 'factory')
    assert.equal(players[0].decal, 'auto')
    assert.equal(players[0].livery, 'stock')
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

test(
  'a half-open host connection can recover once without losing its seat or controls to a stale socket',
  limit,
  async t => {
    const { room, host, friend, restore, client } = await pair(t)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    host.send('input', { brake: true })
    await host.flush()
    const stale = [...room.members][0]
    assert.equal(room.inputs[host.id].brake, true)
    // Keep the old TCP connection open, like a phone switching Wi-Fi to cellular.
    host.ws.pause()
    const disconnected = once(stale, 'close')
    const back = await restore(host)
    const grid = await back.next('grid')
    await back.next('frame')
    await disconnected
    host.ws.resume()
    assert.deepEqual(
      [...room.members].map(ws => ws.id),
      [host.id, friend.id]
    )
    assert.equal(room.away.size, 0)
    assert.equal(room.inputs[host.id], undefined)
    assert.equal(grid.race.cars.filter(c => c.id === host.id).length, 1)
    assert.equal(grid.race.cars[0].bot, false)
    const replay = await client()
    replay.send('resume', { token: host.token })
    await replay.next('error')
    back.send('input', { steer: 0.75 })
    await back.flush()
    assert.equal(room.inputs[host.id].steer, 0.75)
    back.send('leave')
    assert.equal((await friend.next('host')).id, friend.id)
    replay.send('resume', { token: back.token })
    await replay.next('error')
    assert.equal(room.away.size, 0)
  }
)

test('missing a single pong keeps both the lobby seat and hosting rights', limit, async t => {
  const { rooms, client } = await setup(t, { heartbeatMs: 375 })
  const host = await client({ autoPong: false })
  let sent = 0
  host.ws.on('ping', data => {
    if (++sent > 1) host.ws.pong(data)
  })
  host.send('create')
  const { code } = await host.next('lobby')
  const guest = await client()
  guest.send('join', { code })
  await guest.next('lobby')
  await host.next('lobby')
  const replies = on(host.ws, 'ping', { close: ['close'] })
  for await (const _ of replies) if (sent >= 4) break
  assert.ok(sent >= 4, 'host lost its seat after just one missed reply')
  const room = rooms.get(code)
  assert.equal(room.away.size, 0)
  assert.equal([...room.members][0].id, host.id)
  host.send('start')
  assert.equal((await guest.next('grid')).race.cars[0].id, host.id)
})

test('a silent lobby host times out and guests see the reservation and its expiry', limit, async t => {
  const { rooms, client } = await setup(t, { heartbeatMs: 350 })
  const host = await client({ autoPong: false })
  const guest = await client()
  host.send('create')
  const { code } = await host.next('lobby')
  guest.send('join', { code, model: 'flow', power: 'pack' })
  const ready = await guest.next('lobby')
  assert.equal(ready.reserved, 0)
  assert.equal(ready.players[1].model, 'flow')
  assert.equal(ready.players[1].power, 'pack')
  const lost = await guest.next('lobby')
  assert.deepEqual(
    lost.players.map(p => p.id),
    [guest.id]
  )
  assert.equal(lost.reserved, 1)
  const room = rooms.get(code)
  room.away.get(host.id).expires = 0
  assert.equal((await guest.next('lobby')).reserved, 0)
  guest.send('start')
  const grid = await guest.next('grid')
  assert.equal(grid.race.cars[0].id, guest.id)
  assert.equal(
    grid.race.cars.some(car => car.id === host.id),
    false
  )
})

test(
  'queued input cannot restart an expired brake, apply old item taps or predict future commands',
  limit,
  async t => {
    const { room, host, friend } = await pair(t)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    room.ticks = 120
    for (const ticks of [30, -150, 9999, '120', 119.75, null]) {
      friend.send('input', { ticks, brake: true, use: true })
    }
    await friend.flush()
    assert.equal(room.inputs[friend.id], undefined)
    const current = room.ticks
    friend.send('input', { ticks: current - 30, steer: 0.25 })
    await friend.flush()
    const input = room.inputs[friend.id]
    assert.equal(input.steer, 0.25)
    // The 500 ms the input already spent in transit counts against its 1.5 s lease.
    assert.ok(input.expires <= performance.now() + 1000)
    friend.send('input', { ticks: current - 33, brake: true })
    await friend.flush()
    assert.equal(room.inputs[friend.id].steer, 0.25)
    assert.equal(room.inputs[friend.id].brake, false)
    friend.send('input', { ticks: room.ticks, gas: true })
    await friend.flush()
    assert.equal(room.inputs[friend.id].gas, true)
  }
)

test(
  'a slow receiver misses only replaceable snapshots, then catches up to the host and sees results',
  limit,
  async t => {
    const { room, host, friend } = await pair(t)
    const receiver = [...room.members].find(peer => peer.id === friend.id)
    // Simulate an overloaded socket send buffer while preserving a real WS transport.
    let queued = 32 * 1024
    Object.defineProperty(receiver, 'bufferedAmount', { get: () => queued })
    host.send('start')
    assert.deepEqual(await friend.next('grid'), await host.next('grid'))
    room.ticks = 0
    let live
    do {
      live = await host.next('frame')
    } while (live.ticks < 9)
    queued = 0
    const caughtUp = await friend.next('frame')
    assert.ok(caughtUp.ticks > live.ticks)
    assert.ok(caughtUp.time > live.time)
    queued = 32 * 1024
    room.deadline = 0
    const results = await host.next('results')
    assert.deepEqual(await friend.next('results'), results)
    assert.ok(results.cars.every(car => car.finish === null))
    assert.equal(results.remaining, 0)
    host.send('again')
    assert.deepEqual(await friend.next('lobby'), await host.next('lobby'))
    assert.equal(room.race, null)
    assert.deepEqual(room.inputs, {})
  }
)

test(
  'a finished host can leave without turning a completed human finish into an AI result',
  limit,
  async t => {
    const { room, host, friend } = await pair(t)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    Object.assign(room.race.cars[0], { s: LENGTH * LAPS - 0.01, v: 45 })
    room.ticks = 0
    let snap
    do {
      snap = await host.next('frame')
    } while (snap.cars[0].finish === null)
    host.send('leave')
    assert.equal((await friend.next('host')).id, friend.id)
    room.deadline = room.race.time
    const result = await friend.next('results')
    assert.equal(result.cars[0].bot, false)
    assert.equal(result.cars[0].finish, snap.cars[0].finish)
    assert.equal(result.cars[1].finish, null)
    assert.equal(result.cars[0].rank, 1)
  }
)

test('quick races match the selected circuit and keep it fixed while drivers arrive', limit, async t => {
  const { rooms, client } = await setup(t)
  const first = await client()
  const second = await client()
  const third = await client()
  first.send('quick')
  const lido = await first.next('lobby')
  assert.equal(lido.track, 'lido')
  second.send('quick', { track: 'nami' })
  const nami = await second.next('lobby')
  assert.notEqual(nami.code, lido.code)
  assert.equal(nami.track, 'nami')
  second.send('track', { track: 'lido' })
  await second.flush()
  assert.equal(rooms.get(nami.code).track, 'nami')
  third.send('quick', { track: 'nami' })
  const joined = await third.next('lobby')
  assert.equal(joined.code, nami.code)
  assert.equal(joined.players.length, 2)
  assert.deepEqual(await second.next('lobby'), joined)
  assert.equal(rooms.size, 2)
})

test(
  'the private host changes circuits for everyone and the choice survives a rematch and handoff',
  limit,
  async t => {
    const { rooms, client } = await setup(t)
    const host = await client()
    const guest = await client()
    host.send('create', { track: ['nami'] })
    await host.next('error')
    assert.equal(rooms.size, 0)
    host.send('create', { track: 'caldera' })
    const { code, track } = await host.next('lobby')
    assert.equal(track, 'caldera')
    const room = rooms.get(code)
    guest.send('join', { code, track: 'lido' })
    const joined = await guest.next('lobby')
    assert.equal(joined.track, 'caldera')
    assert.deepEqual(await host.next('lobby'), joined)
    guest.send('track', { track: 'lido' })
    await guest.flush()
    assert.equal(room.track, 'caldera')
    host.send('track', { track: 'unknown' })
    assert.match((await host.next('error')).message, /circuit/)
    assert.equal(room.track, 'caldera')
    host.send('track', { track: 'nami' })
    const switched = await host.next('lobby')
    assert.equal(switched.track, 'nami')
    assert.deepEqual(await guest.next('lobby'), switched)
    host.send('start')
    assert.deepEqual(await guest.next('grid'), await host.next('grid'))
    host.send('track', { track: 'caldera' })
    await host.flush()
    assert.equal(room.track, 'nami')
    room.ticks = 0
    room.deadline = 0
    assert.deepEqual(await guest.next('results'), await host.next('results'))
    host.send('again')
    assert.equal((await host.next('lobby')).track, 'nami')
    assert.equal((await guest.next('lobby')).track, 'nami')
    host.send('leave')
    assert.equal((await guest.next('lobby')).players[0].id, guest.id)
    guest.send('track', { track: 'caldera' })
    assert.equal((await guest.next('lobby')).track, 'caldera')
  }
)

// Run explicitly so the normal suite needn't wait through an entire four-lap race.
if (process.env.RACE_SOAK === '1') {
  test(
    'eight clients agree through delayed input, lost snapshots, two reconnects, a DNF and rematch',
    { timeout: 410000 },
    async t => {
      const { rooms, client, restore } = await setup(t)
      const drivers = []
      for (let i = 0; i < GRID; i++) {
        const p = await client()
        drivers.push(p)
        p.send('quick', { name: 'C' + i, power: ['pack', 'pursuit', 'flow'][i % 3] })
        await p.next('lobby')
      }
      const [room] = rooms.values()
      assert.equal(rooms.size, 1)
      const recovered = new Set()
      let ignored = 0

      async function drive(p, i) {
        let frames = 0
        while (true) {
          const m = await p.next()
          if (m.type === 'lobby' || m.type === 'host') continue
          if (m.type === 'results') return m
          if (m.type === 'grid') {
            const seats = m.race.cars.filter(c => c.id === drivers[i].id)
            assert.equal(seats.length, 1)
            assert.equal(seats[0].bot, false)
            continue
          }
          assert.equal(m.type, 'frame')
          frames++
          if (i === 3 && frames % 4 === 0) {
            ignored++
            continue
          }
          if (i === 0 && !recovered.has(i) && m.time > 4) {
            p.ws.pause()
            const fresh = await restore(p)
            p.ws.resume()
            drivers[i] = p = fresh
            recovered.add(i)
            continue
          }
          if (i === 6 && !recovered.has(i) && m.time > 12) {
            await p.drop(room)
            await delay(900)
            drivers[i] = p = await restore(p, drivers[0].id)
            recovered.add(i)
            continue
          }
          if (m.ticks % 9 !== 0) continue
          // Delay only this player's controls. The server keeps ticking.
          await delay(10 + Math.abs(Math.sin(i + m.time) * 105))
          p.send('input', {
            ticks: m.ticks,
            gas: true,
            steer: Math.sin(i + m.time / 1.5) * 0.62,
            boost: i % 2 === 0,
            drift: i % 3 === 0,
            use: m.ticks % 72 === 0,
            brake: i === 7
          })
        }
      }
      const results = await Promise.all(drivers.map(drive))
      assert.equal(recovered.size, 2)
      assert.ok(ignored > 0)
      for (const packet of results) assert.deepEqual(packet, results[0])
      const { cars, time } = results[0]
      const first = cars.find(c => c.rank === 1)
      assert.ok(first.finish && cars[7].finish === null)
      assert.ok(time >= first.finish + 15 && time < Math.min(first.finish + 60, 360) + 0.1)
      t.diagnostic(
        'Winner ' +
          first.finish.toFixed(2) +
          's, clock stopped at ' +
          time.toFixed(2) +
          's, guest ignored ' +
          ignored +
          ' frames'
      )
      drivers[0].send('again')
      for (const p of drivers) assert.equal((await p.next('lobby')).players.length, GRID)
      drivers[0].send('start')
      for (const p of drivers) {
        const next = await p.next('grid')
        assert.ok(next.race.cars.every(c => c.finish === null && c.bot === false))
      }
    }
  )
}

test('the displayed grid, not join order, starts one shared countdown', limit, async t => {
  const { client, rooms } = await setup(t)
  const host = await client()
  const second = await client()
  host.send('create', { gridAck: true })
  const { code } = await host.next('lobby')
  second.send('join', { code, gridAck: true })
  await host.next('lobby')
  await second.next('lobby')
  host.send('start')
  const grid = await host.next('grid')
  assert.deepEqual(grid, await second.next('grid'))
  assert.equal(grid.waiting, 2)
  const room = rooms.get(code)
  host.send('ready', { race: grid.race.id })
  host.send('ready', { race: grid.race.id })
  second.send('ready', { race: 'old heat' })
  await host.flush()
  await second.flush()
  await delay(70)
  assert.equal(room.ticks, -180)
  assert.equal(room.phase, 'loading')
  assert.deepEqual([...room.awaiting], [second.id])
  assert.equal(room.race.time, 0)
  second.send('ready', { race: grid.race.id })
  const countdown = await host.next('frame')
  assert.deepEqual(countdown, await second.next('frame'))
  assert.equal(countdown.ticks, -180)
  assert.equal(room.awaiting.size, 0)
  assert.equal(room.phase, 'countdown')
})
test('a client that never renders cannot hold the start after the grace period', limit, async t => {
  const { client, rooms } = await setup(t)
  const p = await client()
  p.send('create', { gridAck: true })
  const { code } = await p.next('lobby')
  p.send('start')
  const grid = await p.next('grid')
  assert.equal(grid.waiting, 1)
  const room = rooms.get(code)
  assert.ok(room.loadUntil > performance.now() + 6000)
  room.loadUntil = performance.now()
  assert.equal((await p.next('frame')).ticks, -180)
  assert.equal(room.awaiting.size, 0)
})
test('leaving the loading screen releases the other drivers immediately', limit, async t => {
  const { client, rooms } = await setup(t)
  const a = await client(),
    b = await client()
  a.send('create', { gridAck: true })
  const { code } = await a.next('lobby')
  b.send('join', { code })
  await a.next('lobby')
  await b.next('lobby')
  a.send('start')
  await a.next('grid')
  await b.next('grid')
  a.send('leave')
  assert.equal((await b.next('host')).id, b.id)
  assert.equal((await b.next('frame')).ticks, -180)
  assert.equal(rooms.get(code).awaiting.size, 0)
})

test(
  'compact frames round-trip alongside uncompressed clients and survive a missed packet',
  limit,
  async t => {
    const { readFrame, WIRE_VERSION } = await import('../shared/snapshot.js')
    const { client, rooms, restore } = await setup(t)
    const host = await client(),
      guest = await client()
    host.send('create', { entry: 1 })
    const { code } = await host.next('lobby')
    guest.send('join', { code, wire: WIRE_VERSION, entry: 14, model: 'pursuit', power: 'clean' })
    const lobby = await guest.next('lobby')
    assert.equal(lobby.players[1].entry, 14)
    assert.deepEqual(await host.next('lobby'), lobby)
    const twins = [await client(), await client()]
    for (let i = 0; i < twins.length; i++) {
      twins[i].send('join', { code, wire: i ? WIRE_VERSION : '', name: '港' + i })
      const joined = await host.next('lobby')
      for (const x of [guest, ...twins.slice(0, i + 1)]) assert.deepEqual(await x.next('lobby'), joined)
    }
    host.send('start')
    for (const x of twins) await x.next('grid')
    await guest.next('grid')
    await host.next('grid')
    const room = rooms.get(code)
    room.ticks = 0
    Object.assign(room.race.cars[0], {
      boost: 84,
      phase: 0.9,
      shield: 2.8,
      lift: 0.34,
      air: 0.23,
      vy: -0.9,
      item: 'cell'
    })
    for (let i = 0; i < 5; i++) {
      const wide = await host.next('frame'),
        narrow = await guest.next('frame')
      assert.equal(narrow.wire, WIRE_VERSION)
      assert.deepEqual(await twins[0].next('frame'), wide)
      assert.deepEqual(await twins[1].next('frame'), narrow)
      assert.ok(JSON.stringify(narrow).length < JSON.stringify(wide).length * 0.45)
      assert.deepEqual(readFrame(narrow), wide)
    }
    await guest.drop(room)
    const returned = await restore(guest, host.id)
    await returned.next('grid')
    assert.equal((await returned.next('frame')).wire, WIRE_VERSION)
  }
)

test('an abandoned seat can be surrendered before rejoining without displacing a live driver', limit, async t => {
  const { host, friend, room, client } = await pair(t)
  const replacement = await client()
  replacement.send('leave', { token: friend.token })
  await replacement.flush()
  assert.equal(room.members.size, 2)
  await friend.drop(room)
  assert.equal((await host.next('lobby')).reserved, 1)
  for (const token of ['not-a-ticket', null, host.token]) replacement.send('leave', { token })
  host.send('leave', { token: friend.token })
  await Promise.all([host.flush(), replacement.flush()])
  assert.equal(room.members.size, 1)
  assert.equal(room.away.size, 1)
  replacement.send('leave', { token: friend.token })
  replacement.send('leave', { token: friend.token })
  replacement.send('join', { name: 'Jay', code: room.code })
  const freed = await host.next('lobby')
  assert.equal(freed.reserved, 0)
  assert.equal(freed.players.length, 1)
  const admitted = await replacement.next('lobby')
  assert.deepEqual(admitted, await host.next('lobby'))
  assert.equal(admitted.players.length, 2)
  host.send('start')
  const { race } = await host.next('grid')
  assert.equal(race.cars.filter(c => c.name === 'Jay').length, 1)
  assert.equal(race.cars.some(c => c.id === friend.id), false)
  const late = await client()
  late.send('resume', { token: friend.token })
  assert.match((await late.next('error')).message, /unavailable/)
})

test('abandoning a last reserved seat removes its empty lobby', limit, async t => {
  const { rooms, client } = await setup(t)
  const owner = await client()
  owner.send('create')
  const { code } = await owner.next('lobby')
  await owner.drop(rooms.get(code))
  const next = await client()
  next.send('leave', { token: owner.token })
  await next.flush()
  assert.equal(rooms.size, 0)
})

test('a delayed analog burst discards expired controls but retains the live message limit', limit, async t => {
  const { host, friend, room } = await pair(t)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  room.ticks = 0
  await delay(1600)
  assert.equal(room.phase, 'racing')
  for (let i = 0; i < 145; i++) friend.send('input', { ticks: -120, use: true, brake: true })
  friend.send('input', { ticks: room.ticks, gas: true })
  await friend.flush()
  const input = room.inputs[friend.id]
  assert.ok(input.gas && !input.brake && !input.use)
  assert.equal(room.members.size, 2)
  const closed = once(friend.ws, 'close')
  for (let i = 0; i < 121; i++) friend.send('input', { ticks: room.ticks, steer: 0.5 })
  assert.equal((await closed)[0], 1008)
})

test('rematches rotate human lanes without changing host, identities or AI grid slots', limit, async t => {
  const { host, friend, room, client } = await pair(t)
  const drivers = [host, friend]
  for (let i = 2; i < 4; i++) {
    const extra = await client()
    extra.send('join', { code: room.code, name: 'Driver ' + i })
    drivers.push(extra)
    for (const p of drivers) await p.next('lobby')
  }
  const slots = new Map(drivers.map(p => [p.id, new Set()]))
  let initialBots
  for (let round = 0; round < drivers.length; round++) {
    host.send('start')
    const grids = await Promise.all(drivers.map(p => p.next('grid')))
    for (const grid of grids) assert.deepEqual(grid, grids[0])
    const { cars } = grids[0].race
    const bots = cars.filter(c => c.bot)
    initialBots ??= bots
    assert.deepEqual(bots, initialBots)
    for (const player of drivers) {
      const car = cars.find(c => c.id === player.id)
      slots.get(player.id).add(car.s + '/' + car.x)
    }
    room.ticks = 0
    room.deadline = 0
    for (const p of drivers) await p.next('results')
    host.send('again')
    for (const p of drivers) assert.equal((await p.next('lobby')).players[0].id, host.id)
  }
  for (const entries of slots.values()) assert.equal(entries.size, drivers.length)
  friend.send('leave')
  await host.next('lobby')
  host.send('start')
  const { race } = await host.next('grid')
  assert.equal(race.cars[0].id, host.id)
  assert.equal(race.cars[0].x, 0)
})

test('a reserved driver rotates into the correct lane and retakes the same moving car', limit, async t => {
  const { host, friend, room, restore } = await pair(t)
  host.send('start')
  const { race: first } = await host.next('grid')
  await friend.next('grid')
  room.ticks = 0
  room.deadline = 0
  await host.next('results')
  await friend.next('results')
  await friend.drop(room)
  await host.next('host')
  host.send('again')
  await host.next('lobby')
  host.send('start')
  const { race } = await host.next('grid')
  const standIn = race.cars.find(c => c.id === friend.id)
  assert.equal(standIn.bot, true)
  assert.equal(standIn.x, first.cars.find(c => c.id === host.id).x)
  assert.equal(standIn.decal, 'sun')
  assert.equal(standIn.power, 'pursuit')
  const driver = room.race.cars.find(c => c.id === friend.id)
  driver.stats.passes = 3
  room.ticks = 0
  while (!driver.intent || driver.v <= 0) await delay(10)
  const back = await restore(friend, host.id)
  const restored = (await back.next('grid')).race.cars.find(c => c.id === friend.id)
  assert.ok(restored.v > 0)
  assert.equal(restored.bot, false)
  assert.equal(restored.decal, 'sun')
  for (const key of ['accent', 'rims', 'wheelStyle', 'livery']) {
    const selected = first.cars.find(c => c.id === friend.id)[key]
    assert.equal(standIn[key], selected)
    assert.equal(restored[key], selected)
  }
  assert.equal(restored.stats.passes, 3)
  back.send('input', { brake: true })
  while (!driver.braking) await delay(10)
  assert.equal(driver.intent, null)
  assert.equal(room.race.cars.find(c => c.id === host.id).braking, false)
})

test(
  'only a valid Shiftgate press can move racers and compact clients see the warning and exchange',
  limit,
  async t => {
    const { readFrame, WIRE_VERSION } = await import('../shared/snapshot.js')
    const { client, rooms } = await setup(t)
    const host = await client(),
      guest = await client()
    host.send('create', { name: 'Flux', power: 'swap' })
    const { code } = await host.next('lobby')
    guest.send('join', { code, name: 'Arno', power: 'flow', wire: WIRE_VERSION })
    await guest.next('lobby')
    await host.next('lobby')
    host.send('start')
    await guest.next('grid')
    await host.next('grid')
    const room = rooms.get(code)
    room.ticks = 0
    const [a, b] = room.race.cars
    room.race.cars.length = 2
    for (const [i, car] of room.race.cars.entries()) Object.assign(car, { s: 12 + 18 * i, x: 0, v: 50 })
    await host.next('frame')
    host.send('input', { swap: 1, gate: 99, target: 'spoof', s: 500 })
    await host.flush()
    assert.equal(a.gate, 0)
    assert.ok(a.s < b.s)
    host.send('input', { swap: true, target: 'spoof', s: 500 })
    host.send('input', { swap: false })
    let warned = false,
      crossed = false
    for (let i = 0; i < 35 && !crossed; i++) {
      const frame = readFrame(await guest.next('frame'))
      const [from, to] = frame.cars
      if (from.gate === 2 && from.powerTimer > 0 && from.s < to.s) warned = true
      if (frame.events.find(e => e.type === 'gateCross' && e.car === host.id && e.target === guest.id)) {
        crossed = true
        assert.ok(from.s > to.s && from.s < 180)
        assert.ok(from.gateGuard > 0 && to.gateGuard > 0)
      }
    }
    assert.ok(warned && crossed)
  }
)

// Stage the last straight just before a snapshot tick.
function finalStraight(room, distances) {
  room.ticks = 232 * 60 - 1
  room.race.time = room.ticks / 60
  for (const [i, distance] of distances.entries()) {
    const car = room.race.cars[i]
    Object.assign(car, { s: LENGTH * LAPS - distance, v: 51, x: i * 6 - 3, route: 0 })
    car.stats.laps = Array(LAPS - 1).fill(46)
  }
}

function receipt(room, car) {
  const { id, rank, finish, stats } = car
  return {
    type: 'receipt',
    race: room.race.id,
    track: room.race.track,
    driver: { id, rank, finish, stats, assisted: car.assisted === true }
  }
}

test('an early finisher receives one private receipt before the first finish frame', limit, async t => {
  const { host, friend, room, restore } = await pair(t, true)
  host.send('start')
  const grid = await host.next('grid')
  assert.deepEqual(await friend.next('grid'), grid)
  const [winner] = room.race.cars
  winner.stats.passes = 5
  finalStraight(room, [0.12, 350])
  let packet
  do {
    packet = await host.next()
  } while (packet.type === 'frame' && !packet.cars[0].finish)
  assert.deepEqual(packet, receipt(room, winner))
  assert.equal(packet.driver.assisted, false)
  assert.equal(packet.driver.stats.laps.length, LAPS)
  const flag = await winningFrame(host)
  assert.equal(flag.cars[0].finish, packet.driver.finish)
  assert.equal('stats' in flag.cars[0], false)
  assert.deepEqual(await winningFrame(friend), flag)
  // A disconnected spectator never becomes an assisted finisher. A return
  // to a new socket replays the frozen counters before the current grid.
  await host.drop(room)
  await friend.next('host')
  winner.stats.passes++
  const back = await restore(host, friend.id)
  assert.deepEqual(await back.next(), packet)
  assert.equal((await back.next('grid')).race.cars[0].assisted, undefined)
  room.deadline = 0
  const results = await friend.next('results')
  assert.deepEqual(await back.next('results'), results)
  assert.equal(results.cars[0].assisted, undefined)
  back.send('leave')
  await back.flush()
  assert.equal(room.receipts.size, 0)
})

test('same-tick finishes respect the order at the line and keep each receipt private', limit, async t => {
  const { host, friend, room } = await pair(t, true, true)
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  const [a, b] = room.race.cars
  // The friend crosses first, even though the host is integrated first.
  finalStraight(room, [0.55, 0.05])
  const [first, second] = await Promise.all([friend.next('receipt'), host.next('receipt')])
  assert.deepEqual(first, receipt(room, b))
  assert.deepEqual(second, receipt(room, a))
  assert.equal(first.driver.rank, 1)
  assert.equal(second.driver.rank, 2)
  assert.ok(first.driver.finish < second.driver.finish)
  assert.deepEqual(await host.next('results'), await friend.next('results'))
  host.send('again')
  await host.next('lobby')
  await friend.next('lobby')
  host.send('start')
  await host.next('grid')
  await friend.next('grid')
  // An exact tie uses the official rank entering the line.
  const [front, rear] = room.race.cars
  finalStraight(room, [0, 0])
  front.rank = 2
  rear.rank = 1
  const tiedHost = await host.next('receipt')
  const tiedGuest = await friend.next('receipt')
  assert.equal(tiedHost.driver.finish, tiedGuest.driver.finish)
  assert.equal(tiedGuest.driver.rank, 1)
  assert.equal(tiedHost.driver.rank, 2)
  assert.notEqual(tiedHost.race, second.race)
  assert.deepEqual(await host.next('results'), await friend.next('results'))
})

test(
  'quick-race DNF receipts use final rank and strict opt-in even on a half-open takeover',
  limit,
  async t => {
    const { client, restore, rooms } = await setup(t)
    const a = await client(),
      b = await client()
    const { WIRE_VERSION } = await import('../shared/snapshot.js')
    a.send('quick', { receipts: true, wire: WIRE_VERSION })
    const { code } = await a.next('lobby')
    const room = rooms.get(code)
    const receiver = [...room.members].find(peer => peer.id === a.id)
    // The snapshot queue is full. Results and receipts must still go through.
    Object.defineProperty(receiver, 'bufferedAmount', { get: () => 32 * 1024 })
    b.send('quick', { receipts: 'true' })
    assert.deepEqual(await a.next('lobby'), await b.next('lobby'))
    a.send('start')
    await a.next('grid')
    await b.next('grid')
    room.ticks = 0
    room.deadline = 0
    const packet = await a.next('receipt')
    const results = await a.next('results')
    assert.deepEqual(packet, receipt(room, room.race.cars[0]))
    assert.equal(packet.driver.finish, null)
    assert.equal(packet.driver.rank, results.cars[0].rank)
    assert.deepEqual(await b.next('results'), results)
    const switched = await restore(a)
    assert.deepEqual(await switched.next(), packet)
    await switched.next('grid')
    assert.deepEqual(await switched.next(), results)
  }
)

test(
  'a reserved finish survives the next lobby and grid with the original track and assisted flag',
  limit,
  async t => {
    const { host, friend, room, restore } = await pair(t, false, true)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    await friend.drop(room)
    await host.next('host')
    const [leader, guest] = room.race.cars
    finalStraight(room, [0.1, 0.3])
    const results = await host.next('results')
    assert.equal(results.cars[0].assisted, undefined)
    assert.equal(results.cars[1].assisted, true)
    assert.equal(results.cars[1].bot, false)
    const official = receipt(room, guest)
    assert.ok(leader.finish)
    host.send('again')
    assert.equal((await host.next('lobby')).reserved, 1)
    const back = await restore(friend, host.id)
    assert.deepEqual(await back.next(), official)
    const list = await back.next('lobby')
    assert.deepEqual(await host.next('lobby'), list)
    assert.ok(!JSON.stringify(list).includes('receipt'))
    await back.drop(room)
    await host.next('lobby')
    host.send('track', { track: 'nami' })
    await host.next('lobby')
    host.send('start')
    const grid = await host.next('grid')
    assert.equal(grid.race.track, 'nami')
    assert.notEqual(grid.race.id, official.race)
    const returned = await restore(back, host.id)
    assert.deepEqual(await returned.next(), official)
    const replay = await returned.next('grid')
    assert.equal(replay.race.id, grid.race.id)
    assert.equal(replay.race.cars[1].bot, false)
    assert.equal(replay.race.cars[1].assisted, undefined)
    room.ticks = 0
    room.deadline = 0
    const next = await returned.next('receipt')
    assert.equal(next.race, grid.race.id)
    assert.equal(next.driver.assisted, false)
    assert.equal(next.driver.finish, null)
    assert.deepEqual(await host.next('results'), await returned.next('results'))
    await returned.drop(room)
    await host.next('host')
    room.away.get(friend.id).expires = 0
    while (room.away.size) await delay(10)
    assert.equal(room.receipts.size, 0)
  }
)

test(
  'an active substitute marks a restored grid and the final receipt, never a live frame',
  limit,
  async t => {
    const { host, friend, room, restore } = await pair(t, true, true)
    host.send('start')
    await host.next('grid')
    await friend.next('grid')
    await friend.drop(room)
    await host.next('host')
    room.ticks = 0
    let frame
    do {
      frame = await host.next('frame')
    } while (frame.ticks < 3)
    assert.equal(frame.cars[1].bot, true)
    assert.equal('assisted' in frame.cars[1], false)
    const back = await restore(friend, host.id)
    const grid = await back.next()
    assert.equal(grid.type, 'grid')
    assert.equal(grid.race.cars[1].assisted, true)
    assert.equal(grid.race.cars[1].bot, false)
    assert.equal('assisted' in (await back.next('frame')).cars[1], false)
    finalStraight(room, [0.1, 0.2])
    const mine = await back.next('receipt')
    assert.equal(mine.driver.assisted, true)
    assert.equal((await host.next('receipt')).driver.assisted, false)
    const results = await back.next('results')
    assert.equal(results.cars[1].assisted, true)
    assert.deepEqual(await host.next('results'), results)
  }
)

test('a handoff retires only earlier admissions across leave, retry and a lost new lobby', limit, async t => {
  const { rooms, client } = await setup(t)
  const host = await client()
  host.send('create', { entry: 1 })
  const { code } = await host.next('lobby')
  const room = rooms.get(code)
  const fresh = await client()
  const retire = old => fresh.send('leave', { token: old.token, before: 3 })
  // A half-open socket may have delivered neither, just Back, or both writes.
  for (const delivered of [0, 1, 2]) {
    const old = await client()
    old.send('join', { code, entry: 1 })
    await old.next('lobby')
    if (delivered >= 1) old.send('leave')
    if (delivered === 2) old.send('join', { code, entry: 3 })
    await old.flush()
    retire(old)
    await fresh.flush()
    assert.equal(room.members.size, delivered === 2 ? 2 : 1)
    assert.equal(room.away.size, 0)
    if (delivered === 2) {
      await old.drop(room)
      retire(old)
      await fresh.flush()
      assert.equal(room.away.size, 1)
      fresh.send('resume', { token: old.token })
      assert.equal((await fresh.next('restored')).id, old.id)
      assert.equal((await fresh.next('lobby')).players[1].entry, 3)
    } else {
      // Neither old socket can deliver a buffered duplicate join later.
      if (old.ws.readyState !== WebSocket.CLOSED) await once(old.ws, 'close')
    }
  }
})

test('only the private host can change bot fill between heats', limit, async t => {
  const { host, friend, room } = await pair(t)
  assert.equal(room.fillBots, true)
  friend.send('fillBots', { enabled: false })
  await friend.flush()
  host.send('fillBots', { enabled: 'false' })
  await host.flush()
  assert.equal(room.fillBots, true)
  host.send('fillBots', { enabled: false })
  for (const driver of [host, friend]) assert.equal((await driver.next('lobby')).fillBots, false)
  host.send('start')
  for (const driver of [host, friend]) {
    const { race } = await driver.next('grid')
    assert.deepEqual(
      race.cars.map(c => c.id),
      [host.id, friend.id]
    )
    assert.deepEqual(
      race.cars.map(c => c.rank),
      [1, 2]
    )
    assert.ok(race.cars.every(c => !c.bot))
  }
  host.send('fillBots', { enabled: true })
  await host.flush()
  assert.equal(room.fillBots, false)
  room.ticks = 0
  room.deadline = 0
  for (const driver of [host, friend]) assert.equal((await driver.next('results')).cars.length, 2)
  host.send('again')
  for (const driver of [host, friend]) assert.equal((await driver.next('lobby')).fillBots, false)
  host.send('fillBots', { enabled: true })
  assert.equal((await host.next('lobby')).fillBots, true)
  host.send('start')
  assert.equal((await host.next('grid')).race.cars.filter(c => c.bot).length, 6)
})

test('only the private host can set each bot level, and the choices last for rematches', limit, async t => {
  const { host, friend, room } = await pair(t)
  const levels = Array(GRID).fill('sport')
  assert.deepEqual(room.botLevels, levels)
  friend.send('botLevel', { slot: 3, level: 'legend' })
  await friend.flush()
  for (const bad of [{ slot: 0, level: 'pro' }, { slot: 8, level: 'pro' }, { slot: '3', level: 'pro' }, { slot: 3, level: 'toString' }, { slot: 3 }])
    host.send('botLevel', bad)
  await host.flush()
  assert.deepEqual(room.botLevels, levels)
  for (const [slot, level] of [[3, 'legend'], [6, 'tour']]) {
    levels[slot] = level
    host.send('botLevel', { slot, level })
    for (const driver of [host, friend]) assert.deepEqual((await driver.next('lobby')).botLevels, levels)
  }
  host.send('start')
  for (const driver of [host, friend]) {
    const { race } = await driver.next('grid')
    assert.deepEqual(race.cars.map(c => c.level), [null, null, ...levels.slice(2)])
  }
  host.send('botLevel', { slot: 4, level: 'pro' })
  await host.flush()
  room.ticks = 0
  room.deadline = 0
  for (const driver of [host, friend]) await driver.next('results')
  host.send('again')
  for (const driver of [host, friend]) assert.deepEqual((await driver.next('lobby')).botLevels, levels)
})

test('everyone in the lobby sees every ping, as measured by the server', limit, async t => {
  const { rooms, client } = await setup(t, { heartbeatMs: 60 })
  const host = await client(), friend = await client({ autoPong: false }), older = await client()
  friend.ws.on('ping', data => setTimeout(() => friend.ws.pong(data), 45))
  host.send('create', { pings: true })
  const { code } = await host.next('lobby')
  friend.send('join', { code, pings: true })
  await friend.next('lobby')
  const find = async (from, ready) => {
    for (;;) {
      const packet = await from.next()
      if (packet.type === 'pings' && ready(packet.pings)) return packet.pings
    }
  }
  for (const viewer of [host, friend]) {
    const pings = await find(viewer, p => p[host.id] && p[friend.id] >= 40)
    assert.deepEqual(Object.keys(pings).sort(), [host.id, friend.id].sort())
    assert.ok(pings[host.id] < pings[friend.id])
  }
  // A made-up reply cannot improve a reading. Older pages get no new packets.
  friend.ws.pong(String(performance.now()))
  await delay(20)
  assert.ok([...rooms.get(code).members][1].lag >= 40)
  older.send('join', { code })
  await older.next('lobby')
  host.send('fillBots', { enabled: false })
  await older.next('lobby')
  await friend.drop(rooms.get(code))
  const back = await client()
  back.send('resume', { token: friend.token })
  assert.ok((await find(back, p => p[friend.id]))[friend.id] < 40)
})

test('quick rematches keep the group, leave matchmaking and wait for the host to pick a circuit', limit, async t => {
  const { client, rooms } = await setup(t)
  const a = await client(), b = await client(), outsider = await client()
  a.send('quick')
  const { code } = await a.next('lobby')
  b.send('quick')
  const joined = await b.next('lobby')
  await a.next('lobby')
  a.send('start')
  await a.next('grid')
  await b.next('grid')
  const room = rooms.get(code)
  room.ticks = 0
  room.deadline = 0
  await a.next('results')
  await b.next('results')
  a.send('again')
  const lobby = await a.next('lobby')
  assert.deepEqual(lobby, await b.next('lobby'))
  assert.deepEqual(lobby.players, joined.players)
  assert.equal(lobby.code, code)
  assert.equal(lobby.quick, false)
  assert.equal(lobby.rematch, true)
  assert.equal(lobby.wait, null)
  outsider.send('quick')
  assert.notEqual((await outsider.next('lobby')).code, code)
  b.send('track', { track: 'spire' })
  await b.flush()
  assert.equal(room.track, 'lido')
  a.send('track', { track: 'vale' })
  assert.equal((await a.next('lobby')).track, 'vale')
  assert.equal((await b.next('lobby')).track, 'vale')
  a.send('fillBots', { enabled: false })
  await a.next('lobby')
  await b.next('lobby')
  a.send('start')
  const grid = await a.next('grid')
  assert.deepEqual(await b.next('grid'), grid)
  assert.equal(grid.race.track, 'vale')
  assert.equal(grid.race.cars.length, 2)
})

test('quick race always fills vacant seats', limit, async t => {
  const { client } = await setup(t)
  const host = await client()
  host.send('quick')
  assert.equal((await host.next('lobby')).fillBots, true)
  host.send('fillBots', { enabled: false })
  host.send('start')
  assert.equal((await host.next('grid')).race.cars.length, GRID)
})

test('garage edits keep both seats and are locked when the heat starts', limit, async t => {
  const { host, friend, room } = await pair(t)
  const build = { model: 'estate', power: 'swap', chassis: 'six', color: '#ffeedd', aero: 'wing' }
  friend.send('build', { ...build, id: host.id, entry: 99, name: 'Fake', track: 'nami' })
  const lobby = await host.next('lobby')
  assert.deepEqual(lobby, await friend.next('lobby'))
  assert.equal(lobby.code, room.code)
  assert.equal(lobby.track, 'lido')
  assert.deepEqual(lobby.players.map(p => p.id), [host.id, friend.id])
  assert.equal(lobby.players[1].name, 'Jay')
  assert.equal(lobby.players[1].entry, undefined)
  for (const [key, value] of Object.entries(build)) assert.equal(lobby.players[1][key], value)
  host.send('build', { model: 'flow', chassis: 'bogus' })
  const updated = await friend.next('lobby')
  assert.deepEqual(updated, await host.next('lobby'))
  assert.equal(updated.players[0].chassis, 'street')
  host.send('start')
  const grid = await friend.next('grid')
  const guest = grid.race.cars.find(c => c.id === friend.id)
  for (const [key, value] of Object.entries(build)) assert.equal(guest[key], value)
  friend.send('build', { model: 'pack' })
  await friend.flush()
  assert.equal([...room.members][1].player.model, 'estate')
})

test('custom lift fan, wing, wrap and single-seater reach the other drivers intact', limit, async t => {
  const { client } = await setup(t)
  const host = await client()
  const friend = await client()
  const kit = {
    chassis: 'hover', model: 'prototype', aero: 'split', livery: 'orbit', decal: 'twentyfour',
    wheelStyle: 'prism', color: '#381077', accent: '#31e3ff', rims: '#ea9bfb'
  }
  host.send('create', { name: 'Lina', ...kit })
  const { code } = await host.next('lobby')
  const groupA = { model: 'touring', chassis: 'circuit', aero: 'rally', livery: 'groupa', decal: 'panel' }
  friend.send('join', { code, name: 'Ruth', ...groupA })
  await friend.next('lobby')
  await host.next('lobby')
  const third = await client()
  const formula = { model: 'drag', chassis: 'formula', aero: 'sport', livery: 'apex', decal: 'roundel' }
  third.send('join', { code, name: 'Mira', ...formula })
  const lobby = await friend.next('lobby')
  await host.next('lobby')
  host.send('start')
  const grid = await friend.next('grid')
  for (const [field, value] of Object.entries(formula)) {
    assert.equal(lobby.players[2][field], value, 'formula lobby ' + field)
    assert.equal(grid.race.cars[2][field], value, 'formula grid ' + field)
  }
  for (const [field, value] of Object.entries(groupA)) {
    assert.equal(lobby.players[1][field], value, 'visitor lobby ' + field)
    assert.equal(grid.race.cars[1][field], value, 'visitor grid ' + field)
  }
  for (const [field, value] of Object.entries(kit)) {
    assert.equal(lobby.players[0][field], value, 'lobby ' + field)
    assert.equal(grid.race.cars[0][field], value, 'grid ' + field)
  }
})
