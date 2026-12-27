import { randomInt, randomUUID } from 'node:crypto'
import { CHASSIS, AERO, FINISH, LIVERY } from '../shared/styles.js'
import { WebSocketServer } from 'ws'
import { DT, GRID, COLORS, POWERS, createRace, stepRace } from '../shared/sim.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const code = () => Array.from({length: 5}, () => alphabet[randomInt(alphabet.length)]).join('')
const send = (ws, packet) => {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(packet))
}
const fail = (ws, message) => send(ws, {type:'error', message})

function profile(ws, data) {
  const pick = (v,options) => typeof v === "string" && Object.hasOwn(options,v) ? v : Object.keys(options)[0]
  const name = (typeof data.name === 'string' ? data.name : '').replace(/[^\p{L}\p{N}_ .-]/gu, '').trim().slice(0, 14)
  return {
    id: ws.id, name: name || 'Racer',
    power: typeof data.power === 'string' && Object.hasOwn(POWERS, data.power) ? data.power : 'pack',
    chassis:pick(data.chassis,CHASSIS), aero:pick(data.aero,AERO),
    finishStyle:pick(data.finishStyle,FINISH), livery:pick(data.livery,LIVERY),
    color: typeof data.color === 'string' && /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : COLORS[0]
  }
}

function broadcast(room, packet) {
  const json = JSON.stringify(packet)
  for (const ws of room.members) {
    if (ws.readyState !== ws.OPEN) continue
    if (packet.type === 'frame' && ws.bufferedAmount > 65536) continue
    ws.send(json)
  }
}

function lobby(room) {
  broadcast(room, {
    type:'lobby', code:room.code, quick:room.quick,
    players:[...room.members].map(ws => ws.player), wait:room.wait
  })
}

function start(room) {
  room.race = createRace([...room.members].map(ws => ws.player))
  room.ticks = -180
  room.inputs = {}
  room.phase = 'countdown'
  room.deadline = 140
  broadcast(room, {type:'grid', race:room.race})
}

// Static grid and pickup metadata are sent once at the start.
function frame(room) {
  const { race, ticks } = room
  const round = n => Math.round(n * 1000) / 1000
  return {
    type:'frame', ticks, time:race.time,
    cars: race.cars.map(c=>({
      s:round(c.s), x:round(c.x), v:round(c.v), vx:round(c.vx),
      yaw:round(c.yaw), yawRate:round(c.yawRate), lat:round(c.lat), long:round(c.long),
      steer:round(c.steer), boost:round(c.boost), bot:c.bot,
      boosting:c.boosting, drifting:c.drifting, braking:c.braking, drafting:c.drafting,
      active:c.active, item:c.item, shield:round(c.shield), hit:round(c.hit),
      turbo:round(c.turbo), driftTime:round(c.driftTime), rank:c.rank, finish:c.finish,
      vy:round(c.vy), onPad:c.onPad, railTime:round(c.railTime), lift:round(c.lift), tilt:round(c.tilt), air:round(c.air), muddy:c.muddy
    })),
    hidden:race.pickups.reduce((mask,p) => p.cooldown ? mask | (1<<p.id) : mask,0),
    projectiles:race.projectiles, events:race.events.filter(e => race.time - e.time < 0.3)
  }
}

function tick(room) {
  if (room.phase === 'lobby') {
    if (room.quick && --room.wait <= 0) start(room)
    return
  }
  if (room.phase === 'done') return
  room.ticks++
  if (room.ticks > 0) {
    room.phase = 'racing'
    stepRace(room.race, room.inputs)
    for (const input of Object.values(room.inputs)) input.use = false
    const {time,cars} = room.race
    if (cars.some(c => c.finish)) room.deadline = Math.min(room.deadline, time+15)
    if (time >= room.deadline || cars.every(c => c.finish || c.bot)) {
      room.phase = 'done'
      broadcast(room, {...frame(room), type:'results'})
      return
    }
  }
  if (room.ticks % 3 === 0) broadcast(room, frame(room))
}

export function connectRaces(server) {
  const rooms = new Map()
  const sockets = new WebSocketServer({noServer:true, maxPayload:1024})
  server.on('upgrade',(req, socket, head) => {
    if (req.url !== '/race') return
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws))
  })

  function leave(ws) {
    const room = ws.room
    if (!room) return
    ws.room = null
    room.members.delete(ws)
    if (!room.members.size) {
      rooms.delete(room.code)
      return
    }
    if (room.phase === 'lobby') lobby(room)
    else {
      const driver = room.race.cars.find(c => c.id === ws.id)
      if (driver) driver.bot = true
      delete room.inputs[ws.id]
      broadcast(room, {type:'host', id:[...room.members][0].id})
    }
  }

  function enter(ws, data) {
    let room
    if (data.type === 'join') {
      room = rooms.get(typeof data.code === 'string' ? data.code.toUpperCase() : '')
      if (!room) return fail(ws, 'Room not found. Check the code.')
      if (room.phase !== 'lobby') return fail(ws, 'This race has already started.')
      if (room.members.size >= GRID) return fail(ws, 'This grid is full.')
    } else {
      const quick = data.type === 'quick'
      if (quick) room = [...rooms.values()].find(r => r.quick && r.phase === 'lobby')
      if (!room) {
        let key = code()
        while (rooms.has(key)) key = code()
        room = {code:key, members:new Set(), quick, phase:'lobby', wait:quick ? 300 : null}
        rooms.set(key,room)
      }
    }
    ws.player = profile(ws,data)
    ws.room = room
    room.members.add(ws)
    lobby(room)
    if (room.quick && room.members.size === GRID) start(room)
  }
  sockets.on('connection', ws => {
    ws.id = randomUUID().slice(0, 12)
    ws.alive = true
    ws.on('pong', () => { ws.alive = true })
    ws.on('error', () => ws.terminate())
    ws.on('close',() => leave(ws))
    send(ws,{type:'hello', id:ws.id})
    let messages = 0, resetAt = 0
    ws.on('message', raw => {
      const now = performance.now()
      if (now >= resetAt) { messages = 0; resetAt = now+1000 }
      if (++messages > 120) return ws.close(1008)
      let data
      try { data = JSON.parse(raw) } catch { return }
      if (!data || typeof data.type !== 'string') return
      if (data.type === 'leave') return leave(ws)
      const room = ws.room
      if (!room) {
        if (['quick','create','join'].includes(data.type)) enter(ws,data)
        return
      }
      const host = room.members.values().next().value === ws
      if (data.type === 'start' && host && room.phase === 'lobby') start(room)
      if (data.type === 'again' && host && room.phase === 'done') {
        room.phase = 'lobby'
        room.wait = room.quick ? 300 : null
        lobby(room)
      }
      if (data.type === 'input' && ['countdown','racing'].includes(room.phase)) {
        room.inputs[ws.id] = {
          steer: Math.max(-1,Math.min(1,Number.isFinite(data.steer) ? data.steer : 0)),
          gas:!!data.gas, boost:!!data.boost, drift:!!data.drift, brake:!!data.brake,
          use:!!(data.use || room.inputs[ws.id]?.use)
        }
      }
    })
  })
  let next = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    next = Math.max(next, now - 150)
    while (next <= now) {
      for (const room of rooms.values()) tick(room)
      next += DT*1000
    }
  }, 8)
  const keepalive = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) ws.terminate()
      else { ws.alive = false; ws.ping() }
    }
  },15000)
  server.on('close', () => {
    clearInterval(timer)
    clearInterval(keepalive)
    sockets.close()
  })
  return rooms
}
