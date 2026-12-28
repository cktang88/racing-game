import { readFrame, WIRE_VERSION } from '../shared/snapshot.js'
// A browser can look connected for minutes after switching networks.
// Probe all screens, including quiet lobbies, inside the seat reservation.
// Keep credentials in memory only. No resume tokens in URLs or storage.
export function raceConnection({ open, receive, offline, now = () => performance.now() }) {
  let socket = null,
    stopped = false,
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
    leaving = false,
    freshId,
    id,
    entry = 0
  // Replacement may die after the server accepts it but before "restored"
  // reaches the browser. Either the original or the new token can be valid.
  const candidates = []
  const releases = new Set()
  // A round trip can exceed the 1.6 s probe interval. Keep a few outstanding
  // timestamps so a newer ping cannot hide sustained congestion.
  const probes = []
  let attempt = 0
  const remember = value => {
    if (value && !candidates.includes(value)) candidates.push(value)
    if (candidates.length > 5) candidates.splice(1, 1)
  }
  function release(value) {
    if (value) releases.add(value)
    while (releases.size > 8) releases.delete(releases.values().next().value)
  }
  function drop() {
    const old = socket
    socket = null
    old?.close()
    const hadSession = ready
    // OPEN only means leave was queued. A radio change can lose this write
    // and the next join together, or deliver just one of them.
    if (leaving || pending) release(ticket)
    leaving = false
    // The server may have admitted the driver before a lost lobby reply.
    // Reuse the same seat even when the first response never arrived.
    joined ||= !!pending
    ready = live = false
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
    if (stopped) return false
    if (type === 'leave') {
      // Back is available during a handoff. No current socket may exist
      // to deliver leave, so release the abandoned reservation on the next
      // greeting, before a new join can compete with our own old seat.
      if (pending || joined) {
        if (ready) leaving = true
        else for (const value of [ticket, offered, ...candidates]) release(value)
      }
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
      data = { ...data, entry: ++entry, wire: WIRE_VERSION }
      pending = { type, data }
      // CLOSING can precede onclose. Keep the accepted request in the
      // normal seat recovery path even if the write never reached TCP.
      if (!write(type, data)) drop()
      return true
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
    // WebSocket is ordered. A reply after the greeting confirms delivery.
    // Keep the tickets through a second drop before the first response.
    if (data.type !== 'hello' && live) releases.clear()
    if (data.type === 'pong') {
      const index = probes.indexOf(data.at)
      if (index >= 0) {
        probes.splice(0, index + 1)
        roundTrip += 0.28 * (Math.min(last - data.at, 3500) - roundTrip)
      }
      return
    }
    if (data.entry !== undefined && data.entry !== entry) return
    if (data.type === 'hello') {
      live = true
      delay = 300
      // A previous server release ignores 'before' and would surrender an
      // accepted but unconfirmed join. Only send that guard when supported.
      if (!pending || data.guardedLeave === true) {
        for (const token of releases) write('leave', { token, before: entry })
      }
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
      pending = false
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
        id = freshId
        // No candidate owns the requested admission. Retry the exact intent
        // only while its first lobby is unconfirmed, never an established seat.
        if (pending) {
          write(pending.type, pending.data)
          return receive({ type: 'hello', id })
        }
        data.lost = true
        data.id = id
      }
      leaving = false
      pending = false
    } else if (data.type === 'lobby') {
      if (!pending && !joined) return
      const member = data.players?.find(player => player.id === id)
      if (member?.entry !== undefined && member.entry !== entry) return
      leaving = false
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
    if (stopped) return
    const t = now()
    // During shader compilation, device sleep or a throttled background
    // tab, a frame can already be queued ahead of its JS message callback.
    // Give the transport a chance to answer a fresh probe on return.
    if (t - checkedAt > 1200) last = Math.max(last, t - 800)
    checkedAt = t
    if (!socket) {
      if (t < next) return
      const ws = (socket = open())
      probes.length = 0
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
      if (write('ping', { at: t })) {
        probes.push(t)
        if (probes.length > 3) probes.shift()
      }
    }
  }
  function close(done = () => {}) {
    if (stopped) return
    stopped = true
    if (joined || pending) write('leave')
    const old = socket
    socket = null
    joined = pending = ready = live = false
    ticket = offered = undefined
    candidates.length = probes.length = 0
    releases.clear()
    if (!old || old.readyState === 3) return done()
    // Wait for the close handshake before terminating a dedicated worker.
    // WebSocket.close() drains the queued voluntary leave first.
    old.onclose = done
    old.close()
  }
  poll()
  return {
    send,
    poll,
    close,
    get ready() {
      return ready
    },
    get roundTrip() {
      return roundTrip
    }
  }
}
