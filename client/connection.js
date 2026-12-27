import { readFrame, WIRE_VERSION } from '../shared/snapshot.js'
// A browser can look connected for minutes after switching networks.
// Probe all screens, including quiet lobbies, inside the seat reservation.
// Keep credentials in memory only. No resume tokens in URLs or storage.
export function raceConnection({ open, receive, offline, now = () => performance.now() }) {
  let socket = null,
    pending = false,
    joined = false,
    live = false,
    ready = false
  let last = 0,
    next = 0,
    delay = 300,
    probe = 0,
    roundTrip = 60,
    ticks
  let ticket,
    offered,
    freshId,
    id,
    entry = 0
  // Replacement may die after the server accepts it but before "restored"
  // reaches the browser. Either the original or the new token can be valid.
  const candidates = []
  let attempt = 0
  const remember = value => {
    if (value && !candidates.includes(value)) candidates.push(value)
    if (candidates.length > 5) candidates.splice(1, 1)
  }
  function drop() {
    const old = socket
    socket = null
    old?.close()
    const hadSession = ready
    // The server may have admitted the driver before a lost lobby reply.
    // Reuse the same seat even when the first response never arrived.
    joined ||= pending
    ready = live = pending = false
    if (joined) {
      remember(ticket)
      remember(offered)
    }
    offered = undefined
    next = now() + delay
    delay = Math.min(joined ? 1250 : 5000, delay * 1.65)
    if (hadSession) offline(joined)
  }
  function write(type, data) {
    if (socket?.readyState !== 1) return false
    socket.send(JSON.stringify({ ...data, type }))
    return true
  }
  function send(type, data) {
    if (type === 'leave') {
      joined = pending = false
      entry++
      ticks = undefined
      candidates.length = 0
      if (offered) {
        write('leave')
        offered = undefined
        // A restored message might already be in flight. A fresh connection
        // avoids keeping a stale driver ID for a new lobby.
        drop()
        next = now()
        return
      }
    } else if (!ready) return false
    if (['create', 'quick', 'join'].includes(type)) {
      if (pending || joined) return false
      pending = true
      data = { ...data, entry: ++entry, wire: WIRE_VERSION }
    }
    if (type === 'input') {
      if (!joined || socket.bufferedAmount > 8192) return false
      data = { ...data, ticks }
    }
    return write(type, data)
  }
  function message(ws, data) {
    if (ws !== socket) return
    last = now()
    if (data.type === 'pong') {
      if (data.at === probe) roundTrip += 0.28 * (Math.min(last - probe, 3500) - roundTrip)
      return
    }
    if (data.entry !== undefined && data.entry !== entry) return
    if (data.type === 'hello') {
      live = true
      delay = 300
      if (joined && candidates.length) {
        offered = data.token
        freshId = data.id
        attempt = 0
        write('resume', { token: candidates[attempt] })
        return
      }
      ticket = data.token
      id = data.id
      ready = true
    } else if (data.type === 'restored') {
      if (!joined) return
      candidates.length = 0
      ticket = data.token
      id = data.id
      offered = undefined
      ready = true
    } else if (data.type === 'error') {
      if (offered) {
        if (++attempt < candidates.length) {
          write('resume', { token: candidates[attempt] })
          return
        }
        candidates.length = 0
        ticket = offered
        offered = undefined
        joined = false
        ready = true
        data.lost = true
        id = data.id = freshId
      }
      pending = false
    } else if (data.type === 'lobby') {
      if (!pending && !joined) return
      const member = data.players?.find(player => player.id === id)
      if (member?.entry !== undefined && member.entry !== entry) return
      joined = true
      pending = false
      ticks = undefined
    } else {
      if (!joined) return
      if (data.type === 'grid') ticks = undefined
      if (data.type === 'frame' || data.type === 'results') ticks = data.ticks
    }
    receive(readFrame(data))
  }
  let checkedAt = now()
  function poll(visible = true) {
    const t = now()
    // During shader compilation, device sleep or a throttled background
    // tab, a frame can already be queued ahead of its JS message callback.
    // Give the transport a chance to answer a fresh probe on return.
    if (t - checkedAt > 1200) last = Math.max(last, t - 800)
    checkedAt = t
    if (!socket) {
      if (t < next) return
      const ws = (socket = open())
      last = probe = t
      ws.onmessage = e => message(ws, JSON.parse(e.data))
      ws.onclose = () => {
        if (socket === ws) drop()
      }
      return
    }
    if (visible && t - last > (live ? 3800 : 5500)) return drop()
    if (live && t - probe >= 1600) {
      probe = t
      write('ping', { at: t })
    }
  }
  poll()
  return {
    send,
    poll,
    get ready() {
      return ready
    },
    get roundTrip() {
      return roundTrip
    }
  }
}
