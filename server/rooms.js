import { cooldownMask } from '../shared/cooldowns.js'
import { randomInt, randomUUID } from 'node:crypto'
import { CHASSIS, AERO, FINISH, LIVERY, DECAL, wheelOptions } from '../shared/styles.js'
import { WebSocketServer } from 'ws'
import { modelFor, powerFor } from '../shared/powers.js'
import { isLevel } from '../shared/rivals.js'
import { DT, GRID, COLORS, createRace, stepRace } from '../shared/sim.js'
import { WIRE_VERSION, compactFrame } from '../shared/snapshot.js'
import { lapsFor, RACE_LIMIT } from '../shared/tuning.js'
import { trackFor } from '../shared/track.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const RESUME_MS = 12000
// Slow devices can take this long to draw a new circuit for the first time.
const LOAD_MS = 30000
const INPUT_MS = 1500
const MESSAGE_LIMIT = 120
const MAX_STALE_BURST = (INPUT_MS / 1000) * MESSAGE_LIMIT
const SNAPSHOT_BACKLOG = 16 * 1024
const FINISH_GRACE = 60
const PARKED_GRACE = 15
const STOPPED_AFTER = 12
const code = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('')
const hostOf = room => room.members.values().next().value
const seats = room => room.members.size + room.away.size
const send = (ws, packet) => {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(packet))
}
const fail = (ws, message) => send(ws, { type: 'error', message, entry: ws.entry })

function driverName(value) {
  if (typeof value !== 'string') return ''
  const clean = value.replace(/[^\p{L}\p{N}_ .-]/gu, '').trim()
  return Array.from(clean).slice(0, 14).join('').trim()
}

function profile(ws, data) {
  const pick = (v, options) =>
    typeof v === 'string' && Object.hasOwn(options, v) ? v : Object.keys(options)[0]
  return {
    id: ws.id,
    entry: ws.entry,
    name: driverName(data.name) || 'Racer',
    model: modelFor(data),
    power: powerFor(data),
    chassis: pick(data.chassis, CHASSIS),
    aero: pick(data.aero, AERO),
    finishStyle: pick(data.finishStyle, FINISH),
    livery: pick(data.livery, LIVERY),
    decal: pick(data.decal, DECAL),
    ...wheelOptions(data),
    color: typeof data.color === 'string' && /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : COLORS[0]
  }
}

const textFrame = { binary: false }
function encode(packet, shared) {
  const text = JSON.stringify(packet)
  return shared ? Buffer.from(text) : text
}
function broadcast(room, packet) {
  let json, compact
  const snapshot = packet.type === 'frame'
  // ws encodes a string for every recipient. Share the immutable UTF-8
  // bytes in a busy room, keeping the text opcode expected by browsers.
  const shared = snapshot && room.members.size >= 3
  for (const ws of room.members) {
    if (ws.readyState !== ws.OPEN) continue
    // A state snapshot supersedes older ones. Keep critical transitions,
    // including the final result, on the reliable path even under pressure.
    if (snapshot && ws.bufferedAmount > SNAPSHOT_BACKLOG) continue
    if (snapshot && ws.wire === WIRE_VERSION) {
      compact ??= encode(compactFrame(packet), shared)
      ws.send(compact, textFrame)
    } else {
      json ??= encode(packet, shared)
      ws.send(json, textFrame)
    }
  }
}

function lobby(room) {
  broadcast(room, {
    type: 'lobby',
    code: room.code,
    quick: room.quick,
    rematch: room.heats > 0,
    fillBots: room.fillBots,
    botLevels: room.botLevels,
    track: room.track,
    players: [...room.members].map(ws => ws.player),
    reserved: room.away.size,
    wait: room.wait
  })
  sharePings(room)
}

// Round trips measured by the server, from the socket's own ping replies. A
// busy page cannot inflate them and a client cannot invent them.
function sharePings(room) {
  if (room.phase !== 'lobby') return
  const pings = {}
  for (const ws of room.members) if (ws.lag != null) pings[ws.id] = Math.max(1, Math.round(ws.lag))
  for (const ws of room.members) if (ws.pings) send(ws, { type: 'pings', pings })
}

function gridPacket(room) {
  return { type: 'grid', race: room.race, waiting: room.awaiting.size, code: room.code, quick: room.quick }
}

function rotateGrid(room, players) {
  const ids = players.map(p => p.id)
  const order = room.gridOrder
  if (!order || order.length !== ids.length || ids.some(id => !order.includes(id))) {
    room.gridOrder = ids
    return
  }
  // Rotate only human starting positions. Keep the lobby, host and packet
  // order intact, including drivers whose seats are temporarily under AI.
  order.push(order.shift())
  const cars = room.race.cars
  const slots = cars.slice(0, ids.length).map(({ x, s, rank }) => ({ x, s, rank }))
  for (let i = 0; i < ids.length; i++) Object.assign(cars[i], slots[order.indexOf(ids[i])])
}

// Opt-in seats keep their latest official result through a reconnect, even
// when the host has already started another heat. Neither the public lobby
// nor the grid contains this cache. Snapshot the counters at the flag.
function scoreSeat(room, car) {
  const { race, receipts } = room
  const { id, rank, finish, stats } = car
  const previous = receipts.get(id)
  if (previous === undefined || previous?.race === race.id) return
  const packet = {
    type: 'receipt',
    race: race.id,
    track: race.track,
    driver: { id, rank, finish, stats: structuredClone(stats), assisted: car.assisted === true }
  }
  receipts.set(id, packet)
  for (const member of room.members) {
    if (member.id === id) return send(member, packet)
  }
}

function substitute(room, car) {
  car.bot = true
  if (!car.assisted) room.substitutes.add(car)
}

function start(room) {
  const players = [...room.members].map(ws => ws.player)
  // A rematch can start while a driver is reconnecting.
  for (const seat of room.away.values()) players.push(seat.player)
  room.race = createRace(players, room.track, 'sport', room.heats++, room.fillBots, room.botLevels)
  rotateGrid(room, players)
  room.race.id = randomUUID()
  room.substitutes = new Set()
  for (const car of room.race.cars) if (room.away.has(car.id)) substitute(room, car)
  room.ticks = -180
  room.inputs = {}
  // Opt-in clients acknowledge their first displayed grid before anyone
  // starts. A sleeping tab cannot stall the countdown indefinitely.
  room.awaiting = new Set([...room.members].filter(ws => ws.gridAck).map(ws => ws.id))
  room.phase = room.awaiting.size ? 'loading' : 'countdown'
  room.loadUntil = performance.now() + LOAD_MS
  room.deadline = RACE_LIMIT
  room.lastMoving = null
  broadcast(room, gridPacket(room))
}

function joinLobby(room) {
  lobby(room)
  if (room.quick && room.members.size === GRID) start(room)
}

// Static grid and pickup metadata are sent once at the start.
export function frame(room) {
  const { race, ticks } = room
  const round = n => Math.round(n * 1000) / 1000
  const done = room.phase === 'done'
  return {
    type: done ? 'results' : 'frame',
    ticks,
    time: race.time,
    remaining: done ? 0 : Math.max(0, round(room.deadline - race.time)),
    cars: race.cars.map(c => ({
      s: round(c.s),
      route: c.route,
      scrape: round(c.scrape),
      grind: c.grind,
      rough: c.rough,
      crash: round(c.crash),
      tireS: c.tireS ?? null,
      immunity: round(c.immunity),
      phase: round(c.phase),
      oil: round(c.oil),
      meter: round(c.meter),
      powerTimer: round(c.powerTimer),
      powerCooldown: round(c.powerCooldown),
      rampFlight: c.rampFlight,
      hopFlight: c.hopFlight,
      manualBurn: c.manualBurn,
      boostHeld: c.boostHeld,
      lifting: c.lifting,
      stats: done ? c.stats : undefined,
      assisted: done ? c.assisted : undefined,
      x: round(c.x),
      v: round(c.v),
      vx: round(c.vx),
      yaw: round(c.yaw),
      yawRate: round(c.yawRate),
      lat: round(c.lat),
      long: round(c.long),
      steer: round(c.steer),
      boost: round(c.boost),
      bot: c.bot,
      boosting: c.boosting,
      drifting: c.drifting,
      autoDrift: c.autoDrift,
      braking: c.braking,
      drafting: c.drafting,
      wake: round(c.wake),
      gate: c.gate,
      gateGuard: round(c.gateGuard),
      understeer: round(c.understeer),
      brakeLoad: round(c.brakeLoad),
      active: c.active,
      item: c.item,
      shield: round(c.shield),
      hit: round(c.hit),
      turbo: round(c.turbo),
      driftTime: round(c.driftTime),
      rank: c.rank,
      finish: c.finish,
      vy: round(c.vy),
      onPad: c.onPad,
      padCharge: c.padCharge ?? 0,
      railTime: round(c.railTime),
      lift: round(c.lift),
      tilt: round(c.tilt),
      air: round(c.air),
      muddy: c.muddy
    })),
    cleared: cooldownMask(race.obstacles),
    hidden: cooldownMask(race.pickups),
    projectiles: race.projectiles,
    events: race.events.filter(e => race.time - e.time < 0.3)
  }
}

function tick(room, now) {
  if (room.phase === 'lobby') {
    if (room.quick && room.members.size && --room.wait <= 0) start(room)
    return
  }
  if (room.phase === 'done') return
  if (room.phase === 'loading') {
    if (room.awaiting.size && now < room.loadUntil) return
    room.awaiting.clear()
    room.phase = 'countdown'
    broadcast(room, frame(room))
  }
  room.ticks++
  for (const [id, input] of Object.entries(room.inputs)) {
    if (now >= input.expires) delete room.inputs[id]
  }
  if (room.ticks > 0) {
    room.phase = 'racing'
    // A handoff during loading or between ticks need not cost a record.
    // Mark only a stand-in about to drive its first live step.
    if (room.substitutes.size) {
      for (const car of room.substitutes) if (car.bot && car.finish == null) car.assisted = true
      room.substitutes.clear()
    }
    stepRace(room.race, room.inputs)
    for (const input of Object.values(room.inputs)) {
      input.use = false
      input.swap = false
    }
    const { time, cars } = room.race
    // Reserved seats keep racing while their temporary driver is in control.
    const racing = car => !car.finish && (!car.bot || room.away.has(car.id))
    const winner = cars.find(car => car.rank === 1)
    if (winner.finish) {
      // At most one minute from the flag for an active chaser in the
      // final lap and a half. A parked driver gets the short window.
      // Both windows count from the flag and can only get shorter.
      const near = (lapsFor(room.track) - 1.5) * trackFor(room.track).length
      room.lastMoving ??= new Float64Array(cars.length).fill(winner.finish)
      let grace = PARKED_GRACE
      // Update every car even if the first has already earned the full
      // window. A later finisher may be the last one still moving.
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i]
        // stepRace has resolved all same-tick finishes, including ties.
        if (car.finish != null && room.receipts.size) scoreSeat(room, car)
        if (!racing(car) || car.s < near) continue
        if (car.v >= 8) room.lastMoving[i] = time
        if (time - room.lastMoving[i] < STOPPED_AFTER) grace = FINISH_GRACE
      }
      room.deadline = Math.min(room.deadline, winner.finish + grace)
    }
    if (time >= room.deadline || !cars.some(racing)) {
      room.phase = 'done'
      for (const car of cars) {
        if (car.finish == null && room.receipts.size) scoreSeat(room, car)
        if (room.away.has(car.id)) car.bot = false
      }
      broadcast(room, frame(room))
      return
    }
  }
  if (room.members.size && room.ticks % 3 === 0) broadcast(room, frame(room))
}

function controls(room, id, data, now) {
  const previous = room.inputs[id]
  // The client echoes the last authoritative snapshot it has seen. The
  // initial grid has no tick, so unstamped controls still get a short lease.
  // TCP can deliver several seconds of obsolete commands at once after a stall.
  let age = 0
  if (data.ticks !== undefined) {
    if (!Number.isSafeInteger(data.ticks) || data.ticks < -180 || data.ticks > room.ticks) return
    if (previous?.ticks !== undefined && data.ticks < previous.ticks) return
    age = (room.ticks - data.ticks) * DT * 1000
    if (age >= INPUT_MS) return
  }
  room.inputs[id] = {
    expires: now + INPUT_MS - age,
    ticks: data.ticks,
    steer: Math.max(-1, Math.min(1, Number.isFinite(data.steer) ? data.steer : 0)),
    gas: data.gas === true,
    boost: data.boost === true,
    drift: data.drift === true,
    brake: data.brake === true,
    swap:
      room.phase === 'racing' && (data.swap === true || (previous?.expires > now && previous.swap === true)),
    use: data.use === true || (previous?.expires > now && previous.use === true)
  }
}

function probe(ws) {
  ws.probe = String(performance.now())
  ws.ping(ws.probe)
}

export function connectRaces(server, { heartbeatMs = 2500, onSocket } = {}) {
  const rooms = new Map()
  // Tokens stay on the private connection and never enter a race or lobby packet.
  const reservations = new Map()
  // Keep even idle sockets addressable until close. An old radio path can
  // still deliver a buffered Join after its replacement has retried it.
  const transports = new Map()
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/race') return
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws))
  })

  function leave(ws, disconnected = false) {
    const room = ws.room
    if (!room) return
    ws.room = null
    room.members.delete(ws)
    room.awaiting?.delete(ws.id)
    if (disconnected) {
      const seat = {
        room,
        player: ws.player,
        gridAck: ws.gridAck,
        pings: ws.pings,
        wire: ws.wire,
        expires: performance.now() + RESUME_MS
      }
      reservations.set(ws.token, seat)
      room.away.set(ws.id, seat)
    } else room.receipts.delete(ws.id)
    if (!seats(room)) {
      rooms.delete(room.code)
      return
    }
    if (room.phase === 'lobby') lobby(room)
    else {
      const driver = room.race.cars.find(c => c.id === ws.id)
      if (driver && driver.finish === null && room.phase !== 'done') substitute(room, driver)
      delete room.inputs[ws.id]
      if (room.members.size) broadcast(room, { type: 'host', id: hostOf(room).id })
    }
  }

  function release(token, seat) {
    reservations.delete(token)
    seat.room.away.delete(seat.player.id)
  }

  function retire(token, seat) {
    release(token, seat)
    const { room } = seat
    room.receipts.delete(seat.player.id)
    if (!seats(room)) rooms.delete(room.code)
    else if (room.phase === 'lobby') lobby(room)
  }

  function resume(ws, token, now) {
    const old = transports.get(token)
    const seat = old ?? reservations.get(token)
    if (!seat?.room || (!old && now >= seat.expires)) return fail(ws, 'Seat unavailable. Join a new race.')
    const { room, player } = seat
    if (old) {
      // A radio handoff can leave the old socket half-open. Swap its slot
      // in place so the host and grid order stay stable. Detach it before
      // closing so its delayed close event cannot reserve a duplicate seat.
      transports.delete(token)
      old.room = null
      room.members = new Set([...room.members].map(member => (member === old ? ws : member)))
      if (room.inputs) delete room.inputs[player.id]
      old.terminate()
    } else {
      release(token, seat)
      room.members.add(ws)
    }
    ws.id = player.id
    ws.player = player
    ws.gridAck = seat.gridAck
    ws.pings = seat.pings
    ws.entry = player.entry
    ws.wire = seat.wire
    ws.room = room
    send(ws, { type: 'restored', id: ws.id, host: hostOf(room).id, token: ws.token })
    const receipt = room.receipts.get(ws.id)
    if (receipt) send(ws, receipt)
    if (room.phase === 'lobby') return joinLobby(room)
    const driver = room.race.cars.find(c => c.id === ws.id)
    driver.bot = false
    send(ws, gridPacket(room))
    if (room.phase !== 'loading') {
      const snapshot = frame(room)
      send(ws, ws.wire === WIRE_VERSION ? compactFrame(snapshot) : snapshot)
    }
  }

  function enter(ws, data) {
    ws.entry = Number.isSafeInteger(data.entry) ? data.entry : undefined
    ws.wire = data.wire === WIRE_VERSION ? WIRE_VERSION : 0
    let room
    if (data.type === 'join') {
      room = rooms.get(typeof data.code === 'string' ? data.code.toUpperCase() : '')
      if (!room) return fail(ws, 'Room not found. Check the code.')
      if (room.phase !== 'lobby') return fail(ws, 'This race has already started.')
      if (seats(room) >= GRID) return fail(ws, 'This grid is full.')
    } else {
      const quick = data.type === 'quick'
      const track = trackFor(data.track).id
      if (data.track !== undefined && data.track !== track) return fail(ws, 'Unknown circuit.')
      if (quick)
        room = [...rooms.values()].find(
          r => r.quick && r.track === track && r.phase === 'lobby' && seats(r) < GRID
        )
      if (!room) {
        let key = code()
        while (rooms.has(key)) key = code()
        room = {
          code: key,
          members: new Set(),
          away: new Map(),
          receipts: new Map(),
          quick,
          fillBots: true,
          // One level per grid slot, so each rival keeps theirs as seats fill.
          botLevels: Array(GRID).fill('sport'),
          track,
          phase: 'lobby',
          heats: 0,
          wait: quick ? 300 : null
        }
        rooms.set(key, room)
      }
    }
    if (data.receipts === true) room.receipts.set(ws.id, null)
    ws.player = profile(ws, data)
    ws.gridAck = data.gridAck === true
    ws.pings = data.pings === true
    ws.room = room
    room.members.add(ws)
    joinLobby(room)
  }
  sockets.on('connection', ws => {
    onSocket?.(ws)
    ws.id = randomUUID().slice(0, 12)
    ws.token = randomUUID()
    transports.set(ws.token, ws)
    ws.unanswered = 0
    ws.on('pong', data => {
      ws.unanswered = 0
      // Only our own latest probe counts. Its payload is the time it left.
      if (!ws.probe || data.toString() !== ws.probe) return
      const lag = performance.now() - Number(ws.probe)
      ws.probe = null
      const first = ws.lag == null
      ws.lag = first ? lag : ws.lag + 0.5 * (lag - ws.lag)
      if (first && ws.room) sharePings(ws.room)
    })
    probe(ws)
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      transports.delete(ws.token)
      leave(ws, true)
    })
    send(ws, { type: 'hello', id: ws.id, token: ws.token, guardedLeave: true })
    let messages = 0,
      resetAt = 0,
      staleBudget = 0,
      lastMessage = performance.now()
    ws.on('message', (raw, binary) => {
      if (ws.readyState !== ws.OPEN) return
      const now = performance.now()
      const room = ws.room
      if (now >= resetAt) {
        // After an uplink stall TCP can deliver several seconds of old
        // steering in a single read. Discard only expired driving inputs
        // against a separate, bounded allowance after an observed gap.
        const idle = now - lastMessage
        staleBudget =
          room?.phase === 'racing' && idle >= INPUT_MS
            ? Math.min(MAX_STALE_BURST, Math.floor(((idle - 1000) * MESSAGE_LIMIT) / 1000))
            : 0
        messages = 0
        resetAt = now + 1000
      }
      lastMessage = now
      let data
      if (!binary) {
        try {
          data = JSON.parse(raw)
        } catch {}
      }
      if (
        staleBudget &&
        room?.phase === 'racing' &&
        data?.type === 'input' &&
        Number.isSafeInteger(data.ticks) &&
        data.ticks >= -180 &&
        (room.ticks - data.ticks) * DT * 1000 >= INPUT_MS
      ) {
        staleBudget--
        return
      }
      if (++messages > MESSAGE_LIMIT) return ws.close(1008)
      if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.type !== 'string') return
      if (data.type === 'ping' && Number.isFinite(data.at)) return send(ws, { type: 'pong', at: data.at })
      if (data.type === 'leave') {
        if (data.token === undefined) return leave(ws)
        if (room) return
        // Plain tickets release reservations only. A handoff may also retire
        // a half-open socket, but only before the requested admission. Its
        // first lobby might have been lost after the new join succeeded.
        const { token, before } = data
        if (before !== undefined) {
          if (!Number.isSafeInteger(before)) return
          const old = transports.get(token)
          if (old && old !== ws && (!old.room || old.entry < before)) {
            leave(old)
            old.terminate()
          }
        }
        const seat = reservations.get(token)
        if (seat && (before === undefined || seat.player.entry < before)) retire(token, seat)
        return
      }
      if (data.type === 'resume') {
        if (room) return fail(ws, 'Already in a room.')
        return resume(ws, data.token, now)
      }
      if (!room) {
        if (['quick', 'create', 'join'].includes(data.type)) enter(ws, data)
        return
      }
      const host = hostOf(room) === ws
      if (data.type === 'ready' && room.phase === 'loading' && room.race.id === data.race) {
        room.awaiting.delete(ws.id)
        return
      }
      if (data.type === 'fillBots' && host && !room.quick && room.phase === 'lobby') {
        if (typeof data.enabled !== 'boolean' || data.enabled === room.fillBots) return
        room.fillBots = data.enabled
        return lobby(room)
      }
      if (data.type === 'botLevel' && host && !room.quick && room.phase === 'lobby') {
        const { slot, level } = data
        // The host always holds the first slot.
        if (!Number.isInteger(slot) || slot < 1 || slot >= GRID || !isLevel(level)) return
        if (room.botLevels[slot] === level) return
        room.botLevels[slot] = level
        return lobby(room)
      }
      if (data.type === 'track' && host && !room.quick && room.phase === 'lobby') {
        if (trackFor(data.track).id !== data.track) return fail(ws, 'Unknown circuit.')
        if (data.track === room.track) return
        room.track = data.track
        return lobby(room)
      }
      if (data.type === 'build' && room.phase === 'lobby') {
        // Keep identity and seat ownership on this socket. Apply the same
        // vehicle validation as joining, including factory power defaults.
        const next = profile(ws, { ...data, name: ws.player.name })
        if (Object.keys(next).every(key => ws.player[key] === next[key])) return
        ws.player = next
        return lobby(room)
      }
      if (data.type === 'rename' && room.phase === 'lobby') {
        const name = driverName(data.name)
        if (!name) return fail(ws, 'Enter a driver name.')
        ws.player.name = name
        return lobby(room)
      }
      if (data.type === 'start' && host && room.phase === 'lobby') start(room)
      if (data.type === 'again' && host && room.phase === 'done') {
        room.phase = 'lobby'
        // Matchmaking promises new entrants a specific circuit. Keep the
        // returning group together while the host chooses the next one.
        room.quick = false
        room.wait = null
        room.race = null
        room.inputs = {}
        lobby(room)
      }
      if (data.type === 'input' && ['loading', 'countdown', 'racing'].includes(room.phase)) {
        controls(room, ws.id, data, now)
      }
    })
  })
  let next = performance.now()
  // Schedule each callback against the next 60 Hz deadline. Polling
  // every 8 ms added up to half a tick to the start of each step.
  let timer = setTimeout(advance, 8)
  function advance() {
    const now = performance.now()
    for (const [token, seat] of reservations) {
      if (now < seat.expires) continue
      retire(token, seat)
    }
    next = Math.max(next, now - 150)
    while (next <= now) {
      for (const room of rooms.values()) tick(room, now)
      next += DT * 1000
    }
    // Account for the cost of this step. After a long stall let sockets
    // deliver queued controls before processing the next batch of ticks.
    timer = setTimeout(advance, Math.max(1, Math.ceil(next - performance.now())))
  }
  const keepalive = setInterval(() => {
    for (const ws of sockets.clients) {
      // One stalled network or event-loop turn can delay a good client’s
      // reply. Require two unanswered probes before transferring a seat.
      if (ws.unanswered >= 2) ws.terminate()
      else {
        ws.unanswered++
        probe(ws)
      }
    }
    for (const room of rooms.values()) sharePings(room)
  }, heartbeatMs)
  server.on('close', () => {
    clearTimeout(timer)
    clearInterval(keepalive)
    sockets.close()
  })
  return rooms
}
